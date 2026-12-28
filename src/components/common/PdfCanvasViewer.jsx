import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export default function PdfCanvasViewer({ data, onError }) {
  const containerRef = useRef(null);
  const [status, setStatus] = useState('loading');
  const [pageCount, setPageCount] = useState(0);

  useEffect(() => {
    if (!data) return undefined;

    let cancelled = false;
    let loadingTask = null;
    let pdfDoc = null;
    let activeRenderTask = null;

    setStatus('loading');
    setPageCount(0);

    const render = async () => {
      try {
        // Clone Uint8Array so pdf.js worker transfer does not detach the caller's buffer
        const bytes = data instanceof Uint8Array ? new Uint8Array(data) : new Uint8Array(data);
        loadingTask = pdfjsLib.getDocument({ data: bytes });
        pdfDoc = await loadingTask.promise;
        if (cancelled) return;

        const total = pdfDoc.numPages;
        setPageCount(total);

        const container = containerRef.current;
        if (!container) return;
        container.innerHTML = '';

        const measuredWidth = container.clientWidth;
        const targetWidth = measuredWidth > 0 ? Math.min(Math.max(measuredWidth, 320), 720) : 720;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        for (let pageNum = 1; pageNum <= total; pageNum += 1) {
          if (cancelled) return;
          const page = await pdfDoc.getPage(pageNum);
          if (cancelled) return;

          const baseViewport = page.getViewport({ scale: 1 });
          const cssScale = targetWidth / baseViewport.width;
          const renderViewport = page.getViewport({ scale: cssScale * dpr });

          const canvas = document.createElement('canvas');
          canvas.width = Math.floor(renderViewport.width);
          canvas.height = Math.floor(renderViewport.height);
          canvas.style.width = '100%';
          canvas.style.maxWidth = `${Math.round(targetWidth)}px`;
          canvas.style.height = 'auto';
          canvas.className = 'block mx-auto rounded-xl shadow-md border border-slate-200 bg-white';

          const ctx = canvas.getContext('2d');
          container.appendChild(canvas);

          activeRenderTask = page.render({
            canvasContext: ctx,
            viewport: renderViewport,
          });
          await activeRenderTask.promise;
          activeRenderTask = null;
        }

        if (!cancelled) {
          setStatus('ready');
        }
      } catch (err) {
        if (!cancelled && err?.name !== 'RenderingCancelledException') {
          console.warn('[PdfCanvasViewer] Render failed:', err?.message);
          setStatus('error');
          onError?.(err);
        }
      }
    };

    render();

    return () => {
      cancelled = true;
      try {
        if (typeof activeRenderTask?.cancel === 'function') {
          activeRenderTask.cancel();
        }
      } catch {
        // Ignore cancel errors
      }
      try {
        if (typeof pdfDoc?.destroy === 'function') {
          Promise.resolve(pdfDoc.destroy()).catch(() => {});
        } else if (typeof loadingTask?.destroy === 'function') {
          Promise.resolve(loadingTask.destroy()).catch(() => {});
        }
      } catch {
        // Ignore cleanup errors
      }
    };
  }, [data, onError]);

  if (status === 'error') return null;

  return (
    <div className="space-y-3">
      {status === 'loading' && (
        <div className="py-12 text-center text-xs text-slate-600 dark:text-slate-300">
          Memuat tampilan PDF asli...
        </div>
      )}
      <div
        ref={containerRef}
        className={`space-y-4 ${status === 'loading' ? 'hidden' : 'block'}`}
      />
      {status === 'ready' && pageCount > 1 && (
        <div className="text-center text-[11px] text-slate-500 dark:text-slate-400">
          Menampilkan {pageCount} halaman PDF asli
        </div>
      )}
    </div>
  );
}
