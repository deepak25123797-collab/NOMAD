import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { checkValue } from './fit';
import type { Body, BodyShape, FitPreference, Measured } from './fit';

/**
 * The shopper's details for the size finder: height, weight, build, the fit they like and any measurements they
 * typed. Kept in this browser only (never sent to the shop), so every clothing page can suggest a size at once.
 */
export type Unit = 'cm' | 'in';
export const MEASURED: Array<[Measured, string]> = [['chest', 'Chest'], ['waist', 'Waist'], ['hip', 'Hips'], ['shoulder', 'Shoulders']];
export const EMPTY_MEASUREMENTS: Record<Measured, string> = { chest: '', waist: '', hip: '', shoulder: '' };
export const PER_UNIT: Record<Unit, number> = { cm: 1, in: 2.54 };
export const UNIT_NAME: Record<Unit, string> = { cm: 'cm', in: 'inches' };

/** A number written for a box: whole or one decimal, no trailing zero. */
export const short = (value: number) => String(Math.round(value * 10) / 10);

/** A typed box read as centimetres, or null when empty or not a number. */
export function toCm(text: string, unit: Unit) {
  const value = Number(text.trim().replace(',', '.'));
  return text.trim() && Number.isFinite(value) ? value * PER_UNIT[unit] : null;
}

/**
 * A likely meaning for a measurement that is out of range: a slipped decimal point (9.5 for 95), or inches typed
 * while the boxes are in centimetres, or the other way round.
 */
export function likelyMeant(name: Measured, text: string, unit: Unit): { text: string; unit: Unit } | null {
  const value = Number(text.trim().replace(',', '.'));
  if (!text.trim() || !Number.isFinite(value) || value <= 0) return null;
  const fits = (v: number, u: Unit) => checkValue(name, v * PER_UNIT[u]).value !== undefined;
  if (fits(value, unit)) return null;
  const other: Unit = unit === 'cm' ? 'in' : 'cm';
  if (fits(value, other)) return { text: short(value), unit: other };
  for (const factor of [10, 0.1, 100]) if (fits(value * factor, unit)) return { text: short(value * factor), unit };
  return null;
}

type Details = {
  height: number;
  weight: number;
  shape: BodyShape;
  preference: FitPreference;
  unit: Unit;
  typed: Record<Measured, string>;
  /** True once the shopper has set anything, so pages only suggest a size from details they gave. */
  used: boolean;
};
type FitProfile = Details & { update: (change: Partial<Omit<Details, 'used'>>) => void; forget: () => void };

const START: Details = { height: 170, weight: 65, shape: 'even', preference: 'regular', unit: 'cm', typed: EMPTY_MEASUREMENTS, used: false };

export const useFitProfile = create<FitProfile>()(persist((set) => ({
  ...START,
  update: (change) => set({ ...change, used: true }),
  forget: () => set(START)
}), {
  name: 'nomad-size-finder',
  version: 1,
  partialize: ({ height, weight, shape, preference, unit, typed, used }) => ({ height, weight, shape, preference, unit, typed, used })
}));

/** Each typed measurement checked: its value in cm, or why it is not used. */
export function checkedMeasurements(details: Pick<Details, 'typed' | 'unit'>) {
  return Object.fromEntries(MEASURED.map(([name]) => [name, checkValue(name, toCm(details.typed[name] ?? '', details.unit))])) as Record<Measured, ReturnType<typeof checkValue>>;
}

/** The body the size advice works from: height, weight and build, with any sensible typed measurement. */
export function bodyFrom(details: Pick<Details, 'height' | 'weight' | 'shape' | 'typed' | 'unit'>): Body {
  const checked = checkedMeasurements(details);
  return {
    height: details.height, weight: details.weight, shape: details.shape,
    actual: Object.fromEntries(MEASURED.map(([name]) => [name, checked[name].value ?? null]))
  };
}
