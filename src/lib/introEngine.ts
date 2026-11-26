/**
 * KL opening sequence — Canvas 2D.
 *
 * 1. ambient dust drifts across the city
 * 2. particles launch from scattered positions, arc toward the letterform
 * 3. they converge, settle and keep a slow shimmer
 * 4. embers orbit the logo, one soft flash marks the lock-up
 *
 * Everything is sized in CSS pixels and scaled by a capped DPR so the sequence
 * stays cheap on integrated graphics.
 */

type Particle = {
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  cx: number;
  cy: number;
  delay: number;
  dur: number;
  size: number;
  hue: 'white' | 'red';
  phase: number;
  drift: number;
  alpha: number;
};

type Dust = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  a: number;
  red: boolean;
};

type Ember = {
  angle: number;
  radius: number;
  speed: number;
  size: number;
  phase: number;
};

export type IntroEngine = {
  destroy: () => void;
};

const TARGET_FILL = 0.42;

export function createIntroEngine(
  canvas: HTMLCanvasElement,
  opts: { reducedMotion: boolean },
): IntroEngine {
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return { destroy: () => {} };

  const reduced = opts.reducedMotion;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let fontSize = 200;
  let centerX = 0;
  let centerY = 0;

  let particles: Particle[] = [];
  let dust: Dust[] = [];
  let embers: Ember[] = [];
  let raf = 0;
  let destroyed = false;
  let visible = true;
  let startAt = performance.now();
  let lastFrame = startAt;

  const glowSprite = makeSprite(0.22);

  function makeSprite(core = 0.55): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 32;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(core, 'rgba(255,255,255,0.85)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 32, 32);
    return c;
  }

  function sampleTargets(): Array<{ x: number; y: number }> {
    const off = document.createElement('canvas');
    const pad = fontSize * 0.7;
    off.width = Math.max(4, Math.round(fontSize * 2.4 + pad));
    off.height = Math.max(4, Math.round(fontSize * 1.5 + pad));
    const g = off.getContext('2d', { willReadFrequently: true });
    if (!g) return [];

    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `700 ${fontSize}px "Space Grotesk", system-ui, sans-serif`;
    g.fillText('KL', off.width / 2, off.height / 2);

    const data = g.getImageData(0, 0, off.width, off.height).data;
    // Must be an integer: a fractional step reads undefined pixel entries.
    const step = Math.max(3, Math.round(fontSize / 48));
    const points: Array<{ x: number; y: number }> = [];

    for (let y = 0; y < off.height; y += step) {
      for (let x = 0; x < off.width; x += step) {
        const alpha = data[(y * off.width + x) * 4 + 3];
        if (alpha > 130) {
          points.push({
            x: centerX + (x - off.width / 2) + (Math.random() - 0.5) * 1.2,
            y: centerY + (y - off.height / 2) + (Math.random() - 0.5) * 1.2,
          });
        }
      }
    }

    for (let i = points.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [points[i], points[j]] = [points[j], points[i]];
    }

    const limit = Math.round(
      Math.min(points.length, (width < 760 ? 420 : 900) * TARGET_FILL * 2.4),
    );
    return points.slice(0, limit);
  }

  function layout() {
    const rect = canvas.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
    dpr = Math.min(window.devicePixelRatio || 1, width < 760 ? 1.5 : 1.75);
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);

    centerX = width / 2;
    centerY = height * 0.44;
    fontSize = Math.min(
      Math.max(74, width * 0.315),
      height * 0.4,
      320,
    );

    const targets = sampleTargets();
    const reach = Math.hypot(width, height) * 0.62;

    particles = targets.map((t, i) => {
      const angle = Math.random() * Math.PI * 2;
      const radius = reach * (0.28 + Math.random() * 0.62);
      const sx = centerX + Math.cos(angle) * radius;
      const sy = centerY + Math.sin(angle) * radius * 0.72;
      const mx = (sx + t.x) / 2;
      const my = (sy + t.y) / 2;
      const nx = -(t.y - sy);
      const ny = t.x - sx;
      const nlen = Math.hypot(nx, ny) || 1;
      const bend = (Math.random() - 0.5) * Math.min(220, Math.hypot(t.x - sx, t.y - sy) * 0.35);

      return {
        sx,
        sy,
        tx: t.x,
        ty: t.y,
        cx: mx + (nx / nlen) * bend,
        cy: my + (ny / nlen) * bend,
        delay: (i / Math.max(1, targets.length)) * 0.42 + Math.random() * 0.12,
        dur: 0.82 + Math.random() * 0.5,
        size: 0.7 + Math.random() * 1.5,
        hue: Math.random() < 0.1 ? 'red' : 'white',
        phase: Math.random() * Math.PI * 2,
        drift: 0.7 + Math.random() * 2.2,
        alpha: 0.5 + Math.random() * 0.5,
      };
    });

    dust = Array.from({ length: width < 760 ? 34 : 64 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 7,
      vy: (Math.random() - 0.5) * 5 - 1.5,
      r: 0.4 + Math.random() * 1.1,
      a: 0.06 + Math.random() * 0.22,
      red: Math.random() < 0.12,
    }));

    embers = Array.from({ length: width < 760 ? 10 : 20 }, () => ({
      angle: Math.random() * Math.PI * 2,
      radius: fontSize * (0.55 + Math.random() * 0.5),
      speed: (Math.random() - 0.5) * 0.12,
      size: 0.5 + Math.random() * 1.1,
      phase: Math.random() * Math.PI * 2,
    }));

    startAt = performance.now();
  }

  function bezier(p: Particle, k: number) {
    const ik = 1 - k;
    return {
      x: ik * ik * p.sx + 2 * ik * k * p.cx + k * k * p.tx,
      y: ik * ik * p.sy + 2 * ik * k * p.cy + k * k * p.ty,
    };
  }

  function easeInOutQuint(t: number) {
    return t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2;
  }

  function drawWordmark(alpha: number) {
    if (alpha <= 0.001) return;
    ctx!.globalAlpha = alpha;
    ctx!.font = `700 ${fontSize}px "Space Grotesk", system-ui, sans-serif`;
    ctx!.textAlign = 'center';
    ctx!.textBaseline = 'middle';
    ctx!.fillStyle = '#f2f2f2';
    ctx!.fillText('KL', centerX, centerY);
    ctx!.globalAlpha = 1;
  }

  function drawSprite(x: number, y: number, size: number, alpha: number, red: boolean) {
    const s = size * 3.4;
    ctx!.globalAlpha = alpha;
    if (red) {
      ctx!.globalCompositeOperation = 'lighter';
      ctx!.filter = 'none';
    }
    // Canvas filters are not used: tint by drawing a red disc under a white glow.
    if (red) {
      ctx!.globalAlpha = alpha * 0.9;
      ctx!.fillStyle = '#ff3333';
      ctx!.beginPath();
      ctx!.arc(x, y, Math.max(0.6, size * 0.8), 0, Math.PI * 2);
      ctx!.fill();
      ctx!.globalAlpha = alpha * 0.5;
      ctx!.drawImage(glowSprite, x - s * 0.6, y - s * 0.6, s * 1.2, s * 1.2);
    } else {
      ctx!.drawImage(glowSprite, x - s, y - s, s * 2, s * 2);
      ctx!.globalAlpha = alpha;
      ctx!.fillStyle = '#ffffff';
      ctx!.beginPath();
      ctx!.arc(x, y, Math.max(0.55, size * 0.62), 0, Math.PI * 2);
      ctx!.fill();
    }
    ctx!.globalAlpha = 1;
  }

  function frame(now: number) {
    if (destroyed) return;
    raf = requestAnimationFrame(frame);
    if (!visible) return;

    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;

    ctx!.clearRect(0, 0, width, height);

    // --- ambient dust (always alive) ---
    ctx!.globalCompositeOperation = 'lighter';
    for (const d of dust) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.x < -20) d.x = width + 20;
      if (d.x > width + 20) d.x = -20;
      if (d.y < -20) d.y = height + 20;
      if (d.y > height + 20) d.y = -20;
      ctx!.globalAlpha = d.a;
      ctx!.fillStyle = d.red ? '#ff4d4d' : '#ffffff';
      ctx!.beginPath();
      ctx!.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx!.fill();
    }

    const t = (now - startAt) / 1000;
    const settleProgress = Math.min(1, Math.max(0, (t - 1.15) / 0.9));
    drawWordmark(0.015 + settleProgress * 0.07);

    // --- convergence ---
    let settled = 0;
    for (const p of particles) {
      const raw = (t - p.delay) / p.dur;
      const k = raw <= 0 ? 0 : raw >= 1 ? 1 : easeInOutQuint(raw);
      if (k >= 1) settled++;

      const pos = bezier(p, k);

      // Motion streak while the particle is still travelling.
      if (k > 0.02 && k < 0.97) {
        const prev = bezier(p, Math.max(0, k - 0.055));
        ctx!.globalAlpha = 0.2 * p.alpha;
        ctx!.strokeStyle = p.hue === 'red' ? '#ff4a4a' : '#ffffff';
        ctx!.lineWidth = 1;
        ctx!.beginPath();
        ctx!.moveTo(prev.x, prev.y);
        ctx!.lineTo(pos.x, pos.y);
        ctx!.stroke();
        ctx!.globalAlpha = 1;
      }

      const shimmer = k >= 1 ? 1.2 : 0;
      const wobbleX = Math.sin(t * p.drift * 1.6 + p.phase) * shimmer;
      const wobbleY = Math.cos(t * p.drift * 1.35 + p.phase * 1.4) * shimmer;
      const launchFade = raw <= 0 ? 0.35 : 1;
      const alpha = (0.28 + k * 0.52) * p.alpha * launchFade;

      drawSprite(pos.x + wobbleX, pos.y + wobbleY, p.size * (0.62 + k * 0.3), alpha, p.hue === 'red');
    }

    // --- orbiting embers ---
    if (settleProgress > 0.15) {
      const emberAlpha = (settleProgress - 0.15) / 0.85;
      for (const e of embers) {
        e.angle += e.speed * dt;
        const x = centerX + Math.cos(e.angle) * e.radius * 1.9;
        const y = centerY + Math.sin(e.angle) * e.radius * 0.62;
        const flicker = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.4 + e.phase));
        drawSprite(x, y, e.size * 0.9, emberAlpha * flicker * 0.5, true);
      }
    }

    // --- lock-up flash ---
    if (settled >= particles.length && t > 1.9 && t < 3.0) {
      const flash = Math.max(0, 1 - (t - 1.9) / 1.1);
      const radius = fontSize * (1.1 + (1 - flash) * 0.5);
      const grad = ctx!.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius);
      grad.addColorStop(0, `rgba(255,255,255,${0.16 * flash * flash})`);
      grad.addColorStop(0.4, `rgba(255,90,90,${0.07 * flash * flash})`);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx!.globalAlpha = 1;
      ctx!.fillStyle = grad;
      ctx!.beginPath();
      ctx!.arc(centerX, centerY, radius, 0, Math.PI * 2);
      ctx!.fill();
    }

    ctx!.globalCompositeOperation = 'source-over';
    ctx!.globalAlpha = 1;
  }

  function renderStatic() {
    ctx!.clearRect(0, 0, width, height);
    drawWordmark(0.9);
    ctx!.globalCompositeOperation = 'lighter';
    for (const p of particles) {
      drawSprite(p.tx, p.ty, p.size, p.alpha * 0.85, p.hue === 'red');
    }
    for (const e of embers) {
      drawSprite(
        centerX + Math.cos(e.angle) * e.radius * 1.9,
        centerY + Math.sin(e.angle) * e.radius * 0.62,
        e.size * 0.8,
        0.3,
        true,
      );
    }
    ctx!.globalCompositeOperation = 'source-over';
    ctx!.globalAlpha = 1;
  }

  function start() {
    layout();
    if (reduced) {
      renderStatic();
      return;
    }
    startAt = performance.now();
    lastFrame = startAt;
    raf = requestAnimationFrame(frame);
  }

  const io = new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
    },
    { rootMargin: '120px' },
  );
  io.observe(canvas);

  const onVisibility = () => {
    visible = !document.hidden;
  };
  document.addEventListener('visibilitychange', onVisibility);

  let resizeTimer = 0;
  const onResize = () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      const wasStatic = reduced;
      layout();
      if (wasStatic) renderStatic();
    }, 180);
  };
  window.addEventListener('resize', onResize);

  start();

  // Re-sample once the display face is actually available.
  if (document.fonts?.ready) {
    document.fonts.ready.then(() => {
      if (destroyed) return;
      layout();
      if (reduced) renderStatic();
      else startAt = performance.now();
    });
  }

  return {
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', onResize);
      window.clearTimeout(resizeTimer);
    },
  };
}
