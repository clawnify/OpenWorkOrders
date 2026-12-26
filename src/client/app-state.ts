import { createContext, useContext } from "react";
import type { ApiError, Settings } from "./api";
import { hasText, type Key, type T } from "./i18n";
import type { Question } from "./ui";

export type AppState = {
  settings: Settings;
  saveSettings: (change: Partial<Settings>) => Promise<void>;
  /** Today, in the company's time zone or the device's. */
  today: string;
  say: (text: string) => void;
  ask: (question: Question) => void;
};
export const AppContext = createContext<AppState | null>(null);
export const useApp = () => useContext(AppContext)!;

/** What to tell the person about a failed request, in their language when the
 *  server says which failure it was. */
export function problemText(e: ApiError, t: T): string {
  if (e.status === 0) return t("no_connection");
  const key = `err_${String(e.body.code)}`;
  return hasText(key) ? t(key as Key) : e.message || t("went_wrong");
}
