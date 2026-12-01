/** A reference picture behind the drawing. Never part of the export. */
export interface Background {
  /** Image as a data URL (a PDF page is drawn to a picture first). */
  src: string;
  /** Native size in pixels. */
  pxW: number;
  pxH: number;
  /** World placement (cm): top-left corner and width; height follows the picture's proportions. */
  x: number;
  y: number;
  width: number;
  opacity: number;
  visible: boolean;
  /** Degrees clockwise, turned about the picture's centre. */
  rotation: number;
  /** For a PDF: which page it is and how many there are. */
  pdf?: { pages: number; page: number };
}

type PdfJs = typeof import("pdfjs-dist");
let pdfjs: PdfJs | null = null;

async function loadPdfJs(): Promise<PdfJs> {
  if (!pdfjs) {
    pdfjs = (await import("pdfjs-dist/legacy/build/pdf.mjs")) as unknown as PdfJs;
    // The worker is a copy of pdfjs-dist's own, served from /public (keep it in step with the installed version).
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  }
  return pdfjs;
}

const readDataUrl = (file: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Couldn't read that file."));
    reader.readAsDataURL(file);
  });

function imageSize(src: string): Promise<{ w: number; h: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => reject(new Error("That picture couldn't be opened."));
    img.src = src;
  });
}

export async function renderPdfPage(buffer: ArrayBuffer, page: number): Promise<{ src: string; pxW: number; pxH: number; pages: number }> {
  const lib = await loadPdfJs();
  const pdf = await lib.getDocument({ data: new Uint8Array(buffer.slice(0)) }).promise;
  const n = Math.min(Math.max(1, page), pdf.numPages);
  const pg = await pdf.getPage(n);
  const base = pg.getViewport({ scale: 1 });
  const scale = Math.min(3, 3200 / Math.max(base.width, base.height));
  const viewport = pg.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await pg.render({ canvasContext: ctx, viewport }).promise;
  return { src: canvas.toDataURL("image/png"), pxW: canvas.width, pxH: canvas.height, pages: pdf.numPages };
}

/** Opens a JPG / PNG / PDF as a background, sized to 2000 cm wide until the user sets the real scale. */
export async function loadBackground(file: File, pdfBuffer?: { current: ArrayBuffer | null }): Promise<Background> {
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  if (isPdf) {
    const buffer = await file.arrayBuffer();
    if (pdfBuffer) pdfBuffer.current = buffer;
    const r = await renderPdfPage(buffer, 1);
    return { src: r.src, pxW: r.pxW, pxH: r.pxH, x: 0, y: 0, width: 2000, opacity: 0.45, visible: true, rotation: 0, pdf: { pages: r.pages, page: 1 } };
  }
  if (!/^image\/(jpeg|png)$/.test(file.type) && !/\.(jpe?g|png)$/i.test(file.name)) throw new Error("Use a JPG, PNG or PDF file.");
  const src = await readDataUrl(file);
  const { w, h } = await imageSize(src);
  return { src, pxW: w, pxH: h, x: 0, y: 0, width: 2000, opacity: 0.45, visible: true, rotation: 0 };
}
