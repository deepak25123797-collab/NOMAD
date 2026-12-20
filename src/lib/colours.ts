const NAMED: Array<[string, string]> = [
  ['Black', '#171717'], ['Charcoal', '#444444'], ['Grey', '#8a8d91'], ['Light grey', '#cfd1d4'], ['White', '#ffffff'],
  ['Cream', '#f3f1eb'], ['Natural', '#d5c6a7'], ['Sand', '#c8b99d'], ['Stone', '#b6b0a4'], ['Brown', '#6b4a35'],
  ['Olive', '#68705a'], ['Forest', '#33503a'], ['Sage', '#9fa88f'], ['Navy', '#27394d'], ['Indigo', '#334761'],
  ['Slate', '#475569'], ['Washed blue', '#7890a8'], ['Blue', '#2b62b8'], ['Rust', '#9b533a'], ['Ochre', '#b68a45'],
  ['Yellow', '#e7bd2f'], ['Red', '#b8141f'], ['Maroon', '#5f1a24'], ['Pink', '#e3a5b0'], ['Purple', '#5c3f78']
];

const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

/** Older products only store a hex value. Shoppers should read "Olive", never "#69735b". */
export function colourName(hex: string) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  const target = channels(hex);
  const distance = (other: string) => channels(other).reduce((sum, value, index) => sum + (value - target[index]) ** 2, 0);
  return NAMED.reduce((best, entry) => distance(entry[1]) < distance(best[1]) ? entry : best)[0];
}
