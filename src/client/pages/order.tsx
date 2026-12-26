import { useEffect, useRef, useState } from "react";
import { Paperclip, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { useChatContext, useHostChanges } from "@clawnify/app/client";
import { ACCEPT, api, ApiError, prepare, useLive, type Item, type OrderDetail, type Status } from "../api";
import { problemText, useApp } from "../app-state";
import { daysBetween, dueText, momentText, parseQuantity, quantity } from "../format";
import { PIECES, useLang } from "../i18n";
import { navigate } from "../router";
import { SheetViewer } from "../sheet";
import { Bone, Button, DateField, Empty, IconButton, InPlace, Problem, SOLID, StatusSwitch, TextField, Toolbar } from "../ui";

/** An item: dot, code, quantity, unit, made, due, remove. The table owns the
 *  columns, each as wide as its longest value; on a narrow page the code is on a
 *  line above the quantities, which wrap when they have to. */
const TABLE = "@[30rem]:grid @[30rem]:grid-cols-[1.5rem_minmax(4rem,1fr)_max-content_max-content_max-content_auto_2rem]";
const ROW = "grid grid-cols-[1.5rem_minmax(0,1fr)_2rem] @[30rem]:col-span-full @[30rem]:grid-cols-subgrid";
/** Amounts and date longer than this together leave no room for the code in a table. */
const TABLE_FITS = 31;

export function OrderPage({ id }: { id: string }) {
  const { lang, t } = useLang();
  const { today, say, ask } = useApp();
  const { data: order, error, reload, put } = useLive<OrderDetail>(`/api/orders/${id}`, 10_000);
  const here = useRef(true); // false once the person has left for another page
  useEffect(() => { here.current = true; return () => { here.current = false; }; }, []);
  const [version, setVersion] = useState(0); // a replaced sheet has the same address
  useHostChanges(() => void reload());
  useChatContext(order ? { label: t("orders"), record: { type: "order", id, label: [order.our_number, order.customer].filter(Boolean).join(" ") } } : null);

  const back = { label: t("board"), to: "/" };
  if (!order) {
    return (
      <>
        <Toolbar title={t("orders")} back={back} />
        {error?.status === 404 ? (
          <Empty title={t("not_found")} action={<Button onClick={() => navigate("/")}>{t("board")}</Button>}>{t("not_found_text")}</Empty>
        ) : error ? (
          <div className="p-4"><Problem onRetry={reload}>{problemText(error, t)}</Problem></div>
        ) : (
          <div className="max-w-2xl space-y-4 p-4" aria-busy="true"><Bone className="h-5 w-1/2" /><Bone className="h-3 w-2/3" /><Bone className="h-40 rounded-md!" /></div>
        )}
      </>
    );
  }

  /** Sends a change and shows the answer; says why when it is refused. */
  const send = async (path: string, init: Parameters<typeof api>[1]) => {
    try {
      put(await api<OrderDetail>(`/api/orders/${id}${path}`, init));
    } catch (e) {
      say(problemText(e as ApiError, t));
      throw e;
    }
  };
  const patch = (change: object) => send("", { method: "PATCH", json: change });
  const patchItem = (item: Item, change: object) => send(`/items/${item.id}`, { method: "PATCH", json: change });
  const quietly = (p: Promise<unknown>) => void p.catch(() => {});

  const attach = async (chosen: File | undefined) => {
    if (!chosen) return;
    const file = await prepare(chosen);
    if (file.type !== "application/pdf" && !file.type.startsWith("image/")) return say(t("bad_file"));
    await send(`/sheet?name=${encodeURIComponent(file.name.slice(-200))}`, { method: "PUT", file }).then(() => setVersion((v) => v + 1), () => {});
  };
  const remove = () => ask({
    title: t("delete_order", { name: order.customer }), text: t("delete_order_text"), action: t("delete"),
    run: async () => {
      try {
        await api(`/api/orders/${id}`, { method: "DELETE" });
        if (here.current) navigate("/", { replace: true });
      } catch (e) { say(problemText(e as ApiError, t)); }
    },
  });

  const longest = (texts: string[]) => Math.max(0, ...texts.map((x) => x.length));
  const long = longest(order.items.map((i) => { const due = i.due_date ?? order.due_date; return due ? dueText(due, today, lang, t) : t("no_date"); })) + longest(order.items.map((i) => quantity(i.quantity, lang))) + longest(order.items.map((i) => i.unit)) + longest(order.items.map((i) => quantity(i.done_quantity, lang)));

  // Done fills in every count, so it asks when that would overwrite one.
  const move = (status: Status) => {
    if (status !== "done" || order.items.every((i) => i.status === "done")) return quietly(patch({ status }));
    ask({ title: t("done_q"), text: t("done_q_text"), action: t("mark_all_done"), calm: true, run: () => quietly(patch({ status })) });
  };

  const open = order.status !== "done";
  return (
    <div className="@container flex h-full flex-col">
      <Toolbar title={order.our_number || order.customer} back={back}>
        <IconButton label={t("delete")} onClick={remove}><Trash2 /></IconButton>
      </Toolbar>
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] @max-3xl:overflow-y-auto @3xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-5 p-4 @3xl:overflow-y-auto">
          {error && <Problem onRetry={reload}>{problemText(error, t)}</Problem>}
          <StatusSwitch value={order.status} onChange={move} />
          <dl className="grid grid-cols-[9.5rem_minmax(0,1fr)] gap-y-0.5 text-sm [&>dt]:pt-1.5 [&>dt]:text-muted">
            <dt>{t("customer")}</dt>
            <dd><InPlace required multiline rows={1} label={t("customer")} value={order.customer} onSave={(customer) => patch({ customer })} className="font-medium" /></dd>
            <dt>{t("job")}</dt>
            <dd><InPlace multiline rows={1} label={t("job")} value={order.title} onSave={(title) => patch({ title })} /></dd>
            <dt>{t("our_number")}</dt>
            <dd><InPlace label={t("our_number")} value={order.our_number} onSave={(our_number) => patch({ our_number })} className="tnum" /></dd>
            <dt>{t("customer_number")}</dt>
            <dd><InPlace label={t("customer_number")} value={order.customer_number} onSave={(customer_number) => patch({ customer_number })} className="tnum" /></dd>
            <dt>{t("due")}</dt>
            <dd><DateField quiet label={t("due")} value={order.due_date} today={today} late={open && !!order.due_date && daysBetween(today, order.due_date) < 0} onChange={(due_date) => quietly(patch({ due_date }))} /></dd>
            <dt>{t("notes")}</dt>
            <dd><InPlace multiline label={t("notes")} value={order.notes} onSave={(notes) => patch({ notes })} /></dd>
          </dl>

          {order.closing_note && (
            <div className="rounded-md bg-sunken px-3 py-2.5 text-sm">
              <h2 className="font-medium">{t("closing_note")}</h2>
              <p className="mt-0.5 whitespace-pre-wrap">{order.closing_note}</p>
            </div>
          )}

          <section>
            <h2 className="mb-1.5 text-sm font-semibold">{t("items")} <span className="tnum font-normal text-muted">{order.item_count ? `${order.items_done}/${order.item_count}` : ""}</span></h2>
            {/* One line per item where there is room; on a narrow page the code gets
                a line of its own, so that no code or quantity is ever cut. */}
            <div className={`@container text-[0.8125rem] ${long > TABLE_FITS ? "max-w-[29.9rem]" : ""}`}>
              <div role="list" className={TABLE}>
              <div aria-hidden className={`${ROW} h-8 items-center border-b border-rule font-medium text-muted @max-[30rem]:hidden [&>*]:px-2`}>
                <span /><span>{t("code")}</span><span className="text-right">{t("quantity")}</span><span>{t("unit")}</span><span className="text-right">{t("made")}</span><span>{t("due")}</span>
              </div>
                {order.items.map((i) => {
                  const due = i.due_date ?? order.due_date;
                  return (
                    <div role="listitem" key={i.id} className={`${ROW} items-start border-b border-rule py-0.5`}>
                      <span className="pt-2.5"><StatusDot status={i.status} /></span>
                      <InPlace required multiline rows={1} label={t("code")} value={i.code} onSave={(code) => patchItem(i, { code })} className="font-medium wrap-anywhere" />
                      <IconButton label={t("remove_item")} className="mt-0.5 max-md:mt-0 @[30rem]:order-1" onClick={() => ask({
                        title: t("delete_item", { name: i.code }), text: t("delete_item_text"), action: t("remove"),
                        run: () => send(`/items/${i.id}`, { method: "DELETE" }).catch(() => {}),
                      })}><X /></IconButton>
                      <div className="col-[2/-1] flex flex-wrap items-center @[30rem]:contents">
                        <div className="flex @max-[30rem]:[&>input]:text-left @[30rem]:justify-end"><NumberCell label={t("quantity")} value={i.quantity} least={0.001} onSave={(q) => patchItem(i, { quantity: q })} /></div>
                        <InPlace required fit label={t("unit")} value={i.unit} onSave={(unit) => patchItem(i, { unit })} />
                        <div className="ml-auto flex items-center justify-end">
                          <span aria-hidden className="shrink-0 text-muted @[30rem]:hidden">{t("made")}</span>
                          <NumberCell label={t("made")} value={i.done_quantity} least={0} onSave={(done_quantity) => patchItem(i, { done_quantity })} />
                        </div>
                      </div>
                      <DateField quiet label={t("due")} className="@max-[30rem]:order-1 @max-[30rem]:col-[2/-1]" value={due} today={today} late={i.status !== "done" && !!due && daysBetween(today, due) < 0}
                        onChange={(d) => quietly(patchItem(i, { due_date: d === order.due_date ? null : d }))} />
                      <InPlace multiline rows={1} label={t("description")} placeholder={t("description")} value={i.description} onSave={(description) => patchItem(i, { description })}
                        className="order-2 col-[2/-1] py-1! text-[0.8125rem]! text-muted!" />
                    </div>
                  );
                })}
              </div>
            </div>
            <AddItem onAdd={(json) => send("/items", { method: "POST", json })} />
          </section>

          <section>
            <h2 className="mb-1.5 text-sm font-semibold">{t("history")}</h2>
            <ul className="space-y-1.5 text-[0.8125rem]">
              {order.events.map((e) => (
                <li key={e.id} className="flex gap-3">
                  <time className="tnum w-24 shrink-0 text-muted" dateTime={e.at}>{momentText(e.at, lang)}</time>
                  <span className="min-w-0"><span className="font-medium">{WHO[e.actor] ? t(WHO[e.actor]) : e.actor}</span> {eventText(e, lang, t)}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <section aria-label={t("sheet")} className="flex min-w-0 flex-col border-border @max-3xl:h-[80dvh] @max-3xl:border-t @3xl:min-h-0 @3xl:border-l">
          {order.sheet ? (
            <>
              <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-border px-4">
                <span className="truncate text-[0.8125rem] text-muted">{order.sheet.name}</span>
                <span className="flex">
                  <FilePick label={t("replace_sheet")} onFile={attach} icon />
                  <IconButton label={t("remove_sheet")} onClick={() => ask({
                    title: `${t("remove_sheet")}?`, text: order.sheet!.name, action: t("remove"), run: () => send("/sheet", { method: "DELETE" }).catch(() => {}),
                  })}><X /></IconButton>
                </span>
              </div>
              <div className="min-h-0 flex-1"><SheetViewer key={version} source={`/api/orders/${id}/sheet`} /></div>
            </>
          ) : (
            <Empty title={t("no_sheet")} action={<FilePick label={t("attach_sheet")} onFile={attach} />} />
          )}
        </section>
      </div>
    </div>
  );
}

const WHO: Record<string, "floor" | "agent" | "office"> = { floor: "floor", agent: "agent", office: "office" };

function eventText(e: OrderDetail["events"][number], lang: "en" | "it", t: ReturnType<typeof useLang>["t"]): string {
  const d = e.detail;
  if (e.kind === "status") return t("ev_status", { to: t(d.to as Status).toLowerCase() });
  if (e.kind === "item") return t("ev_item", { code: d.code, done: quantity(d.done_quantity, lang), quantity: quantity(d.quantity, lang), unit: d.unit });
  if (e.kind === "note") return t("ev_note", { text: d.text });
  return t(e.kind === "sheet" ? "ev_sheet" : "ev_created");
}

function StatusDot({ status }: { status: Status }) {
  const { t } = useLang();
  return <span role="img" aria-label={t(status)} className={`block size-2.5 rounded-full ${SOLID[status]}`} />;
}

function NumberCell({ value, least, label, onSave }: { value: number; least: number; label: string; onSave: (n: number) => Promise<void> }) {
  const { lang, t } = useLang();
  const { say } = useApp();
  return (
    <InPlace num required fit label={label} value={quantity(value, lang)} onSave={(text) => {
      const n = parseQuantity(text, lang);
      if (n !== null && n >= least) return onSave(n);
      say(t("bad_quantity"));
      return Promise.reject(new Error("not a quantity"));
    }} />
  );
}

function AddItem({ onAdd }: { onAdd: (item: object) => Promise<void> }) {
  const { lang, t } = useLang();
  const [adding, setAdding] = useState(false);
  const [code, setCode] = useState("");
  const [amount, setAmount] = useState("");
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  if (!adding) return <Button variant="ghost" className="mt-2 -ml-2.5" onClick={() => setAdding(true)}><Plus />{t("add_item")}</Button>;
  const n = parseQuantity(amount, lang);
  const close = () => { setAdding(false); setCode(""); setAmount(""); setTried(false); };
  const missing = tried && (!code.trim() || !n);
  return (
    <form
      className="mt-2 flex flex-wrap items-center gap-1.5"
      onKeyDown={(e) => e.key === "Escape" && !saving && close()}
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (saving || !code.trim() || !n) return;
        setSaving(true); // or a second press adds it twice
        void onAdd({ code, quantity: n, unit: PIECES[lang] }).then(close, () => {}).finally(() => setSaving(false));
      }}
    >
      <TextField autoFocus aria-label={t("code")} placeholder={t("code")} value={code} onChange={setCode} missing={tried && !code.trim()} className="w-auto! min-w-0 flex-1" />
      <TextField num aria-label={t("quantity")} placeholder={t("quantity")} value={amount} onChange={setAmount} missing={tried && !n} className="w-24!" />
      <Button type="submit" disabled={saving}>{t(saving ? "saving" : "save")}</Button>
      <IconButton label={t("cancel")} disabled={saving} onClick={close}><X /></IconButton>
      {missing && <p role="alert" className="w-full text-[0.8125rem] text-danger">{t("need_items")}</p>}
    </form>
  );
}

function FilePick({ label, onFile, icon }: { label: string; onFile: (f: File | undefined) => void; icon?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const open = () => input.current?.click();
  return (
    <>
      {icon ? <IconButton label={label} onClick={open}><RefreshCw /></IconButton> : <Button onClick={open}><Paperclip />{label}</Button>}
      <input ref={input} type="file" accept={ACCEPT} hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
    </>
  );
}
