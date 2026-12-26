import { useEffect, useState } from "react";
import { Plus, Search } from "lucide-react";
import { useHostChanges } from "@clawnify/app/client";
import { deviceZone, useLive, type Order } from "../api";
import { problemText, useApp } from "../app-state";
import { useLang } from "../i18n";
import { navigate, useLocation } from "../router";
import { Bone, Button, Due, Empty, Problem, StatusPill, TextField, Toolbar } from "../ui";

const LIMIT = 25;
type Page = { orders: Order[]; total: number };

export function OrdersPage() {
  const { t } = useLang();
  const { today } = useApp();
  const { query } = useLocation();
  const page = Math.max(1, Number(query.get("page")) || 1);
  const search = query.get("search") ?? "";
  const filter = query.get("late") === "true" ? "late" : (query.get("status") ?? "all");

  const set = (change: Record<string, string | null>, replace = false) => {
    const next = new URLSearchParams(query);
    for (const [k, v] of Object.entries({ page: null, ...change })) v ? next.set(k, v) : next.delete(k);
    navigate(`/orders${next.size ? `?${next}` : ""}`, { replace });
  };

  const [text, setText] = useState(search);
  useEffect(() => setText(search), [search]);
  useEffect(() => {
    if (text.trim() === search) return;
    const timer = setTimeout(() => set({ search: text.trim() || null }, true), 250);
    return () => clearTimeout(timer);
  });

  const ask = new URLSearchParams(query);
  ask.set("limit", String(LIMIT));
  ask.set("tz", deviceZone());
  const { data, error, reload } = useLive<Page>(`/api/orders?${ask}`, 30_000);
  useHostChanges(() => void reload());
  const pages = data ? Math.max(1, Math.ceil(data.total / LIMIT)) : 1;

  return (
    <div className="flex min-h-full flex-col">
      <Toolbar title={t("orders")} count={data?.total}>
        <Button variant="primary" onClick={() => navigate("/orders/new")}><Plus />{t("new_order")}</Button>
      </Toolbar>
      <div className="flex flex-wrap items-center gap-2 border-b border-rule px-4 py-2">
        <div className="relative w-72 max-md:w-full">
          <Search className="pointer-events-none absolute top-2 left-2.5 size-4 text-faint" aria-hidden />
          <TextField type="search" aria-label={t("search_orders")} placeholder={t("search_orders")} value={text} onChange={setText} className="pl-8" />
        </div>
        <div role="radiogroup" aria-label={t("status")} className="flex max-w-full gap-0.5 overflow-x-auto rounded-[10px] bg-sunken p-0.5 max-[22rem]:flex-wrap">
          {(["all", "todo", "in_progress", "done", "late"] as const).map((f) => (
            <button
              key={f}
              type="button"
              role="radio"
              aria-checked={f === filter}
              onClick={() => set({ status: f === "all" || f === "late" ? null : f, late: f === "late" ? "true" : null })}
              className={`h-7 rounded-sm px-2.5 text-sm font-medium max-md:px-1.5 max-[24rem]:px-1 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-ring ${f === filter ? "bg-surface shadow-raised" : "text-muted hover:text-foreground"}`}
            >
              {t(f)}
            </button>
          ))}
        </div>
      </div>
      {error && <div className="p-4"><Problem onRetry={reload}>{problemText(error, t)}</Problem></div>}
      {data?.total === 0 ? (
        search || filter !== "all" ? (
          <Empty title={t("no_match")} action={<Button onClick={() => navigate("/orders")}>{t("clear_filters")}</Button>} />
        ) : (
          <Empty title={t("empty_board")} action={<Button onClick={() => navigate("/orders/new")}><Plus />{t("new_order")}</Button>}>{t("empty_board_text")}</Empty>
        )
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[0.8125rem] whitespace-nowrap">
            <thead>
              <tr className="text-left text-muted">
                {([["customer", ""], ["job", "max-lg:hidden"], ["our_number", "max-md:hidden"], ["customer_number", "max-lg:hidden"], ["items", "max-md:hidden text-right"], ["due", "max-md:hidden"], ["status", ""]] as const).map(([k, c]) => (
                  <th key={k} className={`h-8 border-b border-rule px-3 font-medium first:pl-4 last:pr-4 ${c}`}>{t(k)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {!data && !error && Array.from({ length: 8 }, (_, r) => (
                <tr key={r} className="border-b border-rule" aria-hidden><td colSpan={7} className="h-8 px-4"><Bone className="h-2.5 w-3/5" /></td></tr>
              ))}
              {data?.orders.map((o) => (
                <tr
                  key={o.id}
                  tabIndex={0}
                  onClick={() => navigate(`/orders/${o.id}`)}
                  onKeyDown={(e) => e.key === "Enter" && navigate(`/orders/${o.id}`)}
                  className="cursor-pointer border-b border-rule hover:bg-sunken focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                >
                  <td className="h-8 max-w-56 truncate pr-3 pl-4 font-medium max-md:h-13 max-md:w-full max-md:max-w-0">
                    {o.customer}
                    <span className="flex gap-2 font-normal text-muted md:hidden">
                      {o.our_number && <span className="tnum truncate">{o.our_number}</span>}
                      <Due day={o.next_due} today={today} open={o.status !== "done"} />
                    </span>
                  </td>
                  <td className="max-w-56 truncate px-3 text-muted max-lg:hidden">{o.title}</td>
                  <td className="tnum px-3 max-md:hidden">{o.our_number}</td>
                  <td className="tnum max-w-40 truncate px-3 text-muted max-lg:hidden">{o.customer_number}</td>
                  <td className="tnum px-3 text-right text-muted max-md:hidden">{o.item_count ? `${o.items_done}/${o.item_count}` : ""}</td>
                  <td className="px-3 max-md:hidden"><Due day={o.next_due} today={today} open={o.status !== "done"} /></td>
                  <td className="pr-4 pl-3"><StatusPill status={o.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pages > 1 && (
        <nav className="flex items-center justify-end gap-2 px-4 py-3 text-[0.8125rem] text-muted">
          <span className="tnum mr-1">{t("page_of", { page, pages })}</span>
          <Button disabled={page <= 1} onClick={() => set({ page: String(page - 1) })}>{t("back")}</Button>
          <Button disabled={page >= pages} onClick={() => set({ page: String(page + 1) })}>{t("next")}</Button>
        </nav>
      )}
    </div>
  );
}
