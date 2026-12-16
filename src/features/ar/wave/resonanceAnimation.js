/**
 * Moving parts of the "Prinsip Resonansi pada Bambu" infographic
 * (public/assets/ar/resonansi-bambu.png), drawn on a transparent 2D canvas
 * laid exactly over the picture.
 *
 * Every coordinate below is a pixel position in the 1080x1080 source image,
 * so the drawing lines up with the picture whatever size the canvas is
 * (the caller scales the context by canvasSize / IMAGE_SIZE).
 *
 * Three things move, following the path of the sound:
 *   1. the breath — light dashes flow along the green blow lines from the
 *      lips into the blow hole, which glows softly;
 *   2. the standing wave inside the tube — an envelope that is zero at the
 *      blow-hole end and widest at the open end (sin(πs / 2L), the
 *      fundamental of a tube closed at one end), breathing in and out;
 *   3. the sound leaving — teal arcs born at the open end that travel
 *      outward, widen and fade. The static arcs were removed from
 *      resonansi-bambu.png so these are not drawn twice.
 */

export const IMAGE_SIZE = 1080;

/** The three green blow lines, lips → blow hole (quadratic curves). */
const BLOW_LINES = [
  { from: [111, 646], ctrl: [163, 634], to: [212, 611] },
  { from: [111, 656], ctrl: [163, 645], to: [212, 622] },
  { from: [111, 666], ctrl: [163, 656], to: [212, 635] },
];
const BLOW_HOLE = [240, 618];

/** Standing-wave fan: apex near the blow hole, running up the tube axis. */
const WAVE_START = [280, 610];
const WAVE_ANGLE = (-22.3 * Math.PI) / 180;
const WAVE_LENGTH = 520;
const WAVE_AMPLITUDE = 44;

/** Open end of the tube: centre of its mouth, and how the arcs spread. */
const MOUTH = [818, 375];
const ARC_DIRECTION = (-4 * Math.PI) / 180;
const ARC_COUNT = 5;
const ARC_PERIOD = 2.6; // seconds for one arc to travel out and vanish
const ARC_R0 = 54;
const ARC_R1 = 205;

const ARC_COLOR_NEAR = [31, 138, 120]; // dark teal, like the first static arc
const ARC_COLOR_FAR = [150, 205, 190]; // pale teal, like the last one

/**
 * Draw one frame.
 * @param {CanvasRenderingContext2D} ctx  canvas the size of `size` x `size`
 * @param {number} t     time in seconds
 * @param {number} size  canvas width/height in pixels
 * @param {{ speed?: number }} [opts] speed > 1 makes everything livelier
 */
export function drawResonance(ctx, t, size, opts = {}) {
  const speed = opts.speed || 1;
  const time = t * speed;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, size, size);
  const k = size / IMAGE_SIZE;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  drawBreath(ctx, time);
  drawStandingWave(ctx, time);
  drawSoundArcs(ctx, time);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

function drawBreath(ctx, time) {
  // Flowing dashes over the static green lines.
  ctx.save();
  ctx.setLineDash([12, 22]);
  ctx.lineDashOffset = -time * 70;
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  for (const l of BLOW_LINES) {
    ctx.beginPath();
    ctx.moveTo(l.from[0], l.from[1]);
    ctx.quadraticCurveTo(l.ctrl[0], l.ctrl[1], l.to[0], l.to[1]);
    ctx.stroke();
  }
  ctx.restore();

  // Blow hole lights up in time with the breath.
  const pulse = 0.5 + 0.5 * Math.sin(time * 2 * Math.PI * 0.9);
  const [hx, hy] = BLOW_HOLE;
  const r = 24 + 8 * pulse;
  const g = ctx.createRadialGradient(hx, hy, 0, hx, hy, r);
  g.addColorStop(0, `rgba(255, 236, 170, ${0.15 + 0.3 * pulse})`);
  g.addColorStop(1, 'rgba(255, 236, 170, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(hx, hy, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawStandingWave(ctx, time) {
  // cos(ωt): the envelope opens, closes, flips and opens again.
  const a = Math.cos(time * 2 * Math.PI * 1.1);
  const [x0, y0] = WAVE_START;
  const cos = Math.cos(WAVE_ANGLE);
  const sin = Math.sin(WAVE_ANGLE);
  const steps = 40;

  const curve = (factor) => {
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const s = (i / steps) * WAVE_LENGTH;
      const w = WAVE_AMPLITUDE * factor * a * Math.sin((Math.PI * s) / (2 * WAVE_LENGTH));
      // Along the axis by s, sideways (perpendicular) by w.
      const x = x0 + s * cos - w * sin;
      const y = y0 + s * sin + w * cos;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  };

  ctx.save();
  ctx.shadowColor = 'rgba(255, 255, 255, 0.9)';
  ctx.shadowBlur = 10;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.lineWidth = 4.5;
  curve(1);
  curve(-1);
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
  curve(0.5);
  curve(-0.5);
  ctx.restore();
}

function drawSoundArcs(ctx, time) {
  const [mx, my] = MOUTH;
  for (let i = 0; i < ARC_COUNT; i++) {
    const p = (time / ARC_PERIOD + i / ARC_COUNT) % 1;
    const r = ARC_R0 + p * (ARC_R1 - ARC_R0);
    // Small arcs are curled tightly, far ones flatter — like the original.
    const half = ((42 - 10 * p) * Math.PI) / 180;
    const fadeIn = Math.min(1, p / 0.08);
    const fadeOut = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
    const alpha = fadeIn * fadeOut;
    if (alpha <= 0) continue;

    const c = ARC_COLOR_NEAR.map((v, j) => Math.round(v + (ARC_COLOR_FAR[j] - v) * p));
    ctx.strokeStyle = `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${alpha})`;
    ctx.lineWidth = 10 - 3 * p;
    ctx.beginPath();
    ctx.arc(mx, my, r, ARC_DIRECTION - half, ARC_DIRECTION + half);
    ctx.stroke();
  }
}
