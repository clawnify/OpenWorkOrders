import { useCallback, useEffect, useRef, useState } from "react";
import type { z } from "@clawnify/app";
import type { Order as OrderSchema, OrderDetail as DetailSchema } from "../server/orders";
import type { Draft as DraftSchema } from "../server/reader";
import type { Lang } from "./i18n";

export type Status = "todo" | "in_progress" | "done";
export type Order = z.infer<typeof OrderSchema>;
export type Item = z.infer<typeof DetailSchema>["items"][number];
export type OrderDetail = z.infer<typeof DetailSchema>;
export type Draft = z.infer<typeof DraftSchema>;
export type Column = { total: number; orders: Order[] };
export type Board = { today: string; language: Lang; late: number; columns: Record<Status, Column> };
export type Settings = { company: string; language: Lang; timezone: string; reading_notes: string };
export type FloorLink = { url: string | null; created_at: string | null };

/** What a failed request came to. `status` 0 means no answer came. */
export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly body: Record<string, unknown> = {}) {
    super(message);
  }
}

export async function api<R>(path: string, init: { method?: string; json?: unknown; file?: Blob; /** Give up after this many ms. */ limit?: number } = {}): Promise<R> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: init.method ?? "GET",
      headers: init.json !== undefined ? { "Content-Type": "application/json" } : init.file ? { "Content-Type": init.file.type } : undefined,
      body: init.json !== undefined ? JSON.stringify(init.json) : init.file,
      signal: init.limit ? AbortSignal.timeout(init.limit) : undefined,
    });
  } catch {
    throw new ApiError("", 0);
  }
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) throw new ApiError(typeof data.error === "string" ? data.error : "", res.status, data);
  return data as R;
}

export const deviceZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** Loads a path and keeps it fresh: every `every` ms while the page is in
 *  view, at once when it comes back into view, and on `reload`. The last good
 *  answer stays on screen when a refresh fails. */
export function useLive<R>(path: string, every = 0) {
  const [state, setState] = useState<{ path: string; data?: R; error?: ApiError; at?: number }>({ path });
  const latest = useRef(0);
  const load = useCallback(async () => {
    const mine = ++latest.current;
    try {
      const data = await api<R>(path);
      if (mine === latest.current) setState({ path, data, at: Date.now() });
    } catch (e) {
      if (mine === latest.current) setState((s) => ({ ...(s.path === path ? s : { path }), error: e as ApiError }));
    }
  }, [path]);
  const put = useCallback((data: R) => {
    latest.current++; // an answer already on its way is older than this one
    setState({ path, data, at: Date.now() });
  }, [path]);
  useEffect(() => {
    void load();
    const inView = () => { if (document.visibilityState === "visible") void load(); };
    const timer = every ? setInterval(inView, every) : undefined;
    document.addEventListener("visibilitychange", inView);
    return () => {
      latest.current++;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", inView);
    };
  }, [load, every]);
  const now = state.path === path ? state : { path };
  return { ...(now as typeof state), reload: load, put };
}

const LONGEST = 2600;

/** A photo at a size that is still easy to read and quick to send. PDFs and
 *  small pictures go as they are. */
export async function prepare(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  const picture = await createImageBitmap(file).catch(() => null);
  if (!picture) return file;
  const scale = Math.min(1, LONGEST / Math.max(picture.width, picture.height));
  const usable = ["image/jpeg", "image/png", "image/webp"].includes(file.type);
  if (scale === 1 && usable && file.size < 3_000_000) return file;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  canvas.getContext("2d")!.drawImage(picture, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.88));
  return blob ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
}

export const ACCEPT = "application/pdf,image/*";
