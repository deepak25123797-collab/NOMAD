import { useId } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { measure, pantsGarment, topGarment } from '../lib/fit';
import type { Body, GarmentKind, PantsGarment, TopGarment } from '../lib/fit';
import type { GarmentCutout, PantsCutout, TopCutout } from '../lib/garmentPhoto';

/**
 * A 2D figure drawn to the shopper's height and weight, wearing the chosen size.
 *
 * Everything is in centimetres and the figure stands on a floor line, so a taller body is drawn taller. The body
 * is one smooth outline with human proportions (no face). Each garment is cut from that outline plus the room the
 * size leaves, so it follows the shoulders, chest, arms and legs: a small size clings and rides up, a big size
 * hangs wide and long. Outlines keep the same shape of path between sizes, so changing size or moving a slider
 * morphs smoothly.
 */
export type Fabric = {
  url: string; zoom: number; focusX: number; shiftY: number;
  /** A photo of the garment alone (laid flat or on a plain background): it covers the whole garment, sleeves too.
   * Otherwise it is a shop photo of someone wearing it, and only a close crop of the front is used. */
  flat: boolean;
  /** The garment cut out of a flat photo and measured: when present, the garment is worn in the photo's own shape. */
  cutout?: GarmentCutout | null;
} | null;

type Point = { x: number; y: number };
const FLOOR = 207;
const VIEW = { x: -64, y: -4, width: 128, height: 216 };
const SKIN = '#dbc4ae';
const SKIN_SHADOW = 'rgb(120 78 50 / .6)';
const SKIN_LINE = 'rgb(110 80 60 / .35)';
const SEAM = 'rgb(22 24 26 / .5)';
/** Front width of the torso as a share of its circumference. */
const TORSO = 0.32;
const HIPS = 0.355;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const num = (value: number) => String(Math.round(value * 100) / 100);
const pt = ({ x, y }: Point) => `${num(x)},${num(y)}`;
const mirror = (points: Point[]) => points.map(({ x, y }) => ({ x: -x, y })).reverse();
const flip = (points: Point[]) => points.map(({ x, y }) => ({ x: -x, y }));
const plus = (a: Point, b: Point, scale = 1): Point => ({ x: a.x + b.x * scale, y: a.y + b.y * scale });

/** A smooth curve through every point (Catmull-Rom), as cubic Bézier commands without the starting move. */
function through(points: Point[], closed: boolean) {
  const n = points.length;
  const at = (i: number) => closed ? points[(i + n) % n] : points[clamp(i, 0, n - 1)];
  let d = '';
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += ` C${pt({ x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 })} ${pt({ x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 })} ${pt(p2)}`;
  }
  return d;
}
const smooth = (points: Point[]) => `M${pt(points[0])}${through(points, true)} Z`;
/** An outline of smooth runs that meet at sharp corners (hems, cuffs, waistbands). */
const runs = (...parts: Point[][]) => parts.map((part, i) => `${i ? ' L' : 'M'}${pt(part[0])}${through(part, false)}`).join('') + ' Z';
const line = (points: Point[]) => `M${pt(points[0])}${through(points, false)}`;
/** Straight-line interpolation along points sorted top to bottom. */
function xAt(points: Point[], y: number) {
  if (y <= points[0].y) return points[0].x;
  for (let i = 1; i < points.length; i++) {
    if (y <= points[i].y) return lerp(points[i - 1].x, points[i].x, (y - points[i - 1].y) / (points[i].y - points[i - 1].y));
  }
  return points[points.length - 1].x;
}
/** Paths morph smoothly where the browser can animate `d`; the attribute stays for the rest. */
const morph = (d: string): CSSProperties => ({ d: `path("${d}")` } as CSSProperties);

/** The body's shape for one height and weight. Points are for the right side (x > 0); the left mirrors them. */
function bodyModel(body: Body) {
  const H = body.height;
  const m = measure(body);
  const b = m.build;
  const top = FLOOR - H;
  const Y = (share: number) => top + share * H;
  const chest = m.chest * TORSO / 2;
  const waist = m.waist * TORSO / 2;
  const hip = m.hip * HIPS / 2;
  const shoulder = m.shoulder / 2;
  const neck = 0.033 * H * (0.88 + 0.14 * b);
  const head = 0.044 * H * (0.97 + 0.03 * b);

  const thigh = 0.049 * H * b ** 0.9;
  const knee = 0.03 * H * (0.86 + 0.14 * b);
  const calf = 0.034 * H * b ** 0.7;
  const ankle = 0.019 * H;
  const foot = 0.03 * H;
  const thighX = hip * 0.52;
  const kneeX = hip * 0.52;
  const ankleX = hip * 0.6;

  const headSide: Point[] = [
    { x: 0, y: Y(0) }, { x: head * 0.55, y: Y(0.006) }, { x: head * 0.88, y: Y(0.026) }, { x: head, y: Y(0.052) },
    { x: head * 1.02, y: Y(0.064) }, { x: head * 1.09, y: Y(0.07) }, { x: head * 1.07, y: Y(0.083) }, { x: head * 0.98, y: Y(0.09) },
    { x: head * 0.9, y: Y(0.103) }, { x: head * 0.74, y: Y(0.116) }, { x: neck, y: Y(0.128) }, { x: neck * 1.02, y: Y(0.145) },
    { x: neck * 1.25, y: Y(0.16) }, { x: lerp(neck, shoulder, 0.55), y: Y(0.17) }, { x: shoulder - 1.6, y: Y(0.18) }
  ];
  const torsoSide: Point[] = [
    { x: shoulder - 0.6, y: Y(0.193) }, { x: chest + 0.6, y: Y(0.225) }, { x: chest, y: Y(0.255) }, { x: chest * 0.985, y: Y(0.29) },
    { x: lerp(chest, waist, 0.55), y: Y(0.34) }, { x: waist, y: Y(0.385) }, { x: lerp(waist, hip, 0.5), y: Y(0.44) }, { x: hip, y: Y(0.495) }
  ];
  const legOuter: Point[] = [
    { x: hip * 0.985, y: Y(0.545) }, { x: thighX + thigh * 0.98, y: Y(0.6) }, { x: thighX + thigh * 0.86, y: Y(0.66) },
    { x: kneeX + knee, y: Y(0.715) }, { x: kneeX + knee * 0.96, y: Y(0.748) }, { x: kneeX + 0.2 + calf * 1.02, y: Y(0.785) },
    { x: lerp(kneeX, ankleX, 0.6) + calf * 0.72, y: Y(0.855) }, { x: ankleX + ankle * 0.95, y: Y(0.925) }, { x: ankleX + ankle * 1.08, y: Y(0.955) }
  ];
  const footSide: Point[] = [
    { x: ankleX + ankle * 1.15, y: Y(0.975) }, { x: ankleX + foot, y: FLOOR - 0.9 }, { x: ankleX + foot * 0.72, y: FLOOR },
    { x: ankleX - foot * 0.62, y: FLOOR }, { x: ankleX - foot * 0.95, y: FLOOR - 1.1 }
  ];
  const legInner: Point[] = [
    { x: ankleX - ankle * 1.05, y: Y(0.96) }, { x: ankleX - ankle * 0.9, y: Y(0.92) }, { x: lerp(kneeX, ankleX, 0.6) - calf * 0.78, y: Y(0.86) },
    { x: kneeX + 0.2 - calf, y: Y(0.775) }, { x: kneeX - knee * 0.9, y: Y(0.735) }, { x: kneeX - knee, y: Y(0.705) },
    { x: Math.max(0.5, thighX - thigh * 0.9), y: Y(0.63) }, { x: Math.max(0.35, thighX - thigh), y: Y(0.565) }
  ];
  const crotch = { x: 0, y: Y(0.525) };
  const rightSide = [...headSide, ...torsoSide, ...legOuter, ...footSide, ...legInner];
  const trunk = smooth([...rightSide, crotch, ...mirror(rightSide.slice(1))]);
  const torsoProfile = [...torsoSide, ...legOuter.slice(0, 2)];
  const legInnerDown = [...legInner].reverse();

  // The arm: shoulder joint, elbow and wrist on a slightly open stance, so sleeves can be seen.
  const angle = (12 + (b - 1) * 22) * Math.PI / 180;
  const foreAngle = angle - 5 * Math.PI / 180;
  const joint = { x: shoulder - 0.6, y: Y(0.193) };
  const upper = 0.188 * H;
  const fore = 0.148 * H;
  const hand = 0.106 * H;
  const upperDir = { x: Math.sin(angle), y: Math.cos(angle) };
  const foreDir = { x: Math.sin(foreAngle), y: Math.cos(foreAngle) };
  const elbow = plus(joint, upperDir, upper);
  const wrist = plus(elbow, foreDir, fore);
  const armLength = upper + fore;
  /** Point on the arm's centre line `d` cm from the shoulder joint, and the direction pointing away from the body. */
  const axis = (d: number) => {
    const blend = clamp((d - upper + 3) / 6, 0, 1);
    const dir = { x: lerp(upperDir.x, foreDir.x, blend), y: lerp(upperDir.y, foreDir.y, blend) };
    const centre = d <= upper ? plus(joint, upperDir, d) : plus(elbow, foreDir, d - upper);
    return { centre, out: { x: dir.y, y: -dir.x }, dir };
  };
  const bf = b ** 0.85;
  const ff = b ** 0.6;
  const ef = 0.9 + 0.1 * b;
  const profile: Array<[number, number, number]> = [
    [0, 0.04 * H * bf, 0.03 * H * bf], [0.12 * upper, 0.041 * H * bf, 0.03 * H * bf], [0.35 * upper, 0.034 * H * bf, 0.031 * H * bf],
    [0.65 * upper, 0.029 * H * bf, 0.03 * H * bf], [upper, 0.0235 * H * ef, 0.022 * H * ef], [upper + 0.22 * fore, 0.027 * H * ff, 0.026 * H * ff],
    [upper + 0.6 * fore, 0.022 * H * ff, 0.02 * H * ff], [armLength, 0.0165 * H, 0.016 * H], [armLength + hand, 0.0165 * H, 0.016 * H]
  ];
  /** Half widths of the arm (outer side, inner side) at `d` cm from the shoulder joint. */
  const armHalf = (d: number) => {
    for (let i = 1; i < profile.length; i++) {
      if (d <= profile[i][0]) {
        const t = (d - profile[i - 1][0]) / (profile[i][0] - profile[i - 1][0]);
        return { outer: lerp(profile[i - 1][1], profile[i][1], t), inner: lerp(profile[i - 1][2], profile[i][2], t) };
      }
    }
    return { outer: profile[profile.length - 1][1], inner: profile[profile.length - 1][2] };
  };
  const edgeAt = (d: number, side: 1 | -1, extra = 0) => {
    const { centre, out } = axis(d);
    const half = armHalf(d);
    return plus(centre, out, side * ((side > 0 ? half.outer : half.inner) + extra));
  };
  const armpit = edgeAt(0.14 * upper, -1);

  // The hand hangs on from the wrist, a little turned in, with the thumb on the side towards the body.
  const handDir = { x: Math.sin(foreAngle - 0.04), y: Math.cos(foreAngle - 0.04) };
  const handOut = { x: handDir.y, y: -handDir.x };
  const knuckle = 0.05 * H * (0.92 + 0.08 * b);
  const wristHalf = armHalf(armLength);
  const onHand = (u: number, v: number) => plus(plus(wrist, handDir, u * hand), handOut, v);
  const handPoints = [
    onHand(0, wristHalf.outer), onHand(0.22, 0.5 * knuckle), onHand(0.45, 0.52 * knuckle), onHand(0.7, 0.44 * knuckle),
    onHand(0.9, 0.3 * knuckle), onHand(1, 0.08 * knuckle), onHand(0.98, -0.13 * knuckle), onHand(0.82, -0.32 * knuckle),
    onHand(0.6, -0.38 * knuckle), onHand(0.57, -0.53 * knuckle), onHand(0.42, -0.66 * knuckle), onHand(0.22, -0.6 * knuckle),
    onHand(0.06, -wristHalf.inner * 1.08), onHand(0, -wristHalf.inner)
  ];
  const outerArm = [0.02, 0.18, 0.45, 0.72, 1, 1.22, 1.6].map((share) => share <= 1 ? share * upper : upper + (share - 1) * fore)
    .map((d) => edgeAt(d, 1, d < 0.1 * upper ? -1.1 : 0));
  const innerArm = [1.6, 1.22, 1, 0.72, 0.45].map((share) => share <= 1 ? share * upper : upper + (share - 1) * fore).map((d) => edgeAt(d, -1));
  const armShape = smooth([
    { x: shoulder - 2.2, y: Y(0.181) }, plus(outerArm[0], { x: -0.4, y: -0.5 }), ...outerArm.slice(1), ...handPoints.slice(0, -1),
    ...innerArm, armpit, { x: joint.x - 3.6, y: joint.y + 2.4 }
  ]);
  const handLines = [
    [onHand(0.66, 0.22 * knuckle), onHand(0.97, 0.15 * knuckle)], [onHand(0.64, -0.02 * knuckle), onHand(0.99, -0.04 * knuckle)],
    [onHand(0.63, -0.22 * knuckle), onHand(0.95, -0.25 * knuckle)], [onHand(0.58, -0.4 * knuckle), onHand(0.33, -0.46 * knuckle)]
  ];

  return {
    H, m, b, Y, top, chest, waist, hip, shoulder, neck, head, thighX, kneeX, ankleX, ankle, knee, calf, thigh, crotch,
    trunk, armShape, handLines, torsoProfile, legOuter, legInnerDown, axis, armHalf, edgeAt, armLength, upper, fore, hand, joint,
    /** Half width of the torso at height y (hips and thighs below the waist). */
    torsoHalf: (y: number) => xAt(torsoProfile, y)
  };
}
type Model = ReturnType<typeof bodyModel>;

type Picture = { href: string; x: number; y: number; width: number; height: number; fit: 'slice' | 'meet' } | null;

/** Where the photo goes on a garment. `box` is the area it should cover (a shop photo is cropped close to its middle). */
function place(fabric: Fabric, box: { cx: number; cy: number; width: number; height: number }, focusY: number): Picture {
  if (!fabric) return null;
  if (fabric.flat) {
    const width = box.width * fabric.zoom;
    const height = box.height * fabric.zoom;
    return { href: fabric.url, x: box.cx - width / 2, y: box.cy - height * (0.5 + fabric.shiftY), width, height, fit: 'meet' };
  }
  const width = box.width * fabric.zoom;
  const height = width * 4 / 3;
  return { href: fabric.url, x: box.cx - width * fabric.focusX, y: box.cy - height * (focusY + fabric.shiftY), width, height, fit: 'slice' };
}

/**
 * A filled shape with volume: its colour, an optional photo, a soft shadow inside its edges, light down the middle,
 * extra drawing (seams, folds) and an outline.
 */
function Shaded({ id, d, fill, shadow, edge, picture = null, children, blur }: {
  id: string; d: string; fill: string; shadow: string; edge: string; picture?: Picture; children?: ReactNode; blur: string;
}) {
  return (
    <g>
      <clipPath id={`${id}-clip`}><path d={d} style={morph(d)} /></clipPath>
      <path d={d} style={morph(d)} fill={fill} />
      <g clipPath={`url(#${id}-clip)`}>
        {picture && (picture.fit === 'meet'
          // A garment photo on a white background: the white is made see-through so only the garment shows.
          ? <image href={picture.href} x={picture.x} y={picture.y} width={picture.width} height={picture.height} preserveAspectRatio="xMidYMid meet" filter={`url(#${blur}-white)`} />
          // A shop photo fades into the garment colour at its edges, so the scene around the garment never shows.
          : <g mask={`url(#${id}-fade-y)`}><image mask={`url(#${id}-fade-x)`} href={picture.href} x={picture.x} y={picture.y} width={picture.width} height={picture.height} preserveAspectRatio="xMidYMid slice" /></g>)}
        <path d={d} style={morph(d)} fill="none" stroke={shadow} strokeWidth={3.6} filter={`url(#${blur})`} />
        <rect x={VIEW.x} y={VIEW.y} width={VIEW.width} height={VIEW.height} fill={`url(#${blur}-light)`} />
        {children}
      </g>
      {picture?.fit === 'slice' && <>
        <mask id={`${id}-fade-y`} maskUnits="userSpaceOnUse" x={VIEW.x} y={VIEW.y} width={VIEW.width} height={VIEW.height}>
          <path d={d} fill={`url(#${blur}-fade-y)`} />
        </mask>
        <mask id={`${id}-fade-x`} maskUnits="userSpaceOnUse" x={VIEW.x} y={VIEW.y} width={VIEW.width} height={VIEW.height}>
          <path d={d} fill={`url(#${blur}-fade-x)`} />
        </mask>
      </>}
      <path d={d} style={morph(d)} fill="none" stroke={edge} strokeWidth={0.35} strokeLinejoin="round" />
    </g>
  );
}

/** Faint lines that make the outline read as a body: jaw, collarbones, chest and navel. */
function Anatomy({ model }: { model: Model }) {
  const { Y, head, neck, shoulder, chest } = model;
  const both = (points: Point[]) => `${line(points)} ${line(flip(points))}`;
  const d = [
    both([{ x: head * 0.74, y: Y(0.116) }, { x: head * 0.4, y: Y(0.126) }, { x: 0, y: Y(0.13) }]),
    both([{ x: neck * 0.55, y: Y(0.168) }, { x: shoulder * 0.55, y: Y(0.163) }, { x: shoulder - 3, y: Y(0.178) }]),
    both([{ x: 1.4, y: Y(0.272) }, { x: chest * 0.55, y: Y(0.29) }, { x: chest * 0.9, y: Y(0.258) }]),
    `M0,${num(Y(0.305))} L0,${num(Y(0.375))}`
  ].join(' ');
  return (
    <g fill="none" stroke={SKIN_LINE} strokeWidth={0.3} strokeLinecap="round">
      <path d={d} style={morph(d)} />
      <ellipse cx={0} cy={Y(0.392)} rx={0.45} ry={0.6} />
    </g>
  );
}

/**
 * Where a top sits on the body, shared by the drawn top and the one worn in a photo's shape: its room, shoulder
 * seam, underarm, chest width and hem. A small size clings and rides up; a big one drops at the shoulder.
 */
function topFrame(model: Model, garment: TopGarment) {
  const { Y, m, neck, shoulder } = model;
  const room = garment.chest - m.chest;
  const tight = room < 0;
  const extra = Math.max(0, room - garment.ease);
  const ease = Math.max(0.35, room * TORSO / 2);
  const drop = extra * 0.1;
  return {
    room, tight, extra, ease, drop,
    neckPoint: { x: neck + 1.3, y: Y(0.163) },
    seam: { x: shoulder + 0.8 + drop, y: Y(0.179) + drop * 0.3 },
    underY: Y(0.222) + extra * 0.1,
    chestX: model.chest + ease,
    hemY: Math.min(FLOOR - 2, Y(0.183) + garment.length - (tight ? Math.min(7, -room * 0.55) : 0))
  };
}

function Top({ id, model, garment, fabric, colour, blur }: { id: string; model: Model; garment: TopGarment; fabric: Fabric; colour: string; blur: string }) {
  const { Y, torsoHalf } = model;
  const { room, tight, extra, ease, drop, neckPoint, seam, underY, chestX, hemY } = topFrame(model, garment);
  const hang = { tee: 0.55, shirt: 0.5, hoodie: 0.72, jacket: 0.78 }[garment.kind];
  const straight = tight ? 0 : Math.min(1, hang + extra / garment.ease * 0.3);
  const fitted = torsoHalf(hemY) + ease * 0.9;
  const hemX = lerp(fitted, Math.max(chestX, fitted), straight) - (garment.kind === 'hoodie' ? ease * 0.25 : 0);
  const side = [0, 0.22, 0.46, 0.7, 0.88].map((share) => {
    const y = lerp(underY + 3, hemY - 1.5, share);
    const close = torsoHalf(y) + ease * 0.9;
    return { x: lerp(close, Math.max(close, lerp(chestX, hemX, share)), straight), y };
  });
  const rightSide = [
    neckPoint, { x: lerp(neckPoint.x, seam.x, 0.5), y: lerp(neckPoint.y, seam.y, 0.55) - 0.3 }, seam,
    { x: seam.x - 1.1, y: lerp(seam.y, underY, 0.55) }, { x: chestX, y: underY }, ...side, { x: hemX, y: hemY }
  ];
  const dip = garment.kind === 'shirt' ? 1.6 : 0.5;
  const neckDip = { tee: 2.8, shirt: 6.5, hoodie: 3.4, jacket: 1.4 }[garment.kind];
  const body = runs(rightSide, [{ x: hemX, y: hemY }, { x: 0, y: hemY + dip }, { x: -hemX, y: hemY }], mirror(rightSide),
    [{ x: -neckPoint.x, y: neckPoint.y }, { x: 0, y: Y(0.163) + neckDip }, neckPoint]);

  // Sleeves follow the arm, with room that grows with the size; a long sleeve that is too long bunches at the wrist.
  const sleeveEnd = clamp(garment.sleeve * (tight ? 0.92 : 1) + drop * 0.6 - 1, 8, model.armLength + model.hand * 0.55);
  const sleeveRoom = tight ? 0.25 : 0.8 + Math.max(0, room) * 0.05;
  const cuffed = garment.kind !== 'tee';
  const shares = [0.2, 0.45, 0.7, 0.9, 1];
  const sleeveSide = (side: 1 | -1) => shares.map((share) => {
    const d = share * sleeveEnd;
    let add = sleeveRoom * (garment.kind === 'tee' ? 1 + share * 0.8 : 1);
    if (cuffed && share === 0.9) add += 0.7;
    if (cuffed && share === 1) add = garment.kind === 'hoodie' ? 0.5 : 1;
    const point = model.edgeAt(d, side, add);
    if (side > 0 && straight > 0.6) {
      const hangLine = lerp(seam.x, model.edgeAt(sleeveEnd, 1, add).x, share);
      return { x: lerp(point.x, Math.max(point.x, hangLine), (straight - 0.6) * 1.5), y: point.y };
    }
    return point;
  });
  const outer = sleeveSide(1);
  const inner = sleeveSide(-1).reverse();
  // The shoulder line carries on past the seam and rounds down into the sleeve, over the top of the arm.
  const cap = { x: seam.x + 4.4 + sleeveRoom * 0.6, y: seam.y + 1 };
  const sleeve = runs([seam, cap, ...outer], [...inner, { x: chestX - 0.6, y: underY }]);
  const longBy = Math.max(0, sleeveEnd - model.armLength);

  const front = place(fabric, fabric?.flat
    ? { cx: 0, cy: (seam.y - 2 + Math.max(hemY, outer[4].y)) / 2, width: outer[4].x * 2 + 4, height: hemY - seam.y + 3 }
    : { cx: 0, cy: (seam.y + hemY) / 2 - 3, width: chestX * 2, height: hemY - seam.y }, { tee: 0.62, shirt: 0.64, hoodie: 0.69, jacket: 0.67 }[garment.kind]);

  const both = (points: Point[]) => `${line(points)} ${line(flip(points))}`;
  const folds = [
    tight && [0, 1, 2].map((i) => `M${num(-chestX * 0.8)},${num(underY + 3 + i * 4)} Q0,${num(underY + 1 + i * 4)} ${num(chestX * 0.8)},${num(underY + 3 + i * 4)}`).join(' '),
    tight && both([{ x: chestX - 0.5, y: underY + 1 }, { x: chestX * 0.55, y: underY + 4 }, { x: chestX * 0.2, y: underY + 5 }]),
    extra > 3 && both([{ x: chestX * 0.55, y: underY + 5 }, { x: chestX * 0.62, y: lerp(underY, hemY, 0.55) }, { x: chestX * 0.6, y: hemY - 2 }]),
    extra > 8 && both([{ x: chestX * 0.2, y: underY + 9 }, { x: chestX * 0.24, y: lerp(underY, hemY, 0.6) }, { x: chestX * 0.22, y: hemY - 1.5 }]),
    !tight && both([{ x: chestX - 0.4, y: underY + 0.8 }, { x: chestX - 2.2, y: underY + 2.8 }, { x: chestX - 4, y: underY + 3.4 }])
  ].filter(Boolean).join(' ');
  const plain = !fabric;
  const hemLine = `M${num(-hemX)},${num(hemY - 1.8)} Q0,${num(hemY - 1.8 + dip)} ${num(hemX)},${num(hemY - 1.8)}`;
  const details = (
    <g fill="none" stroke={SEAM} strokeWidth={0.35} strokeLinecap="round">
      {folds && <path d={folds} opacity={0.75} />}
      {garment.kind === 'tee' && <>
        <path d={`M${num(-neckPoint.x)},${num(neckPoint.y)} Q0,${num(Y(0.163) + neckDip * 2)} ${num(neckPoint.x)},${num(neckPoint.y)}`} stroke="rgb(0 0 0 / .3)" strokeWidth={1.5} />
        <path d={hemLine} strokeDasharray="0.8 0.6" opacity={0.7} />
      </>}
      {garment.kind === 'hoodie' && <path d={`M${num(-hemX)},${num(hemY - 4.5)} H${num(hemX)}`} />}
      {garment.kind === 'jacket' && <path d={`M${num(-hemX)},${num(hemY - 3.5)} H${num(hemX)}`} />}
      {plain && garment.kind === 'shirt' && <>
        <path d={`M0,${num(Y(0.163) + neckDip)} V${num(hemY + dip)}`} />
        {[0, 1, 2, 3, 4].map((i) => <circle key={i} cx={0.8} cy={Y(0.163) + neckDip + 2 + i * (hemY - Y(0.163) - neckDip - 6) / 4} r={0.42} fill="rgb(255 255 255 / .85)" stroke="none" />)}
        <path d={`M${num(chestX * 0.28)},${num(underY + 2)} h5.5 v5.5 h-5.5 Z`} />
      </>}
      {plain && garment.kind === 'jacket' && <>
        <path d={`M0,${num(Y(0.163) + neckDip)} V${num(hemY)}`} strokeWidth={0.7} />
        {[-1, 1].map((s) => <path key={s} d={`M${num(s * chestX * 0.22)},${num(underY + 3)} h${num(s * chestX * 0.45)} v5.5 h${num(-s * chestX * 0.45)} Z`} />)}
        {[-1, 1].map((s) => <path key={`low${s}`} d={`M${num(s * chestX * 0.25)},${num(hemY - 13)} l${num(s * 3)},7`} />)}
      </>}
      {plain && garment.kind === 'hoodie' && <path d={`M${num(-chestX * 0.58)},${num(hemY - 17)} H${num(chestX * 0.58)} L${num(chestX * 0.72)},${num(hemY - 5)} H${num(-chestX * 0.72)} Z M${num(-chestX * 0.58)},${num(hemY - 17)} Q${num(-chestX * 0.5)},${num(hemY - 10)} ${num(-chestX * 0.72)},${num(hemY - 5)} M${num(chestX * 0.58)},${num(hemY - 17)} Q${num(chestX * 0.5)},${num(hemY - 10)} ${num(chestX * 0.72)},${num(hemY - 5)}`} />}
    </g>
  );
  const sleeveDetails = (
    <g fill="none" stroke={SEAM} strokeWidth={0.35} strokeLinecap="round">
      <path d={`M${pt(plus(outer[4], { x: 0, y: -1.6 }))} L${pt(plus(inner[0], { x: 0, y: -1.6 }))}`} strokeDasharray={garment.kind === 'tee' ? '0.8 0.6' : undefined} opacity={0.7} />
      {cuffed && longBy > 1 && [1, 2].map((i) => <path key={i} d={`M${pt(plus(outer[3], { x: -0.6, y: i * 1.6 }))} q1.6,0.8 3.4,0`} />)}
      {sleeveRoom > 1.4 && <path d={line([plus(outer[1], { x: -1.2, y: 0 }), plus(outer[2], { x: -1.6, y: 0 }), plus(outer[3], { x: -1.4, y: 0 })])} opacity={0.6} />}
    </g>
  );
  const sleevePicture = fabric?.flat ? front : null;

  return (
    <g>
      {[sleeve, runs(flip([seam, cap, ...outer]), flip([...inner, { x: chestX - 0.6, y: underY }]))].map((d, i) => (
        <Shaded key={i} id={`${id}-sleeve${i}`} d={d} fill={colour} shadow="rgb(0 0 0 / .45)" edge={SEAM} picture={sleevePicture} blur={blur}>
          <g transform={i ? 'scale(-1,1)' : undefined}>{sleeveDetails}</g>
        </Shaded>
      ))}
      <Shaded id={`${id}-body`} d={body} fill={colour} shadow="rgb(0 0 0 / .45)" edge={SEAM} picture={front} blur={blur}>{details}</Shaded>
      {garment.kind === 'hoodie' && <g fill="none" strokeLinecap="round">
        <path d={both([{ x: neckPoint.x + 1.4, y: neckPoint.y - 0.6 }, { x: neckPoint.x + 1.2, y: Y(0.19) }, { x: 0.9, y: Y(0.205) }])} stroke={colour} strokeWidth={2.4} />
        <path d={both([{ x: neckPoint.x + 0.3, y: neckPoint.y }, { x: neckPoint.x, y: Y(0.186) }, { x: 0.6, y: Y(0.2) }])} stroke={SEAM} strokeWidth={0.35} />
        {[-1, 1].map((s) => <g key={s}>
          <path d={`M${num(s * 1.8)},${num(Y(0.2))} q${num(s * 0.4)},6 ${num(s * 0.1)},11`} stroke="rgb(255 255 255 / .85)" strokeWidth={0.55} />
          <path d={`M${num(s * 1.9)},${num(Y(0.2) + 11)} v1.4`} stroke="rgb(40 40 40 / .8)" strokeWidth={0.75} />
        </g>)}
      </g>}
      {garment.kind === 'shirt' && [-1, 1].map((s) => <path key={s}
        d={`M${num(s * neckPoint.x)},${num(neckPoint.y - 0.6)} L${num(s * 0.6)},${num(Y(0.163) + neckDip - 0.4)} L${num(s * (neckPoint.x + 3.6))},${num(Y(0.18))} Z`}
        fill={colour} stroke={SEAM} strokeWidth={0.35} strokeLinejoin="round" />)}
      {garment.kind === 'jacket' && [-1, 1].map((s) => <path key={s}
        d={`M${num(s * neckPoint.x)},${num(neckPoint.y)} L${num(s * (neckPoint.x - 0.3))},${num(neckPoint.y - 3.6)} L${num(s * 1.1)},${num(neckPoint.y - 2)} L${num(s * 0.5)},${num(Y(0.163) + neckDip + 0.5)} Z`}
        fill={colour} stroke={SEAM} strokeWidth={0.35} strokeLinejoin="round" />)}
    </g>
  );
}

/** A hood lying on the back shows above the shoulders on both sides of the neck. Drawn behind the body. */
function HoodBehind({ model, colour }: { model: Model; colour: string }) {
  const { Y, neck } = model;
  const side = [{ x: 0, y: Y(0.123) }, { x: neck + 2.6, y: Y(0.13) }, { x: neck + 4.6, y: Y(0.15) }, { x: neck + 5.4, y: Y(0.178) }];
  const d = smooth([...side, ...mirror(side.slice(1))]);
  return <path d={d} style={morph(d)} fill={colour} stroke={SEAM} strokeWidth={0.35} />;
}

/** Where trousers sit on the body, shared by the drawn trousers and the ones worn in a photo's shape. */
function pantsFrame(model: Model, garment: PantsGarment) {
  const { Y, m, torsoHalf, hip } = model;
  const room = garment.waist - m.waist;
  const topY = Y(0.44);
  const crotchY = Y(0.527) + 1.6 + Math.max(0, room - 6) * 0.25;
  const hemY = crotchY + garment.inseam;
  return {
    room, tight: room < -2, topY, crotchY,
    topX: torsoHalf(topY) + clamp(room * TORSO / 2 * 0.5, 0.25, 4),
    hipX: hip + clamp((garment.hip - m.hip) * HIPS / 2 * 0.7, 0.3, 6),
    /** Trousers longer than the leg stack up on the shoes. */
    stack: Math.max(0, hemY - (FLOOR - 1)),
    hemY: Math.min(hemY, FLOOR - 1)
  };
}

function Pants({ id, model, garment, fabric, colour, blur }: { id: string; model: Model; garment: PantsGarment; fabric: Fabric; colour: string; blur: string }) {
  const { Y, legOuter, legInnerDown, ankleX, ankle } = model;
  const { room, tight, topY, topX, hipX, crotchY, hemY, stack } = pantsFrame(model, garment);
  const legRoom = tight ? 0.3 : 1.2 + Math.max(0, room) * 0.12;
  const hemHalf = clamp(garment.hem * 0.45, ankle + 1.3, 11);
  const outerAt = (y: number) => xAt(legOuter, y);
  const innerAt = (y: number) => xAt(legInnerDown, y);
  const flare = stack * 0.12;
  const right = {
    outer: [
      { x: topX, y: topY }, { x: hipX, y: Y(0.497) }, { x: outerAt(Y(0.6)) + legRoom, y: Y(0.6) },
      { x: Math.max(outerAt(Y(0.715)) + legRoom * 0.8, ankleX + hemHalf + 0.4), y: Y(0.715) },
      { x: Math.max(outerAt(Y(0.8)) + 0.6, ankleX + hemHalf + 0.2), y: Y(0.8) }, { x: ankleX + hemHalf + flare, y: hemY }
    ],
    inner: [
      { x: ankleX - hemHalf - flare * 0.5, y: hemY }, { x: Math.min(innerAt(Y(0.8)) - 0.6, ankleX - hemHalf + 0.2), y: Y(0.8) },
      { x: Math.max(0.3, Math.min(innerAt(Y(0.715)) - legRoom * 0.8, ankleX - hemHalf - 0.4)), y: Y(0.715) },
      { x: Math.max(0.35, innerAt(Y(0.62)) - legRoom), y: Y(0.62) }, { x: 0, y: crotchY }
    ]
  };
  const outline = runs(
    [{ x: -topX, y: topY }, { x: 0, y: topY + 0.4 }, { x: topX, y: topY }],
    right.outer,
    [right.outer[5], { x: ankleX, y: hemY + 0.3 }, right.inner[0]],
    right.inner,
    flip([...right.inner].reverse()),
    flip([right.inner[0], { x: ankleX, y: hemY + 0.3 }, right.outer[5]]),
    flip([...right.outer].reverse())
  );
  const both = (points: Point[]) => `${line(points)} ${line(flip(points))}`;
  const seams = [
    `M${num(-topX)},${num(topY + 3.8)} Q0,${num(topY + 4.2)} ${num(topX)},${num(topY + 3.8)}`,
    `M0.6,${num(topY + 3.8)} V${num(crotchY - 7)} Q0.6,${num(crotchY - 3)} -1.6,${num(crotchY - 3)}`,
    both([{ x: topX * 0.52, y: topY + 3.8 }, { x: topX * 0.66, y: topY + 9 }, { x: hipX - 0.4, y: topY + 10.5 }]),
    tight && both([{ x: 1.2, y: crotchY - 1 }, { x: 4, y: crotchY + 1.5 }, { x: 7, y: crotchY + 2 }]),
    tight && both([{ x: 1.4, y: crotchY + 2.5 }, { x: 4.4, y: crotchY + 4.6 }, { x: 7.4, y: crotchY + 5 }]),
    room > 6 && [-0.3, 0, 0.3].map((x) => `M${num(x * topX)},${num(topY)} v3.4`).join(' '),
  ].filter(Boolean).join(' ');
  const picture = fabric?.flat ? place(fabric, { cx: 0, cy: (topY + hemY) / 2, width: hipX * 2 + 6, height: hemY - topY }, 0.5) : null;
  return (
    <Shaded id={`${id}-pants`} d={outline} fill={colour} shadow="rgb(0 0 0 / .45)" edge={SEAM} picture={picture} blur={blur}>
      <g fill="none" stroke={SEAM} strokeWidth={0.35} strokeLinecap="round">
        <path d={seams} />
        {[-0.62, -0.2, 0.2, 0.62].map((x) => <rect key={x} x={x * topX - 0.45} y={topY - 0.2} width={0.9} height={4.4} rx={0.3} />)}
        {stack > 0 && [-1, 1].flatMap((s) => Array.from({ length: Math.min(4, Math.ceil(stack / 2)) }, (_, i) => (
          <path key={`${s}${i}`} d={`M${num(s * ankleX - hemHalf * 0.85)},${num(hemY - 1.6 - i * 2.3)} q${num(hemHalf * 0.85)},${i % 2 ? -1 : 1.1} ${num(hemHalf * 1.7)},0`} />
        )))}
      </g>
    </Shaded>
  );
}

/** Pictures placed by a CSS transform, so a change of size or body slides them smoothly like the drawn outlines. */
const placed = (transform: string): CSSProperties => ({ transform, transformOrigin: '0 0' });
/** 2D affine matrices [a, b, c, d, e, f], as in CSS matrix(); `times(m, n)` applies n first, then m. */
type Matrix = [number, number, number, number, number, number];
const times = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]
];
const move = (x: number, y: number): Matrix => [1, 0, 0, 1, x, y];
const turn = (angle: number): Matrix => [Math.cos(angle), Math.sin(angle), -Math.sin(angle), Math.cos(angle), 0, 0];
const stretch = (x: number, y: number): Matrix => [x, 0, 0, y, 0, 0];
/** Scales here are small (about 0.1 cm per pixel), so they keep more decimals than path points. */
const fine = (value: number) => String(Math.round(value * 1e5) / 1e5);
const css = (m: Matrix) => `matrix(${m.map(fine).join(', ')})`;

/**
 * A top worn in the shape of its photo.
 *
 * A flat photo shows the garment spread out, but worn, its chest wraps round the body while its shoulders stay
 * straight across. So the photo is stretched in thin bands: at the shoulder line its shoulder points land on the
 * figure's shoulder seams; from the armpits down its width is the garment's chest for this size (and never narrower
 * than the body under it); in between it eases from one to the other. Its shoulders-to-hem length is the garment's
 * length. Each sleeve is turned to hang along the arm, wide enough to go round it.
 */
function PhotoTop({ model, garment, cutout, blur, id }: { model: Model; garment: TopGarment; cutout: TopCutout; blur: string; id: string }) {
  const frame = topFrame(model, garment);
  const { armpit, shoulder, shoulderY } = cutout;
  const centre = (armpit.left.x + armpit.right.x) / 2;
  const armpitY = Math.max(armpit.left.y, armpit.right.y);
  const scaleY = (frame.hemY - frame.seam.y) / Math.max(1, cutout.bottom - shoulderY);
  const toY = (y: number) => frame.seam.y + (y - shoulderY) * scaleY;
  const atShoulders = 2 * frame.seam.x / Math.max(1, shoulder.right.x - shoulder.left.x);
  const base = 2 * frame.chestX / Math.max(1, armpit.right.x - armpit.left.x);
  const atChest = Math.min(base * 1.6, cutout.rows.reduce((most, [y, left, right]) => {
    const half = Math.max(1, Math.min(centre - left, right - centre));
    return Math.max(most, (model.torsoHalf(toY(y)) + 0.3) / half);
  }, base));
  /** Bands of the photo from top to bottom, each with its own width scale. */
  const steps = 36;
  const bands: Array<{ from: number; to: number; scale: number }> = [{ from: 0, to: shoulderY, scale: atShoulders }];
  for (let i = 0; i < steps; i++) {
    const from = lerp(shoulderY, armpitY, i / steps);
    bands.push({ from, to: lerp(shoulderY, armpitY, (i + 1) / steps), scale: lerp(atShoulders, atChest, (i + 0.5) / steps) });
  }
  bands.push({ from: armpitY, to: cutout.height, scale: atChest });

  // Sleeves: the top corner sits on the body's shoulder point and the outer edge runs down the outside of the arm,
  // with the sleeve stretched across wide enough to go round the arm.
  const { dir } = model.axis(model.upper * 0.35);
  const armTop = model.armHalf(model.upper * 0.12);
  const sleeves = (['left', 'right'] as const).map((side) => {
    const sleeve = cutout.sleeves[side];
    if (!sleeve) return null;
    const s = side === 'right' ? 1 : -1;
    const along = Math.atan2(dir.y, s * (dir.x + 0.03));
    const edge = Math.atan2(sleeve.cuff.y - sleeve.pivot.y, sleeve.cuff.x - sleeve.pivot.x);
    // Wide enough to go round the arm, but never more than a little over the photo's own proportions.
    const across = clamp((armTop.outer + armTop.inner + 2.6) / Math.max(1, sleeve.across), atShoulders * 0.8, atShoulders * 1.5);
    const top = { x: (sleeve.pivot.x - centre) * atShoulders, y: toY(sleeve.pivot.y) };
    const matrix = times(move(top.x, top.y), times(turn(along - Math.PI / 2),
      times(stretch(across, atShoulders), times(turn(Math.PI / 2 - edge), move(-sleeve.pivot.x, -sleeve.pivot.y)))));
    return { side, url: sleeve.url, matrix };
  });

  // Above the shoulder line only the sides show: a collar or hood laid flat would cover the neck.
  const neckCut = toY(Math.min(shoulder.left.y, shoulder.right.y)) - 0.3;
  const neckBand = frame.seam.x - 1.5;
  const keep = `M${VIEW.x},${VIEW.y} H${num(-neckBand)} V${num(neckCut)} H${num(neckBand)} V${VIEW.y} H${-VIEW.x} V${FLOOR + 4} H${VIEW.x} Z`;
  const pieces = `translate(${num(-centre)}px, 0px)`;
  return (
    <g>
      {sleeves.map((sleeve) => sleeve && (
        <g key={sleeve.side} filter={`url(#${blur}-cloth)`}>
          <image href={sleeve.url} width={cutout.width} height={cutout.height} className="fit-cloth" style={placed(css(sleeve.matrix))} />
        </g>
      ))}
      <clipPath id={`${id}-neck`}><path d={keep} style={morph(keep)} /></clipPath>
      <g filter={`url(#${blur}-cloth)`} clipPath={`url(#${id}-neck)`}>
        {bands.map((band, i) => (
          <g key={i} className="fit-cloth" style={placed(`translate(0px, ${fine(frame.seam.y - shoulderY * scaleY)}px) scale(${fine(band.scale)}, ${fine(scaleY)}) ${pieces}`)}>
            <clipPath id={`${id}-band${i}`}><rect x={0} y={band.from - (i ? 1.5 : 0)} width={cutout.width} height={band.to - band.from + (i ? 1.5 : 0) + 1.5} /></clipPath>
            <image href={cutout.url} width={cutout.width} height={cutout.height} clipPath={`url(#${id}-band${i})`} />
          </g>
        ))}
      </g>
    </g>
  );
}

/** Trousers worn in the shape of their photo: waistband width to the trousers' waist, top to hem to the leg. */
function PhotoPants({ model, garment, cutout, blur }: { model: Model; garment: PantsGarment; cutout: PantsCutout; blur: string }) {
  const frame = pantsFrame(model, garment);
  const centre = (cutout.waist.left + cutout.waist.right) / 2;
  const scaleY = (frame.hemY - frame.topY) / Math.max(1, cutout.bottom - cutout.top);
  const toY = (y: number) => frame.topY + (y - cutout.top) * scaleY;
  const base = 2 * frame.topX / Math.max(1, cutout.waist.right - cutout.waist.left);
  const cover = cutout.rows.reduce((most, [y, left, right]) => {
    const at = toY(y);
    const body = at < model.Y(0.55) ? model.torsoHalf(at) : xAt(model.legOuter, at);
    return Math.max(most, (body + 0.4) / Math.max(1, Math.min(centre - left, right - centre)));
  }, base);
  const scaleX = Math.min(cover, base * 1.6);
  return (
    <g filter={`url(#${blur}-cloth)`}>
      <image href={cutout.url} width={cutout.width} height={cutout.height} preserveAspectRatio="none" className="fit-cloth"
        style={placed(`translate(${fine(-centre * scaleX)}px, ${fine(frame.topY - cutout.top * scaleY)}px) scale(${fine(scaleX)}, ${fine(scaleY)})`)} />
    </g>
  );
}

type FitModelProps = { body: Body; kind: GarmentKind; size: string; fabric: Fabric; colour: string; label: string };

function FitModel({ body, kind, size, fabric, colour, label }: FitModelProps) {
  const id = useId().replace(/:/g, '');
  const blur = `${id}-blur`;
  const model = bodyModel(body);
  const top = kind !== 'pants' && topGarment(kind === 'set' ? 'shirt' : kind, size);
  const pants = (kind === 'pants' || kind === 'set') && pantsGarment(size);
  const forearms = `${id}-forearms`;
  // A photo's own shape is used for a single garment; a set's one photo shows both pieces, so it keeps the drawn shapes.
  const cutout = kind === 'set' ? null : fabric?.cutout ?? null;
  const topCutout = top && cutout?.part === 'top' ? cutout : null;
  const pantsCutout = pants && cutout?.part === 'pants' ? cutout : null;
  const leftArm = model.armShape.replace(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g, (_, x: string, y: string) => `${num(-Number(x))},${y}`);
  const arms = (clip?: string) => [model.armShape, leftArm].map((d, i) => (
    <g key={i} clipPath={clip}>
      <Shaded id={`${id}-arm${i}${clip ? 'f' : ''}`} d={d} fill={SKIN} shadow={SKIN_SHADOW} edge={SKIN_LINE} blur={blur}>
        <path d={model.handLines.map((points) => `M${pt(points[0])} L${pt(points[1])}`).join(' ')} transform={i ? 'scale(-1,1)' : undefined}
          fill="none" stroke={SKIN_LINE} strokeWidth={0.25} strokeLinecap="round" />
      </Shaded>
    </g>
  ));
  return (
    <svg className="fit-model" viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.width} ${VIEW.height}`} role="img" aria-label={label}>
      <defs>
        <filter id={blur} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation={1.5} /></filter>
        <filter id={`${blur}-ground`}><feGaussianBlur stdDeviation={1.2} /></filter>
        <filter id={`${blur}-white`} colorInterpolationFilters="sRGB">
          <feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  -8 -8 -8 0 23.4" />
        </filter>
        <linearGradient id={`${blur}-light`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0.3" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.48" stopColor="#fff" stopOpacity=".1" />
          <stop offset="0.62" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${blur}-fade-y`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#000" /><stop offset=".15" stopColor="#fff" /><stop offset=".64" stopColor="#fff" /><stop offset=".9" stopColor="#000" />
        </linearGradient>
        <linearGradient id={`${blur}-fade-x`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#000" /><stop offset=".1" stopColor="#fff" /><stop offset=".9" stopColor="#fff" /><stop offset="1" stopColor="#000" />
        </linearGradient>
        {/* A garment worn in its photo's shape: a soft shadow just inside its edges and a faint one on the body. */}
        <filter id={`${blur}-cloth`} x="-15%" y="-15%" width="130%" height="130%" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceAlpha" stdDeviation={1.1} result="soft" />
          <feComposite in="SourceAlpha" in2="soft" operator="arithmetic" k2={1} k3={-1} result="rim" />
          <feFlood floodColor="#000" floodOpacity={0.6} />
          <feComposite in2="rim" operator="in" result="inner" />
          <feOffset in="soft" dx={0.25} dy={0.6} result="below" />
          <feFlood floodColor="#000" floodOpacity={0.22} />
          <feComposite in2="below" operator="in" result="drop" />
          <feMerge><feMergeNode in="drop" /><feMergeNode in="SourceGraphic" /><feMergeNode in="inner" /></feMerge>
        </filter>
        {/* Below the elbows, so hands stay in front of trousers. */}
        <clipPath id={forearms}><rect x={VIEW.x} y={model.Y(0.4)} width={VIEW.width} height={VIEW.height} /></clipPath>
      </defs>
      <g className="fit-ruler">
        {Array.from({ length: 22 }, (_, i) => i * 10).map((cm) => (
          <g key={cm}>
            <line x1={VIEW.x + 2} x2={VIEW.x + (cm % 50 === 0 ? 7 : 4.5)} y1={FLOOR - cm} y2={FLOOR - cm} />
            {cm % 50 === 0 && cm > 0 && <text x={VIEW.x + 8.5} y={FLOOR - cm + 1.3}>{cm}</text>}
          </g>
        ))}
        <line className="fit-head-line" x1={VIEW.x + 2} x2={24} y1={model.top} y2={model.top} />
        <text className="fit-head-text" x={25} y={model.top + 1.3}>{Math.round(body.height)} cm</text>
        <line x1={VIEW.x} x2={-VIEW.x} y1={FLOOR} y2={FLOOR} className="fit-floor" />
      </g>
      <ellipse cx={0} cy={FLOOR} rx={model.ankleX + 9} ry={1.4} fill="rgb(0 0 0 / .2)" filter={`url(#${blur}-ground)`} />
      {top && top.kind === 'hoodie' && <HoodBehind model={model} colour={colour} />}
      <Shaded id={`${id}-trunk`} d={model.trunk} fill={SKIN} shadow={SKIN_SHADOW} edge={SKIN_LINE} blur={blur}>
        <Anatomy model={model} />
      </Shaded>
      {arms()}
      {pants && (pantsCutout
        ? <PhotoPants model={model} garment={pants} cutout={pantsCutout} blur={blur} />
        : <Pants id={id} model={model} garment={pants} fabric={fabric} colour={colour} blur={blur} />)}
      {pants && arms(`url(#${forearms})`)}
      {top && (topCutout
        ? <PhotoTop id={id} model={model} garment={top} cutout={topCutout} blur={blur} />
        : <Top id={id} model={model} garment={top} fabric={fabric} colour={colour} blur={blur} />)}
    </svg>
  );
}

export default FitModel;
