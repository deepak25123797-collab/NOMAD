// Size advice checks. Run with: npm run test:fit
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  assess, bodyMeasurements, chartSize, checkValue, estimate, recommend, sizeRange, topGarment, trousersGarment
} from '../src/lib/fit.ts';
import type { Body, FitPreference, GarmentKind } from '../src/lib/fit.ts';

const LETTERS = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const KINDS: GarmentKind[] = ['tee', 'shirt', 'hoodie', 'jacket', 'pants', 'set'];
const PREFERENCES: FitPreference[] = ['slim', 'regular', 'relaxed', 'oversized'];
const PEOPLE: Record<string, Body> = {
  'short and slim': { height: 155, weight: 45 },
  'tall and slim': { height: 188, weight: 65 },
  'short and heavy': { height: 155, weight: 85 },
  'tall and heavy': { height: 190, weight: 105 },
  average: { height: 170, weight: 65 }
};
const best = (kind: GarmentKind, body: Body, preference: FitPreference = 'regular', sizes = LETTERS) => recommend(kind, sizes, body, preference).best?.size;
const rank = (size: string | undefined) => LETTERS.indexOf(size ?? '');

describe('body measurements', () => {
  it('estimates sensible numbers for an average body', () => {
    const m = estimate(170, 65);
    assert.ok(m.chest > 88 && m.chest < 98, `chest ${m.chest}`);
    assert.ok(m.waist > 72 && m.waist < 84, `waist ${m.waist}`);
    assert.ok(m.hip > 88 && m.hip < 98, `hip ${m.hip}`);
    assert.ok(m.shoulder > 37 && m.shoulder < 44, `shoulder ${m.shoulder}`);
  });

  it('gives the same weight different measurements for different body shapes', () => {
    const even = estimate(175, 80, 'even');
    assert.ok(estimate(175, 80, 'athletic').chest > even.chest);
    assert.ok(estimate(175, 80, 'athletic').waist < even.waist);
    assert.ok(estimate(175, 80, 'middle').waist > even.waist);
    assert.ok(estimate(175, 80, 'hips').hip > even.hip);
  });

  it('uses typed measurements instead of the estimate, and marks which is which', () => {
    const m = bodyMeasurements({ height: 170, weight: 65, actual: { chest: 101, waist: null } });
    assert.deepEqual(m.chest, { value: 101, estimated: false });
    assert.equal(m.waist.estimated, true);
  });

  it('ignores impossible or mistyped measurements', () => {
    for (const chest of [500, -4, 0, Number.NaN]) {
      assert.equal(bodyMeasurements({ height: 170, weight: 65, actual: { chest } }).chest.estimated, true, `chest ${chest}`);
    }
    assert.match(checkValue('chest', 500).problem ?? '', /60 to 170/);
    assert.deepEqual(checkValue('chest', null), {});
    assert.equal(checkValue('waist', 80).value, 80);
  });

  it('copes with a missing or out-of-range height and weight', () => {
    for (const body of [{ height: Number.NaN, weight: 65 }, { height: 170, weight: Number.NaN }, { height: 400, weight: 2 }]) {
      const advice = recommend('tee', LETTERS, body);
      assert.ok(advice.best, JSON.stringify(body));
      assert.ok(Number.isFinite(advice.best.score));
      const range = sizeRange('tee', 'M', body);
      assert.ok(range.height.every(Number.isFinite) && range.weight.every(Number.isFinite));
    }
  });
});

describe('garments', () => {
  it('cuts a garment chest as the body chest it is made for plus its ease', () => {
    assert.equal(topGarment('tee', 'M').chest, 94 + 10);
    assert.equal(topGarment('shirt', 'M').chest, 94 + 10);
    assert.equal(topGarment('hoodie', 'M').chest, 94 + 16);
    assert.equal(topGarment('jacket', 'M').chest, 94 + 18);
    assert.ok(topGarment('tee', 'M', 'oversized').chest > topGarment('tee', 'M', 'relaxed').chest);
    assert.ok(topGarment('tee', 'M', 'slim').chest < topGarment('tee', 'M').chest);
  });

  it('turns number trouser sizes from inches into centimetres', () => {
    assert.equal(Math.round(trousersGarment('32').waist * 100) / 100, Math.round((32 * 2.54 + 4) * 100) / 100);
    assert.ok(trousersGarment('34').waist > trousersGarment('32').waist);
    assert.equal(trousersGarment('M').waist, 82);
  });
});

describe('size chart', () => {
  // At 167 cm the hem of S, M and L are all a suitable length, so only the chest decides.
  const at = (chest: number) => best('tee', { height: 167, weight: 65, actual: { chest } });
  it('follows the chest chart for a regular fit, with each boundary going to the bigger size', () => {
    assert.equal(at(89.9), 'S');
    assert.equal(at(90), 'M');
    assert.equal(at(97.9), 'M');
    assert.equal(at(98), 'L');
  });

  it('agrees with the chart reading for every chest', () => {
    for (let chest = 85; chest < 104; chest += 0.5) {
      const body = { height: 167, weight: 65, actual: { chest } };
      assert.equal(best('tee', body), chartSize('tee', body), `chest ${chest}`);
    }
  });

  it('follows the waist chart for trousers', () => {
    const at = (waist: number) => best('pants', { height: 172, weight: 65, actual: { waist, hip: waist + 12 } });
    assert.equal(at(73.9), 'S');
    assert.equal(at(74), 'M');
    assert.equal(at(82), 'L');
  });
});

describe('people of different builds', () => {
  it('fits short and slim people in the smallest sizes', () => {
    for (const kind of KINDS) assert.ok(rank(best(kind, PEOPLE['short and slim'])) <= 1, kind);
  });

  it('fits average people in M', () => {
    for (const kind of KINDS) assert.equal(best(kind, PEOPLE.average), 'M', kind);
  });

  it('fits tall and slim people by chest, and says when the length is short', () => {
    const advice = recommend('tee', LETTERS, PEOPLE['tall and slim']);
    assert.equal(advice.best?.size, 'M');
    assert.match(advice.best?.parts[0].checks.find((check) => check.area === 'Length')?.text ?? '', /Short/);
  });

  it('fits short and heavy people by width, not height', () => {
    for (const kind of KINDS) assert.ok(rank(best(kind, PEOPLE['short and heavy'])) >= 3, kind);
  });

  it('puts tall and heavy people in the biggest size, and says when nothing fits', () => {
    assert.equal(best('hoodie', PEOPLE['tall and heavy']), 'XXL');
    const trousers = recommend('pants', LETTERS, PEOPLE['tall and heavy']);
    assert.equal(trousers.fits, false);
    assert.equal(trousers.best?.word, 'Too tight');
    assert.equal(recommend('pants', [...LETTERS, '3XL'], PEOPLE['tall and heavy']).fits, true);
  });

  it('gives the same weight a different size when the body shape differs', () => {
    const body = { height: 175, weight: 80 };
    assert.ok(rank(best('tee', { ...body, shape: 'athletic' })) > rank(best('tee', body)));
    // At 75 kg an even waist (87 cm) is L and a fuller middle (93 cm) is XL.
    const lighter = { height: 175, weight: 75 };
    assert.ok(rank(best('pants', { ...lighter, shape: 'middle' })) > rank(best('pants', lighter)));
    assert.ok(rank(best('pants', { ...lighter, shape: 'hips' })) >= rank(best('pants', lighter)));
  });
});

describe('fit preference', () => {
  it('never picks a smaller size for a looser fit', () => {
    for (const [name, body] of Object.entries(PEOPLE)) {
      for (const kind of KINDS) {
        const picks = PREFERENCES.map((preference) => rank(best(kind, body, preference)));
        for (let i = 1; i < picks.length; i++) assert.ok(picks[i] >= picks[i - 1], `${name}, ${kind}: ${picks.join(' ')}`);
      }
    }
  });

  it('picks a bigger size for oversized than for regular when one is free', () => {
    for (const kind of KINDS) assert.ok(rank(best(kind, PEOPLE.average, 'oversized')) > rank(best(kind, PEOPLE.average)), kind);
  });

  it('never recommends a size that is too tight while a bigger one fits', () => {
    for (const body of Object.values(PEOPLE)) {
      for (const kind of KINDS) {
        for (const preference of PREFERENCES) {
          const advice = recommend(kind, [...LETTERS, '3XL'], body, preference);
          assert.equal(advice.best?.tight, false, `${kind} ${preference} ${JSON.stringify(body)}`);
        }
      }
    }
  });
});

describe('fit words and explanations', () => {
  const chest = (value: number) => assess('tee', 'M', { height: 170, weight: 65, actual: { chest: value, shoulder: 42 } }).parts[0].word;
  it('reads the room around the chest', () => {
    assert.equal(chest(105), 'Too tight');
    assert.equal(chest(102), 'Snug');
    assert.equal(chest(100), 'Good fit');
    assert.equal(chest(88.1), 'Good fit');
    assert.equal(chest(88), 'Relaxed');
    assert.equal(chest(80), 'Oversized');
  });

  it('explains why not the sizes either side', () => {
    const advice = recommend('tee', LETTERS, PEOPLE.average);
    assert.deepEqual(advice.notChosen.map(({ size }) => size), ['S', 'L']);
    assert.match(advice.notChosen[0].reason, /closer than a regular fit/);
    assert.match(advice.notChosen[1].reason, /looser than a regular fit/);
  });

  it('checks shoulders, stomach, hips and leg length, not only the chest and waist', () => {
    const areas = (kind: GarmentKind) => assess(kind, 'M', PEOPLE.average).parts.flatMap((part) => part.checks.map((check) => check.area));
    assert.deepEqual(areas('tee'), ['Chest', 'Shoulders', 'Stomach', 'Length']);
    assert.deepEqual(areas('pants'), ['Waist', 'Hips', 'Leg length']);
    const broad = assess('tee', 'S', { height: 170, weight: 65, actual: { chest: 86, shoulder: 47 } });
    assert.equal(broad.word, 'Too tight');
  });

  it('suggests height and weight ranges that grow with the size and hold the people who get it', () => {
    const ranges = LETTERS.map((size) => sizeRange('tee', size, PEOPLE.average));
    for (let i = 1; i < ranges.length; i++) assert.ok(ranges[i].weight[0] > ranges[i - 1].weight[0]);
    const m = sizeRange('tee', 'M', PEOPLE.average);
    assert.ok(m.weight[0] <= 65 && m.weight[1] >= 65, JSON.stringify(m));
    assert.ok(m.height[0] <= 170 && m.height[1] >= 170, JSON.stringify(m));
  });
});
