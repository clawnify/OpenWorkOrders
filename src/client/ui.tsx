import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import * as AlertDialog from "@radix-ui/react-alert-dialog";
import * as Popover from "@radix-ui/react-popover";
import * as Tooltip from "@radix-ui/react-tooltip";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import type { Status } from "./api";
import { addDays, addMonths, daysBetween, dueText, lateText, monthText, weekdayText } from "./format";
import { useLang } from "./i18n";
import { linkTo } from "./router";

// The app's parts on the Clawnify design tokens: white surfaces whose edges
// are shadows, one ink action per screen, tabular numbers, a 40px toolbar.

type Variant = "primary" | "secondary" | "ghost" | "danger";
const BUTTON: Record<Variant, string> = {
  primary: "bg-primary text-primary-foreground shadow-solid hover:bg-primary-hover",
  secondary: "bg-surface text-foreground shadow-raised hover:bg-sunken",
  ghost: "text-muted hover:bg-sunken hover:text-foreground",
  danger: "bg-danger-tint text-danger hover:bg-danger-solid hover:text-white",
};

export function Button({ variant = "secondary", className = "", ...rest }: { variant?: Variant } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...rest}
      className={`inline-flex h-7 shrink-0 items-center justify-center gap-1.5 rounded-sm px-2.5 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50 max-md:h-8 [&>svg]:size-4 [&>svg]:shrink-0 ${BUTTON[variant]} ${className}`}
    />
  );
}

/** A button that is only an icon, named by its tooltip. */
export function IconButton({ label, className = "", ...rest }: { label: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <Button variant="ghost" aria-label={label} className={`w-7 px-0 max-md:w-8 ${className}`} {...rest} />
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content sideOffset={6} collisionPadding={8} className="z-50 rounded-sm bg-primary px-2 py-1 text-[0.8125rem] text-primary-foreground">
          {label}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

export function Toolbar({ title, count, back, children }: { title: ReactNode; count?: ReactNode; back?: { label: string; to: string }; children?: ReactNode }) {
  return (
    <header className="sticky top-0 z-10 flex h-10 shrink-0 items-center justify-between gap-3 border-b border-border bg-background px-4">
      <div className="flex min-w-0 items-center gap-1.5">
        {back && (
          <>
            <a {...linkTo(back.to)} className="-ml-1.5 inline-flex h-7 shrink-0 items-center rounded-sm px-1.5 text-sm text-muted hover:bg-sunken hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
              {back.label}
            </a>
            <ChevronRight className="size-3.5 shrink-0 text-faint" aria-hidden />
          </>
        )}
        <h1 className="truncate text-sm font-semibold">{title}</h1>
        {count != null && <span className="tnum shrink-0 text-[0.8125rem] text-muted">{count}</span>}
      </div>
      <div className="flex shrink-0 items-center gap-1.5">{children}</div>
    </header>
  );
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
      <div className="space-y-1">
        <h2 className="text-[0.9375rem] font-semibold">{title}</h2>
        {children && <p className="mx-auto max-w-sm text-sm text-muted">{children}</p>}
      </div>
      {action}
    </div>
  );
}

/** A grey bar the shape of what is loading. */
export const Bone = ({ className = "" }: { className?: string }) => <span className={`block animate-pulse rounded-full bg-sunken ${className}`} />;

/** Something went wrong, said in place, with a way to try again. */
export function Problem({ children, onRetry }: { children: ReactNode; onRetry?: () => void }) {
  const { t } = useLang();
  return (
    <div role="alert" className="flex items-center justify-between gap-3 rounded-sm bg-danger-tint px-3 py-2 text-sm text-danger">
      <span>{children}</span>
      {onRetry && <Button onClick={onRetry}>{t("retry")}</Button>}
    </div>
  );
}

// ── Status and dates ────────────────────────────────────────────────────────

export const STATUS_ORDER: Status[] = ["todo", "in_progress", "done"];
export const TINT: Record<Status, string> = {
  todo: "bg-danger-tint text-danger", in_progress: "bg-progress-tint text-progress", done: "bg-success-tint text-success",
};
export const SOLID: Record<Status, string> = { todo: "bg-danger-solid", in_progress: "bg-progress-solid", done: "bg-success-solid" };

export function StatusPill({ status }: { status: Status }) {
  const { t } = useLang();
  return (
    <span className={`inline-flex h-5 shrink-0 items-center rounded-full px-2 text-[0.8125rem] leading-5 font-medium whitespace-nowrap ${TINT[status]}`}>
      {t(status)}
    </span>
  );
}

/** The three statuses side by side, the current one raised. */
export function StatusSwitch({ value, onChange, disabled }: { value: Status; onChange: (s: Status) => void; disabled?: boolean }) {
  const { t } = useLang();
  return (
    <div role="radiogroup" aria-label={t("status")} className="inline-flex gap-0.5 rounded-[10px] bg-sunken p-0.5">
      {STATUS_ORDER.map((s) => (
        <button
          key={s}
          type="button"
          role="radio"
          aria-checked={s === value}
          disabled={disabled}
          onClick={() => s !== value && onChange(s)}
          className={`inline-flex h-7 items-center gap-1.5 rounded-sm px-2.5 text-sm font-medium whitespace-nowrap focus-visible:outline-2 focus-visible:outline-ring ${
            s === value ? "bg-surface text-foreground shadow-raised" : "text-muted hover:text-foreground"
          }`}
        >
          <span className={`size-2 rounded-full ${SOLID[s]}`} aria-hidden />
          {t(s)}
        </button>
      ))}
    </div>
  );
}

/** The due date, in the danger colour with how late it is once it has passed. */
export function Due({ day, today, open, className = "" }: { day: string | null; today: string; open: boolean; className?: string }) {
  const { lang, t } = useLang();
  if (!day) return <span className={`text-muted ${className}`}>{t("no_date")}</span>;
  const late = open && daysBetween(today, day) < 0;
  return (
    <span className={`tnum whitespace-nowrap ${late ? "font-medium text-danger" : "text-muted"} ${className}`}>
      {late ? lateText(day, today, t) : dueText(day, today, lang, t)}
    </span>
  );
}

export function Progress({ value, status, className = "h-1" }: { value: number; status: Status; className?: string }) {
  return (
    <div className={`overflow-hidden rounded-full bg-sunken ${className}`}>
      <div className={`h-full rounded-full ${SOLID[status === "todo" ? "in_progress" : status]}`} style={{ width: `${Math.round(value * 100)}%` }} />
    </div>
  );
}

// ── Fields ──────────────────────────────────────────────────────────────────

const FIELD =
  "w-full rounded-sm px-2.5 text-sm text-foreground shadow-edge placeholder:text-faint focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring";
/** Reads as text until it is pointed at or focused. */
const QUIET =
  "w-full rounded-sm bg-transparent px-2 text-sm text-foreground placeholder:text-faint hover:bg-sunken focus:bg-surface focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ring";
const MISSING = "bg-danger-tint placeholder:text-danger";

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[0.8125rem] font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[0.8125rem] text-muted">{hint}</span>}
    </label>
  );
}

type TextProps = { value: string; onChange: (v: string) => void; missing?: boolean; num?: boolean; className?: string } & Omit<
  React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "className">;
export function TextField({ value, onChange, missing, num, className = "", ...rest }: TextProps) {
  return (
    <input
      autoComplete="off"
      inputMode={num ? "decimal" : undefined}
      aria-invalid={missing || undefined}
      {...rest}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`h-8 ${FIELD} ${num ? "tnum text-right" : ""} ${missing ? MISSING : "bg-surface"} ${className}`}
    />
  );
}

export function TextArea({ value, onChange, missing, className = "", ...rest }: { value: string; onChange: (v: string) => void; missing?: boolean } & Omit<
  React.TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "onChange">) {
  return <textarea rows={3} aria-invalid={missing || undefined} {...rest} value={value} onChange={(e) => onChange(e.target.value)} className={`block resize-y py-1.5 ${FIELD} ${missing ? MISSING : "bg-surface"} ${className}`} />;
}

/** A value edited where it stands: saved on Enter or on leaving it, put back
 *  on Escape, and put back when the save is refused. With `rows={1}` it stays
 *  one paragraph but wraps, so a long value is never cut. */
export function InPlace({
  value, onSave, label, placeholder, multiline, rows = 2, required, num, fit, className = "",
}: {
  value: string; onSave: (v: string) => Promise<unknown> | void; label: string; placeholder?: string; multiline?: boolean; rows?: number; required?: boolean; num?: boolean; /** As wide as its text. */ fit?: boolean; className?: string;
}) {
  const [text, setText] = useState(value);
  const editing = useRef(false);
  const dropped = useRef(false);
  useEffect(() => { if (!editing.current) setText(value); }, [value]);
  const commit = async () => {
    editing.current = false;
    const next = text.trim();
    if (dropped.current || next === value || (required && !next)) {
      dropped.current = false;
      return setText(value);
    }
    try { await onSave(next); } catch { setText(value); }
  };
  const shared = {
    value: text,
    "aria-label": label,
    placeholder: placeholder ?? "",
    onFocus: () => { editing.current = true; },
    onBlur: () => void commit(),
    onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
      if (e.key === "Escape") { dropped.current = true; e.currentTarget.blur(); }
      if (e.key === "Enter" && !(multiline && rows > 1 && e.shiftKey)) { e.preventDefault(); e.currentTarget.blur(); }
    },
  };
  return multiline ? (
    <textarea {...shared} rows={Math.max(rows, text.split("\n").length)} onChange={(e) => setText(rows > 1 ? e.target.value : e.target.value.replace(/\s*\n\s*/g, " "))} className={`block resize-none py-1.5 field-sizing-content ${QUIET} ${className}`} />
  ) : (
    <input {...shared} autoComplete="off" size={fit ? Math.max(text.length, 3) : undefined} inputMode={num ? "decimal" : undefined} onChange={(e) => setText(e.target.value)} className={`h-8 ${QUIET} ${fit ? "w-auto! min-w-12 field-sizing-content" : ""} ${num ? "tnum text-right" : ""} ${className}`} />
  );
}

/** A date: a button that opens a month to pick from. */
export function DateField({
  value, onChange, today, label, quiet, late, className = "",
}: {
  value: string | null; onChange: (v: string | null) => void; today: string; label: string; quiet?: boolean; late?: boolean; className?: string;
}) {
  const { lang, t } = useLang();
  const [open, setOpen] = useState(false);
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={value ? `${label}: ${dueText(value, today, lang, t)}` : label}
          className={`inline-flex h-8 items-center justify-between gap-2 text-left ${quiet ? QUIET : `bg-surface ${FIELD}`} ${className}`}
        >
          <span className={`tnum truncate ${!value ? "text-faint" : late ? "font-medium text-danger" : ""}`}>{value ? dueText(value, today, lang, t) : t("no_date")}</span>
          {!quiet && <Calendar className="size-4 shrink-0 text-muted" aria-hidden />}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="start" sideOffset={6} collisionPadding={12} className="z-50 w-64 rounded-md bg-surface p-3 shadow-float focus:outline-none"
          onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).querySelector<HTMLElement>("[data-start]")?.focus(); }}>
          <Month value={value} today={today} onPick={(d) => { setOpen(false); if (d !== value) onChange(d); }} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

const KEYS: Record<string, (day: string) => string> = {
  ArrowLeft: (d) => addDays(d, -1), ArrowRight: (d) => addDays(d, 1), ArrowUp: (d) => addDays(d, -7), ArrowDown: (d) => addDays(d, 7),
  PageUp: (d) => addMonths(d, -1), PageDown: (d) => addMonths(d, 1),
};

function Month({ value, today, onPick }: { value: string | null; today: string; onPick: (d: string | null) => void }) {
  const { lang, t } = useLang();
  const [at, setAt] = useState(value ?? today); // the day the arrow keys are on; its month is the one shown
  const days = useRef<HTMLDivElement>(null);
  const byKey = useRef(false);
  useEffect(() => {
    if (byKey.current) days.current?.querySelector<HTMLElement>("[data-start]")?.focus();
    byKey.current = false;
  }, [at]);
  const [year, month] = [Number(at.slice(0, 4)), Number(at.slice(5, 7)) - 1];
  const lead = (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7; // weeks start on Monday
  const length = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return (
    <>
      <div className="mb-2 flex items-center justify-between">
        <span className="pl-1 text-sm font-semibold" aria-live="polite">{monthText(year, month, lang)}</span>
        <span className="flex">
          <Button variant="ghost" className="w-7 px-0! max-md:w-8" aria-label={t("previous_month")} onClick={() => setAt(addMonths(at, -1))}><ChevronLeft /></Button>
          <Button variant="ghost" className="w-7 px-0! max-md:w-8" aria-label={t("next_month")} onClick={() => setAt(addMonths(at, 1))}><ChevronRight /></Button>
        </span>
      </div>
      <div
        ref={days}
        className="grid grid-cols-7 text-center text-[0.8125rem]"
        onKeyDown={(e) => {
          const move = KEYS[e.key];
          if (!move) return;
          e.preventDefault();
          byKey.current = true;
          setAt(move(at));
        }}
      >
        {Array.from({ length: 7 }, (_, i) => <span key={i} className="pb-1 text-muted" aria-hidden>{weekdayText(i, lang)}</span>)}
        {Array.from({ length }, (_, i) => {
          const day = `${at.slice(0, 8)}${String(i + 1).padStart(2, "0")}`;
          return (
            <button
              key={day}
              type="button"
              aria-label={dueText(day, today, lang, t)}
              aria-current={day === today ? "date" : undefined}
              data-start={day === at || undefined}
              tabIndex={day === at ? 0 : -1}
              onClick={() => onPick(day)}
              style={i === 0 ? { gridColumnStart: lead + 1 } : undefined}
              className={`tnum h-8 rounded-sm focus-visible:outline-2 focus-visible:outline-ring ${
                day === value ? "bg-primary font-medium text-primary-foreground" : day === today ? "font-semibold text-foreground shadow-edge" : "hover:bg-sunken"
              }`}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
      {value && <Button variant="ghost" className="mt-2 w-full" onClick={() => onPick(null)}>{t("clear_date")}</Button>}
    </>
  );
}

// ── Asking first ────────────────────────────────────────────────────────────

export type Question = { title: string; text: string; action: string; /** Nothing is lost by it: no red button. */ calm?: boolean; run: () => void | Promise<void> };

/** Asks before something that cannot be taken back, naming what it is about. */
export function Confirm({ question, onClose }: { question: Question | null; onClose: () => void }) {
  const { t } = useLang();
  return (
    <AlertDialog.Root open={Boolean(question)} onOpenChange={(o) => !o && onClose()}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-40 bg-black/25" />
        <AlertDialog.Content className="fixed top-1/2 left-1/2 z-50 w-[min(26rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-lg bg-surface p-5 shadow-float focus:outline-none">
          <AlertDialog.Title className="text-[1.0625rem] font-semibold">{question?.title}</AlertDialog.Title>
          <AlertDialog.Description className="mt-1 text-sm text-muted">{question?.text}</AlertDialog.Description>
          <div className="mt-5 flex justify-end gap-2">
            <AlertDialog.Cancel asChild><Button>{t("cancel")}</Button></AlertDialog.Cancel>
            <AlertDialog.Action asChild><Button variant={question?.calm ? "primary" : "danger"} onClick={() => void question?.run()}>{question?.action}</Button></AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

/** One short message at the foot of the screen, gone after ten seconds.
 *  `big` is for the tablet, above its status buttons. */
export function useNotice(big = false): [ReactNode, (text: string) => void] {
  const [notice, setNotice] = useState<{ text: string; id: number } | null>(null);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 10_000);
    return () => clearTimeout(timer);
  }, [notice]);
  return [
    <div key="notice" role="status" aria-live="polite" className={`pointer-events-none fixed inset-x-0 z-50 flex justify-center px-4 ${big ? "bottom-28" : "bottom-4"}`}>
      {notice && <span className={`rounded-md bg-primary text-primary-foreground shadow-float ${big ? "px-5 py-3 text-lg font-medium" : "px-3.5 py-2 text-sm"}`}>{notice.text}</span>}
    </div>,
    (text) => setNotice({ text, id: Date.now() }),
  ];
}
