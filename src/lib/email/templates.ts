import 'server-only';
import type { AppLocale } from '@/i18n/routing';
import { formatMoney } from '@/lib/format';
import { SITE_NAME } from '@/lib/seo';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const wrap = (title: string, body: string) => `<!doctype html><html><body style="margin:0;background:#f4f4f4;font-family:Arial,Helvetica,sans-serif;color:#111">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px">
<table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border:1px solid #111">
<tr><td style="background:#000;color:#fff;padding:16px 24px;font-size:18px;font-weight:bold">${esc(SITE_NAME)}</td></tr>
<tr><td style="padding:24px"><h1 style="font-size:20px;margin:0 0 16px">${esc(title)}</h1>${body}</td></tr>
</table></td></tr></table></body></html>`;

const T = {
  en: {
    orderSubject: (n: string) => `Order ${n} received`, orderTitle: 'Thank you for your order!',
    orderIntro: (name: string) => `Hi ${name}, we have received your order. You will pay in cash on delivery.`,
    item: 'Item', qty: 'Qty', total: 'Total', ship: 'Delivery details', notes: 'Notes', view: 'View your order',
    resetSubject: 'Your password verification code', resetTitle: 'Password reset verification',
    resetBody: (name: string) => `Hi ${name}, use this verification code to reset your password. It expires in 10 minutes.`,
    resetIgnore: 'If you did not request this, you can safely ignore this email.',
    requestSubject: (n: string) => `Cancellation requested for order ${n}`, requestTitle: 'Order cancellation requested',
    requestBody: (name: string, n: string) => `${name} requested cancellation of order ${n}. Review the request in the admin panel.`,
    decisionSubject: (n: string, approved: boolean) => `Cancellation request for order ${n} ${approved ? 'approved' : 'declined'}`,
    decisionTitle: (approved: boolean) => approved ? 'Order cancellation approved' : 'Order cancellation declined',
    decisionBody: (n: string, approved: boolean) => approved
      ? `Your cancellation request for order ${n} was approved. The order has been cancelled.`
      : `Your cancellation request for order ${n} was declined. The order remains active.`,
    lowStock: 'Low stock alert', left: 'left', alertLevel: 'alert level',
  },
  sq: {
    orderSubject: (n: string) => `Porosia ${n} u pranua`, orderTitle: 'Faleminderit për porosinë!',
    orderIntro: (name: string) => `Përshëndetje ${name}, e kemi pranuar porosinë tuaj. Pagesa bëhet me para në dorë gjatë dorëzimit.`,
    item: 'Artikulli', qty: 'Sasia', total: 'Totali', ship: 'Detajet e dorëzimit', notes: 'Shënime', view: 'Shiko porosinë',
    resetSubject: 'Kodi i verifikimit të fjalëkalimit', resetTitle: 'Verifikimi i rivendosjes së fjalëkalimit',
    resetBody: (name: string) => `Përshëndetje ${name}, përdorni këtë kod verifikimi për të rivendosur fjalëkalimin. Skadon pas 10 minutash.`,
    resetIgnore: 'Nëse nuk e keni kërkuar ju, mund ta injoroni këtë email.',
    requestSubject: (n: string) => `U kërkua anulimi i porosisë ${n}`, requestTitle: 'U kërkua anulimi i porosisë',
    requestBody: (name: string, n: string) => `${name} kërkoi anulimin e porosisë ${n}. Shqyrtojeni kërkesën në panelin e administratorit.`,
    decisionSubject: (n: string, approved: boolean) => `Kërkesa për anulimin e porosisë ${n} ${approved ? 'u miratua' : 'u refuzua'}`,
    decisionTitle: (approved: boolean) => approved ? 'Anulimi i porosisë u miratua' : 'Anulimi i porosisë u refuzua',
    decisionBody: (n: string, approved: boolean) => approved
      ? `Kërkesa juaj për anulimin e porosisë ${n} u miratua. Porosia u anulua.`
      : `Kërkesa juaj për anulimin e porosisë ${n} u refuzua. Porosia mbetet aktive.`,
    lowStock: 'Njoftim për stok të ulët', left: 'kanë mbetur', alertLevel: 'niveli i njoftimit',
  },
  it: {
    orderSubject: (n: string) => `Ordine ${n} ricevuto`, orderTitle: 'Grazie per il tuo ordine!',
    orderIntro: (name: string) => `Ciao ${name}, abbiamo ricevuto il tuo ordine. Pagherai in contanti alla consegna.`,
    item: 'Articolo', qty: 'Qtà', total: 'Totale', ship: 'Dettagli di consegna', notes: 'Note', view: 'Visualizza ordine',
    resetSubject: 'Codice di verifica della password', resetTitle: 'Verifica reimpostazione password',
    resetBody: (name: string) => `Ciao ${name}, usa questo codice di verifica per reimpostare la password. Scade tra 10 minuti.`,
    resetIgnore: 'Se non hai fatto tu la richiesta, ignora questa email.',
    requestSubject: (n: string) => `Annullamento richiesto per l’ordine ${n}`, requestTitle: 'Annullamento ordine richiesto',
    requestBody: (name: string, n: string) => `${name} ha richiesto l’annullamento dell’ordine ${n}. Esamina la richiesta nel pannello amministratore.`,
    decisionSubject: (n: string, approved: boolean) => `Richiesta di annullamento ordine ${n} ${approved ? 'approvata' : 'rifiutata'}`,
    decisionTitle: (approved: boolean) => approved ? 'Annullamento ordine approvato' : 'Annullamento ordine rifiutato',
    decisionBody: (n: string, approved: boolean) => approved
      ? `La richiesta di annullamento dell’ordine ${n} è stata approvata. L’ordine è stato annullato.`
      : `La richiesta di annullamento dell’ordine ${n} è stata rifiutata. L’ordine è ancora attivo.`,
    lowStock: 'Avviso scorte basse', left: 'rimasti', alertLevel: 'livello di avviso',
  },
} as const;

const button = (href: string, label: string) =>
  `<p style="margin:24px 0"><a href="${esc(href)}" style="background:#000;color:#fff;padding:12px 20px;text-decoration:none;display:inline-block">${esc(label)}</a></p>`;

export function orderPlacedEmail(p: {
  locale: AppLocale; name: string; orderNumber: string; totalCents: number; orderUrl: string; notes: string;
  items: { title: string; quantity: number; lineTotalCents: number }[];
  shipping: { fullName: string; phone: string; address: string; city: string };
}) {
  const t = T[p.locale];
  const rows = p.items.map((i) =>
    `<tr><td style="padding:6px 0;border-bottom:1px solid #ddd">${esc(i.title)}</td><td align="center" style="border-bottom:1px solid #ddd">${i.quantity}</td><td align="right" style="border-bottom:1px solid #ddd">${esc(formatMoney(i.lineTotalCents, p.locale))}</td></tr>`).join('');
  const html = wrap(t.orderTitle, `<p>${esc(t.orderIntro(p.name))}</p>
<p><b>#${esc(p.orderNumber)}</b></p>
<table width="100%" cellpadding="0" cellspacing="0"><tr><th align="left">${t.item}</th><th>${t.qty}</th><th align="right">${t.total}</th></tr>${rows}
<tr><td colspan="2" style="padding-top:10px"><b>${t.total}</b></td><td align="right" style="padding-top:10px"><b>${esc(formatMoney(p.totalCents, p.locale))}</b></td></tr></table>
<p><b>${t.ship}</b><br>${esc(p.shipping.fullName)}<br>${esc(p.shipping.phone)}<br>${esc(p.shipping.address)}, ${esc(p.shipping.city)}</p>
${p.notes ? `<p><b>${t.notes}</b><br>${esc(p.notes)}</p>` : ''}${button(p.orderUrl, t.view)}`);
  const text = `${t.orderIntro(p.name)}\n#${p.orderNumber}\n${p.items.map((i) => `${i.quantity} x ${i.title}`).join('\n')}\n${t.total}: ${formatMoney(p.totalCents, p.locale)}\n${p.orderUrl}`;
  return { subject: t.orderSubject(p.orderNumber), html, text };
}

export function passwordResetCodeEmail(p: { locale: AppLocale; name: string; code: string }) {
  const t = T[p.locale];
  const code = `<p style="font-size:30px;font-weight:bold;letter-spacing:8px">${esc(p.code)}</p>`;
  const html = wrap(t.resetTitle, `<p>${esc(t.resetBody(p.name))}</p>${code}<p style="color:#555;font-size:13px">${esc(t.resetIgnore)}</p>`);
  return { subject: t.resetSubject, html, text: `${t.resetBody(p.name)}\n\n${p.code}\n\n${t.resetIgnore}` };
}

export function lowStockEmail(items: { title: string; quantity: number; threshold: number }[]) {
  const rows = items.map((i) => `<li>${esc(i.title)}: <b>${i.quantity}</b> ${T.en.left} (${T.en.alertLevel} ${i.threshold})</li>`).join('');
  return { subject: `Low stock alert (${items.length})`, html: wrap(T.en.lowStock, `<ul>${rows}</ul>`), text: items.map((i) => `${i.title}: ${i.quantity} left (alert level ${i.threshold})`).join('\n') };
}

export function cancellationRequestEmail(p: { locale: AppLocale; orderNumber: string; name: string; orderUrl: string }) {
  const t = T[p.locale];
  return {
    subject: t.requestSubject(p.orderNumber),
    html: wrap(t.requestTitle, `<p>${esc(t.requestBody(p.name, p.orderNumber))}</p>${button(p.orderUrl, 'Review request')}`),
    text: `${t.requestBody(p.name, p.orderNumber)}\n${p.orderUrl}`,
  };
}

export function cancellationDecisionEmail(p: { locale: AppLocale; orderNumber: string; approved: boolean }) {
  const t = T[p.locale];
  return {
    subject: t.decisionSubject(p.orderNumber, p.approved),
    html: wrap(t.decisionTitle(p.approved), `<p>${esc(t.decisionBody(p.orderNumber, p.approved))}</p>`),
    text: t.decisionBody(p.orderNumber, p.approved),
  };
}
