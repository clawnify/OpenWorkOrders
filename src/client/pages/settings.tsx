import { useMemo, useRef, useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import { Command } from "cmdk";
import { Check, ChevronsUpDown } from "lucide-react";
import { deviceZone, type Settings } from "../api";
import { useApp } from "../app-state";
import { useLang } from "../i18n";
import { Field, TextArea, TextField, Toolbar } from "../ui";

export function SettingsPage() {
  const { t } = useLang();
  const { settings, saveSettings } = useApp();
  const [company, setCompany] = useState(settings.company);
  const [notes, setNotes] = useState(settings.reading_notes);
  const [saved, setSaved] = useState<keyof Settings | null>(null);
  const save = async (change: Partial<Settings>) => {
    const key = Object.keys(change)[0] as keyof Settings;
    if (change[key] === settings[key]) return;
    try {
      await saveSettings(change);
      setSaved(key);
    } catch { /* already said */ }
  };
  const hint = (key: keyof Settings, text: string) => (saved === key ? t("saved") : text);
  return (
    <>
      <Toolbar title={t("settings")} />
      <div className="max-w-xl space-y-5 p-4">
        <Field label={t("company")} hint={hint("company", t("company_hint"))}>
          <TextField value={company} onChange={setCompany} maxLength={200} onBlur={() => void save({ company: company.trim() })} />
        </Field>
        <Field label={t("reading_notes")} hint={hint("reading_notes", t("reading_notes_hint"))}>
          <TextArea rows={5} maxLength={4000} placeholder={t("reading_notes_placeholder")} value={notes} onChange={setNotes} onBlur={() => void save({ reading_notes: notes.trim() })} />
        </Field>
        <div>
          <span className="mb-1 block text-[0.8125rem] font-medium">{t("language")}</span>
          <div role="radiogroup" aria-label={t("language")} className="inline-flex gap-0.5 rounded-[10px] bg-sunken p-0.5">
            {([["en", "English"], ["it", "Italiano"]] as const).map(([code, name]) => (
              <button key={code} type="button" role="radio" aria-checked={settings.language === code} lang={code} onClick={() => void save({ language: code })}
                className={`h-7 rounded-sm px-2.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-ring ${settings.language === code ? "bg-surface shadow-raised" : "text-muted hover:text-foreground"}`}>
                {name}
              </button>
            ))}
          </div>
          <span className="mt-1 block text-[0.8125rem] text-muted">{hint("language", t("language_hint"))}</span>
        </div>
        <div>
          <span className="mb-1 block text-[0.8125rem] font-medium">{t("timezone")}</span>
          <ZonePick value={settings.timezone} onChange={(timezone) => void save({ timezone })} />
          <span className="mt-1 block text-[0.8125rem] text-muted">{hint("timezone", t("timezone_hint"))}</span>
        </div>
      </div>
    </>
  );
}

const zoneName = (z: string) => z.replace(/_/g, " ");
/** Names that hold what was typed, those starting with it first. */
function match(name: string, typed: string): number {
  const at = name.toLowerCase().indexOf(typed.trim().toLowerCase());
  return at < 0 ? 0 : at === 0 || /[/ ]/.test(name[at - 1]) ? 1 : 0.5;
}

function ZonePick({ value, onChange }: { value: string; onChange: (z: string) => void }) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  // The zone of this computer comes first: it is nearly always the one.
  const zones = useMemo(() => ["", ...new Set([deviceZone(), ...Intl.supportedValuesOf("timeZone")])], []);
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button type="button" aria-label={t("timezone")} className="flex h-8 w-72 max-w-full items-center justify-between rounded-sm bg-surface px-2.5 text-sm shadow-edge focus-visible:outline-2 focus-visible:outline-ring">
          <span className="truncate">{value ? zoneName(value) : t("device_zone")}</span>
          <ChevronsUpDown className="size-4 shrink-0 text-muted" aria-hidden />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="start" sideOffset={6} collisionPadding={12} className="z-50 w-72 overflow-hidden rounded-md bg-surface shadow-float">
          <Command filter={match}>
            <Command.Input onValueChange={() => requestAnimationFrame(() => list.current?.scrollTo(0, 0))} placeholder={t("search_zone")} className="h-10 w-full border-b border-rule bg-transparent px-3 text-sm outline-none placeholder:text-faint" />
            <Command.List ref={list} className="h-64 overflow-y-auto p-1" /* one height, or the list jumps to the other side of its button as it shrinks */>
              <Command.Empty className="px-3 py-6 text-center text-sm text-muted">{t("no_zone")}</Command.Empty>
              {zones.map((z) => (
                <Command.Item key={z} value={z ? zoneName(z) : t("device_zone")} onSelect={() => { setOpen(false); onChange(z); }}
                  className="flex h-8 cursor-pointer items-center justify-between rounded-sm px-2 text-sm data-[selected=true]:bg-sunken">
                  {z ? zoneName(z) : t("device_zone")}
                  {z === value && <Check className="size-4" aria-hidden />}
                </Command.Item>
              ))}
            </Command.List>
          </Command>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
