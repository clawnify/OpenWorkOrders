import { useEffect, useRef, useState } from "react";
import { Camera, FileUp, Plus, X } from "lucide-react";
import { ACCEPT, api, ApiError, prepare, type Draft, type OrderDetail } from "../api";
import { problemText, useApp } from "../app-state";
import { parseQuantity, quantity } from "../format";
import { PIECES, useLang } from "../i18n";
import { linkTo, navigate } from "../router";
import { SheetViewer } from "../sheet";
import { Bone, Button, DateField, Field, IconButton, Problem, TextArea, TextField, Toolbar } from "../ui";

type Line = { key: number; code: string; description: string; quantity: string; unit: string; due_date: string | null };
type Form = { customer: string; title: string; our_number: string; customer_number: string; due_date: string | null; notes: string; lines: Line[] };

let keys = 0;
const line = (unit: string, over: Partial<Line> = {}): Line => ({ key: ++keys, code: "", description: "", quantity: "", unit, due_date: null, ...over });
const blank = (unit: string): Form => ({ customer: "", title: "", our_number: "", customer_number: "", due_date: null, notes: "", lines: [line(unit)] });
const isEmpty = (l: Line) => !l.code.trim() && !l.description.trim() && !l.quantity.trim();

type Reading = { state: "reading" } | { state: "read"; doubts: string[] } | { state: "failed"; why: string; retry: boolean } | null;

export function NewOrderPage() {
  const { lang, t } = useLang();
  const { today, say } = useApp();
  const [file, setFile] = useState<File | null>(null);
  const [typing, setTyping] = useState(false);
  const [form, setForm] = useState<Form>(() => blank(PIECES[lang]));
  const [reading, setReading] = useState<Reading>(null);
  const [existing, setExisting] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [problem, setProblem] = useState("");
  const [saving, setSaving] = useState(false);
  const run = useRef(0);
  const page = useRef<HTMLDivElement>(null);
  useEffect(() => () => void run.current++, []);

  const change = (over: Partial<Form>) => setForm((f) => ({ ...f, ...over }));
  const changeLine = (key: number, over: Partial<Line>) => setForm((f) => ({ ...f, lines: f.lines.map((l) => (l.key === key ? { ...l, ...over } : l)) }));

  async function read(sheet: File) {
    const mine = ++run.current;
    setReading({ state: "reading" });
    setExisting(null);
    setProblem("");
    setPressed(false);
    try {
      const { draft, doubts, existing_order_id } = await api<{ draft: Draft; doubts: string[]; existing_order_id: string | null }>("/api/orders/read-sheet", { method: "POST", file: sheet });
      if (mine !== run.current) return;
      setForm({
        ...draft,
        lines: draft.items.length
          ? draft.items.map((i) => line(i.unit, { ...i, quantity: i.quantity === null ? "" : quantity(i.quantity, lang) }))
          : [line(PIECES[lang])],
      });
      setTried(true); // shows at once what the reader could not find
      setExisting(existing_order_id);
      setReading({ state: "read", doubts });
    } catch (e) {
      if (mine === run.current) {
        const err = e as ApiError;
        setReading({ state: "failed", why: problemText(err, t), retry: err.body.code !== "no_key" && err.body.code !== "not_order" });
      }
    }
  }

  async function take(chosen: File | undefined) {
    if (!chosen) return;
    const sheet = await prepare(chosen);
    if (!["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(sheet.type)) return setProblem(t("bad_file"));
    setFile(sheet);
    void read(sheet);
  }

  const isPast = (day: string | null) => !!day && day < today; // on a new order more likely misread than meant
  const lines = form.lines.filter((l) => !isEmpty(l));
  const amount = (l: Line) => parseQuantity(l.quantity, lang) || null;
  const badLine = (l: Line) => !l.code.trim() || amount(l) === null;
  // A sheet can stand in for a list of items; without one there is nothing to make.
  const missing = !form.customer.trim() ? "need_customer" : lines.some(badLine) ? "need_items" : !file && !lines.length ? "need_item" : null;

  async function save() {
    setTried(true);
    setPressed(true);
    if (missing) {
      // The first one to fill in may be far down a long order.
      return void requestAnimationFrame(() => page.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus());
    }
    setSaving(true);
    setProblem("");
    // The person may leave while this runs: then it must not change the page they
    // are on, and what went wrong is told there.
    const mine = ++run.current;
    const name = [form.customer, form.our_number].filter(Boolean).join(" ");
    const { lines: _, ...head } = form;
    let order: OrderDetail;
    try {
      order = await api<OrderDetail>("/api/orders", {
        method: "POST",
        json: { ...head, items: lines.map((l) => ({ code: l.code, description: l.description, quantity: amount(l), unit: l.unit.trim() || PIECES[lang], due_date: l.due_date })) },
      });
    } catch (e) {
      const err = e as ApiError;
      if (mine !== run.current) return say(t("not_added", { name, why: typeof err.body.order_id === "string" ? t("already") : problemText(err, t) }));
      setSaving(false);
      if (typeof err.body.order_id === "string") return setExisting(err.body.order_id);
      return setProblem(problemText(err, t));
    }
    if (file) {
      try {
        await api(`/api/orders/${order.id}/sheet?name=${encodeURIComponent(file.name.slice(-200))}`, { method: "PUT", file });
      } catch {
        say(t("sheet_failed", { name }));
        if (mine === run.current) navigate(`/orders/${order.id}`, { replace: true });
        return;
      }
    }
    if (mine === run.current) navigate("/");
  }

  if (!file && !typing) {
    return (
      <div className="flex h-full flex-col">
        <Toolbar title={t("new_order")} back={{ label: t("board"), to: "/" }} />
        <Drop onFile={take} problem={problem} onType={() => { setProblem(""); setTyping(true); }} />
      </div>
    );
  }

  const busy = reading?.state === "reading";
  return (
    <div ref={page} className="@container flex h-full flex-col">
      <Toolbar title={t("new_order")} back={{ label: t("board"), to: "/" }}>
        <Button className="max-md:hidden" disabled={saving} onClick={() => navigate("/")}>{t("cancel")}</Button>
        <Button variant="primary" disabled={busy || saving || Boolean(existing)} onClick={save}>{t(saving ? "saving" : "add_order")}</Button>
      </Toolbar>
      {/* Outside the scrolling form: seen wherever in a long order Add was pressed. */}
      {(problem || existing || (pressed && missing)) && !busy && (
        <div className="shrink-0 space-y-2 border-b border-border px-4 py-3">
          {pressed && missing ? <Problem>{t(missing)}</Problem> : problem && <Problem>{problem}</Problem>}
          {existing && (
            <div role="alert" className="flex items-center justify-between gap-3 rounded-sm bg-warning-tint px-3 py-2 text-sm text-warning">
              {t("already")}
              <a {...linkTo(`/orders/${existing}`)} className="font-medium underline underline-offset-2">{t("open_it")}</a>
            </div>
          )}
        </div>
      )}
      <div className={`min-h-0 flex-1 ${file ? "grid grid-cols-[minmax(0,1fr)] grid-rows-[38dvh_minmax(0,1fr)] @2xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] @2xl:grid-rows-[minmax(0,1fr)]" : ""}`}>
        {file && <div className="min-h-0 min-w-0 border-border @max-2xl:border-b @2xl:border-r"><SheetViewer source={file} /></div>}
        <div className="h-full min-h-0 min-w-0 overflow-y-auto">
          <div className="@container mx-auto max-w-3xl space-y-4 p-4">
            {busy && (
              <div role="status" className="rounded-md bg-info-tint px-3 py-2 text-sm text-info">
                <p className="font-medium">{t("reading")}</p>
                <p>{t("reading_text")}</p>
              </div>
            )}
            {reading?.state === "failed" && <Problem onRetry={reading.retry ? () => file && void read(file) : undefined}>{reading.why}</Problem>}
            {reading?.state === "read" && (reading.doubts.length ? (
              <div className="rounded-md bg-warning-tint px-3 py-2 text-sm text-warning">
                <p className="font-medium">{t("check")}</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4">{reading.doubts.map((d, i) => <li key={i}>{d}</li>)}</ul>
              </div>
            ) : <p className="text-sm text-muted">{t("read_ok")}</p>)}
            {busy ? <FormBones /> : (
              <>
                <div className="grid gap-3 @md:grid-cols-2">
                  <Field label={t("customer")}><TextField value={form.customer} onChange={(customer) => change({ customer })} missing={tried && !form.customer.trim()} /></Field>
                  <Field label={t("job")}><TextField value={form.title} onChange={(title) => change({ title })} /></Field>
                  <Field label={t("our_number")}><TextField value={form.our_number} onChange={(our_number) => { setExisting(null); change({ our_number }); }} /></Field>
                  <Field label={t("customer_number")}><TextField value={form.customer_number} onChange={(customer_number) => change({ customer_number })} /></Field>
                  <div>
                    <span className="mb-1 block text-[0.8125rem] font-medium">{t("due")}</span>
                    <DateField label={t("due")} value={form.due_date} today={today} late={isPast(form.due_date)} onChange={(due_date) => change({ due_date })} />
                  </div>
                </div>
                <fieldset className="min-w-0">
                  <legend className="mb-1.5 text-[0.8125rem] font-medium">{t("items")} <span className="tnum font-normal text-muted">{lines.length || ""}</span></legend>
                  <ul className="space-y-2">
                    {form.lines.map((l) => {
                      const check = tried && (!isEmpty(l) || (pressed && missing === "need_item"));
                      return (
                        <li key={l.key} className="grid grid-cols-[minmax(0,1fr)_minmax(0,0.5fr)_2rem] items-start gap-1.5 rounded-md p-1.5 shadow-edge @md:grid-cols-[minmax(0,1fr)_8.25rem_5rem_2rem] md:@lg:grid-cols-[minmax(0,1fr)_8.25rem_6.5rem_2rem] max-md:@md:grid-cols-[minmax(0,1fr)_8.5rem_5.5rem_2rem]">
                          <TextArea rows={1} aria-label={t("code")} placeholder={t("code")} value={l.code} missing={check && !l.code.trim()} onChange={(code) => changeLine(l.key, { code: code.replace(/\s*\n\s*/g, " ") })} className="resize-none! font-medium field-sizing-content @max-md:col-span-2" />
                          <TextField num aria-label={t("quantity")} placeholder={t("quantity")} value={l.quantity} missing={check && amount(l) === null} onChange={(q) => changeLine(l.key, { quantity: q })} className="@max-md:order-1" />
                          <TextField aria-label={t("unit")} value={l.unit} onChange={(unit) => changeLine(l.key, { unit })} maxLength={12} className="@max-md:order-1 @max-md:col-span-2" />
                          <IconButton label={t("remove_item")} className="mt-0.5 max-md:mt-0" onClick={() => change({ lines: form.lines.filter((x) => x.key !== l.key) })}><X /></IconButton>
                          <TextArea rows={1} aria-label={t("description")} placeholder={t("description")} value={l.description} onChange={(description) => changeLine(l.key, { description })} className="col-span-full resize-none! field-sizing-content" />
                          <DateField label={t("due")} className="col-span-full @max-md:order-1 @md:max-w-56" value={l.due_date ?? form.due_date} today={today} late={isPast(l.due_date ?? form.due_date)} onChange={(d) => changeLine(l.key, { due_date: d === form.due_date ? null : d })} />
                        </li>
                      );
                    })}
                  </ul>
                  <Button variant="ghost" className="mt-2" onClick={() => change({ lines: [...form.lines, line(PIECES[lang])] })}><Plus />{t("add_item")}</Button>
                </fieldset>
                <Field label={t("notes")}><TextArea value={form.notes} onChange={(notes) => change({ notes })} maxLength={2000} /></Field>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Where a sheet comes in: dropped, chosen, or photographed on a phone. */
function Drop({ onFile, onType, problem }: { onFile: (f: File | undefined) => void; onType: () => void; problem: string }) {
  const { t } = useLang();
  const [over, setOver] = useState(false);
  const pick = useRef<HTMLInputElement>(null);
  const shoot = useRef<HTMLInputElement>(null);
  return (
    <div
      className="flex min-h-0 flex-1 flex-col p-4"
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false); }}
      onDrop={(e) => { e.preventDefault(); setOver(false); onFile(e.dataTransfer.files[0]); }}
    >
      {problem && <div className="mb-3"><Problem>{problem}</Problem></div>}
      <div className={`flex flex-1 flex-col items-center justify-center gap-4 rounded-md border border-dashed px-6 text-center ${over ? "border-ring bg-sunken" : "border-border"}`}>
        <FileUp className="size-7 text-faint" aria-hidden />
        <div className="space-y-1">
          <h2 className="text-[0.9375rem] font-semibold"><span className="pointer-coarse:hidden">{t("drop_title")}</span><span className="hidden pointer-coarse:inline">{t("drop_title_touch")}</span></h2>
          <p className="mx-auto max-w-sm text-sm text-muted">{t("drop_text")}</p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="primary" onClick={() => pick.current?.click()}>{t("choose_file")}</Button>
          <Button className="pointer-fine:hidden" onClick={() => shoot.current?.click()}><Camera />{t("take_photo")}</Button>
          <Button onClick={onType}>{t("type_in")}</Button>
        </div>
      </div>
      <input ref={pick} type="file" accept={ACCEPT} hidden onChange={(e) => onFile(e.target.files?.[0])} />
      <input ref={shoot} type="file" accept="image/*" capture="environment" hidden onChange={(e) => onFile(e.target.files?.[0])} />
    </div>
  );
}

const FormBones = () => (
  <div className="space-y-4" aria-hidden>
    <div className="grid gap-3 sm:grid-cols-2">{[0, 1, 2, 3].map((i) => <Bone key={i} className="h-8 rounded-sm!" />)}</div>
    {[0, 1, 2].map((i) => <Bone key={i} className="h-20 rounded-md!" />)}
  </div>
);
