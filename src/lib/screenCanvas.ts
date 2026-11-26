import type { Project } from '../data/projects';
import visualisJson from '../data/visualis.json';
import { drawPet } from './pixel/pet';

const W = 1600;
const H = 1200;
const PAD = 96;

type VisualisMeta = typeof visualisJson;

/**
 * Build-time metadata extracted from the VISUALIS repository. It is imported as
 * a module, so it ships inside the JS bundle: no runtime GitHub call, no fetch
 * and no loading state to render. Regenerate with `npm run meta` (also part of
 * `npm run build`).
 */
const VISUALIS_META: VisualisMeta = visualisJson;

function tracked(ctx: CanvasRenderingContext2D, value: string) {
  (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = value;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Draws the archive broadcast onto a 2D canvas which becomes the CRT texture.
 * The tube is a physical prop: it shows the channel ident at a distance, while
 * the project copy lives in readable DOM next to it. Cramming paragraphs into
 * the texture left them at roughly six pixels on screen.
 */
export class ScreenCanvas {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private screenshot: CanvasImageSource | null = null;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = W;
    this.canvas.height = H;
    this.ctx = this.canvas.getContext('2d')!;
  }

  /**
   * Reserved input for real project screenshots. When a frame is supplied the
   * broadcast letterboxes it in the evidence slot; nothing is drawn when it is
   * missing, so the channel stays honest until real captures exist.
   */
  setScreenshot(image: CanvasImageSource | null) {
    this.screenshot = image;
  }

  draw(project: Project, index: number, total: number, compact: boolean) {
    const ctx = this.ctx;
    const pad = PAD;
    const right = W - pad;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#060708';
    ctx.fillRect(0, 0, W, H);

    // --- header ---
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(242,242,242,0.68)';
    ctx.font = '500 44px "DM Mono", monospace';
    tracked(ctx, '10px');
    ctx.fillText('KL / PROJECT ARCHIVE', pad, 112);

    ctx.textAlign = 'right';
    ctx.font = '500 40px "DM Mono", monospace';
    tracked(ctx, '8px');
    ctx.fillText(`CH 0${index + 1} / 0${total}`, right, 112);
    tracked(ctx, '0px');

    ctx.strokeStyle = 'rgba(242,242,242,0.18)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(pad, 172);
    ctx.lineTo(right, 172);
    ctx.stroke();

    // --- channel number ---
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ff3333';
    ctx.font = '500 62px "DM Mono", monospace';
    tracked(ctx, '8px');
    ctx.fillText(`0${index + 1} /`, pad, 330);
    tracked(ctx, '0px');

    // --- name: the one thing the tube has to carry at a distance ---
    let nameSize = 320;
    ctx.font = `700 ${nameSize}px "Space Grotesk", sans-serif`;
    ctx.letterSpacing = '-8px';
    while (ctx.measureText(project.name).width > W - pad * 2 && nameSize > 140) {
      nameSize -= 10;
      ctx.font = `700 ${nameSize}px "Space Grotesk", sans-serif`;
    }
    ctx.fillStyle = '#f2f2f2';
    ctx.fillText(project.name, pad - 8, 630);
    ctx.letterSpacing = '0px';

    ctx.strokeStyle = '#ff3333';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(pad, 692);
    ctx.lineTo(pad + 280, 692);
    ctx.stroke();

    // --- one subtitle line, legible at the tube's size ---
    const note =
      project.id === 'visualis'
        ? VISUALIS_META.tagline.toUpperCase()
        : project.tech.join('  /  ').toUpperCase();
    ctx.fillStyle = '#ff4a4a';
    ctx.font = '500 62px "DM Mono", monospace';
    tracked(ctx, '4px');
    wrap(ctx, note, W - pad * 2)
      .slice(0, 2)
      .forEach((line, i) => ctx.fillText(line, pad, 812 + i * 82));
    tracked(ctx, '0px');

    // --- evidence slot (empty until a real capture is supplied) ---
    if (this.screenshot) {
      ctx.save();
      ctx.globalAlpha = 0.94;
      ctx.drawImage(this.screenshot, pad, 940, 520, 150);
      ctx.restore();
      ctx.strokeStyle = 'rgba(242,242,242,0.18)';
      ctx.lineWidth = 2;
      ctx.strokeRect(pad, 940, 520, 150);
    }

    // --- footer ---
    ctx.strokeStyle = 'rgba(242,242,242,0.14)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pad, H - 132);
    ctx.lineTo(right, H - 132);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(242,242,242,0.34)';
    ctx.font = '400 34px "DM Mono", monospace';
    tracked(ctx, '5px');
    ctx.fillText('KL_ARCHIVE / SIGNAL 04', pad, H - 58);

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(242,242,242,0.3)';
    ctx.fillText(compact ? 'NTSC · 240p · 4:3' : 'NTSC · 480i · 4:3', right, H - 58);
    tracked(ctx, '0px');

    for (let i = 0; i < total; i++) {
      ctx.fillStyle = i === index ? '#ff3333' : 'rgba(242,242,242,0.18)';
      ctx.fillRect(right - 18 - i * 30, H - 102, 18, 5);
    }
  }

  /**
   * The set's boot card: a pixel pet, a block progress bar and three lines of
   * console copy. `step` runs 0 to 1; the frame is only redrawn a few times.
   */
  drawBoot(step: number, index: number, total: number) {
    const ctx = this.ctx;
    const pad = PAD;
    const right = W - pad;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#050607';
    ctx.fillRect(0, 0, W, H);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ff3333';
    ctx.fillRect(pad, 92, 10, 10);
    ctx.fillStyle = 'rgba(242,242,242,0.72)';
    ctx.font = '500 28px "DM Mono", monospace';
    tracked(ctx, '8px');
    ctx.fillText('KL / BOOT SEQUENCE', pad + 32, 106);

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(242,242,242,0.5)';
    ctx.font = '500 25px "DM Mono", monospace';
    tracked(ctx, '6px');
    ctx.fillText(`CH 0${index + 1} / 0${total}`, right, 106);
    tracked(ctx, '0px');

    ctx.strokeStyle = 'rgba(242,242,242,0.14)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pad, 140);
    ctx.lineTo(right, 140);
    ctx.stroke();

    // the pet, on screen at 8x with nearest-neighbour scaling
    const sprite = document.createElement('canvas');
    sprite.width = 24;
    sprite.height = 36;
    const spriteCtx = sprite.getContext('2d');
    if (spriteCtx) drawPet(spriteCtx, { blink: step > 0.55 });
    ctx.imageSmoothingEnabled = false;
    const scale = 8;
    ctx.drawImage(sprite, W / 2 - (24 * scale) / 2, 300, 24 * scale, 36 * scale);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff3333';
    ctx.font = '500 26px "DM Mono", monospace';
    tracked(ctx, '10px');
    ctx.fillText('RAM PET / ONLINE', W / 2, 640);
    tracked(ctx, '0px');

    ctx.fillStyle = 'rgba(242,242,242,0.62)';
    ctx.font = '400 28px "DM Mono", monospace';
    const lines = ['MEMORY CHECK ............ OK', 'CHANNEL READY ............ OK'];
    const left = W / 2 - 620;
    ctx.textAlign = 'left';
    lines.forEach((line, i) => ctx.fillText(line, left, 730 + i * 46));

    // block bar
    const blocks = 24;
    const blockW = 34;
    const gap = 10;
    const barW = blocks * blockW + (blocks - 1) * gap;
    const barX = W / 2 - barW / 2;
    const filled = Math.round(step * blocks);
    for (let i = 0; i < blocks; i++) {
      ctx.fillStyle =
        i < filled ? (i > blocks - 5 ? '#f2f2f2' : '#ff3333') : 'rgba(242,242,242,0.14)';
      ctx.fillRect(barX + i * (blockW + gap), 840, blockW, 22);
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(242,242,242,0.34)';
    ctx.font = '400 20px "DM Mono", monospace';
    tracked(ctx, '4px');
    ctx.fillText('KL_ARCHIVE / SIGNAL 04', pad, H - 52);

    ctx.textAlign = 'right';
    ctx.fillText(step >= 1 ? 'READY' : 'LOADING', right, H - 52);
    tracked(ctx, '0px');
  }

  drawNoSignal() {
    const ctx = this.ctx;
    ctx.fillStyle = '#060708';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(242,242,242,0.32)';
    ctx.font = '500 30px "DM Mono", monospace';
    ctx.textAlign = 'center';
    tracked(ctx, '10px');
    ctx.fillText('NO SIGNAL', W / 2, H / 2);
    tracked(ctx, '0px');
  }
}
