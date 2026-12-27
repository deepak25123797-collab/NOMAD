import { useRef, useState } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import { Link, NavLink, useParams, useSearchParams } from 'react-router-dom';
import Drawer from '../components/Drawer';
import ProductCard from '../components/ProductCard';
import Reveal from '../components/Reveal';
import { isSoldOut, ONE_SIZE, stockOf } from '../data';
import type { Product } from '../data';
import { useGlide } from '../lib/motion';
import { matchesSearch } from '../lib/search';
import { SECTIONS, sectionSlug } from '../lib/sections';
import { useCatalog, useSections } from '../store';

const PRICES = { low: [0, 2500, 'Under Rs. 2,500'], mid: [2500, 5000, 'Rs. 2,500 to 5,000'], high: [5000, Infinity, 'Rs. 5,000 and over'] } as const;
const SORTS: Record<string, (a: Product, b: Product) => number> = { cheap: (a, b) => a.price - b.price, dear: (a, b) => b.price - a.price };
const FILTERS = ['size', 'colour', 'price', 'stock'];
const PAGE = 24;

function ShopPage({ newOnly = false }: { newOnly?: boolean }) {
  const { section } = useParams();
  // Filters live in the address, so going back from a product keeps them.
  const [params, setParams] = useSearchParams();
  const [filtering, setFiltering] = useState(false);
  const chips = useRef<HTMLElement>(null);
  useGlide(chips, 'a.active', `${section ?? ''}|${newOnly}|${params.get('q') ?? ''}`, 'chips');
  // Long lists come 24 at a time. A different section, search or filter starts from the first 24 again.
  const listKey = `${section ?? ''}|${newOnly}|${params.toString()}`;
  const [paging, setPaging] = useState({ key: listKey, count: PAGE });
  const limit = paging.key === listKey ? paging.count : PAGE;
  const { products, status } = useCatalog();
  const filter = (name: string) => params.get(name) ?? '';
  const setFilter = (name: string, value: string) => setParams((current) => {
    if (value) current.set(name, value);
    else current.delete(name);
    return current;
  }, { replace: true, preventScrollReset: true });
  const toggle = (name: string, value: string) => setFilter(name, filter(name) === value ? '' : value);
  const clear = () => setParams((current) => {
    for (const name of FILTERS) current.delete(name);
    return current;
  }, { replace: true, preventScrollReset: true });

  const sections = useSections();
  const query = filter('q');
  // Grouping first keeps each section's items next to each other when everything is shown.
  const inSection = (section || newOnly ? products : sections.flatMap(({ items }) => items)).filter((product) =>
    (!section || sectionSlug(product.category) === section) && (!newOnly || product.isNew) && matchesSearch(product, query));
  const sizes = [...new Set(inSection.flatMap((product) => product.sizes))].filter((name) => name !== ONE_SIZE);
  const colours = [...new Map(inSection.flatMap((product) => product.colorVariants).filter(({ name }) => name !== 'Default').map(({ name, hex }) => [name, hex]))];
  const price = PRICES[filter('price') as keyof typeof PRICES];
  const size = filter('size');
  const colour = filter('colour');
  const shown = inSection
    .filter((product) => !price || (product.price >= price[0] && product.price < price[1]))
    .filter((product) => !colour || product.colorVariants.some(({ name }) => name === colour))
    .filter((product) => !size || product.colorVariants.some(({ name }) => (!colour || name === colour) && stockOf(product, name, size) > 0))
    .filter((product) => !filter('stock') || !isSoldOut(product))
    .toSorted(SORTS[filter('sort')] ?? ((a, b) => Number(isSoldOut(a)) - Number(isSoldOut(b))));
  const active = [
    ['size', size && `Size ${size}`], ['colour', colour], ['price', price?.[2] ?? ''], ['stock', filter('stock') && 'In stock']
  ].filter(([, label]) => label);
  const title = query
    ? `Results for “${query}”`
    : newOnly
      ? 'New in'
      : section
        ? inSection[0]?.category ?? SECTIONS.find((name) => sectionSlug(name) === section) ?? 'This section'
        : 'All clothing and bags';
  // "New" only means something when some products are not.
  const showNew = !newOnly && products.some(({ isNew }) => !isNew);
  const countLabel = `${shown.length} ${shown.length === 1 ? 'item' : 'items'}`;

  return (
    <div className="shop">
      <title>{`${title} | NOMAD Nepal`}</title>
      <h1>{title}</h1>
      <nav className="chips" aria-label="Filter by section" ref={chips}>
        <NavLink to="/shop" end className={({ isActive }) => isActive && !query ? 'active' : ''}>All</NavLink>
        <NavLink to="/new-arrivals">New in</NavLink>
        {sections.map(({ name, slug }) => <NavLink to={`/shop/${slug}`} key={slug}>{name}</NavLink>)}
      </nav>
      <div className="shop-bar">
        <button type="button" className="filter-button" aria-haspopup="dialog" onClick={() => setFiltering(true)}><SlidersHorizontal /> Filter{active.length > 0 && ` (${active.length})`}</button>
        <p role="status">{status === 'ready' && countLabel}</p>
        <select value={filter('sort')} onChange={(event) => setFilter('sort', event.target.value)} aria-label="Sort">
          <option value="">Recommended</option>
          <option value="cheap">Price, low to high</option>
          <option value="dear">Price, high to low</option>
        </select>
      </div>
      {active.length > 0 && <div className="active-filters">
        {active.map(([name, label]) => <button type="button" key={name} aria-label={`Remove ${label}`} onClick={() => setFilter(name, '')}>{label} <X /></button>)}
        <button type="button" className="text-button" onClick={clear}>Clear all</button>
      </div>}

      <Reveal ready={status !== 'loading'} placeholder={<div className="grid">{[1, 2, 3, 4].map((key) => <div className="card-loading" key={key} />)}</div>}>
      {status === 'ready' && shown.length === 0 && <div className="empty">
        {active.length > 0
          ? <><p>Nothing matches all of those filters.</p><button type="button" className="button button-dark" onClick={clear}>Clear filters</button></>
          : query
            ? <><p>Try a section, a colour or a shorter word.</p><Link to="/shop" className="button button-dark">See everything</Link></>
            : <><p>There is nothing in this section right now.</p><Link to="/shop" className="button button-dark">See everything else</Link></>}
      </div>}
      <h2 className="sr-only">Items</h2>
      <div className="grid">{shown.slice(0, limit).map((product) => <ProductCard product={product} showNew={showNew} key={product.id} />)}</div>
      </Reveal>
      {shown.length > limit && <button type="button" className="button button-line show-more" onClick={() => setPaging({ key: listKey, count: limit + PAGE })}>
        Show more ({shown.length - limit} left)
      </button>}

      {filtering && <Drawer title="Filter" side="right" onClose={() => setFiltering(false)} footer={<>
        <button type="button" className="button button-dark button-wide" onClick={() => setFiltering(false)}>Show {countLabel}</button>
        {active.length > 0 && <button type="button" className="text-button" onClick={clear}>Clear all</button>}
      </>}>
        <div className="filter-groups">
          {sizes.length > 0 && <fieldset><legend>Size</legend><div className="sizes">
            {sizes.map((name) => <button type="button" key={name} aria-pressed={name === size} onClick={() => toggle('size', name)}>{name}</button>)}
          </div></fieldset>}
          {colours.length > 1 && <fieldset><legend>Colour</legend><div className="filter-colours">
            {colours.map(([name, hex]) => <button type="button" key={name} aria-pressed={name === colour} onClick={() => toggle('colour', name)}><i style={{ backgroundColor: hex }} />{name}</button>)}
          </div></fieldset>}
          <fieldset><legend>Price</legend>
            {Object.entries(PRICES).map(([key, [, , label]]) => (
              <label className="check" key={key}><input type="checkbox" checked={filter('price') === key} onChange={() => toggle('price', key)} /> {label}</label>
            ))}
          </fieldset>
          <fieldset><legend>Stock</legend>
            <label className="check"><input type="checkbox" checked={Boolean(filter('stock'))} onChange={() => toggle('stock', '1')} /> In stock only</label>
          </fieldset>
        </div>
      </Drawer>}
    </div>
  );
}

export default ShopPage;
