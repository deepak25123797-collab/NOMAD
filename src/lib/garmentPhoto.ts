/**
 * Turns a photo of a garment laid flat into pieces the try-on figure can wear in the photo's own shape.
 *
 * In the browser only (it uses a canvas):
 *  1. The background is found from the photo's border colour and removed by flood fill from the edges, so white
 *     prints inside the garment stay.
 *  2. The garment's landmarks are measured: for a top, the armpits (where each sleeve meets the body), the shoulder
 *     points above them and the hem; for trousers, the waistband and hem.
 *  3. A top is cut into its body and two sleeves, so the sleeves can be turned down to hang along the arms.
 *
 * All positions are in pixels of the cut-out picture. The figure scales them to the chosen size in centimetres.
 */
export type PhotoPoint = { x: number; y: number };
/** One horizontal slice of the garment: its height and left and right edges. */
export type PhotoRow = [y: number, left: number, right: number];
export type PhotoSleeve = {
  url: string;
  /** The sleeve seam, from the shoulder point down to the armpit. */
  pivot: PhotoPoint;
  armpit: PhotoPoint;
  /** The outer corner of the cuff: from the shoulder point to here is the sleeve's outer edge. */
  cuff: PhotoPoint;
  /** How wide the sleeve is, straight across from its outer edge. */
  across: number;
};
type Common = { url: string; width: number; height: number; centre: number; rows: PhotoRow[]; bottom: number };
export type TopCutout = Common & {
  part: 'top';
  shoulderY: number;
  armpit: { left: PhotoPoint; right: PhotoPoint };
  shoulder: { left: PhotoPoint; right: PhotoPoint };
  sleeves: { left: PhotoSleeve | null; right: PhotoSleeve | null };
};
export type PantsCutout = Common & { part: 'pants'; top: number; waist: { left: number; right: number } };
export type GarmentCutout = TopCutout | PantsCutout;

const MAX_SIDE = 640;

function load(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('The photo could not be read.'));
    image.src = src;
  });
}

/** Which pixels are garment (1) and which are background (0). */
function garmentMask(data: Uint8ClampedArray, width: number, height: number) {
  const at = (i: number) => [data[i * 4], data[i * 4 + 1], data[i * 4 + 2], data[i * 4 + 3]];
  // The background colour: the middle value of the border pixels, channel by channel.
  const border: number[][] = [];
  for (let x = 0; x < width; x += 2) border.push(at(x), at((height - 1) * width + x));
  for (let y = 0; y < height; y += 2) border.push(at(y * width), at(y * width + width - 1));
  const middle = [0, 1, 2].map((c) => border.map((p) => p[c]).sort((a, b) => a - b)[Math.floor(border.length / 2)]);
  const distance = (i: number) => Math.hypot(data[i * 4] - middle[0], data[i * 4 + 1] - middle[1], data[i * 4 + 2] - middle[2]);
  const spread = border.reduce((sum, p) => sum + Math.hypot(p[0] - middle[0], p[1] - middle[1], p[2] - middle[2]), 0) / border.length;
  const tolerance = Math.min(70, Math.max(30, 24 + spread * 1.5));
  const isBackground = (i: number) => data[i * 4 + 3] < 24 || distance(i) < tolerance;

  // Flood fill from every border pixel that looks like background.
  const background = new Uint8Array(width * height);
  const stack: number[] = [];
  const visit = (i: number) => { if (!background[i] && isBackground(i)) { background[i] = 1; stack.push(i); } };
  for (let x = 0; x < width; x++) { visit(x); visit((height - 1) * width + x); }
  for (let y = 0; y < height; y++) { visit(y * width); visit(y * width + width - 1); }
  while (stack.length) {
    const i = stack.pop()!;
    const x = i % width;
    if (x > 0) visit(i - 1);
    if (x < width - 1) visit(i + 1);
    if (i >= width) visit(i - width);
    if (i < width * (height - 1)) visit(i + width);
  }

  // Keep the biggest piece of garment, so specks and shadows at the edge are dropped.
  const mask = new Uint8Array(width * height);
  const label = new Int32Array(width * height);
  let best = { id: 0, size: 0 };
  let next = 1;
  for (let start = 0; start < width * height; start++) {
    if (background[start] || label[start]) continue;
    let size = 0;
    label[start] = next;
    stack.push(start);
    while (stack.length) {
      const i = stack.pop()!;
      size++;
      const x = i % width;
      for (const j of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]) {
        if (j >= 0 && j < width * height && !background[j] && !label[j]) { label[j] = next; stack.push(j); }
      }
    }
    if (size > best.size) best = { id: next, size };
    next++;
  }
  for (let i = 0; i < mask.length; i++) mask[i] = label[i] === best.id ? 1 : 0;
  return { mask, area: best.size };
}

/** Runs of garment in one row, as [start, end] pixel pairs. */
function runsIn(mask: Uint8Array, width: number, y: number) {
  const runs: Array<[number, number]> = [];
  let start = -1;
  for (let x = 0; x <= width; x++) {
    const on = x < width && mask[y * width + x];
    if (on && start < 0) start = x;
    if (!on && start >= 0) { runs.push([start, x - 1]); start = -1; }
  }
  return runs;
}
/** The run that holds x, or the nearest one. */
const runAt = (runs: Array<[number, number]>, x: number) =>
  runs.find(([a, b]) => a <= x && x <= b) ?? [...runs].sort((p, q) => Math.min(Math.abs(p[0] - x), Math.abs(p[1] - x)) - Math.min(Math.abs(q[0] - x), Math.abs(q[1] - x)))[0];

function picture(source: Uint8ClampedArray, width: number, height: number, keep: (x: number, y: number) => boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d')!;
  const out = context.createImageData(width, height);
  let any = false;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!keep(x, y)) continue;
      const i = (y * width + x) * 4;
      out.data.set(source.subarray(i, i + 4), i);
      any = true;
    }
  }
  context.putImageData(out, 0, 0);
  return any ? canvas.toDataURL('image/png') : '';
}

/**
 * Cuts the garment out of a flat photo and measures it. Returns null when no clear garment is found (a busy
 * background, or a photo that is all garment), so the drawn shape is used instead.
 */
export async function cutOutGarment(src: string, part: 'top' | 'pants'): Promise<GarmentCutout | null> {
  const image = await load(src);
  const scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
  const fullWidth = Math.max(8, Math.round(image.naturalWidth * scale));
  const fullHeight = Math.max(8, Math.round(image.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = fullWidth;
  canvas.height = fullHeight;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(image, 0, 0, fullWidth, fullHeight);
  const full = context.getImageData(0, 0, fullWidth, fullHeight).data;
  const { mask: fullMask, area } = garmentMask(full, fullWidth, fullHeight);
  if (area < fullWidth * fullHeight * 0.04 || area > fullWidth * fullHeight * 0.96) return null;

  // Crop to the garment, with a pixel to spare, so every position is measured from its own corner.
  let [x0, y0, x1, y1] = [fullWidth, fullHeight, 0, 0];
  for (let i = 0; i < fullMask.length; i++) {
    if (!fullMask[i]) continue;
    const x = i % fullWidth;
    const y = Math.floor(i / fullWidth);
    [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
  }
  [x0, y0, x1, y1] = [Math.max(0, x0 - 1), Math.max(0, y0 - 1), Math.min(fullWidth - 1, x1 + 1), Math.min(fullHeight - 1, y1 + 1)];
  const width = x1 - x0 + 1;
  const height = y1 - y0 + 1;
  const mask = new Uint8Array(width * height);
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const from = (y + y0) * fullWidth + x + x0;
      const to = y * width + x;
      mask[to] = fullMask[from];
      if (!mask[to]) continue;
      pixels.set(full.subarray(from * 4, from * 4 + 4), to * 4);
      pixels[to * 4 + 3] = 255;
    }
  }
  // Soften the cut edge by half, so it does not look jagged.
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue;
    const x = i % width;
    if ((x > 0 && !mask[i - 1]) || (x < width - 1 && !mask[i + 1]) || (i >= width && !mask[i - width]) || (i < mask.length - width && !mask[i + width])) pixels[i * 4 + 3] = 150;
  }

  const allRuns = Array.from({ length: height }, (_, y) => runsIn(mask, width, y));
  const filled = allRuns.map((runs) => runs.length > 0);
  const top = filled.indexOf(true);
  const bottom = filled.lastIndexOf(true);
  // The middle of the garment, from the bottom tenth, which is all body (hem or leg openings) on any garment.
  let [sum, count] = [0, 0];
  for (let y = Math.round(bottom - (bottom - top) * 0.1); y <= bottom; y++) for (const [a, b] of allRuns[y]) { sum += (a + b) * (b - a + 1) / 2; count += b - a + 1; }
  const centre = count ? sum / count : width / 2;
  const step = Math.max(1, Math.round(height / 120));

  if (part === 'pants') {
    const rows: PhotoRow[] = [];
    for (let y = top; y <= bottom; y += step) {
      const runs = allRuns[y];
      if (runs.length) rows.push([y, runs[0][0], runs[runs.length - 1][1]]);
    }
    const band = allRuns[Math.min(bottom, top + Math.round((bottom - top) * 0.03))];
    if (!band.length) return null;
    const url = picture(pixels, width, height, (x, y) => Boolean(mask[y * width + x]));
    return { part, url, width, height, centre, rows, bottom, top, waist: { left: band[0][0], right: band[band.length - 1][1] } };
  }

  // A top: follow the body's sides up from the hem. Where a side suddenly jumps outward, a sleeve joins: the armpit.
  const left: number[] = [];
  const right: number[] = [];
  const jump = Math.max(3, width * 0.03);
  let armLeft = -1;
  let armRight = -1;
  const highest = top + Math.round((bottom - top) * 0.12);
  for (let y = bottom; y >= highest && (armLeft < 0 || armRight < 0); y--) {
    const run = runAt(allRuns[y], centre);
    if (!run) continue;
    if (armLeft < 0) {
      if (left[y + 1] !== undefined && left[y + 1] - run[0] > jump) armLeft = y + 1; else left[y] = run[0];
    }
    if (armRight < 0) {
      if (right[y + 1] !== undefined && run[1] - right[y + 1] > jump) armRight = y + 1; else right[y] = run[1];
    }
  }
  // No sleeves found (a tank top, or sleeves that blend into the body): use a typical armpit height.
  const typical = Math.round(top + (bottom - top) * 0.3);
  if (armLeft < 0) armLeft = typical;
  if (armRight < 0) armRight = typical;
  const edge = (side: number[], y: number, fallback: number) => {
    for (let k = y; k <= bottom; k++) if (side[k] !== undefined) return side[k];
    return fallback;
  };
  const armpit = {
    left: { x: edge(left, armLeft, width * 0.25), y: armLeft },
    right: { x: edge(right, armRight, width * 0.75), y: armRight }
  };
  // The shoulder point sits on the top edge of the garment, a little in from above the armpit.
  const bodyWidth = armpit.right.x - armpit.left.x;
  const topEdge = (x: number) => {
    const column = Math.round(Math.min(width - 1, Math.max(0, x)));
    for (let y = top; y <= bottom; y++) if (mask[y * width + column]) return y;
    return top;
  };
  const sx = { left: armpit.left.x + bodyWidth * 0.03, right: armpit.right.x - bodyWidth * 0.03 };
  const shoulder = { left: { x: sx.left, y: topEdge(sx.left) }, right: { x: sx.right, y: topEdge(sx.right) } };

  /** Where the body ends and a sleeve starts, on one side, at row y. */
  const cutAt = (side: 'left' | 'right', y: number) => {
    const s = shoulder[side];
    const a = armpit[side];
    if (y <= s.y) return s.x;
    if (y <= a.y) return s.x + (a.x - s.x) * (y - s.y) / Math.max(1, a.y - s.y);
    return (side === 'left' ? left : right)[y] ?? a.x;
  };
  const inBody = (x: number, y: number) => Boolean(mask[y * width + x]) && x >= cutAt('left', y) - 0.5 && x <= cutAt('right', y) + 0.5;
  const url = picture(pixels, width, height, inBody);

  const sleeve = (side: 'left' | 'right'): PhotoSleeve | null => {
    const keep = (x: number, y: number) => Boolean(mask[y * width + x]) && (side === 'left' ? x < cutAt('left', y) - 0.5 : x > cutAt('right', y) + 0.5);
    // The sleeve's direction runs from the middle of its seam to its middle. The cuff's outer corner is the point
    // farthest along that direction and towards the shoulder side of the sleeve.
    let [sumX, sumY, n] = [0, 0, 0];
    for (let y = top; y <= bottom; y += 2) for (let x = 0; x < width; x += 2) if (keep(x, y)) { sumX += x; sumY += y; n++; }
    if (n < (width * height) / 400) return null;
    const seam = { x: (shoulder[side].x + armpit[side].x) / 2, y: (shoulder[side].y + armpit[side].y) / 2 };
    const ux = sumX / n - seam.x;
    const uy = sumY / n - seam.y;
    const ul = Math.hypot(ux, uy) || 1;
    const u = { x: ux / ul, y: uy / ul };
    const up = { x: shoulder[side].x - armpit[side].x, y: shoulder[side].y - armpit[side].y };
    const along = up.x * u.x + up.y * u.y;
    const nx = up.x - along * u.x;
    const ny = up.y - along * u.y;
    const nl = Math.hypot(nx, ny) || 1;
    let [best, cuff] = [-Infinity, shoulder[side]];
    for (let y = top; y <= bottom; y += 2) {
      for (let x = 0; x < width; x += 2) {
        if (!keep(x, y)) continue;
        const score = (x - seam.x) * (u.x + nx / nl) + (y - seam.y) * (u.y + ny / nl);
        if (score > best) [best, cuff] = [score, { x, y }];
      }
    }
    const [ex, ey] = [cuff.x - shoulder[side].x, cuff.y - shoulder[side].y];
    const edgeLength = Math.hypot(ex, ey) || 1;
    let across = 0;
    for (let y = top; y <= bottom; y += 2) {
      for (let x = 0; x < width; x += 2) {
        if (keep(x, y)) across = Math.max(across, Math.abs(ex * (y - shoulder[side].y) - ey * (x - shoulder[side].x)) / edgeLength);
      }
    }
    return { url: picture(pixels, width, height, keep), pivot: shoulder[side], armpit: armpit[side], cuff, across };
  };

  const rows: PhotoRow[] = [];
  for (let y = Math.max(armpit.left.y, armpit.right.y); y <= bottom; y += step) rows.push([y, cutAt('left', y), cutAt('right', y)]);
  return {
    part, url, width, height, centre, rows, bottom, armpit, shoulder,
    shoulderY: (shoulder.left.y + shoulder.right.y) / 2,
    sleeves: { left: sleeve('left'), right: sleeve('right') }
  };
}
