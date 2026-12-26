import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { hasText } from "../src/client/i18n";

describe("error messages", () => {
  it("has a translated text for every code the server sends", () => {
    const server = ["index", "reader"].map((f) => readFileSync(new URL(`../src/server/${f}.ts`, import.meta.url), "utf8")).join("\n");
    const listed = server.match(/readonly code: ([^,]+),/)![1].match(/"(\w+)"/g)!.map((c) => c.slice(1, -1));
    const codes = [...listed, ...[...server.matchAll(/\bcode: "(\w+)"/g)].map((m) => m[1])];
    expect(codes.length).toBeGreaterThan(8);
    expect(codes.filter((c) => !hasText(`err_${c}`))).toEqual([]);
  });
});
