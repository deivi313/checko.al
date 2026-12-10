'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

/** "Install app": adds the website to the home screen as an icon that opens it like an app (PWA). */
export function InstallPrompt() {
  const t = useTranslations('pwa');
  const [deferred, setDeferred] = useState<InstallEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone) { setInstalled(true); return; }
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    const onPrompt = (e: Event) => { e.preventDefault(); setDeferred(e as InstallEvent); };
    const onInstalled = () => { setInstalled(true); setDeferred(null); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled); };
  }, []);

  if (installed || (!deferred && !ios)) return null;

  return (
    <div>
      <button type="button" className="btn-outline btn-sm" onClick={async () => {
        if (deferred) { await deferred.prompt(); setDeferred(null); } else setHelp((h) => !h);
      }}>{t('install')}</button>
      {help && <p className="mt-2 max-w-xs text-xs text-white/80">{t('iosHelp')}</p>}
    </div>
  );
}
