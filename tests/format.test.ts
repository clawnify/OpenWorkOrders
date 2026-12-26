import { expect, it } from "vitest";
import { addDays, addMonths, dueText, parseQuantity, quantity } from "../src/client/format";
import { translate } from "../src/client/i18n";

it("reads quantities the way each language writes them", () => {
  const cases: [string, "en" | "it", number | null][] = [
    ["1.200", "it", 1200], ["1.200", "en", 1.2], ["1,200", "en", 1200], ["1,200", "it", 1.2], ["2,5", "it", 2.5], ["2,5", "en", 2.5],
    ["1.200,50", "it", 1200.5], ["12.5", "it", 12.5], ["1 200", "it", 1200], ["", "it", null], ["12 pz", "it", null], ["-3", "en", null], ["1.2.3", "en", null], [".", "en", null],
  ];
  for (const [text, lang, want] of cases) expect(parseQuantity(text, lang), `${text} ${lang}`).toBe(want);
});

it("moves by days and months without leaving the calendar", () => {
  expect([addDays("2026-12-31", 1), addDays("2028-03-01", -1)]).toEqual(["2027-01-01", "2028-02-29"]);
  expect([addMonths("2027-01-31", 1), addMonths("2026-12-15", 1), addMonths("2027-01-15", -1)]).toEqual(["2027-02-28", "2027-01-15", "2026-12-15"]);
});

it("names near dates and shows the year only when it could be mistaken", () => {
  const due = (d: string) => dueText(d, "2026-12-25", "en", translate("en"));
  expect([due("2026-12-25"), due("2026-12-26")]).toEqual(["Today", "Tomorrow"]);
  expect(due("2026-12-29")).toMatch(/^Tue,? 29 Dec$/);
  expect(due("2027-01-04")).toMatch(/^Mon,? 4 Jan$/);
  expect(due("2027-08-20")).toMatch(/^Fri,? 20 Aug 2027$/);
  expect(due("2025-12-30")).toMatch(/^Tue,? 30 Dec 2025$/);
  expect(due("2026-01-22")).toMatch(/^Thu,? 22 Jan 2026$/); // not to be taken for the coming one
});

it("writes quantities as on the printed sheet, and reads back what it wrote", () => {
  expect([quantity(1150, "it"), quantity(122.5, "it"), quantity(1150, "en")]).toEqual(["1.150", "122,5", "1,150"]);
  for (const lang of ["en", "it"] as const) {
    for (const n of [1, 1150, 122.5, 1.125, 1234567.5]) expect(parseQuantity(quantity(n, lang), lang), `${n} ${lang}`).toBe(n);
  }
});
