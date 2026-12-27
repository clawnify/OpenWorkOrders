import { afterEach, describe, expect, it, vi } from "vitest";
import app from "../src/server/index";
import { ItemEdit, OrderEdit } from "../src/server/orders";
import { dayIn, startOfToday } from "../src/server/time";
import { createTestD1 } from "./d1";

const MEMBER = {
  "Content-Type": "application/json",
  "X-Clawnify-Caller": "user",
  "X-Clawnify-User-Id": "usr_1",
  "X-Clawnify-User-Name": "Sam Office",
  "X-Clawnify-User-Role": "member",
};
const PUBLIC = { "Content-Type": "application/json", "X-Clawnify-Caller": "public" };
const PDF = new TextEncoder().encode("%PDF-1.7 made up");

function bucket() {
  const files = new Map<string, ArrayBuffer>();
  return {
    files,
    put: async (k: string, v: Uint8Array) => void files.set(k, v.slice().buffer as ArrayBuffer),
    get: async (k: string) => (files.has(k) ? { arrayBuffer: async () => files.get(k)! } : null),
    delete: async (k: string) => void files.delete(k),
  };
}

function client(opts: { seed?: boolean; env?: object } = {}) {
  const uploads = bucket();
  const env = { DB: createTestD1(opts), UPLOADS: uploads, CLAWNIFY_ORG_ID: "org_test", ...opts.env };
  const call = async (method: string, path: string, data?: unknown, headers: Record<string, string> = MEMBER) => {
    const raw = data instanceof Uint8Array;
    const res = await app.request(
      path,
      { method, headers: raw ? { ...headers, "Content-Type": "application/pdf" } : headers, body: data === undefined ? undefined : raw ? (data as BodyInit) : JSON.stringify(data) },
      env,
    );
    const text = await res.text();
    return { status: res.status, headers: res.headers, body: (() => { try { return JSON.parse(text); } catch { return text; } })() };
  };
  const link = async () => {
    const { url } = (await call("POST", "/api/floor-link")).body;
    return `/api/floor/${new URL(url).pathname.split("/").pop()}`;
  };
  return { call, link, uploads };
}

const flange = { code: "FL-100.A", quantity: 10 };
const bolt = { code: "BT-08", quantity: 200, unit: "pcs" };
const order = (over: object = {}) => ({ customer: "Rivet & Sons", our_number: "S-101", due_date: "2026-03-10", items: [flange, bolt], ...over });

afterEach(() => vi.unstubAllGlobals());

describe("orders", () => {
  it("adds an order once, however often its sheet is sent", async () => {
    const { call } = client();
    const first = await call("POST", "/api/orders", order());
    expect(first.status).toBe(201);
    expect(first.body.items.map((i: { code: string }) => i.code)).toEqual(["FL-100.A", "BT-08"]);
    const again = await call("POST", "/api/orders", order());
    expect(again.status).toBe(409);
    expect(again.body.order_id).toBe(first.body.id);
    // Orders with no number of their own are never confused with each other.
    expect((await call("POST", "/api/orders", order({ our_number: "" }))).status).toBe(201);
    expect((await call("POST", "/api/orders", order({ our_number: "" }))).status).toBe(201);
  });

  it("keeps a long order whole and in sequence", async () => {
    const { call } = client();
    const items = Array.from({ length: 63 }, (_, i) => ({ code: `P-${i}`, quantity: i + 1 }));
    const { body } = await call("POST", "/api/orders", order({ items }));
    expect(body.items.map((i: { code: string }) => i.code)).toEqual(items.map((i) => i.code));
  });

  it("follows its items: work starts it, the last item finishes it, a new item reopens it", async () => {
    const { call } = client();
    let o = (await call("POST", "/api/orders", order())).body;
    const at = (n: number) => `/api/orders/${o.id}/items/${o.items[n].id}`;

    o = (await call("PATCH", at(0), { done_quantity: 4 })).body;
    expect([o.status, o.items[0].status]).toEqual(["in_progress", "in_progress"]);
    expect(o.progress).toBeCloseTo(0.2);
    expect(o.started_at).toBeTruthy();

    await call("PATCH", at(0), { done_quantity: 12 });
    o = (await call("PATCH", at(1), { status: "done" })).body;
    expect([o.status, o.items[0].done_quantity, o.items[1].done_quantity]).toEqual(["done", 12, 200]);
    expect([o.progress, o.next_due]).toEqual([1, "2026-03-10"]);

    o = (await call("POST", `/api/orders/${o.id}/items`, { code: "X-1", quantity: 1 })).body;
    expect([o.status, o.completed_at]).toEqual(["in_progress", null]);
    o = (await call("DELETE", `/api/orders/${o.id}/items/${o.items[2].id}`)).body;
    expect(o.status).toBe("done");
  });

  it("judges the count again when the ordered quantity changes", async () => {
    const { call } = client();
    let o = (await call("POST", "/api/orders", order({ items: [flange] }))).body;
    const item = `/api/orders/${o.id}/items/${o.items[0].id}`;
    await call("PATCH", item, { done_quantity: 10 });
    o = (await call("PATCH", item, { quantity: 15 })).body;
    expect([o.status, o.items[0].status, o.items[0].done_quantity]).toEqual(["in_progress", "in_progress", 10]);
    o = (await call("PATCH", item, { quantity: 10 })).body;
    expect(o.status).toBe("done");
  });

  it("finishing an order finishes its items; moving it back keeps the counts", async () => {
    const { call } = client();
    let o = (await call("POST", "/api/orders", order())).body;
    o = (await call("PATCH", `/api/orders/${o.id}`, { status: "done", closing_note: "2 short, remade" })).body;
    expect(o.items.every((i: { status: string }) => i.status === "done")).toBe(true);
    expect(o.closing_note).toBe("2 short, remade");
    o = (await call("PATCH", `/api/orders/${o.id}`, { status: "in_progress" })).body;
    expect([o.status, o.completed_at, o.items[0].done_quantity]).toEqual(["in_progress", null, 10]);
    expect(o.events.map((e: { kind: string }) => e.kind)).toEqual(["status", "status", "note", "created"]);
    expect(o.events[0].actor).toBe("Sam Office");
  });

  it("puts back an item's count when it is reopened, however it was finished", async () => {
    const { call } = client();
    let o = (await call("POST", "/api/orders", order())).body;
    const at = (n: number) => `/api/orders/${o.id}/items/${o.items[n].id}`;
    const items = () => o.items.map((i: { status: string; done_quantity: number }) => [i.status, i.done_quantity]);
    await call("PATCH", at(0), { done_quantity: 4 });
    await call("PATCH", at(0), { status: "done" });
    o = (await call("PATCH", at(0), { status: "todo" })).body;
    expect(items()).toEqual([["in_progress", 4], ["todo", 0]]);
    await call("PATCH", `/api/orders/${o.id}`, { status: "done" });
    await call("PATCH", at(0), { status: "todo" });
    o = (await call("PATCH", at(1), { status: "todo" })).body;
    expect(items()).toEqual([["in_progress", 4], ["todo", 0]]);
    expect(o.status).toBe("in_progress");
  });

  it("changes only the fields sent", async () => {
    const { call } = client();
    const o = (await call("POST", "/api/orders", order({ title: "Hall 3", notes: "Paint RAL 7016" }))).body;
    const { body } = await call("PATCH", `/api/orders/${o.id}`, { due_date: null });
    expect([body.due_date, body.title, body.notes, body.customer, body.items.length]).toEqual([null, "Hall 3", "Paint RAL 7016", "Rivet & Sons", 2]);
  });

  // Checked on the rules themselves: whether .partial() fills a default in
  // depends on the zod version, and a build may resolve another than this one.
  it("has no defaults in the rules for an edit", () => {
    const filled = [OrderEdit, ItemEdit].flatMap((edit) =>
      Object.entries(edit.shape).filter(([, field]) => field.unwrap().safeParse(undefined).success).map(([name]) => name));
    expect(filled).toEqual([]);
  });

  it("leaves an item's other fields alone in an edit", async () => {
    const { call } = client();
    const o = (await call("POST", "/api/orders", order({ items: [{ code: "TB-1", description: "Tube", quantity: 12.5, unit: "m", due_date: "2027-01-08" }] }))).body;
    const { body } = await call("PATCH", `/api/orders/${o.id}/items/${o.items[0].id}`, { done_quantity: 4 });
    expect(body.items[0]).toMatchObject({ code: "TB-1", description: "Tube", quantity: 12.5, unit: "m", due_date: "2027-01-08", done_quantity: 4 });
  });

  it("finds orders by customer, number or item code, and treats % as a character", async () => {
    const { call } = client();
    await call("POST", "/api/orders", order());
    await call("POST", "/api/orders", order({ our_number: "S-102", customer: "100% Steel", items: [] }));
    const total = async (s: string) => (await call("GET", `/api/orders?search=${encodeURIComponent(s)}`)).body.total;
    expect(await total("rivet")).toBe(1);
    expect(await total("S-10")).toBe(2);
    expect(await total("BT-08")).toBe(1);
    expect(await total("%")).toBe(1);
  });

  it("refuses dates and quantities that are not real", async () => {
    const { call } = client();
    for (const bad of [{ due_date: "2026-02-30" }, { due_date: "10/03/2026" }, { items: [{ code: "A", quantity: 0 }] }, { customer: " " }]) {
      expect((await call("POST", "/api/orders", order(bad))).status, JSON.stringify(bad)).toBe(400);
    }
  });
});

describe("board", () => {
  it("puts the nearest date first, counts late orders and shows only today's finished ones", async () => {
    const { call } = client();
    const add = async (n: string, due: string | null, items: object[] = [flange]) =>
      (await call("POST", "/api/orders", order({ our_number: n, due_date: due, items }))).body.id as string;
    await add("none", null);
    await add("far", "2099-01-01");
    await add("late", "2020-01-01");
    // Its own date is far, but one item ships earlier.
    await add("part", "2099-02-01", [flange, { ...bolt, due_date: "2021-01-01" }]);
    await call("PATCH", `/api/orders/${await add("finished", "2020-01-01")}`, { status: "done" });
    const { body } = await call("GET", "/api/board?tz=Europe/Rome");
    expect(body.columns.todo.orders.map((o: { our_number: string }) => o.our_number)).toEqual(["late", "part", "far", "none"]);
    expect([body.late, body.columns.done.total, body.columns.in_progress.total]).toEqual([2, 1, 0]);
    expect(body.today).toBe(dayIn("Europe/Rome"));
    expect((await call("GET", "/api/orders?late=true")).body.total).toBe(2);
  });

  it("starts the day at local midnight, clock changes included", () => {
    expect(startOfToday("Europe/Rome", new Date("2026-12-25T10:00:00Z"))).toBe("2026-12-24T23:00:00.000Z");
    expect(startOfToday("Europe/Rome", new Date("2026-03-29T10:00:00Z"))).toBe("2026-03-28T23:00:00.000Z");
    expect(startOfToday("America/New_York", new Date("2026-07-02T02:00:00Z"))).toBe("2026-07-01T04:00:00.000Z");
  });

  it("gives the dashboard valid widgets, empty or not", async () => {
    const { call } = client();
    expect((await call("GET", "/api/widgets")).status).toBe(200);
    await call("POST", "/api/orders", order());
    const { status, body } = await call("GET", "/api/widgets");
    expect(status).toBe(200);
    expect(body.widgets[3].items).toEqual([{ label: "S-101 Rivet & Sons", meta: "2026-03-10", at: expect.stringMatching(/^\/orders\//) }]);
  });
});

describe("demo data", () => {
  it("fills every column and names no order twice", async () => {
    const { call } = client({ seed: true });
    const { columns, late } = (await call("GET", "/api/board")).body;
    expect([columns.todo.total, columns.in_progress.total, columns.done.total, late]).toEqual([5, 3, 2, 2]);
    const o = (await call("GET", "/api/orders/ord-2044")).body;
    expect([o.items_done, o.item_count, o.events[0].detail.done_quantity]).toEqual([2, 5, 700]);
  });
});

describe("access", () => {
  it("lets a visitor read but not write, and never shows them the tablet link", async () => {
    const { call } = client();
    expect((await call("GET", "/api/board", undefined, PUBLIC)).status).toBe(200);
    expect((await call("POST", "/api/orders", order(), PUBLIC)).status).toBe(403);
    expect((await call("GET", "/api/floor-link", undefined, PUBLIC)).status).toBe(403);
    expect(JSON.stringify((await call("GET", "/api/settings", undefined, PUBLIC)).body)).not.toContain("floor");
  });

  it("gives the tablet progress and nothing else", async () => {
    const { call, link } = client();
    const o = (await call("POST", "/api/orders", order())).body;
    const floor = await link();
    expect((await call("GET", `${floor}/board`, undefined, PUBLIC)).body.columns.todo.total).toBe(1);
    const seen = (await call("PATCH", `${floor}/orders/${o.id}/items/${o.items[0].id}`, { done_quantity: 3 }, PUBLIC)).body;
    expect([seen.status, seen.events]).toEqual(["in_progress", undefined]);
    // Details are the office's: the tablet cannot rename a customer or delete.
    await call("PATCH", `${floor}/orders/${o.id}`, { customer: "Someone else", status: "done", closing_note: "ok" }, PUBLIC);
    const after = (await call("GET", `/api/orders/${o.id}`)).body;
    expect([after.customer, after.status, after.events[0].actor]).toEqual(["Rivet & Sons", "done", "floor"]);
    expect((await call("DELETE", `${floor}/orders/${o.id}`, undefined, PUBLIC)).status).toBe(404);
  });

  it("stops an old link when it is replaced or switched off", async () => {
    const { call, link } = client();
    expect((await call("GET", "/api/floor/anything/board", undefined, PUBLIC)).status).toBe(401);
    const old = await link();
    const now = await link();
    expect((await call("GET", `${old}/board`, undefined, PUBLIC)).status).toBe(401);
    expect((await call("GET", `${now}/board`, undefined, PUBLIC)).status).toBe(200);
    await call("DELETE", "/api/floor-link");
    expect((await call("GET", `${now}/board`, undefined, PUBLIC)).status).toBe(401);
    expect((await call("GET", "/api/floor//board", undefined, PUBLIC)).status).not.toBe(200);
  });
});

describe("sheets", () => {
  it("keeps one sheet per order and serves it as what it is", async () => {
    const { call, uploads, link } = client();
    const o = (await call("POST", "/api/orders", order())).body;
    const at = `/api/orders/${o.id}/sheet`;
    expect((await call("PUT", `${at}?name=${encodeURIComponent('ordine "42".pdf')}`, PDF)).body.sheet).toEqual({ name: 'ordine "42".pdf', type: "application/pdf", size: PDF.length });
    await call("PUT", at, PDF);
    expect(uploads.files.size).toBe(1);
    const served = await call("GET", `${await link()}/orders/${o.id}/sheet`, undefined, PUBLIC);
    expect([served.status, served.headers.get("content-type"), served.headers.get("x-content-type-options")]).toEqual([200, "application/pdf", "nosniff"]);
    await call("DELETE", `/api/orders/${o.id}`);
    expect(uploads.files.size).toBe(0);
    expect((await call("GET", at)).status).toBe(404);
  });

  it("refuses a file that is not a PDF or a picture, whatever it is called", async () => {
    const { call } = client();
    const o = (await call("POST", "/api/orders", order())).body;
    expect((await call("PUT", `/api/orders/${o.id}/sheet?name=a.pdf`, new TextEncoder().encode("<script>"))).status).toBe(400);
  });
});

describe("reading a sheet", () => {
  const answer = (over: object = {}) => ({
    is_order: true, customer: "Rivet & Sons", title: "", our_number: "S-101", customer_number: "PO 7", due_date: "2026-03-10", notes: "",
    items: [
      { code: "FL-100.A", description: "Flange", quantity: 10, unit: "pz", due_date: "2026-03-10" },
      { code: "BT-08", description: "", quantity: null, unit: "", due_date: "2026-13-45" },
    ],
    doubts: ["The second quantity is smudged"], ...over,
  });
  const reply = (content: unknown, status = 200) => {
    const fetched = vi.fn(async (_url: string, _init: RequestInit) =>
      new Response(JSON.stringify(status === 200 ? { model: "m", choices: [{ message: { content: JSON.stringify(content) } }] } : { error: { message: "no" } }), { status }));
    vi.stubGlobal("fetch", fetched);
    return fetched;
  };
  const env = { OPENROUTER_API_KEY: "k", OPENROUTER_BASE_URL: "https://eu.example/api/v1/" };

  it("returns a draft to check and creates nothing", async () => {
    const { call } = client({ env });
    const fetched = reply(answer());
    const { status, body } = await call("POST", "/api/orders/read-sheet", PDF);
    expect(status).toBe(200);
    expect(body.draft.items).toEqual([
      { code: "FL-100.A", description: "Flange", quantity: 10, unit: "pz", due_date: null },
      { code: "BT-08", description: "", quantity: null, unit: "pcs", due_date: null },
    ]);
    expect(body.existing_order_id).toBeNull();
    expect((await call("GET", "/api/orders")).body.total).toBe(0);
    const [url, init] = fetched.mock.calls[0];
    expect(url).toBe("https://eu.example/api/v1/chat/completions");
    const sent = JSON.parse(init.body as string);
    expect(sent.provider.data_collection).toBe("deny");
    expect(sent.plugins[0].pdf.engine).toBe("native");
  });

  it("says when the order is already on the board", async () => {
    const { call } = client({ env });
    const o = (await call("POST", "/api/orders", order())).body;
    reply(answer());
    expect((await call("POST", "/api/orders/read-sheet", PDF)).body.existing_order_id).toBe(o.id);
  });

  it("explains each way it can fail", async () => {
    const { call } = client({ env });
    reply(answer({ is_order: false }));
    expect(await call("POST", "/api/orders/read-sheet", PDF)).toMatchObject({ status: 422, body: { code: "not_order" } });
    reply(answer({ items: "none" }));
    expect(await call("POST", "/api/orders/read-sheet", PDF)).toMatchObject({ status: 502, body: { code: "unclear" } });
    reply(null, 402);
    expect(await call("POST", "/api/orders/read-sheet", PDF)).toMatchObject({ status: 503, body: { code: "refused" } });
    expect(await client().call("POST", "/api/orders/read-sheet", PDF)).toMatchObject({ status: 503, body: { code: "no_key" } });
  });
});
