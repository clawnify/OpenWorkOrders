import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import * as Tooltip from "@radix-ui/react-tooltip";
import { ArrowLeft, Check, Delete, WifiOff } from "lucide-react";
import { api, ApiError, deviceZone, useLive, type Board, type Item, type Order, type OrderDetail, type Status } from "../api";
import { daysBetween, parseQuantity, quantity, timeText } from "../format";
import { LangContext, translate, useLang, type Key, type Lang } from "../i18n";
import { SheetViewer } from "../sheet";
import { Bone, Due, Progress, SOLID, STATUS_ORDER, TINT, useNotice } from "../ui";

// The board as people on the shop floor use it: read from a distance, tapped
// with gloves on, on a tablet nobody signs in to. Controls are at least 56px.

type FloorOrder = Omit<OrderDetail, "events">;
/** How long a save may take before the tablet says it did not work: on a bad
 *  line it would otherwise wait for good, with every button off. */
const SAVE_LIMIT = 10_000;
const EMPTY: Record<Status, Key> = { todo: "empty_todo", in_progress: "empty_in_progress", done: "empty_done" };

export function Floor({ token }: { token: string }) {
  const root = `/api/floor/${token}`;
  const board = useLive<Board>(`${root}/board?tz=${encodeURIComponent(deviceZone())}`, 8_000);
  const [opened, setOpened] = useState<string | null>(null);
  const [tab, setTab] = useState<Status>("todo");
  const [notice, say] = useNotice(true);
  const lang: Lang = board.data?.language ?? (navigator.language.startsWith("it") ? "it" : "en");
  const t = useMemo(() => translate(lang), [lang]);
  useEffect(() => { document.documentElement.lang = lang; document.title = t("app_name"); }, [lang, t]);

  // The tablet's own back button closes an order instead of leaving the board.
  const leaving = useRef(false);
  useEffect(() => {
    const back = () => {
      leaving.current = false;
      setOpened((window.history.state as { order?: string } | null)?.order ?? null);
    };
    back();
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);
  const open = (id: string) => { window.history.pushState({ order: id }, ""); setOpened(id); };
  const close = () => {
    if (leaving.current) return; // a double tap would go back past the board
    leaving.current = true;
    window.history.back();
    void board.reload();
  };

  let screen: ReactNode;
  if (board.error?.status === 401) {
    screen = (
      <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
        <h1 className="text-[1.375rem] font-semibold">{t("link_dead")}</h1>
        <p className="text-lg text-muted">{t("link_dead_text")}</p>
      </div>
    );
  } else if (opened) {
    screen = <OrderScreen key={opened} root={root} id={opened} card={cardOf(board.data, opened)} today={board.data?.today} onBack={close} onChange={() => void board.reload()} say={say} />;
  } else {
    screen = <BoardScreen data={board.data} tab={tab} onTab={setTab} onOpen={open} />;
  }
  return (
    <LangContext.Provider value={lang}>
      <Tooltip.Provider>
        <div className="flex h-dvh touch-manipulation flex-col overflow-hidden bg-background text-foreground select-none">
          {board.error && board.error.status !== 401 && (
            <p role="status" className="flex shrink-0 items-center justify-center gap-2 bg-warning-tint px-4 py-2 text-base font-medium text-warning">
              <WifiOff className="size-5" aria-hidden />
              {board.at ? t("offline", { time: timeText(board.at, lang) }) : t("reconnecting")}
            </p>
          )}
          <div className="min-h-0 flex-1">{screen}</div>
        </div>
        {notice}
      </Tooltip.Provider>
    </LangContext.Provider>
  );
}

/** What the board already says about an order, to show while it opens. */
const cardOf = (board: Board | undefined, id: string) =>
  board && STATUS_ORDER.flatMap((s) => board.columns[s].orders).find((o) => o.id === id);

// ── The board ───────────────────────────────────────────────────────────────

function BoardScreen({ data, tab, onTab, onOpen }: { data?: Board; tab: Status; onTab: (s: Status) => void; onOpen: (id: string) => void }) {
  const { t } = useLang();
  const name = (s: Status) => t(s === "done" ? "done_today" : s);
  return (
    <div className="flex h-full flex-col">
      {/* Upright or on a phone there is room for one column: choose it here. */}
      <div role="tablist" className="grid shrink-0 grid-cols-3 gap-2 p-3 pb-0 lg:hidden">
        {STATUS_ORDER.map((s) => (
          <button key={s} type="button" role="tab" aria-selected={s === tab} onClick={() => onTab(s)}
            className={`flex min-h-16 flex-col items-center justify-center rounded-md px-1 text-base leading-tight font-semibold focus-visible:outline-2 focus-visible:outline-ring ${s === tab ? `${SOLID[s]} text-white` : TINT[s]}`}>
            <span className="tnum text-[1.375rem]">{data?.columns[s].total ?? " "}</span>
            {name(s)}
          </button>
        ))}
      </div>
      <div className="grid min-h-0 flex-1 gap-3 p-3 lg:grid-cols-3">
        {STATUS_ORDER.map((s) => (
          <section key={s} aria-label={name(s)} className={`min-h-0 min-w-0 flex-col ${s === tab ? "flex" : "hidden"} lg:flex`}>
            <h2 className={`mb-3 hidden h-14 shrink-0 items-center justify-between rounded-md px-4 text-xl font-semibold text-white lg:flex ${SOLID[s]}`}>
              {name(s)}
              <span className="tnum">{data?.columns[s].total}</span>
            </h2>
            <div className="-mx-1 min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-1 pb-3">
              {!data && [0, 1, 2].map((i) => <div key={i} className="space-y-3 rounded-md p-4 shadow-edge" aria-hidden><Bone className="h-5 w-2/3" /><Bone className="h-4 w-1/2" /></div>)}
              {data?.columns[s].orders.map((o) => <FloorCard key={o.id} order={o} today={data.today} onOpen={() => onOpen(o.id)} />)}
              {data?.columns[s].total === 0 && <p className="py-12 text-center text-lg text-muted">{t(EMPTY[s])}</p>}
              {data && data.columns[s].total > data.columns[s].orders.length && (
                <p className="text-center text-base text-muted">{t("showing", { n: data.columns[s].orders.length, total: data.columns[s].total })}</p>
              )}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

function FloorCard({ order: o, today, onOpen }: { order: Order; today: string; onOpen: () => void }) {
  const { lang, t } = useLang();
  const more = o.item_count - o.first_items.length;
  return (
    <button type="button" onClick={onOpen} className="block w-full rounded-md bg-surface p-4 text-left shadow-edge active:bg-sunken focus-visible:outline-2 focus-visible:outline-ring">
      <span className="block text-xl leading-snug font-semibold break-words">{o.customer}</span>
      <span className="mt-0.5 flex items-baseline justify-between gap-3 text-base">
        <span className="line-clamp-2 min-w-0 break-words text-muted">{[o.our_number, o.title].filter(Boolean).join(" · ")}</span>
        {o.status !== "done" && <Due day={o.next_due} today={today} open />}
      </span>
      {o.first_items.map((i, n) => (
        <span key={n} className={`mt-1 flex justify-between gap-3 text-lg leading-snug ${i.status === "done" && o.status !== "done" ? "text-muted line-through" : ""}`}>
          <span className="min-w-0 truncate font-medium">{i.code}</span>
          <span className="tnum shrink-0">{quantity(i.quantity, lang)} {i.unit}</span>
        </span>
      ))}
      {more > 0 && <span className="mt-1 block text-base text-muted">{t(more === 1 ? "one_more" : "more", { n: more })}</span>}
      {o.status === "in_progress" && o.progress !== null && <Progress value={o.progress} status={o.status} className="mt-3 h-2" />}
    </button>
  );
}

// ── One order ───────────────────────────────────────────────────────────────

function OrderScreen({ root, id, card, today, onBack, onChange, say }: {
  root: string; id: string; card?: Order; today?: string; onBack: () => void; onChange: () => void; say: (s: string) => void;
}) {
  const { t } = useLang();
  const { data: order, error, put, reload } = useLive<FloorOrder>(`${root}/orders/${id}`, 8_000);
  const [counting, setCounting] = useState<Item | null>(null);
  /** "ask" before Done is saved, "after" when the last item finished the order. */
  const [finishing, setFinishing] = useState<"ask" | "after" | null>(null);
  const [view, setView] = useState<"items" | "sheet">("items");
  /** What is being saved: the item's id, the new status, or "box". */
  const [saving, setSaving] = useState<string | null>(null);
  const busy = saving !== null;

  // The tablet's back button can close the order at any moment: a save that ends
  // later must not go back once more, and a typed note must not be lost.
  const here = useRef(true);
  const unsaved = useRef<string | null>(null);
  const name = [(order ?? card)?.customer, (order ?? card)?.our_number].filter(Boolean).join(" ");
  const keepNote = () => {
    if (unsaved.current === null) return;
    api(`${root}/orders/${id}`, { method: "PATCH", json: { closing_note: unsaved.current }, limit: SAVE_LIMIT }).then(onChange, () => say(t("maybe_not_saved", { name })));
    unsaved.current = null;
  };
  const onLeave = useRef(keepNote);
  onLeave.current = keepNote;
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
      onLeave.current();
    };
  }, []);

  /** Saves a change; answers with what went wrong, or null. */
  const save = async (what: string, path: string, change: object): Promise<string | null> => {
    setSaving(what);
    try {
      const next = await api<FloorOrder>(`${root}/orders/${id}${path}`, { method: "PATCH", json: change, limit: SAVE_LIMIT });
      if (path && next.status === "done" && order?.status !== "done") setFinishing("after");
      put(next);
      onChange();
      return null;
    } catch (e) {
      const why = (e as ApiError).status === 0 ? t("not_saved") : t("went_wrong");
      if (!here.current) say(t("maybe_not_saved", { name }));
      void reload(); // without an answer it may have been saved all the same
      return why;
    } finally {
      setSaving(null);
    }
  };
  const send = (what: string, path: string, change: object) => void save(what, path, change).then((why) => why && here.current && say(why));

  const head = order ?? card;
  const under = [head?.our_number, head?.title].filter(Boolean).join(" · ");
  const gone = !order && error?.status === 404;
  const day = today ?? new Date().toISOString().slice(0, 10);
  const both = order?.sheet && order.items.length > 0;
  const showing = order && !both ? (order.sheet ? "sheet" : "items") : view;
  return (
    <div className="flex h-full flex-col">
      <header className="flex shrink-0 items-center gap-3 border-b border-border p-3">
        <button type="button" onClick={onBack} aria-label={t("back")} className="flex size-14 shrink-0 items-center justify-center rounded-md bg-surface shadow-raised active:bg-sunken focus-visible:outline-2 focus-visible:outline-ring">
          <ArrowLeft className="size-7" />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[1.375rem] leading-tight font-semibold">{gone ? t("not_found") : head?.customer ?? " "}</h1>
          <p className="flex gap-3 text-base text-muted">
            {!gone && under && <span className="truncate">{under}</span>}
            {!gone && head && head.status !== "done" && <Due day={head.next_due} today={day} open />}
          </p>
        </div>
      </header>

      {both && (
        <div role="tablist" className="grid shrink-0 grid-cols-2 gap-2 p-3 pb-0 lg:hidden">
          {(["items", "sheet"] as const).map((v) => (
            <button key={v} type="button" role="tab" aria-selected={v === view} onClick={() => setView(v)}
              className={`min-h-14 rounded-md text-lg font-semibold focus-visible:outline-2 focus-visible:outline-ring ${v === view ? "bg-primary text-primary-foreground" : "bg-sunken text-muted"}`}>
              {t(v)}
            </button>
          ))}
        </div>
      )}

      <div className={`min-h-0 flex-1 ${both ? "lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]" : ""}`}>
        <div className={`h-full overflow-y-auto overscroll-contain p-3 ${showing === "items" ? "" : "hidden"} ${both ? "lg:block" : ""}`}>
          {!order && !error && <div className="space-y-3" aria-busy="true"><Bone className="h-20 rounded-md!" /><Bone className="h-20 rounded-md!" /></div>}
          {!order && error && (
            <p role="status" className="px-6 py-16 text-center text-lg text-muted">{t(gone ? "not_found_text" : error.status === 0 ? "order_offline" : "went_wrong")}</p>
          )}
          {order?.notes && <p className="mb-3 rounded-md bg-info-tint p-4 text-lg font-medium whitespace-pre-wrap text-info">{order.notes}</p>}
          {order?.closing_note && <p className="mb-3 rounded-md bg-sunken p-4 text-lg whitespace-pre-wrap">{order.closing_note}</p>}
          {order && !order.items.length && <p className="py-8 text-center text-lg text-muted">{t("no_items")}</p>}
          <ul className="space-y-3">
            {order?.items.map((i) => (
              <ItemRow key={i.id} item={i} orderDue={order.due_date} today={day} disabled={busy} saving={saving === i.id}
                onCount={() => setCounting(i)} onToggle={() => send(i.id, `/items/${i.id}`, { status: i.status === "done" ? "todo" : "done" })} />
            ))}
          </ul>
        </div>
        {order?.sheet && (
          <div className={`h-full min-h-0 border-border ${showing === "sheet" ? "" : "hidden"} ${both ? "max-lg:pt-3 lg:block lg:border-l" : ""}`}>
            <SheetViewer big source={`${root}/orders/${id}/sheet`} />
          </div>
        )}
      </div>

      {order && (
        <div role="radiogroup" aria-label={t("status")} className="grid shrink-0 grid-cols-3 gap-3 border-t border-border p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {STATUS_ORDER.map((s) => (
            <button key={s} type="button" role="radio" aria-checked={s === order.status} disabled={busy} onClick={() => s !== order.status && (s === "done" ? setFinishing("ask") : send(s, "", { status: s }))}
              className={`min-h-16 rounded-md px-1 text-base leading-tight sm:text-xl font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${s === order.status ? `${SOLID[s]} text-white` : `${TINT[s]} active:opacity-70 ${saving === s ? WAIT : ""}`}`}>
              {t(s)}
            </button>
          ))}
        </div>
      )}

      {counting && <Pad item={counting} busy={busy} onClose={() => setCounting(null)} onSave={async (n) => {
        const why = await save("box", `/items/${counting.id}`, { done_quantity: n });
        if (!why) setCounting(null);
        return why;
      }} />}
      {finishing && order && (
        <FinishPrompt busy={busy} note={order.closing_note} asking={finishing === "ask"} open={order.items.some((i) => i.status !== "done")}
          onType={(text) => { unsaved.current = finishing === "after" && text !== order.closing_note ? text : null; }}
          onClose={() => {
            unsaved.current = null;
            setFinishing(null);
            if (finishing === "after") onBack();
          }}
          onFinish={async (text) => {
            const typed = unsaved.current;
            unsaved.current = null; // on its way now
            const why = finishing === "after" && text === order.closing_note ? null : await save("box", "", { status: "done", closing_note: text });
            if (why) unsaved.current = here.current ? typed : null;
            else if (here.current) onBack();
            return why;
          }} />
      )}
    </div>
  );
}

function ItemRow({ item: i, orderDue, today, disabled, saving, onCount, onToggle }: {
  item: Item; orderDue: string | null; today: string; disabled: boolean; saving: boolean; onCount: () => void; onToggle: () => void;
}) {
  const { lang, t } = useLang();
  const done = i.status === "done";
  const own = i.due_date && i.due_date !== orderDue;
  return (
    <li className="flex items-stretch gap-3 rounded-md bg-surface p-3 shadow-edge">
      <button type="button" onClick={onCount} disabled={disabled} className="min-w-0 flex-1 rounded-sm text-left focus-visible:outline-2 focus-visible:outline-ring">
        <span className={`block text-xl leading-snug font-semibold break-words ${done ? "text-muted" : ""}`}>{i.code}</span>
        {i.description && <span className="block text-base leading-snug text-muted">{i.description}</span>}
        <span className="mt-1 flex flex-wrap items-baseline gap-x-3">
          <span className="tnum text-xl font-medium">
            {i.done_quantity > 0 && <>{quantity(i.done_quantity, lang)} / </>}{quantity(i.quantity, lang)} <span className="text-base font-normal text-muted">{i.unit}</span>
          </span>
          {own && !done && <span className="text-base"><Due day={i.due_date} today={today} open={daysBetween(today, i.due_date!) < 0} /></span>}
        </span>
        {i.status === "in_progress" && <Progress value={Math.min(1, i.done_quantity / i.quantity)} status="in_progress" className="mt-2 h-2" />}
      </button>
      <button type="button" onClick={onToggle} disabled={disabled} aria-pressed={done} aria-label={t(done ? "mark_open" : "mark_done")}
        className={`flex size-16 shrink-0 items-center justify-center self-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${done ? "bg-success-solid text-white" : saving ? "bg-success-tint text-success" : "bg-surface text-faint shadow-raised active:bg-sunken"} ${saving ? WAIT : ""}`}>
        <Check className="size-8" strokeWidth={3} />
      </button>
    </li>
  );
}

const SHEET = "fixed top-1/2 left-1/2 z-50 max-h-[96dvh] w-[min(26rem,calc(100vw-1.5rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-lg bg-surface p-5 shadow-float focus:outline-none";
const BIG = "flex min-h-16 items-center justify-center rounded-md text-xl font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** On what was tapped, until it is saved. */
const WAIT = "animate-pulse motion-reduce:animate-none motion-reduce:opacity-60";
const WHY = "my-3 rounded-md bg-danger-tint px-4 py-3 text-lg font-medium text-danger";

/** A number pad with keys for gloves: how many of an item are made so far. */
function Pad({ item, busy, onClose, onSave }: { item: Item; busy: boolean; onClose: () => void; onSave: (n: number) => Promise<string | null> }) {
  const { lang, t } = useLang();
  const [text, setText] = useState("");
  const [why, setWhy] = useState<string | null>(null);
  const keep = (n: number) => void onSave(n).then(setWhy);
  const decimal = lang === "it" ? "," : ".";
  const shown = text || quantity(item.done_quantity, lang);
  const n = text ? parseQuantity(text, lang) : item.done_quantity;
  const press = (k: string) => setText((s) => (k === decimal && (s.includes(decimal) || !s) ? s || `0${decimal}` : (s + k).slice(0, 9)));
  return (
    <Dialog.Root open onOpenChange={(o) => !o && !busy && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/40" />
        <Dialog.Content className={`${SHEET} low:grid low:w-[min(44rem,calc(100vw-1.5rem))] low:grid-cols-2 low:grid-rows-[1fr_auto] low:gap-x-4`}>
          <div>
            <Dialog.Title className="text-xl font-semibold break-words">{item.code}</Dialog.Title>
            <Dialog.Description className="text-base text-muted">{t("pieces_made")}</Dialog.Description>
            <p className="tnum my-3 rounded-md bg-sunken px-4 py-2 text-right text-[2rem] leading-tight font-semibold shadow-edge" aria-live="polite">
              <span className={text ? "" : "text-faint"}>{shown}</span> <span className="text-xl font-normal text-muted">/ {quantity(item.quantity, lang)} {item.unit}</span>
            </p>
            {why && <p role="alert" className={WHY}>{why}</p>}
          </div>
          <div className="grid grid-cols-3 gap-2 low:col-start-2 low:row-span-2 low:row-start-1">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9", decimal, "0"].map((k) => (
              <button key={k} type="button" disabled={busy} onClick={() => press(k)} className={`${BIG} bg-surface shadow-raised active:bg-sunken disabled:opacity-50`}>{k}</button>
            ))}
            <button type="button" aria-label={t("erase")} disabled={busy} onClick={() => setText((s) => s.slice(0, -1))} className={`${BIG} bg-surface shadow-raised active:bg-sunken disabled:opacity-50`}><Delete className="size-7" /></button>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 low:mt-0">
            <button type="button" disabled={busy} onClick={() => keep(item.quantity)} className={`${BIG} bg-success-tint text-success disabled:opacity-50`}>{t("all_made", { n: quantity(item.quantity, lang) })}</button>
            <button type="button" disabled={busy || n === null} onClick={() => n !== null && keep(n)} className={`${BIG} bg-primary text-primary-foreground disabled:opacity-50`}>{t(busy ? "saving" : "save")}</button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Finishes an order, with a note for the office if there is something to say.
 *  Asked before Done is saved: one wrong tap would fill in every count. */
function FinishPrompt({ note, busy, asking, open, onType, onClose, onFinish }: {
  note: string; busy: boolean; asking: boolean; open: boolean; onType: (note: string) => void; onClose: () => void; onFinish: (note: string) => Promise<string | null>;
}) {
  const { t } = useLang();
  const [text, setText] = useState(note);
  const [why, setWhy] = useState<string | null>(null);
  const finish = () => void onFinish(text.trim()).then(setWhy);
  const leave = asking || why; // already done: without a line the note is all that can be given up
  return (
    <Dialog.Root open onOpenChange={(o) => !o && !busy && (asking ? onClose() : finish())}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/40" />
        {/* The keyboard would cover half the screen: it opens when the box is tapped.
            A tap beside the box does nothing, or a typed note would be lost. */}
        <Dialog.Content className={`${SHEET} low:grid low:w-[min(44rem,calc(100vw-1.5rem))] low:grid-cols-2 low:gap-x-4`} onOpenAutoFocus={(e) => e.preventDefault()} onInteractOutside={(e) => e.preventDefault()}>
          <div>
            <Dialog.Title className="flex items-center gap-2 text-[1.375rem] font-semibold">
              {!asking && <span className="flex size-9 items-center justify-center rounded-full bg-success-solid text-white" aria-hidden><Check className="size-6" strokeWidth={3} /></span>}
              {t(asking ? "finish_q" : "order_done")}
            </Dialog.Title>
            <Dialog.Description className="mt-2 text-lg text-muted">{asking && open ? `${t("finish_open")} ` : ""}{t("order_done_text")}</Dialog.Description>
          </div>
          <textarea rows={3} maxLength={1000} value={text} readOnly={busy} onChange={(e) => { setText(e.target.value); onType(e.target.value.trim()); }} placeholder={t("note_placeholder")} aria-label={t("order_done_text")}
            className="mt-3 block w-full rounded-md bg-surface p-3 text-lg low:mt-0 shadow-edge select-text placeholder:text-faint focus-visible:outline-2 focus-visible:outline-ring" />
          {why && <p role="alert" className={WHY}>{why}</p>}
          <div className={`mt-3 grid gap-2 low:col-start-2 ${leave ? "grid-cols-2" : ""}`}>
            {leave && <button type="button" disabled={busy} onClick={onClose} className={`${BIG} bg-surface shadow-raised active:bg-sunken disabled:opacity-50`}>{t(asking ? "keep_open" : "no_note")}</button>}
            <button type="button" disabled={busy} onClick={finish} className={`${BIG} bg-primary text-primary-foreground disabled:opacity-50`}>{t(busy ? "saving" : "finish")}</button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
