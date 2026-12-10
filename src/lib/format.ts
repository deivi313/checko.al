export const CURRENCY = 'ALL';

export function formatMoney(amount: number, locale: string): string {
  const groupSeparator = locale === 'it' ? '.' : locale === 'sq' ? '\u00a0' : ',';
  const formattedAmount = String(Math.round(amount)).replace(/\B(?=(\d{3})+(?!\d))/g, groupSeparator);
  return `${formattedAmount} ${CURRENCY}`;
}

export function formatDate(date: Date | string, locale: string, withTime = true): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    ...(withTime ? { timeStyle: 'short' } : {}),
    timeZone: 'Europe/Tirane',
  }).format(new Date(date));
}

export function formatAlbanianDateTime(date: Date | string): string {
  const parts = new Intl.DateTimeFormat('sq-AL', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'Europe/Tirane',
  }).formatToParts(new Date(date));
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? '';
  const month = value('month');
  const capitalizedMonth = month.charAt(0).toLocaleUpperCase('sq-AL') + month.slice(1);
  return `${value('day')} ${capitalizedMonth} ${value('year')} ${value('hour')}:${value('minute')}`;
}

/** Decimal string for Schema.org offers, e.g. 500 -> "500.00". */
export const amountToDecimal = (amount: number) => amount.toFixed(2);
