import { Fragment, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import FitModel from './FitModel';
import type { Fabric } from './FitModel';
import { stockOf } from '../data';
import type { Product } from '../data';
import { LIMITS, bodyMeasurements, chartSize, cm, describeFit, feetAndInches, garmentName, hasChart, recommend, sizeRange } from '../lib/fit';
import type { BodyShape, FitPreference, FitWord, GarmentKind, Measured, PartFit } from '../lib/fit';
import {
  EMPTY_MEASUREMENTS, MEASURED, PER_UNIT, UNIT_NAME, bodyFrom, checkedMeasurements, likelyMeant, short, toCm, useFitProfile
} from '../lib/fitProfile';
import type { Unit } from '../lib/fitProfile';
import { cutOutGarment } from '../lib/garmentPhoto';
import type { GarmentCutout } from '../lib/garmentPhoto';
import { useGlide } from '../lib/motion';
import './TryOn.css';

const SHAPES: Array<[BodyShape, string, string]> = [
  ['even', 'Even', 'Weight spread evenly'],
  ['athletic', 'Athletic', 'Broad chest and shoulders, slim waist'],
  ['middle', 'Fuller middle', 'More weight around the stomach'],
  ['hips', 'Fuller hips', 'More weight on the hips and thighs']
];
const PREFERENCES: Array<[FitPreference, string]> = [['slim', 'Slim'], ['regular', 'Regular'], ['relaxed', 'Relaxed'], ['oversized', 'Oversized']];
const fitName = (preference: FitPreference) => `${preference === 'oversized' ? 'an' : 'a'} ${preference} fit`;
const wordClass = (word: FitWord) => `fit-word fit-${word.toLowerCase().replace(' ', '-')}`;

type TryOnProps = {
  product: Product;
  kind: GarmentKind;
  colour: string;
  onColour: (name: string) => void;
  /** The size picked on the page, shown first if it is on the chart. */
  size: string;
  onChoose: (size: string) => void;
  onClose: () => void;
};

/**
 * The size finder: a figure set to the shopper's height, weight and build wears this item in any size, with the
 * recommended size and why. Opens over the product page; "Choose size" picks the size there.
 */
function TryOn({ product, kind, colour: colourName, onColour, size: pageSize, onChoose, onClose }: TryOnProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
    dialog.current?.focus();
  }, []);
  const profile = useFitProfile();
  const { height, weight, shape, preference, unit, typed, update } = profile;
  // The cm / inches switch has a soft knob that squashes as it slides across.
  const unitToggle = useRef<HTMLDivElement>(null);
  useGlide(unitToggle, "[aria-pressed='true']", unit, 'fit-unit', true);
  /** Boxes the shopper has left: a problem is pointed out only then, not halfway through typing. */
  const [left, setLeft] = useState<Partial<Record<Measured, boolean>>>({});
  const [chosen, setChosen] = useState(hasChart(pageSize) ? pageSize : '');

  const colour = product.colorVariants.find(({ name }) => name === colourName) ?? product.colorVariants[0];
  // A photo of the garment laid flat, set in the Studio, is worn in its own shape.
  const part = kind === 'pants' ? 'pants' : kind === 'set' ? null : 'top';
  const flatPhoto = colour?.tryOnImage ? `${colour.tryOnImage}?w=900&fit=max&auto=format&q=85` : '';
  const [cutout, setCutout] = useState<{ key: string; value: GarmentCutout | null } | null>(null);
  useEffect(() => {
    if (!flatPhoto || !part) return;
    let live = true;
    const key = `${part}|${flatPhoto}`;
    cutOutGarment(flatPhoto, part).then(
      (value) => { if (live) setCutout({ key, value }); },
      () => { if (live) setCutout({ key, value: null }); }
    );
    return () => { live = false; };
  }, [flatPhoto, part]);
  const shaped = flatPhoto && part && cutout?.key === `${part}|${flatPhoto}` ? cutout.value : null;

  const checked = checkedMeasurements(profile);
  const body = bodyFrom(profile);
  const measured = bodyMeasurements(body);
  const estimated = bodyMeasurements({ height, weight, shape });
  const sizes = product.sizes.filter(hasChart);
  const advice = recommend(kind, sizes, body, preference);
  const pick = advice.best?.size;
  const size = sizes.includes(chosen) ? chosen : pick ?? sizes[0];
  const shown = advice.all.find((each) => each.size === size);
  const inStock = (name: string) => stockOf(product, colour?.name ?? '', name) > 0;
  const shopPhoto = colour?.image || product.image;
  const focusX = Number(product.focus?.match(/^([\d.]+)%/)?.[1] ?? 50) / 100;
  // A set's shop photo shows the whole outfit, often posed side-on, so it is shown in its colour unless it has a flat photo.
  const fabric: Fabric = flatPhoto
    ? { url: flatPhoto, zoom: 1, focusX: 0.5, shiftY: 0, flat: true, cutout: shaped }
    : shopPhoto && kind !== 'set' ? { url: `${shopPhoto}?w=900&fit=max&auto=format&q=80`, zoom: 3, focusX, shiftY: 0, flat: false } : null;
  const range = sizeRange(kind, size, body);
  const onChart = chartSize(kind, body);
  const r = (n: number) => Math.round(n);
  const partName = (one: PartFit) => one.label === 'Trousers' ? 'trousers' : kind === 'set' ? 'top' : garmentName(kind);

  const setTyped = (next: Record<Measured, string>) => update({ typed: next });
  /** Switch units, keeping every typed measurement the same length. */
  const changeUnit = (next: Unit, from = typed) => {
    if (next === unit) return;
    update({
      unit: next,
      typed: Object.fromEntries(MEASURED.map(([name]) => {
        const value = toCm(from[name], unit);
        return [name, value === null ? from[name] : short(value / PER_UNIT[next])];
      })) as Record<Measured, string>
    });
  };
  /** − and + step by 1 cm or half an inch, starting from the shopper's number or else our estimate. */
  const nudge = (name: Measured, direction: 1 | -1) => {
    const step = unit === 'cm' ? 1 : 0.5;
    const from = checked[name].value ?? estimated[name].value;
    const [low, high] = LIMITS[name];
    const next = Math.min(high, Math.max(low, from + direction * step * PER_UNIT[unit])) / PER_UNIT[unit];
    setTyped({ ...typed, [name]: short(Math.round(next / step) * step) });
    setLeft({ ...left, [name]: false });
  };
  const applyMeant = (name: Measured, meant: { text: string; unit: Unit }) => {
    update({ unit: meant.unit, typed: { ...typed, [name]: meant.text } });
    setLeft({ ...left, [name]: false });
  };

  return (
    <dialog ref={dialog} tabIndex={-1} className="fit-dialog" aria-labelledby="fit-title" onClose={onClose}
      onClick={(event) => { if (event.target === dialog.current) onClose(); }}>
      <div className="fit-dialog-inner">
        <header className="fit-dialog-head">
          <div>
            <h2 id="fit-title">Find your size</h2>
            <p>{product.name}{colour && colour.name !== 'Default' && `, ${colour.name}`}</p>
          </div>
          <button type="button" className="icon-button" aria-label="Close" onClick={onClose}><X /></button>
        </header>

        <div className="fit-layout">
          <div className="fit-stage">
            <FitModel body={body} kind={kind} size={size} fabric={fabric} colour={colour?.hex || '#888'}
              label={`${product.name} in size ${size} on a figure ${height} cm tall weighing ${weight} kg`} />
          </div>

          <div className="fit-controls">
            {product.colorVariants.length > 1 && <div className="swatches swatches-large" role="group" aria-label="Colour">
              {product.colorVariants.map((variant) => (
                <button type="button" key={variant.name} aria-pressed={variant.name === colour?.name} aria-label={variant.name} title={variant.name}
                  onClick={() => onColour(variant.name)}><i style={{ background: variant.hex }} /></button>
              ))}
            </div>}

            <label className="fit-slider">
              <span>Height <output>{height} cm ({feetAndInches(height)})</output></span>
              <input type="range" min={140} max={200} value={height} onChange={(event) => update({ height: Number(event.target.value) })} />
            </label>
            <label className="fit-slider">
              <span>Weight <output>{weight} kg</output></span>
              <input type="range" min={40} max={120} value={weight} onChange={(event) => update({ weight: Number(event.target.value) })} />
            </label>

            <fieldset className="fit-choice">
              <legend>Body shape</legend>
              <div>
                {SHAPES.map(([value, name, hint]) => (
                  <button type="button" key={value} aria-pressed={value === shape} title={hint} onClick={() => update({ shape: value })}>{name}</button>
                ))}
              </div>
              <small>{SHAPES.find(([value]) => value === shape)?.[2]}. People of the same height and weight are built differently.</small>
            </fieldset>

            <fieldset className="fit-choice">
              <legend>Fit you like</legend>
              <div>
                {PREFERENCES.map(([value, name]) => (
                  <button type="button" key={value} aria-pressed={value === preference} onClick={() => update({ preference: value })}>{name}</button>
                ))}
              </div>
            </fieldset>

            <details className="fit-measure" open={MEASURED.some(([name]) => typed[name]) || undefined}>
              <summary>I know my measurements</summary>
              <p className="fit-hint">Measure around the fullest part of the chest and hips, around the natural waist, and across the back from shoulder to shoulder. Leave a box empty to use our estimate.</p>
              <div className="fit-unit" role="group" aria-label="Unit" ref={unitToggle}>
                {(['cm', 'in'] as const).map((value) => (
                  <button type="button" key={value} aria-pressed={unit === value} onClick={() => changeUnit(value)}>{UNIT_NAME[value]}</button>
                ))}
              </div>
              <div className="fit-measure-grid">
                {MEASURED.map(([name, label]) => {
                  const problem = left[name] && typed[name].trim() && checked[name].problem;
                  const meant = problem ? likelyMeant(name, typed[name], unit) : null;
                  const [low, high] = LIMITS[name].map((value) => Math.round(value / PER_UNIT[unit]));
                  return (
                    <div key={name} className="fit-measure-box">
                      <label htmlFor={`measure-${name}`}>{label} <small>{UNIT_NAME[unit]}{checked[name].value !== undefined && ' · yours'}</small></label>
                      <div className="fit-stepper">
                        <button type="button" aria-label={`${label} smaller`} onClick={() => nudge(name, -1)}>−</button>
                        <input id={`measure-${name}`} type="text" inputMode="decimal" autoComplete="off" value={typed[name]}
                          placeholder={`about ${short(estimated[name].value / PER_UNIT[unit])}`} aria-invalid={Boolean(problem)}
                          aria-describedby={problem ? `measure-${name}-problem` : undefined}
                          onChange={(event) => { setTyped({ ...typed, [name]: event.target.value.replace(/[^\d.,]/g, '') }); setLeft({ ...left, [name]: false }); }}
                          onBlur={() => setLeft({ ...left, [name]: true })} />
                        <button type="button" aria-label={`${label} bigger`} onClick={() => nudge(name, 1)}>+</button>
                      </div>
                      {problem && <small className="fit-problem" id={`measure-${name}-problem`}>
                        Use a number from {low} to {high} {UNIT_NAME[unit]}. Using our estimate for now.
                        {meant && <> <button type="button" className="text-button" onClick={() => applyMeant(name, meant)}>Did you mean {meant.text} {UNIT_NAME[meant.unit]}?</button></>}
                      </small>}
                    </div>
                  );
                })}
              </div>
              {MEASURED.some(([name]) => typed[name]) && <button type="button" className="text-button" onClick={() => { setTyped(EMPTY_MEASUREMENTS); setLeft({}); }}>Clear my measurements</button>}
            </details>

            <fieldset className="fit-sizes">
              <legend>Size</legend>
              <div>
                {sizes.map((name) => {
                  const fitsFrom = sizeRange(kind, name, body);
                  return (
                    <button type="button" key={name} aria-pressed={name === size} onClick={() => setChosen(name)} className={inStock(name) ? undefined : 'fit-sold'}>
                      <strong>{name}</strong>
                      {name === pick && advice.fits && <em>Best for you</em>}
                      <small>{r(fitsFrom.height[0])}–{r(fitsFrom.height[1])} cm</small>
                      <small>{r(Math.max(0, fitsFrom.weight[0]))}–{r(fitsFrom.weight[1])} kg</small>
                      {!inStock(name) && <small className="fit-sold-note">Sold out</small>}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="fit-result" role="status">
              {pick && advice.fits && <p className="fit-pick">Your recommended size: <strong>{pick}</strong>{preference !== 'regular' && <span> for {fitName(preference)}</span>}</p>}
              {pick && !advice.fits && <p className="fit-pick fit-none">None of this item's sizes fits you comfortably. The closest is <strong>{pick}</strong>, and it is still tight.</p>}
              {pick && pick !== size && <p className="fit-viewing">You are looking at size <strong>{size}</strong>.</p>}
              {shown?.parts.map((one) => {
                const [main, ...rest] = one.checks;
                const area = main.area.toLowerCase();
                return (
                  <div key={one.label}>
                    <p className={wordClass(one.word)}>{shown.parts.length > 1 && `${one.label}: `}{one.word}</p>
                    <dl className="fit-numbers">
                      <dt>Your {area} <small>{main.estimated ? 'estimated' : 'you entered'}</small></dt><dd>{cm(main.body ?? 0)}</dd>
                      <dt>{size} {partName(one)} {area}</dt><dd>{cm(main.garment ?? 0)}</dd>
                      <dt>{(main.room ?? 0) < 0 ? 'Short by' : 'Extra room'}</dt><dd>{cm(Math.abs(main.room ?? 0))}</dd>
                      <dt>Fit</dt><dd>{describeFit(one.word)}</dd>
                      {rest.map((check) => <Fragment key={check.area}><dt>{check.area}</dt><dd className={check.ok ? '' : 'fit-bad'}>{check.text}</dd></Fragment>)}
                    </dl>
                  </div>
                );
              })}
              {advice.fits && advice.notChosen.length > 0 && size === pick && (
                <div className="fit-why">
                  <p>Why {pick} and not {advice.notChosen.map(({ size: other }) => other).join(' or ')}?</p>
                  <ul>{advice.notChosen.map(({ size: other, reason }) => <li key={other}><strong>{other}:</strong> {reason}</li>)}</ul>
                </div>
              )}
              {pick && advice.fits && pick !== size && <button type="button" className="text-button" onClick={() => setChosen(pick)}>Back to size {pick}, our pick for you</button>}
              <p className="fit-suits">
                Size <strong>{size}</strong> usually suits people about <strong>{r(range.height[0])}–{r(range.height[1])} cm</strong> tall
                ({feetAndInches(range.height[0])}–{feetAndInches(range.height[1])}) who weigh about <strong>{r(Math.max(0, range.weight[0]))}–{r(range.weight[1])} kg</strong> at
                your height and shape. That is a rough guide: your recommendation compares your measurements with the garment.
              </p>
              <p className="fit-hint">
                {MEASURED.map(([name, label]) => `${label} ${r(measured[name].value)} cm${measured[name].estimated ? '' : ' (you entered)'}`).join(' · ')}
                {onChart && ` · Your ${kind === 'pants' ? 'waist' : 'chest'} is size ${onChart} on the chart`}
              </p>
            </div>

            <p className="fit-hint">Measurements not typed in are estimated from height, weight and body shape, and real bodies vary by a few centimetres. Your details stay on this device.</p>
          </div>
        </div>

        <footer className="fit-dialog-foot">
          {inStock(size)
            ? <button type="button" className="button button-dark" onClick={() => { onChoose(size); onClose(); }}>Choose size {size}</button>
            : <p className="fit-sold-line">Size {size} is sold out{product.colorVariants.length > 1 && ' in this colour'}.</p>}
          <button type="button" className="text-button" onClick={onClose}>Close</button>
        </footer>
      </div>
    </dialog>
  );
}

export default TryOn;
