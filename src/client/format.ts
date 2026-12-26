import type { Lang, T } from "./i18n";

const LOCALE = { en: "en-GB", it: "it-IT" } as const;

// Grouped at every size: Italian leaves 1150 bare by default, and the printed
// sheet beside it says 1.150.
export const quantity = (n: number, lang: Lang) => new Intl.NumberFormat(LOCALE[lang], { maximumFractionDigits: 3, useGrouping: "always" }).format(n);

/** Reads a typed quantity. Italian writes 1.200,5 and English 1,200.5; a lone
 *  separator that cannot be grouping is the decimal one in both. */
export function parseQuantity(text: string, lang: Lang): number | null {
  const s = text.trim().replace(/\s/g, "");
  if (!s) return null;
  const [group, decimal] = lang === "it" ? ["\\.", ","] : [",", "\\."];
  const plain = new RegExp(`^\\d{1,3}(${group}\\d{3})+(${decimal}\\d+)?$`).test(s) ? s.replace(new RegExp(group, "g"), "") : s;
  const n = Number(plain.replace(",", "."));
  return Number.isFinite(n) && n >= 0 && /^\d*[.,]?\d*$/.test(plain) ? n : null;
}

const at = (day: string) => new Date(`${day}T00:00:00Z`);
export const daysBetween = (from: string, to: string) => Math.round((at(to).getTime() - at(from).getTime()) / 86_400_000);

const text = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (day: string, n: number) => text(new Date(at(day).getTime() + n * 86_400_000));
/** The same day n months away, or that month's last day when it is shorter. */
export function addMonths(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const last = new Date(Date.UTC(y, m + n, 0)).getUTCDate();
  return text(new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))));
}

/** A due date as people say it: today, tomorrow, or the day with its month, and
 *  the year when it is half a year away or more. In December "22 Jan" is the
 *  next one; the one before says its year. */
export function dueText(day: string, today: string, lang: Lang, t: T): string {
  const away = daysBetween(today, day);
  if (away === 0) return t("today");
  if (away === 1) return t("tomorrow");
  return dayText(day, lang, Math.abs(away) > 180);
}
export const dayText = (day: string, lang: Lang, year = false) =>
  new Intl.DateTimeFormat(LOCALE[lang], { weekday: "short", day: "numeric", month: "short", ...(year && { year: "numeric" }), timeZone: "UTC" }).format(at(day)).replace(",", "");

export const lateText = (day: string, today: string, t: T) => {
  const n = daysBetween(day, today);
  return n === 1 ? t("day_late") : t("days_late", { n });
};

export const timeText = (iso: string | number, lang: Lang) =>
  new Intl.DateTimeFormat(LOCALE[lang], { hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
export const momentText = (iso: string, lang: Lang) =>
  new Intl.DateTimeFormat(LOCALE[lang], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

export const monthText = (year: number, month: number, lang: Lang) => {
  const text = new Intl.DateTimeFormat(LOCALE[lang], { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, month, 1)));
  return text[0].toUpperCase() + text.slice(1); // Italian writes months small; a heading starts with a capital
};
export const weekdayText = (n: number, lang: Lang) =>
  new Intl.DateTimeFormat(LOCALE[lang], { weekday: "narrow", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + n)));
