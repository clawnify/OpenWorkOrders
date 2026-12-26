// Draws PDF pages on canvases. A browser's own PDF viewer is no use here:
// Android tablets have none that works inside a page. Loaded only when a PDF
// is opened. The legacy build runs on the older browsers tablets keep.
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import worker from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";

pdfjs.GlobalWorkerOptions.workerSrc = worker;

export type Pdf = pdfjs.PDFDocumentProxy;

export const openPdf = (data: ArrayBuffer): Promise<Pdf> =>
  pdfjs.getDocument({ data, wasmUrl: "/pdfjs/wasm/", iccUrl: "/pdfjs/iccs/", standardFontDataUrl: "/pdfjs/standard_fonts/" }).promise;

const MOST_PIXELS = 12_000_000; // past this, tablets refuse the canvas and show it blank

/** Draws one page `width` CSS pixels wide. Returns how to stop. */
export function drawPage(pdf: Pdf, number: number, canvas: HTMLCanvasElement, width: number): { done: Promise<void>; stop: () => void } {
  let task: pdfjs.RenderTask | undefined;
  let stopped = false;
  const done = (async () => {
    const page = await pdf.getPage(number);
    const natural = page.getViewport({ scale: 1 });
    let scale = (width / natural.width) * Math.min(window.devicePixelRatio || 1, 2);
    scale = Math.min(scale, Math.sqrt(MOST_PIXELS / (natural.width * natural.height)));
    const viewport = page.getViewport({ scale });
    if (stopped) return;
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    task = page.render({ canvas, viewport });
    await task.promise;
  })().catch((e) => {
    if (!stopped) throw e;
  });
  return { done, stop: () => { stopped = true; task?.cancel(); } };
}
