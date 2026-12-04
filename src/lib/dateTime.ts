export type AppLanguage = "en" | "sq";

function parseDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  if (value instanceof Date) return Number.isFinite(value.getTime()) ? value : null;

  // Date-only values represent calendar dates, not UTC instants.
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (dateOnly) {
    const [, year, month, day] = dateOnly;
    const parsed = new Date(Number(year), Number(month) - 1, Number(day));
    return parsed.getFullYear() === Number(year) &&
      parsed.getMonth() === Number(month) - 1 &&
      parsed.getDate() === Number(day)
      ? parsed
      : null;
  }

  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) ? parsed : null;
}

function localeFor(language: AppLanguage): string {
  return language === "sq" ? "sq-XK" : "en-GB";
}

export function formatAppDate(value: string | Date | null | undefined, language: AppLanguage): string {
  const date = parseDate(value);
  if (!date) return "—";
  return new Intl.DateTimeFormat(localeFor(language), {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatAppDateTime(value: string | Date | null | undefined, language: AppLanguage): string {
  const date = parseDate(value);
  if (!date) return "—";
  return new Intl.DateTimeFormat(localeFor(language), {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
}
