'use strict';

const { createCanvas } = require('canvas');

const W = 1200;
const H = 630;

const bg = '#050505';
const red = '#ff3333';
const white = '#f2f2f2';
const ink = '#9a9a9a';

function build(out) {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');

  // background
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // top label
  ctx.fillStyle = ink;
  ctx.font = '500 30px "DM Mono", monospace';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillText('KL / PORTFOLIO', 96, 92);

  // thin red rule
  ctx.fillStyle = red;
  ctx.fillRect(96, 150, 80, 4);

  // main headline
  ctx.fillStyle = white;
  ctx.font = '500 92px "Space Grotesk", system-ui, sans-serif';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillText('Kauê Leandro', 96, 186);

  // secondary line
  ctx.fillStyle = white;
  ctx.font = '400 40px "Space Grotesk", system-ui, sans-serif';
  ctx.fillText('Backend developer', 96, 296);

  // accent line
  ctx.fillStyle = red;
  ctx.font = '500 40px "Space Grotesk", system-ui, sans-serif';
  ctx.fillText('Python · TypeScript · Rust', 96, 358);

  // small meta block aligned right
  ctx.fillStyle = ink;
  ctx.font = '500 26px "DM Mono", monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText('KL_ARCHIVE — SIGNAL 04', W - 96, H - 92);

  // corner tick
  ctx.strokeStyle = 'rgba(242,242,242,0.25)';
  ctx.lineWidth = 2;
  const t = 70;
  ctx.beginPath();
  ctx.moveTo(W - t, H - t);
  ctx.lineTo(W - t, H - 14);
  ctx.lineTo(W - 14, H - t);
  ctx.stroke();

  // red pulse dot
  ctx.fillStyle = red;
  ctx.beginPath();
  ctx.arc(W - 120, 120, 6, 0, Math.PI * 2);
  ctx.fill();

  const buf = canvas.toBuffer('image/png');
  require('fs').writeFileSync(out, buf);
  console.log('wrote %s (%dx%d)', out, W, H);
}

const out =
  process.argv[2] || require('path').resolve(__dirname, '../public/og.png');
build(out);
