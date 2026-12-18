"use client";
import { useEffect, useRef } from "react";
export default function PdfSource({
  file,
  page,
  password,
  y,
}: {
  file: File;
  page: number;
  password: string;
  y?: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null),
    box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let stopped = false;
    let task:
      ReturnType<(typeof import("pdfjs-dist"))["getDocument"]> | undefined;
    let render: { cancel: () => void } | undefined;
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
        task = pdfjs.getDocument({
          data: new Uint8Array(await file.arrayBuffer()),
          password: password || undefined,
          cMapUrl: "/pdfjs/cmaps/",
          cMapPacked: true,
          standardFontDataUrl: "/pdfjs/standard_fonts/",
        });
        const doc = await task.promise;
        if (stopped) return;
        const p = await doc.getPage(page);
        const viewport = p.getViewport({ scale: 0.65 });
        const c = canvas.current;
        if (!c) return;
        c.width = viewport.width;
        c.height = viewport.height;
        const ctx = c.getContext("2d");
        if (!ctx) return;
        const r = p.render({ canvas: c, canvasContext: ctx, viewport });
        render = r;
        await r.promise;
        if (stopped) return;
        if (y !== undefined) {
          const top = viewport.height - y * 0.65;
          ctx.fillStyle = "rgba(155,29,66,0.14)";
          ctx.fillRect(0, top - 10, viewport.width, 15);
          if (box.current) box.current.scrollTop = Math.max(0, top - 70);
        }
      } catch {
        /* The exact text remains visible if page rendering is unavailable. */
      }
    })();
    return () => {
      stopped = true;
      render?.cancel();
      void task?.destroy();
    };
  }, [file, page, password, y]);
  return (
    <div ref={box} className="pdf-frame" data-clarity-mask="true">
      <canvas
        ref={canvas}
        style={{ width: "100%", height: "auto" }}
        aria-label={"Original PDF page " + page}
      />
    </div>
  );
}
