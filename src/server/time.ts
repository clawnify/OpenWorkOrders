/** A usable IANA time zone name, or null. */
export function zone(name: string | null | undefined): string | null {
  if (!name) return null;
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone: name });
    return name;
  } catch {
    return null;
  }
}

/** The calendar day in a time zone, YYYY-MM-DD. */
export function dayIn(tz: string, at = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
}

/** The moment today began in a time zone, as the UTC timestamp rows carry. */
export function startOfToday(tz: string, at = new Date()): string {
  const midnight = Date.parse(`${dayIn(tz, at)}T00:00:00Z`);
  const offset = (ms: number) => {
    const p = Object.fromEntries(
      new Intl.DateTimeFormat("en-US", {
        timeZone: tz, hourCycle: "h23",
        year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
      }).formatToParts(new Date(ms)).map((x) => [x.type, x.value]),
    );
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - ms;
  };
  // The offset is looked up twice so a day that starts just after a clock
  // change uses the offset in force at its own midnight.
  const guess = midnight - offset(midnight);
  return new Date(midnight - offset(guess)).toISOString();
}

/** Whether a string is a calendar day that exists, written YYYY-MM-DD. */
export function isDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(value);
}
