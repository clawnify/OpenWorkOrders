import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Maximize2, ZoomIn, ZoomOut } from "lucide-react";
import { useLang } from "./i18n";
import type { Pdf } from "./pdf";
import { Button, IconButton } from "./ui";

const STEPS = [1, 1.35, 1.8, 2.4, 3.2];

type Loaded = { kind: "pdf"; pdf: Pdf } | { kind: "image"; url: string };

/** Shows an order sheet, PDF or picture, and lets it be zoomed and dragged.
 *  `source` is an address or a file not sent yet. `big` is for gloves. */
export function SheetViewer({ source, big }: { source: string | Blob; big?: boolean }) {
  const { t } = useLang();
  const [loaded, setLoaded] = useState<Loaded | "failed" | null>(null);
  const [zoom, setZoom] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const pane = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(0);

  useEffect(() => {
    let live = true;
    let url = "";
    let pdf: Pdf | undefined;
    setLoaded(null);
    void (async () => {
      try {
        const blob = typeof source === "string" ? await fetch(source).then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status))))) : source;
        if (blob.type === "application/pdf") {
          const { openPdf } = await import("./pdf");
          pdf = await openPdf(await blob.arrayBuffer());
          if (live) setLoaded({ kind: "pdf", pdf });
          else void pdf.loadingTask.destroy();
        } else if (live) {
          url = URL.createObjectURL(blob);
          setLoaded({ kind: "image", url });
        }
      } catch {
        if (live) setLoaded("failed");
      }
    })();
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
      void pdf?.loadingTask.destroy();
    };
  }, [source, attempt]);

  useLayoutEffect(() => {
    const el = pane.current!;
    const measure = () => setFit(Math.max(0, el.clientWidth - 24));
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  const width = Math.round(fit * STEPS[zoom]);
  const size = big ? "h-14! w-14! [&>svg]:size-7!" : "";
  return (
    <div className="relative h-full min-h-0 min-w-0 bg-sunken">
      {/* Out of the flow: a zoomed sheet must not widen the page it is measured from. */}
      <div ref={pane} className="absolute inset-0 overflow-auto overscroll-contain" tabIndex={0} aria-label={t("sheet")}>
        <div className="mx-auto space-y-3 p-3" style={{ width: width + 24 }}>
          {loaded === null && <div aria-busy="true" className="flex aspect-[1/1.414] w-full justify-center rounded-sm bg-surface pt-16 text-sm text-muted">{t("loading_sheet")}</div>}
          {loaded === "failed" && (
            <div className="flex flex-col items-center gap-3 py-16 text-sm text-muted">
              {t("sheet_error")}
              <Button onClick={() => setAttempt(attempt + 1)}>{t("retry")}</Button>
            </div>
          )}
          {loaded && loaded !== "failed" && width > 0 && (loaded.kind === "image" ? (
            <img src={loaded.url} alt={t("sheet")} className="w-full rounded-sm bg-surface shadow-edge" onError={() => setLoaded("failed")} />
          ) : (
            Array.from({ length: loaded.pdf.numPages }, (_, i) => <Page key={i} pdf={loaded.pdf} number={i + 1} width={width} />)
          ))}
        </div>
      </div>
      {loaded && loaded !== "failed" && (
        <div className={`absolute right-3 bottom-3 flex gap-1 rounded-md bg-surface p-1 shadow-float ${big ? "" : "max-md:right-2"}`}>
          <IconButton label={t("zoom_out")} className={size} disabled={zoom === 0} onClick={() => setZoom(zoom - 1)}><ZoomOut /></IconButton>
          <IconButton label={t("fit")} className={size} disabled={zoom === 0} onClick={() => setZoom(0)}><Maximize2 /></IconButton>
          <IconButton label={t("zoom_in")} className={size} disabled={zoom === STEPS.length - 1} onClick={() => setZoom(zoom + 1)}><ZoomIn /></IconButton>
        </div>
      )}
    </div>
  );
}

/** One PDF page, drawn when it comes near the screen. */
function Page({ pdf, number, width }: { pdf: Pdf; number: number; width: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState(number === 1);
  const [ratio, setRatio] = useState(1.414);
  useEffect(() => {
    let live = true;
    void pdf.getPage(number).then((p) => {
      const v = p.getViewport({ scale: 1 });
      if (live) setRatio(v.height / v.width);
    }).catch(() => {});
    return () => { live = false; };
  }, [pdf, number]);
  useEffect(() => {
    if (near) return;
    const watch = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "800px" });
    watch.observe(canvas.current!);
    return () => watch.disconnect();
  }, [near]);
  useEffect(() => {
    if (!near) return;
    let stop = () => {};
    // Waits for a resize to settle, so dragging a window edge draws once.
    const timer = setTimeout(async () => {
      const { drawPage } = await import("./pdf");
      if (!canvas.current) return;
      const drawing = drawPage(pdf, number, canvas.current, width);
      stop = drawing.stop;
      await drawing.done.catch(() => {});
    }, 60);
    return () => { clearTimeout(timer); stop(); };
  }, [near, pdf, number, width]);
  return <canvas ref={canvas} className="block w-full rounded-sm bg-white shadow-edge" style={{ height: width * ratio }} />;
}
