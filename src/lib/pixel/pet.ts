/**
 * The KL pet: a mini RAM stick drawn as a 24 x 36 sprite. Everything is a
 * rectangle on purpose, so the canvas can be scaled with nearest-neighbour
 * filtering and still read as pixel art at any size.
 */

export const PET_W = 24;
export const PET_H = 36;

const P = {
  board: '#1b241f',
  boardLit: '#2f3f35',
  boardDark: '#0b110e',
  chip: '#090d0a',
  chipLit: '#3c4d43',
  pin: '#d9a534',
  pinLit: '#f7d475',
  pinDark: '#8a6417',
  led: '#ff3333',
  eye: '#f2f2f2',
  pupil: '#050505',
  mouth: '#050505',
  limb: '#343c36',
  limbDark: '#1d221f',
  label: '#ff3333',
  labelLit: '#ff6f6f',
  cheek: '#8a2a2a',
} as const;

export type PetPose = {
  /** Whole-pixel vertical bob. */
  bob?: number;
  /** Walk cycle phase in turns. */
  walk?: number;
  moving?: boolean;
  blink?: boolean;
  sleeping?: boolean;
  /** 0 = arm down, 1 = arm up. */
  wave?: number;
  /** When set, the whole sprite paints in this one colour (back plate). */
  silhouette?: string;
};

export function drawPet(ctx: CanvasRenderingContext2D, pose: PetPose = {}) {
  const bob = pose.bob ?? 0;
  const paint = (color: string) => pose.silhouette ?? color;
  ctx.clearRect(0, 0, PET_W, PET_H);

  const r = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = paint(color);
    ctx.fillRect(x, y + bob, w, h);
  };

  const swing = pose.moving ? Math.floor((pose.walk ?? 0) * 4) % 2 : 0;

  // legs, tucked behind the board
  r(7, 29 + (swing ? 1 : 0), 2, swing ? 3 : 4, P.limb);
  r(6, 32 + (swing ? 1 : 0), 4, 1, P.limbDark);
  r(15, 29 + (swing ? 0 : 1), 2, swing ? 4 : 3, P.limb);
  r(14, 32 + (swing ? 0 : 1), 4, 1, P.limbDark);

  // antenna
  r(11, 1, 1, 4, P.limbDark);
  r(11, 0, 1, 1, P.led);

  // board
  r(4, 4, 16, 22, P.board);
  r(4, 4, 16, 1, P.boardLit);
  r(4, 5, 1, 21, P.boardLit);
  r(19, 5, 1, 21, P.boardDark);
  r(4, 25, 16, 1, P.boardDark);

  // memory chips
  for (const cx of [6, 13]) {
    for (const cy of [7, 12]) {
      r(cx, cy, 5, 4, P.chip);
      r(cx, cy, 5, 1, P.chipLit);
      r(cx, cy + 3, 5, 1, P.boardDark);
    }
  }

  // label with two printed marks
  r(6, 17, 12, 2, P.label);
  r(6, 17, 12, 1, P.labelLit);
  r(7, 17, 1, 1, P.eye);
  r(16, 18, 1, 1, P.eye);

  // face
  if (pose.blink || pose.sleeping) {
    r(7, 20, 2, 1, P.pupil);
    r(14, 20, 2, 1, P.pupil);
  } else {
    r(7, 19, 2, 2, P.eye);
    r(14, 19, 2, 2, P.eye);
    r(8, 20, 1, 1, P.pupil);
    r(15, 20, 1, 1, P.pupil);
  }
  r(11, 22, 2, 1, P.mouth);
  if (pose.sleeping) r(11, 22, 2, 2, P.mouth);

  r(6, 21, 1, 1, P.cheek);
  r(17, 21, 1, 1, P.cheek);

  // status LED
  r(16, 5, 1, 1, '#7a1c1c');
  r(17, 5, 1, 1, P.led);

  // arms
  const wave = Math.round((pose.wave ?? 0) * 3);
  r(3, 18 - wave, 1, 3, P.limb);
  r(2, 17 - wave, 2, 1, P.limb);
  r(20, 19, 1, 3, P.limb);
  r(20, 22, 2, 1, P.limb);

  // gold connector edge
  r(4, 26, 16, 3, P.pin);
  r(4, 26, 16, 1, P.pinLit);
  r(4, 28, 16, 1, P.pinDark);
  for (let x = 6; x < 20; x += 3) r(x, 27, 1, 2, P.boardDark);
}

/** The pixel shadow that sits under the pet on the floor. */
export function drawPetShadow(ctx: CanvasRenderingContext2D, alpha = 0.42) {
  ctx.clearRect(0, 0, 24, 8);
  const rows: Array<[number, number]> = [
    [7, 10],
    [4, 16],
    [2, 20],
    [2, 20],
    [4, 16],
    [7, 10],
  ];
  ctx.fillStyle = `rgba(0, 0, 0, ${alpha})`;
  rows.forEach(([x, w], row) => ctx.fillRect(x, row + 1, w, 1));
}
