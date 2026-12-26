import { useCallback, useEffect, useMemo, useState } from "react";
import * as Tooltip from "@radix-ui/react-tooltip";
import { AppNav, reportLocation, useChatCommands, useHostNavigate, type AppNavGroup } from "@clawnify/app/client";
import { api, ApiError, deviceZone, useLive, type Settings } from "./api";
import { AppContext, problemText } from "./app-state";
import { LangContext, translate, type Lang } from "./i18n";
import { BoardPage } from "./pages/board";
import { NewOrderPage } from "./pages/new-order";
import { OrderPage } from "./pages/order";
import { OrdersPage } from "./pages/orders";
import { SettingsPage } from "./pages/settings";
import { TabletPage } from "./pages/tablet";
import { navigate, useLocation } from "./router";
import { Bone, Confirm, Problem, useNotice, type Question } from "./ui";

const deviceLang = (): Lang => (navigator.language.startsWith("it") ? "it" : "en");
const dayHere = (zone: string) => new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

export function App() {
  const { path, query } = useLocation();
  const { data: settings, error, reload, put } = useLive<Settings>("/api/settings");
  const lang = settings?.language ?? deviceLang();
  const t = useMemo(() => translate(lang), [lang]);
  const [notice, say] = useNotice();
  const [question, setQuestion] = useState<Question | null>(null);

  const href = path + (query.size ? `?${query}` : "");
  useEffect(() => reportLocation(href), [href]);
  useEffect(() => { document.documentElement.lang = lang; document.title = t("app_name"); }, [lang, t]);
  useHostNavigate((to) => navigate(to));
  useChatCommands([
    {
      id: "due-this-week", label: "What is due this week", description: "Open orders by date, and what is late", icon: "clock", color: "red",
      prompt: "Read GET /api/board. Tell me which orders are late, which are due in the next 7 days, and which of those nobody has started.",
    },
    {
      id: "floor-notes", label: "What the floor reported", description: "Notes left on finished orders", icon: "message-square", color: "green",
      prompt: "Read GET /api/orders?status=done and list the closing notes of the orders finished in the last 7 days, with customer and order number. Say which ones need someone in the office to act.",
    },
  ]);

  const saveSettings = useCallback(async (change: Partial<Settings>) => {
    try {
      put(await api<Settings>("/api/settings", { method: "PATCH", json: change }));
    } catch (e) {
      say(problemText(e as ApiError, t));
      throw e;
    }
  }, [put, t]);

  const groups: AppNavGroup[] = [
    {
      items: [
        { id: "board", label: t("board"), href: "/", icon: "kanban", color: "blue", home: true },
        { id: "orders", label: t("orders"), href: "/orders", icon: "clipboard-list", color: "amber" },
        { id: "tablet", label: t("tablet"), href: "/tablet", icon: "layout-grid", color: "green" },
        { id: "settings", label: t("settings"), href: "/settings", icon: "settings", color: "violet" },
      ],
    },
  ];
  const section = path.split("/")[1] || "board";
  const order = path.match(/^\/orders\/([^/]+)$/)?.[1];

  return (
    <LangContext.Provider value={lang}>
      <Tooltip.Provider delayDuration={300}>
        <div className="flex h-dvh min-h-0 flex-col overflow-hidden bg-background text-foreground md:flex-row">
          <AppNav title={t("app_name")} icon="kanban" active={section} groups={groups} onNavigate={(item) => navigate(item.href ?? "/")} />
          <main className="min-h-0 min-w-0 flex-1 overflow-y-auto">
            {settings ? (
              <AppContext.Provider value={{ settings, saveSettings, today: dayHere(settings.timezone || deviceZone()), say, ask: setQuestion }}>
                {order === "new" ? <NewOrderPage /> : order ? <OrderPage key={order} id={order} /> : section === "orders" ? <OrdersPage /> : section === "tablet" ? <TabletPage /> : section === "settings" ? <SettingsPage /> : <BoardPage />}
              </AppContext.Provider>
            ) : (
              <div className="p-4">
                {error ? <Problem onRetry={reload}>{problemText(error, t)}</Problem> : (
                  <div className="space-y-4" aria-busy="true"><Bone className="h-4 w-40" /><Bone className="h-24 rounded-md!" /><Bone className="h-24 rounded-md!" /></div>
                )}
              </div>
            )}
          </main>
        </div>
        <Confirm question={question} onClose={() => setQuestion(null)} />
        {notice}
      </Tooltip.Provider>
    </LangContext.Provider>
  );
}
