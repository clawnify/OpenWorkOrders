import { caller, createApp, createRoute, hasRole, PageQuery, pagedResponse, pageParams, publicOrigin, user, widgets, z } from "@clawnify/app";
import type { Context } from "hono";
import { get, query, run } from "./db";
import {
  addItems, countOrders, followItems, Item, ItemInput, ItemProgress, listOrders, loadOrder, moveOrder, Order, OrderDetail,
  orderIdByNumber, OrderInput, record, removeSheet, setItemProgress, sheetResponse, StatusSchema, type Status,
} from "./orders";
import { Draft, ReadError, readSheet, type ReaderEnv } from "./reader";
import { dayIn, startOfToday, zone } from "./time";
import { deleteUpload, initUploads, MAX_SHEET, putUpload, sheetExtension, sheetType, type SheetType } from "./uploads";

type Env = { Bindings: { DB: D1Database; UPLOADS?: R2Bucket; CLAWNIFY_ORG_ID?: string; CLAWNIFY_PUBLIC_ORIGIN?: string } & ReaderEnv };

const app = createApp<Env>({
  title: "OpenWorkOrders",
  version: "1.0.0",
  description:
    "Orders on the shop floor: an order sheet becomes a job on the board, and the people making it move it from to do, to in progress, to done on a tablet.",
});

// ── Who may do what ─────────────────────────────────────────────────────────
// Anyone the platform lets in may read. Writing needs a member of the org or
// its agent. The tablet has no account: the secret in its link is its access,
// and it reaches only the /api/floor routes. Outside Clawnify (no org and no
// caller header) everything is allowed.
function mayWrite(c: Context<Env>): boolean {
  const kind = caller(c);
  return (
    kind === "agent" ||
    kind === "agent-browser" ||
    ((kind === "user" || kind === "api") && hasRole(c, "member")) ||
    (!c.env.CLAWNIFY_ORG_ID && !c.req.header("X-Clawnify-Caller"))
  );
}

app.use("/api/*", async (c, next) => {
  const floor = c.req.path.startsWith("/api/floor/");
  const read = c.req.method === "GET" || c.req.method === "HEAD";
  // The tablet link is itself a key, so reading it takes the right to write.
  if (!floor && (!read || c.req.path === "/api/floor-link") && !mayWrite(c)) {
    return c.json({ error: "Only members of this workspace can do this." }, 403);
  }
  await next();
});

app.use("*", async (c, next) => {
  if (c.env.UPLOADS) initUploads(c.env.UPLOADS);
  await next();
});

function actor(c: Context<Env>): string {
  const u = user(c);
  if (u) return u.name || u.email || "office";
  return caller(c).startsWith("agent") ? "agent" : "office";
}

// ── Shapes ──────────────────────────────────────────────────────────────────

const Err = z.object({ error: z.string(), code: z.string().optional() }).openapi("Error");
const json = <T extends z.ZodTypeAny>(schema: T, description = "OK") => ({
  content: { "application/json": { schema } }, description,
});
const body = <T extends z.ZodTypeAny>(schema: T) => ({
  body: { content: { "application/json": { schema } }, required: true },
});
const binary = z.any().openapi({ type: "string", format: "binary" });
const SHEET_BODY = {
  body: {
    required: true,
    content: { "application/pdf": { schema: binary }, "image/jpeg": { schema: binary }, "image/png": { schema: binary }, "image/webp": { schema: binary } },
  },
};
const Id = z.object({ id: z.string() });
const ItemId = Id.extend({ itemId: z.string() });
const Tz = z.object({ tz: z.string().optional().openapi({ description: "IANA time zone of the device, used when the settings name none" }) });
const notFound = { 404: json(Err, "Not found") };
const refused = { 400: json(Err, "Not a usable file") };

type Settings = {
  company: string; language: "en" | "it"; timezone: string; reading_notes: string; floor_token: string | null; floor_token_at: string | null;
};
/** The one settings row, created the first time it is read. */
async function loadSettings(): Promise<Settings> {
  const read = () => get<Settings>("SELECT * FROM settings WHERE id = 1");
  const row = await read();
  if (row) return row;
  await run("INSERT OR IGNORE INTO settings (id) VALUES (1)");
  return (await read())!;
}
async function saveSettings(values: Partial<Settings>): Promise<Settings> {
  await loadSettings();
  await update("settings", 1, values);
  return loadSettings();
}

const SettingsSchema = z.object({
  company: z.string().trim().max(200).openapi({ description: "This company's name, so the reader can tell it from its customers" }),
  language: z.enum(["en", "it"]).openapi({ description: "Language of the app and of the tablet" }),
  timezone: z.string().refine((v) => v === "" || zone(v) !== null, "Not a time zone").openapi({
    description: "IANA name, e.g. Europe/Rome; empty follows the device",
  }),
  reading_notes: z.string().trim().max(4000).openapi({
    description: "What is particular about this company's order sheets, given to the AI that reads them",
  }),
}).openapi("Settings");
const publicSettings = (s: Settings) => ({
  company: s.company, language: s.language, timezone: s.timezone, reading_notes: s.reading_notes,
});

const Column = z.object({
  total: z.number().openapi({ description: "Orders in this column, which can be more than are listed" }),
  orders: z.array(Order),
});
const Board = z.object({
  today: z.string(),
  language: z.enum(["en", "it"]),
  late: z.number().openapi({ description: "Open orders with a date before today" }),
  columns: z.object({ todo: Column, in_progress: Column, done: Column }),
}).openapi("Board");

/** Cards sent per column. A floor with more open work than this reads the rest
 *  in the Orders list; the column still shows the full count. */
const COLUMN_LIMIT = 100;

async function board(tz?: string): Promise<z.infer<typeof Board>> {
  const settings = await loadSettings();
  const place = zone(settings.timezone) ?? zone(tz) ?? "UTC";
  const today = dayIn(place);
  const column = async (status: Status) => {
    const filter = { status, ...(status === "done" && { doneSince: startOfToday(place) }) };
    const [total, orders] = await Promise.all([countOrders(filter, today), listOrders(filter, today, COLUMN_LIMIT)]);
    return { total, orders };
  };
  const [todo, in_progress, done, late] = await Promise.all([
    column("todo"), column("in_progress"), column("done"), countOrders({ late: true }, today),
  ]);
  return { today, language: settings.language, late, columns: { todo, in_progress, done } };
}

// ── Board and orders ────────────────────────────────────────────────────────

app.openapi(
  createRoute({
    method: "get", path: "/api/board", request: { query: Tz }, responses: { 200: json(Board) },
    summary: "What is to do, in progress and done today, nearest due date first",
  }),
  async (c) => c.json(await board(c.req.valid("query").tz), 200),
);

app.openapi(
  createRoute({
    method: "get", path: "/api/orders", summary: "Search and page through orders, open ones first by due date",
    request: {
      query: PageQuery.merge(Tz).extend({
        status: StatusSchema.optional(),
        late: z.enum(["true"]).optional().openapi({ description: "Only open orders with a date before today" }),
      }),
    },
    responses: { 200: pagedResponse("orders", Order) },
  }),
  async (c) => {
    const q = c.req.valid("query");
    const { page, limit, offset, search } = pageParams(q);
    const today = dayIn(zone((await loadSettings()).timezone) ?? zone(q.tz) ?? "UTC");
    const filter = { status: q.status, late: q.late === "true", search };
    const [total, orders] = await Promise.all([countOrders(filter, today), listOrders(filter, today, limit, offset)]);
    return c.json({ orders, total, page, limit }, 200);
  },
);

const duplicate = (number: string, id: string) => ({ error: `Order ${number} is already on the board.`, code: "duplicate", order_id: id });
const Duplicate = z.object({ error: z.string(), code: z.string(), order_id: z.string() }).openapi("Duplicate");

app.openapi(
  createRoute({
    method: "post", path: "/api/orders", summary: "Add an order with its items",
    request: body(OrderInput.extend({ items: z.array(ItemInput).max(500).default([]) })),
    responses: { 201: json(OrderDetail), 409: json(Duplicate, "our_number is taken; order_id is the order that has it") },
  }),
  async (c) => {
    const { items, ...order } = c.req.valid("json");
    const id = crypto.randomUUID();
    const taken = await orderIdByNumber(order.our_number);
    if (taken) return c.json(duplicate(order.our_number, taken), 409);
    try {
      await run(
        "INSERT INTO orders (id, customer, title, our_number, customer_number, due_date, notes) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [id, order.customer, order.title, order.our_number, order.customer_number, order.due_date, order.notes],
      );
    } catch (e) {
      // Two people adding the same sheet at once: the index lets one through.
      const other = await orderIdByNumber(order.our_number);
      if (other) return c.json(duplicate(order.our_number, other), 409);
      throw e;
    }
    await addItems(id, items);
    await record(id, actor(c), "created");
    return c.json((await loadOrder(id))!, 201);
  },
);

app.openapi(
  createRoute({
    method: "post", path: "/api/orders/read-sheet",
    summary: "Read an order sheet (PDF, JPEG, PNG or WebP as the request body) into order fields to check. Creates nothing",
    request: SHEET_BODY,
    responses: {
      200: json(z.object({
        draft: Draft,
        doubts: z.array(z.string()).openapi({ description: "Values to check against the sheet" }),
        existing_order_id: z.string().nullable().openapi({ description: "The order that already has this our_number" }),
      })),
      ...refused,
      422: json(Err, "The document is not an order"),
      502: json(Err, "The sheet could not be read"),
      503: json(Err, "Reading is not set up"),
    },
  }),
  async (c) => {
    const file = await sheetFrom(c);
    if ("error" in file) return c.json(file, 400);
    const s = await loadSettings();
    try {
      const { draft, doubts, usage } = await readSheet(c.env, file, {
        company: s.company, notes: s.reading_notes, language: s.language, today: dayIn(zone(s.timezone) ?? "UTC"),
      });
      console.log("read-sheet", usage.model, usage.cost);
      return c.json({ draft, doubts, existing_order_id: await orderIdByNumber(draft.our_number) }, 200);
    } catch (e) {
      if (e instanceof ReadError) return c.json({ error: e.message, code: e.code }, e.status);
      throw e;
    }
  },
);

app.openapi(
  createRoute({
    method: "get", path: "/api/orders/{id}", summary: "One order with its items and its last 50 events",
    request: { params: Id }, responses: { 200: json(OrderDetail), ...notFound },
  }),
  async (c) => {
    const order = await loadOrder(c.req.valid("param").id);
    return order ? c.json(order, 200) : c.json({ error: "Order not found" }, 404);
  },
);

app.openapi(
  createRoute({
    method: "patch", path: "/api/orders/{id}",
    summary: "Change an order: its details, its status, or the closing note. Marking it done finishes every item",
    request: {
      params: Id,
      ...body(OrderInput.partial().extend({ status: StatusSchema.optional(), closing_note: z.string().trim().max(1000).optional() })),
    },
    responses: { 200: json(OrderDetail), ...notFound, 409: json(Duplicate, "our_number is taken") },
  }),
  async (c) => {
    const { id } = c.req.valid("param");
    const { status, closing_note, ...details } = c.req.valid("json");
    if (!(await loadOrder(id))) return c.json({ error: "Order not found" }, 404);
    if (details.our_number) {
      const taken = await orderIdByNumber(details.our_number);
      if (taken && taken !== id) return c.json(duplicate(details.our_number, taken), 409);
    }
    await update("orders", id, details);
    await touch(id);
    await moveOrder(id, { status, closing_note }, actor(c));
    return c.json((await loadOrder(id))!, 200);
  },
);

app.openapi(
  createRoute({
    method: "delete", path: "/api/orders/{id}", summary: "Delete an order, its items, its sheet and its history",
    request: { params: Id }, responses: { 200: json(z.object({ ok: z.boolean() })), ...notFound },
  }),
  async (c) => {
    const { id } = c.req.valid("param");
    if (!(await loadOrder(id))) return c.json({ error: "Order not found" }, 404);
    await removeSheet(id);
    await run("DELETE FROM orders WHERE id = ?", [id]);
    return c.json({ ok: true }, 200);
  },
);

/** Updates the given columns. The names come from the route's schema, never
 *  from the request. */
async function update(table: "orders" | "items" | "settings", id: string | 1, values: Record<string, unknown>): Promise<void> {
  const set = Object.entries(values).filter(([, v]) => v !== undefined);
  if (!set.length) return;
  await run(`UPDATE ${table} SET ${set.map(([k]) => `${k} = ?`).join(", ")} WHERE id = ?`, [...set.map(([, v]) => v), id]);
}
const touch = (id: string) => run("UPDATE orders SET updated_at = ? WHERE id = ?", [new Date().toISOString(), id]);

// ── Items ───────────────────────────────────────────────────────────────────

app.openapi(
  createRoute({
    method: "post", path: "/api/orders/{id}/items", summary: "Add an item at the end of an order",
    request: { params: Id, ...body(ItemInput) }, responses: { 201: json(OrderDetail), ...notFound },
  }),
  async (c) => {
    const { id } = c.req.valid("param");
    if (!(await loadOrder(id))) return c.json({ error: "Order not found" }, 404);
    await addItems(id, [c.req.valid("json")]);
    await touch(id);
    await followItems(id, actor(c));
    return c.json((await loadOrder(id))!, 201);
  },
);

app.openapi(
  createRoute({
    method: "patch", path: "/api/orders/{id}/items/{itemId}",
    summary: "Change an item, or record how much of it is made. The order's status follows its items",
    request: { params: ItemId, ...body(ItemInput.partial().extend({ status: StatusSchema.optional(), done_quantity: z.number().min(0).max(1e9).optional() })) },
    responses: { 200: json(OrderDetail), ...notFound },
  }),
  async (c) => {
    const { id, itemId } = c.req.valid("param");
    const { status, done_quantity, ...details } = c.req.valid("json");
    const item = await get<Item>("SELECT * FROM items WHERE id = ? AND order_id = ?", [itemId, id]);
    if (!item) return c.json({ error: "Item not found" }, 404);
    await update("items", itemId, details);
    await touch(id);
    if (status !== undefined || done_quantity !== undefined) {
      await setItemProgress(id, itemId, { status, done_quantity }, actor(c));
    } else if (details.quantity !== undefined && item.done_quantity > 0) {
      // A new quantity can finish the item or reopen it: judge the count again.
      await setItemProgress(id, itemId, { done_quantity: item.done_quantity }, actor(c));
    }
    return c.json((await loadOrder(id))!, 200);
  },
);

app.openapi(
  createRoute({
    method: "delete", path: "/api/orders/{id}/items/{itemId}", summary: "Remove an item from an order",
    request: { params: ItemId }, responses: { 200: json(OrderDetail), ...notFound },
  }),
  async (c) => {
    const { id, itemId } = c.req.valid("param");
    const gone = await run("DELETE FROM items WHERE id = ? AND order_id = ?", [itemId, id]);
    if (!gone.changes) return c.json({ error: "Item not found" }, 404);
    await touch(id);
    await followItems(id, actor(c));
    return c.json((await loadOrder(id))!, 200);
  },
);

// ── The order sheet ─────────────────────────────────────────────────────────

async function sheetFrom(c: Context<Env>): Promise<{ bytes: Uint8Array; type: SheetType } | { error: string; code: string }> {
  const tooBig = { error: `The file is larger than ${MAX_SHEET / 1024 / 1024} MB.`, code: "too_big" };
  if (Number(c.req.header("Content-Length") ?? 0) > MAX_SHEET) return tooBig;
  const bytes = new Uint8Array(await c.req.arrayBuffer());
  if (bytes.length > MAX_SHEET) return tooBig;
  const type = sheetType(bytes);
  return type ? { bytes, type } : { error: "Use a PDF or a picture (JPEG, PNG or WebP).", code: "bad_file" };
}

app.openapi(
  createRoute({
    method: "put", path: "/api/orders/{id}/sheet", summary: "Attach the order sheet, replacing the one it had",
    request: { params: Id, query: z.object({ name: z.string().max(200).optional().openapi({ description: "File name" }) }), ...SHEET_BODY },
    responses: { 200: json(OrderDetail), ...refused, ...notFound },
  }),
  async (c) => {
    const { id } = c.req.valid("param");
    const order = await get<{ sheet_key: string | null }>("SELECT sheet_key FROM orders WHERE id = ?", [id]);
    if (!order) return c.json({ error: "Order not found" }, 404);
    const file = await sheetFrom(c);
    if ("error" in file) return c.json(file, 400);
    const ext = sheetExtension(file.type);
    const key = `sheets/${id}/${crypto.randomUUID()}.${ext}`;
    await putUpload(key, file.bytes, file.type);
    await run("UPDATE orders SET sheet_key = ?, sheet_name = ?, sheet_type = ?, sheet_size = ? WHERE id = ?", [
      key, c.req.valid("query").name || `order.${ext}`, file.type, file.bytes.length, id,
    ]);
    await touch(id);
    if (order.sheet_key) await deleteUpload(order.sheet_key);
    await record(id, actor(c), "sheet", { replaced: Boolean(order.sheet_key) });
    return c.json((await loadOrder(id))!, 200);
  },
);

app.openapi(
  createRoute({
    method: "get", path: "/api/orders/{id}/sheet", summary: "The order sheet itself",
    request: { params: Id }, responses: { 200: { description: "The file" }, ...notFound },
  }),
  async (c) => (await sheetResponse(c.req.valid("param").id)) ?? c.json({ error: "This order has no sheet" }, 404),
);

app.openapi(
  createRoute({
    method: "delete", path: "/api/orders/{id}/sheet", summary: "Remove the order sheet",
    request: { params: Id }, responses: { 200: json(OrderDetail), ...notFound },
  }),
  async (c) => {
    const { id } = c.req.valid("param");
    await removeSheet(id);
    const order = await loadOrder(id);
    return order ? c.json(order, 200) : c.json({ error: "Order not found" }, 404);
  },
);

// ── Settings and the tablet link ────────────────────────────────────────────

app.openapi(
  createRoute({ method: "get", path: "/api/settings", summary: "Company name, language, time zone and reading notes", responses: { 200: json(SettingsSchema) } }),
  async (c) => c.json(publicSettings(await loadSettings()), 200),
);

app.openapi(
  createRoute({
    method: "patch", path: "/api/settings", summary: "Change the settings",
    request: body(SettingsSchema.partial()), responses: { 200: json(SettingsSchema) },
  }),
  async (c) => c.json(publicSettings(await saveSettings(c.req.valid("json"))), 200),
);

const FloorLink = z.object({
  url: z.string().nullable().openapi({ description: "Opens the board on a tablet with no sign-in; null while the link is off" }),
  created_at: z.string().nullable(),
}).openapi("FloorLink");
const floorLink = (c: Context<Env>, s: Settings) => ({
  url: s.floor_token ? `${publicOrigin(c)}/floor/${s.floor_token}` : null, created_at: s.floor_token_at,
});

app.openapi(
  createRoute({ method: "get", path: "/api/floor-link", summary: "The tablet link", responses: { 200: json(FloorLink) } }),
  async (c) => c.json(floorLink(c, await loadSettings()), 200),
);
app.openapi(
  createRoute({
    method: "post", path: "/api/floor-link", responses: { 200: json(FloorLink) },
    summary: "Make a new tablet link. Every tablet on the old one stops working",
  }),
  async (c) => {
    const token = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url");
    return c.json(floorLink(c, await saveSettings({ floor_token: token, floor_token_at: new Date().toISOString() })), 200);
  },
);
app.openapi(
  createRoute({ method: "delete", path: "/api/floor-link", summary: "Switch the tablet link off", responses: { 200: json(FloorLink) } }),
  async (c) => c.json(floorLink(c, await saveSettings({ floor_token: null, floor_token_at: null })), 200),
);

// ── The tablet ──────────────────────────────────────────────────────────────
// Everything here is reachable without signing in, by whoever holds the link.
// It can read orders and record progress, and nothing else.

app.use("/api/floor/:token/*", async (c, next) => {
  const { floor_token } = await loadSettings();
  const digest = (s: string) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  const [given, held] = await Promise.all([digest(c.req.param("token")), digest(floor_token ?? "")]);
  const same = Buffer.from(given).equals(Buffer.from(held));
  if (!floor_token || !same) return c.json({ error: "This link no longer works." }, 401);
  await next();
  c.header("Cache-Control", "no-store");
});

const Token = z.object({ token: z.string() });
const FloorOrder = OrderDetail.omit({ events: true }).openapi("FloorOrder");
const badLink = { 401: json(Err, "The link was replaced or switched off") };
const floorOrder = async (id: string) => {
  const order = await loadOrder(id);
  if (!order) return null;
  const { events: _, ...rest } = order;
  return rest;
};

app.openapi(
  createRoute({
    method: "get", path: "/api/floor/{token}/board", summary: "Tablet: the board",
    request: { params: Token, query: Tz }, responses: { 200: json(Board), ...badLink },
  }),
  async (c) => c.json(await board(c.req.valid("query").tz), 200),
);
app.openapi(
  createRoute({
    method: "get", path: "/api/floor/{token}/orders/{id}", summary: "Tablet: one order",
    request: { params: Token.merge(Id) }, responses: { 200: json(FloorOrder), ...badLink, ...notFound },
  }),
  async (c) => {
    const order = await floorOrder(c.req.valid("param").id);
    return order ? c.json(order, 200) : c.json({ error: "Order not found" }, 404);
  },
);
app.openapi(
  createRoute({
    method: "patch", path: "/api/floor/{token}/orders/{id}", summary: "Tablet: move an order, with a closing note",
    request: {
      params: Token.merge(Id),
      ...body(z.object({ status: StatusSchema.optional(), closing_note: z.string().trim().max(1000).optional() })),
    },
    responses: { 200: json(FloorOrder), ...badLink, ...notFound },
  }),
  async (c) => {
    const { id } = c.req.valid("param");
    await moveOrder(id, c.req.valid("json"), "floor");
    const order = await floorOrder(id);
    return order ? c.json(order, 200) : c.json({ error: "Order not found" }, 404);
  },
);
app.openapi(
  createRoute({
    method: "patch", path: "/api/floor/{token}/orders/{id}/items/{itemId}", summary: "Tablet: record progress on an item",
    request: { params: Token.merge(ItemId), ...body(ItemProgress) },
    responses: { 200: json(FloorOrder), ...badLink, ...notFound },
  }),
  async (c) => {
    const { id, itemId } = c.req.valid("param");
    const found = await setItemProgress(id, itemId, c.req.valid("json"), "floor");
    return found ? c.json((await floorOrder(id))!, 200) : c.json({ error: "Item not found" }, 404);
  },
);
app.openapi(
  createRoute({
    method: "get", path: "/api/floor/{token}/orders/{id}/sheet", summary: "Tablet: the order sheet",
    request: { params: Token.merge(Id) }, responses: { 200: { description: "The file" }, ...badLink, ...notFound },
  }),
  async (c) => (await sheetResponse(c.req.valid("param").id)) ?? c.json({ error: "This order has no sheet" }, 404),
);

// ── Dashboard widgets ───────────────────────────────────────────────────────

const WIDGET_TEXT = {
  en: { todo: "To do", in_progress: "In progress", late: "Late", next: "Due next" },
  it: { todo: "Da fare", in_progress: "In lavorazione", late: "In ritardo", next: "Prossime consegne" },
};

widgets(app, async () => {
  const s = await loadSettings();
  const today = dayIn(zone(s.timezone) ?? "UTC");
  const t = WIDGET_TEXT[s.language];
  const counts = await query<{ status: Status; n: number }>("SELECT status, COUNT(*) AS n FROM orders GROUP BY status");
  const n = (status: Status) => counts.find((r) => r.status === status)?.n ?? 0;
  // Open orders come first in the list, nearest date first.
  const next = (await listOrders({}, today, 5)).filter((o) => o.status !== "done");
  const tile = { icon: "kanban", color: "blue" } as const;
  return [
    { ...tile, key: "todo", kind: "metric", title: t.todo, value: n("todo"), at: "/" },
    { ...tile, key: "in-progress", kind: "metric", title: t.in_progress, value: n("in_progress"), at: "/" },
    { ...tile, key: "late", kind: "metric", title: t.late, value: await countOrders({ late: true }, today), at: "/orders?late=true" },
    {
      ...tile, key: "due-next", kind: "list", title: t.next, at: "/",
      items: next.map((o) => ({
        label: [o.our_number, o.customer].filter(Boolean).join(" ").slice(0, 80),
        ...(o.next_due && { meta: o.next_due }),
        at: `/orders/${o.id}`,
      })),
    },
  ];
});

export default app;
