import { Plus } from "lucide-react";
import { useHostChanges } from "@clawnify/app/client";
import { deviceZone, useLive, type Board, type Order, type Status } from "../api";
import { problemText } from "../app-state";
import { quantity } from "../format";
import { useLang, type Key } from "../i18n";
import { linkTo, navigate } from "../router";
import { Bone, Button, Due, Empty, Problem, Progress, SOLID, STATUS_ORDER, Toolbar } from "../ui";

const EMPTY: Record<Status, Key> = { todo: "empty_todo", in_progress: "empty_in_progress", done: "empty_done" };

export function BoardPage() {
  const { t } = useLang();
  const { data, error, reload } = useLive<Board>(`/api/board?tz=${encodeURIComponent(deviceZone())}`, 10_000);
  useHostChanges(() => void reload());
  const nothing = data && STATUS_ORDER.every((s) => data.columns[s].total === 0);
  return (
    <div className="@container flex h-full flex-col">
      <Toolbar title={t("board")} count={data && data.late > 0 ? <a {...linkTo("/orders?late=true")} className="font-medium text-danger hover:underline">{t("late_count", { n: data.late })}</a> : null}>
        <Button variant="primary" onClick={() => navigate("/orders/new")}><Plus />{t("new_order")}</Button>
      </Toolbar>
      {error && <div className="p-4 pb-0"><Problem onRetry={reload}>{problemText(error, t)}</Problem></div>}
      {nothing ? (
        <Empty title={t("empty_board")} action={<Button onClick={() => navigate("/orders/new")}><Plus />{t("new_order")}</Button>}>{t("empty_board_text")}</Empty>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 @2xl:grid @2xl:grid-cols-3 @2xl:overflow-hidden">
          {STATUS_ORDER.map((s) => (
            <section key={s} aria-label={t(s === "done" ? "done_today" : s)} className="flex min-w-0 shrink-0 flex-col @2xl:min-h-0">
              <h2 className="mb-2 flex items-center gap-2 px-1 text-sm font-semibold">
                <span className={`size-2.5 rounded-full ${SOLID[s]}`} aria-hidden />
                {t(s === "done" ? "done_today" : s)}
                {data && <span className="tnum font-normal text-muted">{data.columns[s].total}</span>}
              </h2>
              <div className="-mx-1 space-y-2 px-1 pb-1 @2xl:min-h-0 @2xl:flex-1 @2xl:overflow-y-auto">
                {!data && !error && [0, 1, 2].slice(s === "todo" ? 0 : 1).map((i) => <CardBones key={i} />)}
                {data?.columns[s].orders.map((o) => <OrderCard key={o.id} order={o} today={data.today} />)}
                {data?.columns[s].total === 0 && <p className="rounded-md px-3 py-6 text-center text-[0.8125rem] text-muted shadow-edge">{t(EMPTY[s])}</p>}
                {data && data.columns[s].total > data.columns[s].orders.length && (
                  <Button variant="ghost" className="w-full" onClick={() => navigate(`/orders?status=${s}`)}>
                    {t("showing", { n: data.columns[s].orders.length, total: data.columns[s].total })}
                  </Button>
                )}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function OrderCard({ order: o, today }: { order: Order; today: string }) {
  const { lang, t } = useLang();
  const more = o.item_count - o.first_items.length;
  return (
    <a {...linkTo(`/orders/${o.id}`)} className="block rounded-md bg-surface px-3 py-2.5 shadow-edge hover:bg-sunken focus-visible:outline-2 focus-visible:outline-ring">
      <div className="flex items-baseline justify-between gap-2">
        <span className="min-w-0 text-sm leading-snug font-semibold wrap-break-word">{o.customer}</span>
        {o.status !== "done" && <Due day={o.next_due} today={today} open className="text-[0.8125rem]" />}
      </div>
      {(o.our_number || o.title) && <div className="truncate text-[0.8125rem] text-muted">{[o.our_number, o.title].filter(Boolean).join(" · ")}</div>}
      {o.first_items.length > 0 && (
        <ul className="mt-1.5 space-y-0.5 text-[0.8125rem]">
          {o.first_items.map((i, n) => (
            <li key={n} className={`flex justify-between gap-2 ${i.status === "done" ? "text-muted" : ""}`}>
              <span className="truncate">{i.code}</span>
              <span className="tnum shrink-0">{quantity(i.quantity, lang)} {i.unit}</span>
            </li>
          ))}
          {more > 0 && <li className="text-muted">{t(more === 1 ? "one_more" : "more", { n: more })}</li>}
        </ul>
      )}
      {o.status === "in_progress" && o.progress !== null && <Progress value={o.progress} status={o.status} className="mt-2 h-1" />}
      {o.status === "done" && o.closing_note && <p className="mt-1.5 line-clamp-2 text-[0.8125rem] text-muted">{o.closing_note}</p>}
    </a>
  );
}

const CardBones = () => (
  <div className="space-y-2.5 rounded-md bg-surface px-3 py-3 shadow-edge" aria-hidden>
    <Bone className="h-3 w-2/3" /><Bone className="h-2.5 w-1/2" /><Bone className="h-2.5 w-5/6" />
  </div>
);
