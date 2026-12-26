/**
 * Clothing size advice: how a body compares with a garment, in centimetres and kilograms.
 *
 *  1. The body: chest, waist, hips and shoulders. Estimated from height, weight and body shape, unless the
 *     shopper typed their own measurements, which always win.
 *  2. The garment: each size is made for a range of body chests (tops) or waists (trousers). The garment itself is
 *     bigger than the body by its "ease", the room it is designed to leave.
 *  3. The fit: the room between body and garment, read against bands (too tight, snug, good fit, relaxed,
 *     oversized), plus shoulders, stomach, hips and length where they matter.
 *  4. The advice: the size whose chart range holds the body (moved along the chart for a slimmer or looser fit),
 *     with no area too tight and a length that suits the height.
 *
 * Every number lives in the tables below, so the charts can be changed to match the shop's real garments.
 */
import type { Product } from '../data';

export type GarmentKind = 'tee' | 'shirt' | 'hoodie' | 'jacket' | 'pants' | 'set';
export type TopKind = Exclude<GarmentKind, 'pants' | 'set'>;
export type FitPreference = 'slim' | 'regular' | 'relaxed' | 'oversized';
/** Where a body carries its weight. People of the same height and weight differ, so this shifts the estimate. */
export type BodyShape = 'even' | 'athletic' | 'middle' | 'hips';
export type Measured = 'chest' | 'waist' | 'hip' | 'shoulder';
export type FitWord = 'Too tight' | 'Snug' | 'Good fit' | 'Relaxed' | 'Oversized';

export type Body = {
  height: number;
  weight: number;
  shape?: BodyShape;
  /** The shopper's own measurements, in cm. Used instead of the estimate when present and sensible. */
  actual?: Partial<Record<Measured, number | null>>;
};

// ---------------------------------------------------------------------------------------------------------------
// The tables
// ---------------------------------------------------------------------------------------------------------------

export const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'] as const;

/** Body chest each top size is made for (cm). A chest on a boundary belongs to the bigger size. */
const TOP_CHEST: Record<string, [number, number]> = {
  XS: [76, 84], S: [84, 90], M: [90, 98], L: [98, 106], XL: [106, 114], XXL: [114, 122], '3XL': [122, 130]
};
/** Body waist each trouser size is made for (cm). */
const TROUSER_WAIST: Record<string, [number, number]> = {
  XS: [58, 66], S: [66, 74], M: [74, 82], L: [82, 90], XL: [90, 98], XXL: [98, 106], '3XL': [106, 114]
};
/** T-shirt length from shoulder to hem, and shoulder width seam to seam (cm). Other tops add to these. */
const TEE_LENGTH: Record<string, number> = { XS: 65, S: 67, M: 70, L: 72, XL: 74, XXL: 76, '3XL': 78 };
const TEE_SHOULDER: Record<string, number> = { XS: 41, S: 43, M: 45, L: 47, XL: 49, XXL: 51, '3XL': 53 };
/** Inside leg of letter-size trousers (cm). Number sizes (28, 30…) give only the waist; see trousersGarment. */
const INSEAM: Record<string, number> = { XS: 74, S: 76, M: 78, L: 79, XL: 80, XXL: 81, '3XL': 81 };

type TopRules = {
  /** Room around the chest (cm) for each fit. "regular" is how the shop's garments are cut. */
  ease: Record<FitPreference, number>;
  /** Chest room where each fit word starts. Below 0 is too tight, from 0 snug. */
  bands: { good: number; relaxed: number; oversized: number };
  extraLength: number;
  extraShoulder: number;
  /** Where the hem should fall, as a share of height. */
  lengthShare: number;
  /** How much narrower the garment is at the stomach than at the chest. */
  taper: number;
  name: string;
};
const TOPS: Record<TopKind, TopRules> = {
  tee: { ease: { slim: 6, regular: 10, relaxed: 19, oversized: 28 }, bands: { good: 4, relaxed: 16, oversized: 24 }, extraLength: 0, extraShoulder: 0, lengthShare: 0.42, taper: 2, name: 'T-shirt' },
  shirt: { ease: { slim: 6, regular: 10, relaxed: 18, oversized: 26 }, bands: { good: 4, relaxed: 15, oversized: 22 }, extraLength: 3, extraShoulder: 0, lengthShare: 0.44, taper: 6, name: 'shirt' },
  hoodie: { ease: { slim: 11, regular: 16, relaxed: 26, oversized: 34 }, bands: { good: 8, relaxed: 22, oversized: 30 }, extraLength: 1, extraShoulder: 1, lengthShare: 0.425, taper: 2, name: 'hoodie' },
  jacket: { ease: { slim: 13, regular: 18, relaxed: 28, oversized: 36 }, bands: { good: 10, relaxed: 24, oversized: 32 }, extraLength: 2, extraShoulder: 1.5, lengthShare: 0.43, taper: 2, name: 'jacket' }
};
/** Trousers: room at the waist (garment minus body). Denim gives a little, so up to 2 cm small is only snug. */
const TROUSERS = {
  ease: { slim: 1, regular: 4, relaxed: 10, oversized: 14 } as Record<FitPreference, number>,
  bands: { tight: -2, good: 0, relaxed: 8, oversized: 12 },
  /** A trouser's hip is this much bigger than its waist (regular straight cut). */
  hipOverWaist: 20,
  inseamShare: 0.455
};
/** How far off a hem or leg can be before it is called short or long (cm). */
const LENGTH_SHORT = -3;
const LENGTH_LONG = 4;
/** Shoulder seams more than this narrower than the body pinch; more than WIDE wider sit down the arm. */
const SHOULDER_TIGHT = -1;
const SHOULDER_WIDE = 7;

/** Sensible ranges for typed values. Anything outside is ignored and the estimate used. */
export const LIMITS: Record<'height' | 'weight' | Measured, [number, number]> = {
  height: [120, 220], weight: [30, 200], chest: [60, 170], waist: [50, 170], hip: [60, 180], shoulder: [28, 60]
};

/** How each body shape moves the estimate away from an even build (cm). */
const SHAPE_SHIFT: Record<BodyShape, Record<Measured, number>> = {
  even: { chest: 0, waist: 0, hip: 0, shoulder: 0 },
  athletic: { chest: 4, waist: -3, hip: -1, shoulder: 2 },
  middle: { chest: 1, waist: 6, hip: 2, shoulder: 0 },
  hips: { chest: -2, waist: 1, hip: 6, shoulder: -1 }
};

// ---------------------------------------------------------------------------------------------------------------
// The body
// ---------------------------------------------------------------------------------------------------------------

const round1 = (value: number) => Math.round(value * 10) / 10;
export const cm = (value: number) => `${round1(value)} cm`;
const clampTo = (value: number, [low, high]: [number, number]) => Math.min(high, Math.max(low, value));

/** A typed value checked against its sensible range: the value, or a message saying why it is not used. */
export function checkValue(name: keyof typeof LIMITS, value: number | null | undefined): { value?: number; problem?: string } {
  if (value === null || value === undefined || Number.isNaN(value)) return {};
  const [low, high] = LIMITS[name];
  if (value < low || value > high) return { problem: `Use a number from ${low} to ${high}.` };
  return { value };
}

/** Height and weight made safe to calculate with: kept inside LIMITS, and an average used if missing. */
export function normalBody(body: Body): Body {
  const sure = (value: number, name: 'height' | 'weight', usual: number) => Number.isFinite(value) ? clampTo(value, LIMITS[name]) : usual;
  return { ...body, height: sure(body.height, 'height', 170), weight: sure(body.weight, 'weight', 65), shape: body.shape ?? 'even' };
}

/**
 * Average measurements for a height, weight and body shape. Weight drives chest, waist and hips; height adds a
 * little and widens the shoulders. Real bodies vary by several centimetres either way.
 */
export function estimate(height: number, weight: number, shape: BodyShape = 'even'): Record<Measured, number> {
  const { height: h, weight: w } = normalBody({ height, weight });
  const tall = h - 170;
  const shift = SHAPE_SHIFT[shape];
  return {
    chest: 44 + 0.75 * w + 0.1 * tall + shift.chest,
    waist: 20 + 0.9 * w - 0.1 * tall + shift.waist,
    hip: 52 + 0.62 * w + 0.12 * tall + shift.hip,
    shoulder: 0.235 * h + 0.1 * (w - 65) + shift.shoulder
  };
}
// The same formulas turned round: the weight that gives a chest or waist at a height and shape.
const weightForChest = (chest: number, height: number, shape: BodyShape) => (chest - SHAPE_SHIFT[shape].chest - 44 - 0.1 * (height - 170)) / 0.75;
const weightForWaist = (waist: number, height: number, shape: BodyShape) => (waist - SHAPE_SHIFT[shape].waist - 20 + 0.1 * (height - 170)) / 0.9;

export type Measurement = { value: number; estimated: boolean };

/** The body's measurements: the shopper's own where given and sensible, otherwise the estimate. */
export function bodyMeasurements(body: Body): Record<Measured, Measurement> {
  const guess = estimate(body.height, body.weight, body.shape);
  // Only a sensible typed value replaces the estimate; an empty, impossible or mistyped one is ignored.
  const pick = (name: Measured): Measurement => {
    const typed = checkValue(name, body.actual?.[name]).value;
    return typed === undefined ? { value: guess[name], estimated: true } : { value: typed, estimated: false };
  };
  return { chest: pick('chest'), waist: pick('waist'), hip: pick('hip'), shoulder: pick('shoulder') };
}

/** Plain numbers for drawing the figure, plus how solid the build is (1 = average). */
export function measure(body: Body) {
  const safe = normalBody(body);
  const m = bodyMeasurements(safe);
  return {
    chest: m.chest.value, waist: m.waist.value, hip: m.hip.value, shoulder: m.shoulder.value,
    build: Math.sqrt(safe.weight / (safe.height / 100) ** 2 / 22)
  };
}

// ---------------------------------------------------------------------------------------------------------------
// The garment
// ---------------------------------------------------------------------------------------------------------------

/** Which kind of garment a product is, or null for bags and accessories (no try-on). */
export function garmentKind(product: Pick<Product, 'category' | 'group'>): GarmentKind | null {
  const name = product.category.toLowerCase();
  if (product.group === 'Bags' || product.group === 'Accessories' || /bag|tote|cap|hat|belt|sock|accessor/.test(name)) return null;
  if (/co-?ord|set/.test(name)) return 'set';
  if (/hood|sweat/.test(name)) return 'hoodie';
  if (/jacket|coat|shell|blazer/.test(name)) return 'jacket';
  if (/t-?shirt|tee|tank|vest/.test(name)) return 'tee';
  if (/shirt/.test(name)) return 'shirt';
  if (/jean|pant|trouser|short|jogger|chino|bottom/.test(name)) return 'pants';
  if (product.group === 'Upper-body clothing') return 'tee';
  if (product.group === 'Lower-body clothing') return 'pants';
  return null;
}

const letter = (size: string) => size.trim().toUpperCase().replace(/^XXXL$/, '3XL').replace(/^2XL$/, 'XXL');
const waistInches = (size: string) => /^\d{2}$/.test(size.trim()) ? Number(size.trim()) : null;
const chartKey = (size: string) => letter(size) in TOP_CHEST ? letter(size) : 'M';
/** How far a value is outside a range [low, high): 0 inside it. The top of a range belongs to the next size. */
const outside = (value: number, [low, high]: [number, number]) => value < low ? low - value : value >= high ? value - high + 0.01 : 0;
/** True when the size is on one of the charts (letter sizes, or two-digit waist sizes for trousers). */
export const hasChart = (size: string) => letter(size) in TOP_CHEST || waistInches(size) !== null;

export type TopGarment = { part: 'top'; kind: TopKind; size: string; chest: number; length: number; shoulder: number; waist: number; sleeve: number; ease: number };
export type PantsGarment = { part: 'pants'; size: string; waist: number; hip: number; inseam: number; hem: number };

/** A top's own measurements: garment chest = the body chest the size is made for (middle of its range) + ease. */
export function topGarment(kind: TopKind, size: string, cut: FitPreference = 'regular'): TopGarment {
  const key = chartKey(size);
  const [low, high] = TOP_CHEST[key];
  const rules = TOPS[kind];
  const chest = (low + high) / 2 + rules.ease[cut];
  const step = SIZES.indexOf(key as typeof SIZES[number]);
  return {
    part: 'top', kind, size, chest, ease: rules.ease[cut],
    length: TEE_LENGTH[key] + rules.extraLength,
    shoulder: TEE_SHOULDER[key] + rules.extraShoulder + (cut === 'oversized' ? 4 : cut === 'relaxed' ? 2 : 0),
    waist: chest - rules.taper,
    sleeve: kind === 'tee' ? 19 + step * 0.6 : 58 + step * 1.5
  };
}

/**
 * Trousers' own measurements. A letter size is cut to the top of its waist range, so every waist in the range has
 * 0 to 8 cm of room. A number size is the waist in inches; it is cut 4 cm over, so a 32 (81.3 cm) leaves 4 cm.
 */
export function trousersGarment(size: string): PantsGarment {
  const inches = waistInches(size);
  const waist = inches !== null ? inches * 2.54 + 4 : TROUSER_WAIST[chartKey(size)][1];
  return {
    part: 'pants', size, waist, hip: waist + TROUSERS.hipOverWaist,
    inseam: inches !== null ? clampTo(78 + (inches - 30) * 0.4, [74, 82]) : INSEAM[chartKey(size)],
    hem: 17 + waist * 0.05
  };
}
/** Older name used by the figure drawing. */
export const pantsGarment = trousersGarment;

// ---------------------------------------------------------------------------------------------------------------
// The fit
// ---------------------------------------------------------------------------------------------------------------

export type Check = {
  area: 'Chest' | 'Shoulders' | 'Stomach' | 'Length' | 'Waist' | 'Hips' | 'Leg length';
  /** Body and garment figures, and the room between them (garment minus body). */
  body?: number; garment?: number; room?: number;
  estimated?: boolean;
  /** True when this area is fine; false when it is a reason not to buy. */
  ok: boolean;
  text: string;
};
export type PartFit = {
  label: 'Top' | 'Trousers';
  word: FitWord;
  /** Room at the main measurement (chest for tops, waist for trousers). */
  room: number;
  /**
   * How far the body is from what this size is made for, in cm, after moving it along the chart for the fit the
   * shopper likes (a looser fit counts the body as bigger). 0 means the size's chart range holds it.
   */
  miss: number;
  tight: boolean;
  lengthOff: number;
  checks: Check[];
  garment: TopGarment | PantsGarment;
};
export type Assessment = { size: string; word: FitWord; parts: PartFit[]; tight: boolean; score: number };

const DESCRIBE: Record<FitWord, string> = {
  'Too tight': 'Too tight: smaller than your body',
  Snug: 'Snug: close to the body, little room to move',
  'Good fit': 'Comfortable regular fit',
  Relaxed: 'Relaxed: roomy, a looser look',
  Oversized: 'Oversized: much roomier than a regular fit'
};
export const describeFit = (word: FitWord) => DESCRIBE[word];

/** Reads room against bands. The boundaries are inclusive at the bottom: exactly `good` cm of room is a good fit. */
function wordFor(room: number, bands: { tight?: number; good: number; relaxed: number; oversized: number }): FitWord {
  if (room < (bands.tight ?? 0)) return 'Too tight';
  if (room < bands.good) return 'Snug';
  if (room < bands.relaxed) return 'Good fit';
  if (room < bands.oversized) return 'Relaxed';
  return 'Oversized';
}

function lengthText(off: number, what: 'top' | 'leg') {
  if (off < LENGTH_SHORT) return what === 'top' ? `Short for your height: the hem sits about ${Math.round(-off)} cm above where it should` : `Short: about ${Math.round(-off)} cm above the ankle`;
  if (off > LENGTH_LONG) return what === 'top' ? `Long for your height: about ${Math.round(off)} cm past the hips` : `Long: about ${Math.round(off)} cm folds at the shoes`;
  return what === 'top' ? 'Suitable length for your height' : 'Suitable leg length for your height';
}

function topFit(body: Body, kind: TopKind, size: string, preference: FitPreference): PartFit {
  const m = bodyMeasurements(body);
  const rules = TOPS[kind];
  const garment = topGarment(kind, size);
  const room = garment.chest - m.chest.value;
  const shoulderRoom = garment.shoulder - m.shoulder.value;
  const stomachRoom = garment.waist - m.waist.value;
  const lengthOff = garment.length - rules.lengthShare * body.height;
  const shouldersTight = shoulderRoom < SHOULDER_TIGHT;
  const stomachTight = stomachRoom < 0;
  const checks: Check[] = [
    { area: 'Chest', body: m.chest.value, garment: garment.chest, room, estimated: m.chest.estimated, ok: room >= 0,
      text: room < 0 ? `${cm(-room)} smaller than your chest` : `${cm(room)} of extra room` },
    { area: 'Shoulders', body: m.shoulder.value, garment: garment.shoulder, room: shoulderRoom, estimated: m.shoulder.estimated, ok: !shouldersTight,
      text: shouldersTight ? 'Tight across the shoulders' : shoulderRoom > SHOULDER_WIDE ? 'Shoulder seams sit down the arm (a dropped-shoulder look)' : 'Shoulder seams sit on your shoulders' },
    { area: 'Stomach', body: m.waist.value, garment: garment.waist, room: stomachRoom, estimated: m.waist.estimated, ok: !stomachTight,
      text: stomachTight ? 'Tight over the stomach' : stomachRoom < 4 ? 'Close over the stomach' : 'Clear of the stomach' },
    { area: 'Length', garment: garment.length, ok: lengthOff >= LENGTH_SHORT, text: lengthText(lengthOff, 'top') }
  ];
  const tight = room < 0 || shouldersTight || stomachTight;
  const wanted = m.chest.value + rules.ease[preference] - rules.ease.regular;
  return {
    label: 'Top', word: tight ? 'Too tight' : wordFor(room, rules.bands), room,
    miss: outside(wanted, TOP_CHEST[chartKey(size)]) + 0.05 * Math.abs(room - rules.ease[preference]),
    tight, lengthOff, checks, garment
  };
}

function trousersFit(body: Body, size: string, preference: FitPreference): PartFit {
  const m = bodyMeasurements(body);
  const garment = trousersGarment(size);
  const room = garment.waist - m.waist.value;
  const hipRoom = garment.hip - m.hip.value;
  const lengthOff = garment.inseam - TROUSERS.inseamShare * body.height;
  const hipsTight = hipRoom < 0;
  const checks: Check[] = [
    { area: 'Waist', body: m.waist.value, garment: garment.waist, room, estimated: m.waist.estimated, ok: room >= TROUSERS.bands.tight,
      text: room < TROUSERS.bands.tight ? `${cm(-room)} smaller than your waist` : room < 0 ? 'Snug at the waist (denim gives a little)' : room > TROUSERS.bands.relaxed ? `${cm(room)} of room: wear a belt` : `${cm(room)} of room at the waist` },
    { area: 'Hips', body: m.hip.value, garment: garment.hip, room: hipRoom, estimated: m.hip.estimated, ok: !hipsTight,
      text: hipsTight ? 'Tight over the hips and thighs' : hipRoom < 4 ? 'Close over the hips' : 'Comfortable over the hips' },
    { area: 'Leg length', garment: garment.inseam, ok: lengthOff >= LENGTH_SHORT, text: lengthText(lengthOff, 'leg') }
  ];
  const tight = room < TROUSERS.bands.tight || hipsTight;
  // A letter size is made for its chart range; a number size for the waists that get a good fit (0 to 8 cm room).
  const madeFor: [number, number] = waistInches(size) === null ? TROUSER_WAIST[chartKey(size)] : [garment.waist - TROUSERS.bands.relaxed, garment.waist - TROUSERS.bands.good];
  const wanted = m.waist.value + TROUSERS.ease[preference] - TROUSERS.ease.regular;
  return {
    label: 'Trousers', word: tight ? 'Too tight' : wordFor(room, TROUSERS.bands), room,
    miss: outside(wanted, madeFor) + 0.05 * Math.abs(room - TROUSERS.ease[preference]),
    tight, lengthOff, checks, garment
  };
}

/** Everything about one size on one body: per part (top, trousers), and a score where lower is better. */
export function assess(kind: GarmentKind, size: string, given: Body, preference: FitPreference = 'regular'): Assessment {
  const body = normalBody(given);
  const parts = kind === 'pants' ? [trousersFit(body, size, preference)]
    : kind === 'set' ? [topFit(body, 'shirt', size, preference), trousersFit(body, size, preference)]
      : [topFit(body, kind, size, preference)];
  // The chart counts most (the small 0.05 term picks between overlapping number sizes); anything too tight rules a
  // size out; a hem or leg well off the right length counts a little, so a tall slim body can be steered up a size.
  const score = parts.reduce((sum, part) => {
    const lengthMiss = Math.max(0, part.lengthOff < 0 ? LENGTH_SHORT - part.lengthOff : part.lengthOff - LENGTH_LONG);
    return sum + part.miss + (part.tight ? 40 : 0) + lengthMiss * 0.6;
  }, 0);
  const order: FitWord[] = ['Too tight', 'Snug', 'Oversized', 'Relaxed', 'Good fit'];
  const word = parts.map((part) => part.word).sort((a, b) => order.indexOf(a) - order.indexOf(b))[0];
  return { size, word, parts, tight: parts.some((part) => part.tight), score };
}

export type Advice = {
  best: Assessment | null;
  /** False when even the best size is too tight somewhere: none of the sizes on offer fits. */
  fits: boolean;
  /** Every size the product comes in, in its own order. */
  all: Assessment[];
  /** One line each for the next size down and up, saying why it is not the first choice. */
  notChosen: Array<{ size: string; reason: string }>;
};

/** Which size to buy, and why not the sizes either side. */
export function recommend(kind: GarmentKind, sizes: string[], body: Body, preference: FitPreference = 'regular'): Advice {
  const all = sizes.filter(hasChart).map((size) => assess(kind, size, body, preference));
  const best = [...all].sort((a, b) => a.score - b.score)[0] ?? null;
  if (!best) return { best, fits: false, all, notChosen: [] };
  const index = all.indexOf(best);
  const notChosen = [all[index - 1], all[index + 1]].filter(Boolean).map((other) => ({ size: other.size, reason: whyNot(other, best, preference) }));
  return { best, fits: !best.tight, all, notChosen };
}

function whyNot(other: Assessment, best: Assessment, preference: FitPreference) {
  const tightArea = other.parts.flatMap((part) => part.checks).find((check) => !check.ok && check.area !== 'Length' && check.area !== 'Leg length');
  if (tightArea) return `${tightArea.text}.`;
  const part = other.parts[0];
  const area = part.label === 'Top' ? 'chest' : 'waist';
  const room = `${cm(Math.max(0, part.room))} of room at the ${area}`;
  const fit = `${preference === 'oversized' ? 'an' : 'a'} ${preference} fit`;
  const sentence = part.room < best.parts[0].room
    ? `Only ${room}: ${part.word === 'Snug' ? 'snug, ' : ''}closer than ${fit}.`
    : `${room}: ${part.word === 'Oversized' || part.word === 'Relaxed' ? `${part.word.toLowerCase()}, ` : ''}looser than ${fit}.`;
  const lengthCheck = part.checks.find((check) => check.area === 'Length' || check.area === 'Leg length');
  const lengthBetter = Math.abs(part.lengthOff) + 1 < Math.abs(best.parts[0].lengthOff);
  const lengthNote = lengthBetter ? ' Its length suits your height better, so it is worth a look.' : lengthCheck && !lengthCheck.ok ? ` ${lengthCheck.text}.` : '';
  return sentence + lengthNote;
}

/**
 * About which heights and weights a size suits, for its button. Height comes from the garment length; weight from
 * the chests (or waists) that get a good fit, turned into weight at the shopper's height and body shape.
 * A guide only: the advice itself always compares the actual measurements.
 */
export function sizeRange(kind: GarmentKind, size: string, given: Body): { height: [number, number]; weight: [number, number] } {
  const body = normalBody(given);
  const shape = body.shape ?? 'even';
  if (kind === 'pants') {
    const garment = trousersGarment(size);
    const height: [number, number] = [(garment.inseam - LENGTH_LONG) / TROUSERS.inseamShare, (garment.inseam - LENGTH_SHORT) / TROUSERS.inseamShare];
    const at = clampTo(body.height, height);
    return { height, weight: [weightForWaist(garment.waist - TROUSERS.bands.relaxed, at, shape), weightForWaist(garment.waist - TROUSERS.bands.good, at, shape)] };
  }
  const topKind = kind === 'set' ? 'shirt' : kind;
  const garment = topGarment(topKind, size);
  const rules = TOPS[topKind];
  const height: [number, number] = [(garment.length - LENGTH_LONG) / rules.lengthShare, (garment.length - LENGTH_SHORT) / rules.lengthShare];
  const at = clampTo(body.height, height);
  return { height, weight: [weightForChest(garment.chest - rules.bands.relaxed, at, shape), weightForChest(garment.chest - rules.bands.good, at, shape)] };
}

/** Which chart size a body measurement falls in (boundaries go to the bigger size), for "your chest is M on the chart". */
export function chartSize(kind: GarmentKind, body: Body): string | null {
  const m = bodyMeasurements(normalBody(body));
  const [chart, value] = kind === 'pants' ? [TROUSER_WAIST, m.waist.value] : [TOP_CHEST, m.chest.value];
  return Object.keys(chart).find((size) => value >= chart[size][0] && value < chart[size][1]) ?? null;
}

export const garmentName = (kind: GarmentKind) => kind === 'pants' ? 'trousers' : kind === 'set' ? 'set' : TOPS[kind].name;

export const feetAndInches = (cm: number) => {
  const inches = Math.round(cm / 2.54);
  return `${Math.floor(inches / 12)}′${inches % 12}″`;
};
