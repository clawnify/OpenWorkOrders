import { z } from "@clawnify/app";
import { get, query, run } from "./db";
import { isDay } from "./time";
import { deleteUpload, getUpload } from "./uploads";

export const STATUSES = ["todo", "in_progress", "done"] as const;
export type Status = (typeof STATUSES)[number];

export const Day = z.string().refine(isDay, "Use a real date, YYYY-MM-DD");
export const StatusSchema = z.enum(STATUSES).openapi({
  description: "todo (red, not started), in_progress (orange), done (green)",
});

// ── Shapes ──────────────────────────────────────────────────────────────────

// Defaults belong to new records only. In an edit, a field left out must stay
// as it is, and some zod versions fill a default in even through .partial().
const ItemFields = z.object({
  code: z.string().trim().min(1).max(100),
  description: z.string().trim().max(300),
  quantity: z.number().positive().max(1e9),
  unit: z.string().trim().min(1).max(12),
  due_date: Day.nullable().openapi({ description: "Only when it differs from the order's" }),
});

export const ItemInput = ItemFields.extend({
  description: ItemFields.shape.description.default(""),
  unit: ItemFields.shape.unit.default("pcs"),
  due_date: ItemFields.shape.due_date.default(null),
});

export const Item = ItemFields.extend({
  id: z.string(),
  done_quantity: z.number(),
  status: StatusSchema,
}).openapi("Item");
export type Item = z.infer<typeof Item>;

export const ItemEdit = ItemFields.partial().extend({
  status: StatusSchema.optional(),
  done_quantity: z.number().min(0).max(1e9).optional(),
});

const OrderFields = z.object({
  customer: z.string().trim().min(1).max(200),
  title: z.string().trim().max(200).openapi({ description: "Job or project name" }),
  our_number: z.string().trim().max(60).openapi({
    description: "The company's own number for the order, as its ERP printed it. Unique when present",
  }),
  customer_number: z.string().trim().max(60).openapi({ description: "The customer's purchase order number" }),
  due_date: Day.nullable(),
  notes: z.string().trim().max(2000).openapi({ description: "Instructions the shop floor sees" }),
});

export const OrderInput = OrderFields.extend({
  title: OrderFields.shape.title.default(""),
  our_number: OrderFields.shape.our_number.default(""),
  customer_number: OrderFields.shape.customer_number.default(""),
  due_date: OrderFields.shape.due_date.default(null),
  notes: OrderFields.shape.notes.default(""),
});

export const OrderEdit = OrderFields.partial().extend({
  status: StatusSchema.optional(),
  closing_note: z.string().trim().max(1000).optional(),
});

export const Order = OrderFields.extend({
  id: z.string(),
  status: StatusSchema,
  closing_note: z.string().openapi({ description: "What the shop floor wrote when it finished the order" }),
  next_due: z.string().nullable().openapi({ description: "The earliest date still open, its items' own dates included" }),
  item_count: z.number(),
  items_done: z.number(),
  progress: z.number().nullable().openapi({ description: "0 to 1, each item counting the same; null without items" }),
  first_items: z.array(Item.pick({ code: true, quantity: true, unit: true, status: true })).openapi({
    description: "Up to three items, for a card",
  }),
  sheet: z.object({ name: z.string(), type: z.string(), size: z.number() }).nullable(),
  created_at: z.string(),
  updated_at: z.string(),
  started_at: z.string().nullable(),
  completed_at: z.string().nullable(),
}).openapi("Order");
export type Order = z.infer<typeof Order>;

export const Event = z.object({
  id: z.number(),
  at: z.string(),
  actor: z.string().openapi({ description: "A person's name, \"agent\", or \"floor\" for the tablet" }),
  kind: z.enum(["created", "status", "item", "sheet", "note"]),
  detail: z.record(z.any()),
}).openapi("Event");

export const OrderDetail = Order.extend({ items: z.array(Item), events: z.array(Event) }).openapi("OrderDetail");
export type OrderDetail = z.infer<typeof OrderDetail>;

// ── Reading ─────────────────────────────────────────────────────────────────

const NEXT_DUE = `COALESCE((SELECT MIN(COALESCE(i.due_date, o.due_date)) FROM items i
  WHERE i.order_id = o.id AND i.status <> 'done'), o.due_date)`;

const SELECT = `SELECT o.*, ${NEXT_DUE} AS next_due,
  (SELECT COUNT(*) FROM items i WHERE i.order_id = o.id) AS item_count,
  (SELECT COUNT(*) FROM items i WHERE i.order_id = o.id AND i.status = 'done') AS items_done,
  (SELECT AVG(CASE WHEN i.status = 'done' THEN 1.0 ELSE MIN(i.done_quantity / i.quantity, 1.0) END)
     FROM items i WHERE i.order_id = o.id) AS progress,
  (SELECT json_group_array(json_object('code', f.code, 'quantity', f.quantity, 'unit', f.unit, 'status', f.status))
     FROM (SELECT * FROM items i WHERE i.order_id = o.id ORDER BY i.status = 'done', i.position LIMIT 3) f) AS first_items
  FROM orders o`;

type Row = Record<string, unknown>;

function toOrder(r: Row): Order {
  return {
    id: r.id as string,
    customer: r.customer as string,
    title: r.title as string,
    our_number: r.our_number as string,
    customer_number: r.customer_number as string,
    due_date: r.due_date as string | null,
    notes: r.notes as string,
    status: r.status as Status,
    closing_note: r.closing_note as string,
    next_due: r.next_due as string | null,
    item_count: r.item_count as number,
    items_done: r.items_done as number,
    progress: r.progress as number | null,
    first_items: JSON.parse((r.first_items as string) || "[]"),
    sheet: r.sheet_key
      ? { name: r.sheet_name as string, type: r.sheet_type as string, size: r.sheet_size as number }
      : null,
    created_at: r.created_at as string,
    updated_at: r.updated_at as string,
    started_at: r.started_at as string | null,
    completed_at: r.completed_at as string | null,
  };
}

const like = (s: string) => `%${s.replace(/[\\%_]/g, "\\$&")}%`;
const MATCHES = `(o.customer LIKE ? ESCAPE '\\' OR o.title LIKE ? ESCAPE '\\' OR o.our_number LIKE ? ESCAPE '\\'
  OR o.customer_number LIKE ? ESCAPE '\\'
  OR EXISTS (SELECT 1 FROM items i WHERE i.order_id = o.id AND i.code LIKE ? ESCAPE '\\'))`;

export type Filter = { status?: Status; late?: boolean; search?: string; doneSince?: string };

function where(f: Filter, today: string): { sql: string; params: unknown[] } {
  const parts: string[] = [];
  const params: unknown[] = [];
  if (f.status) { parts.push("o.status = ?"); params.push(f.status); }
  if (f.doneSince) { parts.push("o.completed_at >= ?"); params.push(f.doneSince); }
  if (f.late) { parts.push(`o.status <> 'done' AND ${NEXT_DUE} < ?`); params.push(today); }
  if (f.search) { parts.push(MATCHES); params.push(...Array(5).fill(like(f.search))); }
  return { sql: parts.length ? `WHERE ${parts.join(" AND ")}` : "", params };
}

export async function countOrders(f: Filter, today: string): Promise<number> {
  const w = where(f, today);
  return (await get<{ n: number }>(`SELECT COUNT(*) AS n FROM orders o ${w.sql}`, w.params))!.n;
}

/** Open orders by the date they are due, nearest first; finished ones latest first. */
export async function listOrders(f: Filter, today: string, limit: number, offset = 0): Promise<Order[]> {
  const w = where(f, today);
  const rows = await query<Row>(
    `${SELECT} ${w.sql}
     ORDER BY o.status = 'done', CASE WHEN o.status = 'done' THEN NULL ELSE next_due IS NULL END,
       CASE WHEN o.status = 'done' THEN NULL ELSE next_due END, o.completed_at DESC, o.created_at, o.id
     LIMIT ? OFFSET ?`,
    [...w.params, limit, offset],
  );
  return rows.map(toOrder);
}

export async function loadOrder(id: string): Promise<OrderDetail | null> {
  const row = await get<Row>(`${SELECT} WHERE o.id = ?`, [id]);
  if (!row) return null;
  const items = await query<Item>(
    `SELECT id, code, description, quantity, unit, due_date, done_quantity, status
       FROM items WHERE order_id = ? ORDER BY position, rowid`,
    [id],
  );
  const events = await query<{ id: number; at: string; actor: string; kind: string; detail: string }>(
    "SELECT id, at, actor, kind, detail FROM events WHERE order_id = ? ORDER BY id DESC LIMIT 50",
    [id],
  );
  return {
    ...toOrder(row),
    items,
    events: events.map((e) => ({ ...e, detail: JSON.parse(e.detail) })) as OrderDetail["events"],
  };
}

export async function orderIdByNumber(ourNumber: string): Promise<string | null> {
  if (!ourNumber) return null;
  return (await get<{ id: string }>("SELECT id FROM orders WHERE our_number = ?", [ourNumber]))?.id ?? null;
}

// ── Writing ─────────────────────────────────────────────────────────────────

const now = () => new Date().toISOString();

export async function record(orderId: string, actor: string, kind: string, detail: object = {}): Promise<void> {
  await run("INSERT INTO events (order_id, at, actor, kind, detail) VALUES (?, ?, ?, ?, ?)", [
    orderId, now(), actor, kind, JSON.stringify(detail),
  ]);
}

/** Adds items after the ones the order has. */
export async function addItems(orderId: string, items: z.infer<typeof ItemInput>[]): Promise<void> {
  const last = await get<{ n: number }>("SELECT COALESCE(MAX(position), 0) AS n FROM items WHERE order_id = ?", [orderId]);
  const CHUNK = 12; // seven values each, under D1's 100 parameters a statement
  for (let i = 0; i < items.length; i += CHUNK) {
    const chunk = items.slice(i, i + CHUNK);
    await run(
      `INSERT INTO items (order_id, position, code, description, quantity, unit, due_date)
       VALUES ${chunk.map(() => "(?, ?, ?, ?, ?, ?, ?)").join(", ")}`,
      chunk.flatMap((it, n) => [orderId, last!.n + i + n + 1, it.code, it.description, it.quantity, it.unit, it.due_date]),
    );
  }
}

/** Sets the status and the two times that follow from it. Moving an order back
 *  never touches what was counted on its items. */
export async function setStatus(id: string, status: Status, actor: string): Promise<void> {
  const before = await get<{ status: Status }>("SELECT status FROM orders WHERE id = ?", [id]);
  if (!before || before.status === status) return;
  const at = now();
  await run(
    `UPDATE orders SET status = ?, updated_at = ?,
       started_at = CASE WHEN ? = 'todo' THEN NULL ELSE COALESCE(started_at, ?) END,
       completed_at = CASE WHEN ? = 'done' THEN ? ELSE NULL END
     WHERE id = ?`,
    [status, at, status, at, status, at, id],
  );
  if (status === "done") {
    await run(
      "UPDATE items SET status = 'done', before_done = done_quantity, done_quantity = MAX(done_quantity, quantity) WHERE order_id = ? AND status <> 'done'",
      [id],
    );
  }
  await record(id, actor, "status", { from: before.status, to: status });
}

/** After an item changed: every item done finishes the order, any work on one
 *  starts it, and an order that gains an open item is open again. */
export async function followItems(id: string, actor: string): Promise<void> {
  const c = await get<{ total: number; done: number; touched: number; status: Status }>(
    `SELECT COUNT(i.id) AS total, SUM(i.status = 'done') AS done, SUM(i.status <> 'todo') AS touched, o.status
       FROM orders o LEFT JOIN items i ON i.order_id = o.id WHERE o.id = ? GROUP BY o.id`,
    [id],
  );
  if (!c || c.total === 0) return;
  if (c.done === c.total) await setStatus(id, "done", actor);
  else if (c.status === "done" || (c.status === "todo" && c.touched > 0)) await setStatus(id, "in_progress", actor);
}

export const ItemProgress = z
  .object({
    status: StatusSchema.optional().openapi({
      description: "Reopening a finished item puts back the count it had before, and with it in_progress when that is above 0",
    }),
    done_quantity: z.number().min(0).max(1e9).optional().openapi({
      description: "How much is made. The full quantity finishes the item; more than ordered is kept as counted",
    }),
  })
  .refine((v) => v.status !== undefined || v.done_quantity !== undefined, "Send status or done_quantity");

/** Records progress on one item. A count decides the status unless one is sent. */
export async function setItemProgress(
  orderId: string, itemId: string, change: z.infer<typeof ItemProgress>, actor: string,
): Promise<boolean> {
  const item = await get<Item & { before_done: number | null }>("SELECT * FROM items WHERE id = ? AND order_id = ?", [itemId, orderId]);
  if (!item) return false;
  let done = change.done_quantity ?? item.done_quantity;
  let status = change.status ?? (done >= item.quantity ? "done" : done > 0 ? "in_progress" : "todo");
  if (change.done_quantity === undefined) {
    if (status === "done") done = Math.max(done, item.quantity);
    else if (item.status === "done") {
      // Reopened: the full count no longer holds, the one before it does.
      done = item.before_done ?? 0;
      if (done > 0) status = "in_progress";
    } else if (status === "todo") done = 0;
  }
  if (status === item.status && done === item.done_quantity) return true;
  const before = status !== "done" ? null : item.status === "done" ? item.before_done : item.done_quantity;
  await run("UPDATE items SET status = ?, done_quantity = ?, before_done = ? WHERE id = ?", [status, done, before, itemId]);
  await run("UPDATE orders SET updated_at = ? WHERE id = ?", [now(), orderId]);
  await record(orderId, actor, "item", {
    code: item.code, unit: item.unit, quantity: item.quantity, done_quantity: done, from: item.status, to: status,
  });
  await followItems(orderId, actor);
  return true;
}

/** Moves an order and keeps the floor's note about it. */
export async function moveOrder(
  id: string, change: { status?: Status; closing_note?: string }, actor: string,
): Promise<void> {
  if (change.closing_note !== undefined) {
    const before = await get<{ closing_note: string }>("SELECT closing_note FROM orders WHERE id = ?", [id]);
    if (before && before.closing_note !== change.closing_note) {
      await run("UPDATE orders SET closing_note = ?, updated_at = ? WHERE id = ?", [change.closing_note, now(), id]);
      if (change.closing_note) await record(id, actor, "note", { text: change.closing_note });
    }
  }
  if (change.status) await setStatus(id, change.status, actor);
}

export async function removeSheet(id: string): Promise<void> {
  const row = await get<{ sheet_key: string | null }>("SELECT sheet_key FROM orders WHERE id = ?", [id]);
  if (!row?.sheet_key) return;
  await run("UPDATE orders SET sheet_key = NULL, sheet_name = NULL, sheet_type = NULL, sheet_size = NULL, updated_at = ? WHERE id = ?", [now(), id]);
  await deleteUpload(row.sheet_key);
}

/** The sheet as a response, or null when the order has none. */
export async function sheetResponse(id: string): Promise<Response | null> {
  const row = await get<{ sheet_key: string | null; sheet_name: string; sheet_type: string }>(
    "SELECT sheet_key, sheet_name, sheet_type FROM orders WHERE id = ?", [id],
  );
  const data = row?.sheet_key ? await getUpload(row.sheet_key) : null;
  if (!row || !data) return null;
  return new Response(data, {
    headers: {
      "Content-Type": row.sheet_type,
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(row.sheet_name)}`,
      "Cache-Control": "private, no-cache",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
