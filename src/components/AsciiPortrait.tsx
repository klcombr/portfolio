import { useEffect, useRef } from 'react';
import { useReducedMotion } from '../lib/useReducedMotion';

const CHARSET = ' .:-=+*#%@';

/**
 * Renders the source bitmap as a character matrix sampled from real pixels.
 * The finished matrix is baked once into an offscreen canvas; scrolling only
 * clips it, so the reveal costs a single drawImage per frame.
 */
export default function AsciiPortrait({
  src,
  progressRef,
  className,
}: {
  src: string;
  progressRef: { current: number };
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let destroyed = false;
    let raf = 0;
    let visible = false;
    let ready = false;

    let baked: HTMLCanvasElement | null = null;
    let rows = 0;
    let charH = 0;
    let cssW = 0;
    let cssH = 0;
    let dpr = 1;
    let lastReveal = -1;

    const image = new Image();
    image.decoding = 'async';

    function build() {
      if (!image.complete || !image.naturalWidth) return;
      const rect = canvas!.getBoundingClientRect();
      if (rect.width < 8 || rect.height < 8) return;

      cssW = rect.width;
      cssH = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas!.width = Math.round(cssW * dpr);
      canvas!.height = Math.round(cssH * dpr);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);

      const cols = cssW < 320 ? 34 : cssW < 440 ? 46 : 56;
      rows = Math.max(12, Math.round(cols * (cssH / cssW)));

      const sample = document.createElement('canvas');
      sample.width = cols;
      sample.height = rows;
      const sctx = sample.getContext('2d', { willReadFrequently: true });
      if (!sctx) return;

      sctx.drawImage(image, 0, 0, cols, rows);
      const pixels = sctx.getImageData(0, 0, cols, rows).data;

      // Pull a little more contrast out of the source so the matrix reads clearly.
      const lum = new Float32Array(cols * rows);
      let max = 0;
      for (let i = 0; i < lum.length; i++) {
        const r = pixels[i * 4];
        const g = pixels[i * 4 + 1];
        const b = pixels[i * 4 + 2];
        const value = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        lum[i] = value;
        if (value > max) max = value;
      }
      const gain = max > 0.04 ? Math.min(1.65, 1 / max) : 1;

      const off = document.createElement('canvas');
      off.width = Math.round(cssW * dpr);
      off.height = Math.round(cssH * dpr);
      const octx = off.getContext('2d');
      if (!octx) return;
      octx.setTransform(dpr, 0, 0, dpr, 0, 0);

      charH = cssH / rows;
      const charW = cssW / cols;
      const fontSize = charH * 0.94;
      octx.font = `500 ${fontSize}px "DM Mono", ui-monospace, monospace`;
      octx.textBaseline = 'middle';
      octx.textAlign = 'center';
      octx.fillStyle = '#f2f2f2';

      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const value = Math.min(1, lum[y * cols + x] * gain);
          if (value < 0.055) continue;
          const glyph = CHARSET[Math.min(CHARSET.length - 1, Math.round(value * (CHARSET.length - 1)))];
          if (!glyph.trim()) continue;
          octx.globalAlpha = 0.72 + Math.min(1, value + 0.1) * 0.28;
          octx.fillText(glyph, (x + 0.5) * charW, (y + 0.5) * charH);
        }
      }
      octx.globalAlpha = 1;

      baked = off;
      ready = true;
      lastReveal = -1;
      draw(true);
    }

    function draw(force = false) {
      if (!baked || !ready) return;
      const progress = reduced ? 1 : Math.min(1, Math.max(0, progressRef.current ?? 0));
      if (!force && Math.abs(progress - lastReveal) < 0.0015) return;
      lastReveal = progress;

      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx!.clearRect(0, 0, cssW, cssH);

      const revealH = Math.max(0.001, progress * cssH);
      ctx!.save();
      ctx!.beginPath();
      ctx!.rect(0, 0, cssW, revealH);
      ctx!.clip();
      ctx!.drawImage(baked, 0, 0, cssW, cssH);
      ctx!.restore();

      // Scan boundary: a thin red trace where the matrix is being written.
      if (progress > 0.005 && progress < 0.995) {
        const y = revealH;
        const grad = ctx!.createLinearGradient(0, 0, cssW, 0);
        grad.addColorStop(0, 'rgba(255,51,51,0)');
        grad.addColorStop(0.2, 'rgba(255,51,51,0.75)');
        grad.addColorStop(0.8, 'rgba(255,51,51,0.75)');
        grad.addColorStop(1, 'rgba(255,51,51,0)');
        ctx!.fillStyle = grad;
        ctx!.fillRect(0, y, cssW, 1);
        ctx!.globalAlpha = 0.16;
        ctx!.fillRect(0, y - 8, cssW, 8);
        ctx!.globalAlpha = 1;
      }
    }

    function loop() {
      if (destroyed || !visible) return;
      raf = requestAnimationFrame(loop);
      draw();
    }

    const onLoad = () => {
      const host = canvas!.parentElement;
      if (host && image.naturalWidth) {
        host.style.aspectRatio = `${image.naturalWidth} / ${image.naturalHeight}`;
      }
      build();
    };
    image.onload = onLoad;
    image.src = src;
    if (image.complete && image.naturalWidth) onLoad();

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible && !destroyed) {
          cancelAnimationFrame(raf);
          raf = requestAnimationFrame(loop);
        }
      },
      { rootMargin: '80px' },
    );
    io.observe(canvas);

    const ro = new ResizeObserver(() => build());
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const onResize = () => draw(true);
    window.addEventListener('resize', onResize);

    return () => {
      destroyed = true;
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener('resize', onResize);
      image.onload = null;
    };
  }, [src, progressRef, reduced]);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
