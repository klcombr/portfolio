import { useEffect, useRef } from 'react';
import { useReducedMotion } from '../lib/useReducedMotion';

type Blob = {
  bx: number;
  by: number;
  radius: number;
  speed: number;
  phase: number;
  alpha: number;
  drift: number;
};

/**
 * Volumetric-looking fog built from pre-blurred sprites. No shaders, no
 * full-screen filters — a dozen additive blobs per frame on a capped DPR.
 */
export default function CloudField({
  className,
  progressRef,
}: {
  className?: string;
  progressRef: { current: number };
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let raf = 0;
    let visible = false;
    let destroyed = false;

    const sprite = makeSprite();
    let blobs: Blob[] = [];

    function makeSprite() {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const g = c.getContext('2d')!;
      const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
      grad.addColorStop(0, 'rgba(255,255,255,0.55)');
      grad.addColorStop(0.35, 'rgba(255,255,255,0.3)');
      grad.addColorStop(0.68, 'rgba(255,255,255,0.11)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 256, 256);
      return c;
    }

    function layout() {
      const rect = canvas!.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas!.width = Math.max(1, Math.round(width * dpr));
      canvas!.height = Math.max(1, Math.round(height * dpr));
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = width < 760 ? 8 : 13;
      blobs = Array.from({ length: count }, (_, i) => {
        const side = i % 3 === 0 ? 0.5 : i % 2 === 0 ? 0.06 : 0.94;
        return {
          bx: side + (Math.random() - 0.5) * 0.18,
          by: 0.12 + Math.random() * 0.8,
          radius: Math.min(width, height) * (0.3 + Math.random() * 0.42),
          speed: 0.05 + Math.random() * 0.11,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.1 + Math.random() * 0.28,
          drift: (Math.random() - 0.5) * 0.05,
        };
      });
    }

    function draw(time: number) {
      const p = Math.min(1, Math.max(0, progressRef.current ?? 0));
      ctx!.clearRect(0, 0, width, height);
      if (p <= 0.001) return;

      ctx!.globalCompositeOperation = 'lighter';

      for (const b of blobs) {
        // Blobs start at the edges and slide inward as the scene settles.
        const inward = Math.sign(0.5 - b.bx) * 0.12 * p;
        const x = (b.bx + inward + Math.sin(time * b.speed + b.phase) * 0.035 + b.drift * p) * width;
        const y = (b.by + Math.cos(time * b.speed * 0.8 + b.phase) * 0.03) * height;
        const r = b.radius * (0.85 + 0.25 * p);
        const pulse = 0.72 + 0.28 * Math.sin(time * b.speed * 1.7 + b.phase);
        const alpha = b.alpha * p * pulse * 0.5;

        ctx!.globalAlpha = alpha;
        ctx!.drawImage(sprite, x - r, y - r, r * 2, r * 2);
      }

      ctx!.globalCompositeOperation = 'source-over';
      ctx!.globalAlpha = 1;
    }

    function loop(now: number) {
      if (destroyed) return;
      raf = requestAnimationFrame(loop);
      if (!visible) return;
      draw(now / 1000);
    }

    layout();
    if (reduced) {
      progressRef.current = 1;
      draw(0);
    } else {
      raf = requestAnimationFrame(loop);
    }

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
      },
      { rootMargin: '100px' },
    );
    io.observe(canvas);

    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        layout();
        if (reduced) draw(0);
      }, 200);
    };
    window.addEventListener('resize', onResize);

    return () => {
      destroyed = true;
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener('resize', onResize);
      window.clearTimeout(resizeTimer);
    };
  }, [progressRef, reduced]);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
