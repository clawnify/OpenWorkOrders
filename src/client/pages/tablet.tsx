import { useState } from "react";
import { renderSVG } from "uqr";
import { api, ApiError, useLive, type FloorLink } from "../api";
import { problemText, useApp } from "../app-state";
import { momentText } from "../format";
import { useLang } from "../i18n";
import { Bone, Button, Problem, Toolbar } from "../ui";

export function TabletPage() {
  const { lang, t } = useLang();
  const { say, ask } = useApp();
  const { data, error, reload, put } = useLive<FloorLink>("/api/floor-link");
  const [copied, setCopied] = useState(false);
  const change = async (method: "POST" | "DELETE") => {
    try { put(await api<FloorLink>("/api/floor-link", { method })); } catch (e) { say(problemText(e as ApiError, t)); }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(data!.url!);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { say(t("went_wrong")); }
  };
  return (
    <>
      <Toolbar title={t("tablet")} />
      <div className="max-w-2xl space-y-5 p-4">
        {error && <Problem onRetry={reload}>{problemText(error, t)}</Problem>}
        <div className="space-y-1">
          <h2 className="text-[1.0625rem] font-semibold">{t("tablet_title")}</h2>
          <p className="text-sm text-muted">{t("tablet_text")}</p>
        </div>
        {!data && !error && <Bone className="h-52 rounded-md!" />}
        {data && !data.url && <Button variant="primary" onClick={() => void change("POST")}>{t("make_link")}</Button>}
        {data?.url && (
          <>
            <div className="flex gap-5 rounded-md bg-surface p-4 shadow-edge max-sm:flex-col">
              <figure className="w-44 shrink-0 space-y-2">
                {/* White under the code in dark mode too, or cameras cannot read it. */}
                <div role="img" aria-label={t("scan")} className="rounded-sm bg-white p-2 [&>svg]:block" dangerouslySetInnerHTML={{ __html: renderSVG(data.url, { border: 1 }) }} />
                <figcaption className="text-[0.8125rem] text-muted">{t("scan")}</figcaption>
              </figure>
              <div className="min-w-0 space-y-3">
                <p className="rounded-sm bg-sunken px-2.5 py-1.5 text-[0.8125rem] break-all">{data.url}</p>
                <div className="flex flex-wrap gap-2">
                  <Button variant="primary" onClick={() => void copy()}>{t(copied ? "copied" : "copy_link")}</Button>
                  <Button onClick={() => window.open(data.url!, "_blank", "noopener")}>{t("open_board")}</Button>
                </div>
                {data.created_at && <p className="text-[0.8125rem] text-muted">{t("link_since", { date: momentText(data.created_at, lang) })}</p>}
                <ul className="list-disc space-y-1 pl-4 text-[0.8125rem] text-muted"><li>{t("tip_home")}</li><li>{t("tip_awake")}</li></ul>
              </div>
            </div>
            <div className="space-y-2.5">
              <p className="text-sm text-muted">{t("link_keep")}</p>
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => ask({ title: t("new_link_q"), text: t("new_link_text"), action: t("new_link"), run: () => change("POST") })}>{t("new_link")}</Button>
                <Button variant="danger" onClick={() => ask({ title: t("off_q"), text: t("off_text"), action: t("switch_off"), run: () => change("DELETE") })}>{t("switch_off")}</Button>
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}
