import { useEffect, useRef } from 'react';
import { useReducedMotion } from '../lib/useReducedMotion';
import { clearFrame, composite, createFrame, createFx } from '../lib/pixel/core/index.js';
import * as poofFx from '../lib/pixel/fx/spawn/poof.js';
import * as burstFx from '../lib/pixel/fx/pickups/collect-burst.js';
import { PET_H, PET_W, drawPet, drawPetShadow } from '../lib/pixel/pet';

const SPRITE_SCALE = 3;
const FX_SIZE = 128;

// pixelfx ramps recoloured to the site palette: the smoke goes greyscale, the
// sparks stay KL red.
const POOF_PALETTE = ['#202020', '#3d3d3d', '#6b6b6b', '#9a9a9a', '#d4d4d4', '#f2f2f2'];
const POOF_STARS = ['#ff3333', '#ff8c8c', '#f2f2f2'];
const BURST_PALETTE = [
  '#1a0505',
  '#3d0a0a',
  '#701515',
  '#b02222',
  '#f53333',
  '#ff8686',
  '#ffd2d2',
  '#ffffff',
];

type LiveFx = ReturnType<typeof createFx>;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * A pixel-art RAM stick that trails the pointer, tilts with its own velocity
 * and reacts to clicks and scrolling. It is decorative (aria-hidden), it never
 * takes pointer events, and its effects come from pixelfx.
 */
export default function PixelPet() {
  const rootRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const frontRef = useRef<HTMLCanvasElement>(null);
  const backRef = useRef<HTMLCanvasElement>(null);
  const shadowRef = useRef<HTMLCanvasElement>(null);
  const fxRef = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const root = rootRef.current;
    const anchor = anchorRef.current;
    const scene = sceneRef.current;
    const front = frontRef.current;
    const back = backRef.current;
    const shadow = shadowRef.current;
    const fxCanvas = fxRef.current;
    if (!root || !anchor || !scene || !front || !back || !shadow || !fxCanvas) return;

    const frontCtx = front.getContext('2d');
    const backCtx = back.getContext('2d');
    const shadowCtx = shadow.getContext('2d');
    const fxCtx = fxCanvas.getContext('2d');
    if (!frontCtx || !backCtx || !shadowCtx || !fxCtx) return;

    const narrow = window.innerWidth <= 820;
    const restX = window.innerWidth - (narrow ? 54 : 74);
    const restY = window.innerHeight - (narrow ? 96 : 46);

    const renderSprite = (pose: Parameters<typeof drawPet>[1]) => {
      drawPet(frontCtx, pose);
      drawPet(backCtx, { ...pose, silhouette: '#0a0c09' });
    };

    if (reduced) {
      const place = () => {
        anchor.style.transform = `translate3d(${window.innerWidth - 54}px, ${
          window.innerHeight - 40
        }px, 0)`;
        scene.style.transform = 'rotateY(-10deg)';
        renderSprite({});
        drawPetShadow(shadowCtx);
        root.classList.add('is-on');
      };
      place();
      window.addEventListener('resize', place);
      return () => window.removeEventListener('resize', place);
    }

    let x = restX;
    let y = restY;
    let vx = 0;
    let vy = 0;
    let tx = x;
    let ty = y;
    let hopY = 0;
    let hopV = 0;
    let walk = 0;
    let blinkAt = performance.now() + 2200;
    let blinkUntil = 0;
    let lastInteract = performance.now();
    let hasPointer = false;
    let pointerX = 0;
    let pointerY = 0;
    let lastScrollY = window.scrollY;
    let last = performance.now();
    let raf = 0;
    let spriteKey = '';

    renderSprite({});
    drawPetShadow(shadowCtx);

    anchor.style.transform = `translate3d(${x}px, ${y}px, 0)`;

    const frame = createFrame(FX_SIZE, FX_SIZE);
    const pixels = new ImageData(FX_SIZE, FX_SIZE);
    const effects: LiveFx[] = [];

    const spawn = (module: Parameters<typeof createFx>[0], options: Record<string, unknown>) => {
      effects.push(createFx(module, { x: FX_SIZE / 2, y: 96, ...options }));
    };

    const burst = () => {
      spawn(burstFx, { palette: BURST_PALETTE, seed: 3 });
      hopV = -300;
      lastInteract = performance.now();
    };

    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      hasPointer = true;
      pointerX = event.clientX;
      pointerY = event.clientY;
      lastInteract = performance.now();
    };

    const onScroll = () => {
      const dy = window.scrollY - lastScrollY;
      lastScrollY = window.scrollY;
      vy -= clamp(dy, -40, 40) * 6;
      lastInteract = performance.now();
    };

    const onDown = (event: PointerEvent) => {
      const distance = Math.hypot(event.clientX - x, event.clientY - (y - PET_H * SPRITE_SCALE * 0.45));
      if (distance < 74) burst();
    };

    const onResize = () => {
      lastScrollY = window.scrollY;
    };

    window.addEventListener('pointermove', onPointer, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);

    const appear = window.setTimeout(() => {
      spawn(poofFx, { palette: POOF_PALETTE, stars: POOF_STARS, seed: 21 });
      root.classList.add('is-on');
      lastInteract = performance.now();
    }, 900);

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.08, Math.max(0.001, (now - last) / 1000));
      last = now;

      if (!narrow) {
        if (hasPointer && now - lastInteract < 6000) {
          // Ride above the cursor: parked below it, the pet covered the channel
          // controls and whatever the visitor was about to click.
          tx = pointerX - 52;
          ty = pointerY - 22;
        }
      } else {
        tx = window.innerWidth - 54 + Math.sin(now * 0.0009) * 12;
        ty = window.innerHeight - 96 + Math.cos(now * 0.0013) * 7;
      }

      tx = clamp(tx, 40, window.innerWidth - 40);
      ty = clamp(ty, 128, window.innerHeight - 16);

      // Fixed substeps: the spring and the hop keep real-time speed when a
      // frame takes longer, instead of dragging in slow motion.
      let remaining = dt;
      while (remaining > 0) {
        const step = Math.min(0.016, remaining);
        remaining -= step;
        vx += ((tx - x) * 48 - vx * 11) * step;
        vy += ((ty - y) * 48 - vy * 11) * step;
        x += vx * step;
        y += vy * step;
        if (hopV !== 0 || hopY < 0) {
          hopV += 1500 * step;
          hopY += hopV * step;
          if (hopY >= 0) {
            hopY = 0;
            hopV = 0;
          }
        }
      }

      const speed = Math.hypot(vx, vy);
      const moving = speed > 26;
      if (moving) walk = (walk + dt * Math.min(2.6, speed * 0.03)) % 1;

      if (now > blinkAt) {
        blinkUntil = now + 130;
        blinkAt = now + 2800 + Math.random() * 4600;
      }

      const idle = now - lastInteract > 22000;
      const sleeping = idle && hopY === 0;
      const blink = now < blinkUntil;
      const bob = sleeping
        ? Math.round(Math.sin(now * 0.0011) * 1)
        : Math.round(Math.sin(now * 0.0024) * 1.2);

      const key = `${bob}|${Math.floor(walk * 4)}|${moving}|${blink}|${sleeping}`;
      if (key !== spriteKey) {
        spriteKey = key;
        renderSprite({ bob, walk, moving, blink, sleeping });
        drawPetShadow(shadowCtx);
      }
      anchor.style.transform = `translate3d(${x.toFixed(1)}px, ${(y + hopY).toFixed(1)}px, 0)`;

      const tiltY = clamp(-vx * 0.05, -16, 16) - (narrow ? 8 : 12);
      const tiltX = clamp(vy * 0.022, -9, 9) + (moving ? 3 : 0);
      scene.style.transform = `rotateY(${tiltY.toFixed(1)}deg) rotateX(${tiltX.toFixed(1)}deg)`;

      const lift = Math.min(1, Math.abs(hopY) / 90);
      shadow.style.opacity = `${(1 - lift * 0.65).toFixed(2)}`;
      shadow.style.transform = `scale(${(1 - lift * 0.28).toFixed(2)}, ${(1 - lift * 0.4).toFixed(2)})`;

      if (effects.length) {
        clearFrame(frame);
        for (let i = effects.length - 1; i >= 0; i -= 1) {
          const fx = effects[i];
          fx.update(dt);
          fx.draw(frame, 'front');
          if (fx.done()) effects.splice(i, 1);
        }
        composite(frame, pixels.data, null);
        fxCtx.putImageData(pixels, 0, 0);
        if (!effects.length) fxCtx.clearRect(0, 0, FX_SIZE, FX_SIZE);
      }
    };

    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(appear);
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
    };
  }, [reduced]);

  return (
    <div className="pet" ref={rootRef} aria-hidden="true">
      <div className="pet-anchor" ref={anchorRef}>
        <div className="pet-shadow">
          <canvas ref={shadowRef} width={24} height={8} />
        </div>
        <canvas className="pet-fx" ref={fxRef} width={FX_SIZE} height={FX_SIZE} />
        <div className="pet-scene" ref={sceneRef}>
          <div className="pet-plate pet-plate--back">
            <canvas ref={backRef} width={PET_W} height={PET_H} />
          </div>
          <div className="pet-plate pet-plate--front">
            <canvas ref={frontRef} width={PET_W} height={PET_H} />
          </div>
        </div>
      </div>
    </div>
  );
}
