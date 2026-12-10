import { DashboardIcon, OrdersIcon, ShieldCheckIcon } from './icons';

export type SupportSection = { title: string; body: string };
export type SupportFact = { label: string; value: string };
export type SupportHighlight = { title: string; body: string };

export function SupportDocument({
  title,
  intro,
  updated,
  supportLabel,
  summaryEyebrow,
  summaryTitle,
  summaryBody,
  facts,
  highlights,
  sections,
}: {
  title: string;
  intro: string;
  updated: string;
  supportLabel: string;
  summaryEyebrow: string;
  summaryTitle: string;
  summaryBody: string;
  facts: SupportFact[];
  highlights: SupportHighlight[];
  sections: SupportSection[];
}) {
  const factIcons = [DashboardIcon, OrdersIcon, ShieldCheckIcon];

  return (
    <article className="mx-auto max-w-6xl px-0 py-8 sm:py-12">
      <div className="grid gap-3 lg:grid-cols-[1.2fr_0.85fr]">
        <header className="rounded-3xl border border-line bg-white p-6 shadow-sm sm:p-8 lg:p-10">
          <p className="inline-flex rounded-full bg-accent/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand">{supportLabel}</p>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-brand sm:text-4xl lg:text-5xl">{title}</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-neutral-700 sm:text-base">{intro}</p>
          <p className="mt-5 inline-flex rounded-full border border-line bg-surface px-4 py-2 text-xs font-semibold text-neutral-700">{updated}</p>
        </header>
        <aside aria-label={title} className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
          {facts.map((fact, index) => {
            const Icon = factIcons[index % factIcons.length];
            return (
              <div key={fact.label} className="flex items-center gap-3 rounded-3xl border border-line bg-white p-4 shadow-sm sm:p-5">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-surface text-brand">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-500">{fact.label}</span>
                  <span className="mt-1 block text-sm font-bold text-brand sm:text-base">{fact.value}</span>
                </span>
              </div>
            );
          })}
        </aside>
      </div>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-[0.9fr_1.1fr]">
        <aside className="card p-5 sm:p-7">
          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-brand text-white">
              <ShieldCheckIcon className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-500">{summaryEyebrow}</p>
              <h2 className="mt-1 text-xl font-extrabold text-brand">{summaryTitle}</h2>
            </div>
          </div>
          <p className="mt-4 text-sm leading-6 text-neutral-700">{summaryBody}</p>
          <ul className="mt-5 space-y-4">
            {highlights.map((highlight) => (
              <li key={highlight.title} className="border-t border-line pt-4">
                <h3 className="text-sm font-bold text-brand">{highlight.title}</h3>
                <p className="mt-1 text-sm leading-6 text-neutral-700">{highlight.body}</p>
              </li>
            ))}
          </ul>
        </aside>
        <div className="space-y-3">
          {sections.map((section, index) => (
            <section key={section.title} className="card p-5 sm:p-6">
              <h2 className="text-lg font-extrabold text-brand">
                <span className="text-accent">{index + 1}.</span>{' '}
                {section.title}
              </h2>
              <p className="mt-2 text-sm leading-7 text-neutral-700">{section.body}</p>
            </section>
          ))}
        </div>
      </div>
    </article>
  );
}
