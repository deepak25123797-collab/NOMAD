import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import ConfirmDialog from '../../components/ConfirmDialog';
import Photo from '../../components/Photo';
import { ONE_SIZE } from '../../data';
import { api, errorMessage } from '../../lib/api';
import { colourName } from '../../lib/colours';
import { formatNpr } from '../../lib/pricing';
import { groupBySection, sectionSlug } from '../../lib/sections';
import { useCatalog } from '../../store';
import PhotoPicker from './PhotoPicker';

type StoredProduct = {
  id: string; rev: string; title: string; price: number; category: string; description: string | null;
  features: string[] | null; searchTerms: string[] | null; sizes: string[] | null; isActive: boolean | null; isNewArrival: boolean | null;
  colours: string[] | null; imageId: string | null; image: string | null; hoverImageId: string | null; hoverImage: string | null;
  variants: Array<{ key: string; name: string; hex: string; imageId: string | null; image: string | null; stock: Array<{ size: string; quantity: number }> | null }> | null;
};
type Variant = { key?: string; name: string; hex: string; imageId: string | null; image: string | null; stock: Record<string, number> };
type Draft = {
  id?: string; rev?: string; title: string; price: string; category: string; description: string; features: string; searchTerms: string; sizes: string[];
  isActive: boolean; isNewArrival: boolean; imageId: string | null; image: string | null; hoverImageId: string | null; hoverImage: string | null; variants: Variant[];
};

const NEW_VARIANT: Variant = { name: 'Black', hex: '#171717', imageId: null, image: null, stock: {} };
const sizesOf = (draft: Draft) => draft.sizes.length ? draft.sizes : [ONE_SIZE];

/** Older items have bare colour codes and no stock. They become proper colours on the first save. */
function toDraft(product: StoredProduct): Draft {
  const used = new Map<string, number>();
  const uniqueName = (hex: string) => {
    const name = colourName(hex);
    const count = (used.get(name) ?? 0) + 1;
    used.set(name, count);
    return count > 1 ? `${name} ${count}` : name;
  };
  const variants: Variant[] = product.variants?.length
    ? product.variants.map((variant) => ({ ...variant, stock: Object.fromEntries((variant.stock ?? []).map(({ size, quantity }) => [size, quantity])) }))
    : (product.colours ?? []).map((hex) => ({ ...NEW_VARIANT, name: uniqueName(hex), hex }));
  return {
    id: product.id, rev: product.rev, title: product.title, price: String(product.price), category: product.category,
    description: product.description ?? '', features: (product.features ?? []).join('\n'),
    searchTerms: (product.searchTerms ?? []).join(', '), sizes: product.sizes ?? [],
    isActive: product.isActive ?? false, isNewArrival: product.isNewArrival ?? false, imageId: product.imageId, image: product.image,
    hoverImageId: product.hoverImageId, hoverImage: product.hoverImage,
    variants: variants.length ? variants : [{ ...NEW_VARIANT, name: 'Default', hex: '#8a8d91' }]
  };
}

async function saveDraft(draft: Draft) {
  const body = {
    rev: draft.rev, title: draft.title, price: Number(draft.price), category: draft.category, description: draft.description,
    features: draft.features.split('\n').map((line) => line.trim()).filter(Boolean),
    searchTerms: draft.searchTerms.split(',').map((word) => word.trim()).filter(Boolean), sizes: draft.sizes,
    isActive: draft.isActive, isNewArrival: draft.isNewArrival, imageId: draft.imageId, hoverImageId: draft.hoverImageId,
    variants: draft.variants.map(({ key, name, hex, imageId, stock }) => ({
      key, name, hex, imageId, stock: sizesOf(draft).map((size) => ({ size, quantity: stock[size] ?? 0 }))
    }))
  };
  const { product } = draft.id
    ? await api<{ product: StoredProduct }>('PUT', `/admin/products/${draft.id}`, body)
    : await api<{ product: StoredProduct }>('POST', '/admin/products', body);
  void useCatalog.getState().load();
  return product;
}

function useProducts() {
  const [products, setProducts] = useState<StoredProduct[] | null>(null);
  const [sections, setSections] = useState<string[]>([]);
  const [canEdit, setCanEdit] = useState(true);
  const [problem, setProblem] = useState('');
  const load = useCallback(() => api<{ products: StoredProduct[]; sections: string[]; canEdit: boolean }>('GET', '/admin/products')
    .then((result) => { setProducts(result.products); setSections(result.sections); setCanEdit(result.canEdit); setProblem(''); })
    .catch((error: unknown) => setProblem(errorMessage(error))), []);
  useEffect(() => { void load(); }, [load]);
  return { products, setProducts, sections, setSections, canEdit, problem, load };
}

function StockTable({ draft, onChange }: { draft: Draft; onChange: (variants: Variant[]) => void }) {
  return (
    <div className="stock">
      {draft.variants.map((variant, index) => (
        <div role="group" aria-label={`Stock, ${variant.name}`} key={variant.key ?? index}>
          {variant.name !== 'Default' && <span className="stock-colour"><i style={{ backgroundColor: variant.hex }} />{variant.name || 'New colour'}</span>}
          {sizesOf(draft).map((size) => (
            <label key={size} className={(variant.stock[size] ?? 0) === 0 ? 'stock-zero' : ''}>
              <span>{size}</span>
              <input
                type="number" min="0" max="100000" inputMode="numeric" value={variant.stock[size] ?? 0}
                onFocus={(event) => event.target.select()}
                onChange={(event) => onChange(draft.variants.map((item, at) => at === index
                  ? { ...item, stock: { ...item.stock, [size]: Math.max(0, Math.floor(Number(event.target.value) || 0)) } }
                  : item))}
              />
            </label>
          ))}
        </div>
      ))}
    </div>
  );
}

function ProductRow({ product, hidden, canEdit, onSaved }: { product: StoredProduct; hidden: boolean; canEdit: boolean; onSaved: (product: StoredProduct) => void }) {
  const [draft, setDraft] = useState(() => toDraft(product));
  const [changed, setChanged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const soldOut = !draft.variants.some(({ stock }) => sizesOf(draft).some((size) => (stock[size] ?? 0) > 0));

  const save = async (next: Draft) => {
    setBusy(true);
    setProblem('');
    try {
      const saved = await saveDraft(next);
      setDraft(toDraft(saved));
      setChanged(false);
      onSaved(saved);
    } catch (error) {
      setProblem(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="item-row" hidden={hidden}>
      <Photo src={product.image ?? ''} alt="" sizes="64px" />
      <div className="item-name">
        <Link to={`/admin/items/${product.id}`}>{product.title}</Link>
        <span>{formatNpr(product.price)}{!product.isActive ? ', hidden' : soldOut ? ', sold out' : ''}</span>
      </div>
      <StockTable draft={draft} onChange={(variants) => { setDraft({ ...draft, variants }); setChanged(true); }} />
      <div className="item-actions">
        {changed
          ? <button type="button" className="button button-red" disabled={busy || !canEdit} onClick={() => void save(draft)}>{busy ? 'Saving…' : 'Save stock'}</button>
          : <>
              <Link to={`/admin/items/${product.id}`} className="button button-line">Edit</Link>
              <button type="button" className="text-button" disabled={busy || !canEdit} onClick={() => void save({ ...draft, isActive: !product.isActive })}>{product.isActive ? 'Hide' : 'Show'}</button>
            </>}
      </div>
      {problem && <p className="error" role="alert">{problem}</p>}
    </li>
  );
}

function AddSection({ canEdit, onAdded }: { canEdit: boolean; onAdded: (sections: string[]) => void }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const add = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setProblem('');
    try {
      onAdded((await api<{ sections: string[] }>('POST', '/admin/sections', { name })).sections);
      setName('');
    } catch (error) {
      setProblem(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="add-section" onSubmit={(event) => void add(event)}>
      <label className="field"><span>New section</span><input required minLength={2} maxLength={40} placeholder="Shirts, Caps, Shoes…" value={name} onChange={(event) => setName(event.target.value)} /></label>
      <button type="submit" className="button button-line" disabled={busy || !canEdit}>{busy ? 'Saving…' : 'Add section'}</button>
      {problem && <p className="error" role="alert">{problem}</p>}
    </form>
  );
}

/** The name of a section, with a pencil to rename it (its items move along) and a bin to remove it when it is empty. */
function SectionHeading({ name, slug, canEdit, onRenamed, onRemoved }: { name: string; slug: string; canEdit: boolean; onRenamed: () => Promise<void>; onRemoved: (sections: string[]) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setProblem('');
    try {
      await work();
    } catch (error) {
      setProblem(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };
  const address = `/admin/sections/${encodeURIComponent(name)}`;
  const rename = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      if (typed?.trim() && typed.trim() !== name) {
        await api('PATCH', address, { name: typed });
        await onRenamed();
        void useCatalog.getState().load();
      }
      setTyped(null);
    });
  };

  return (
    <>
      <div>
        {typed === null
          ? <h2 id={`${slug}-title`}>{name}
              <button type="button" className="icon-button" aria-label={`Rename ${name}`} title="Rename" disabled={busy || !canEdit} onClick={() => { setProblem(''); setTyped(name); }}><Pencil /></button>
              <button type="button" className="icon-button" aria-label={`Remove ${name}`} title="Remove" disabled={busy || !canEdit} onClick={() => void run(async () => onRemoved((await api<{ sections: string[] }>('DELETE', address)).sections))}><Trash2 /></button>
            </h2>
          : <form className="add-section" onSubmit={rename}>
              <input aria-label={`New name for ${name}`} autoFocus required minLength={2} maxLength={40} value={typed} onChange={(event) => setTyped(event.target.value)} onKeyDown={(event) => { if (event.key === 'Escape') setTyped(null); }} />
              <button type="submit" className="button button-dark" disabled={busy}>{busy ? 'Saving…' : 'Save name'}</button>
              <button type="button" className="button button-quiet" disabled={busy} onClick={() => { setProblem(''); setTyped(null); }}>Cancel</button>
            </form>}
        <Link to={`/admin/items/new?section=${encodeURIComponent(name)}`}>Add to {name}</Link>
      </div>
      {problem && <p className="error" role="alert">{problem}</p>}
    </>
  );
}

export function AdminProductList() {
  const { products, setProducts, sections: names, setSections, canEdit, problem, load } = useProducts();
  const [search, setSearch] = useState('');
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const isShown = ({ title, category, searchTerms, variants }: StoredProduct) => {
    const details = [title, category, ...(searchTerms ?? []), ...(variants ?? []).map(({ name }) => name)].join(' ').toLowerCase();
    return words.every((word) => details.includes(word));
  };
  const filled = groupBySection(products ?? [], names);
  // Saved sections stay visible when empty, so there is always an obvious place to add to.
  const sections = [
    ...names.map((name) => filled.find((section) => section.name === name) ?? { name, slug: sectionSlug(name), items: [] }),
    ...filled.filter(({ name }) => !names.includes(name))
  ];

  return (
    <>
      <div className="admin-title">
        <h1>Items</h1>
        <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find by name, section or colour" aria-label="Find an item" />
        <Link to="/admin/items/new" className="button button-red">Add an item</Link>
      </div>
      {problem && <p className="error" role="alert">{problem}</p>}
      {!canEdit && <p className="admin-warning" role="alert">You can look but not change anything yet: the server has no SANITY_API_TOKEN. The README explains how to add it. Orders need it too.</p>}
      {!products && !problem && <div className="grid" aria-busy="true" aria-label="Loading items">{[1, 2, 3, 4].map((key) => <div className="card-loading" key={key} />)}</div>}
      {products && <>
        <p className="muted">Type how many you have of each size. An item with 0 everywhere shows as sold out. Everything here saves into Sanity for you.</p>
        <nav className="admin-tabs" aria-label="Sections">{sections.map(({ name, slug, items }) => <a href={`#${slug}`} key={slug}>{name} <b>{items.length}</b></a>)}</nav>
        <AddSection canEdit={canEdit} onAdded={setSections} />
        {words.length > 0 && !products.some(isShown) && <p className="admin-empty">No item matches that.</p>}
        {/* Searching only hides the rest, so stock typed in another row is still there afterwards. */}
        {sections.map(({ name, slug, items }) => (
          <section className="admin-section" id={slug} key={name} aria-label={name} hidden={words.length > 0 && !items.some(isShown)}>
            <SectionHeading name={name} slug={slug} canEdit={canEdit} onRenamed={load} onRemoved={setSections} />
            {items.length === 0
              ? <p className="admin-empty">Empty. This section shows in the shop once it has an item.</p>
              : <ul>{items.map((product) => <ProductRow
                  key={product.id} product={product} hidden={!isShown(product)} canEdit={canEdit}
                  onSaved={(saved) => setProducts((current) => current?.map((item) => item.id === saved.id ? saved : item) ?? null)}
                />)}</ul>}
          </section>
        ))}
      </>}
    </>
  );
}

const SIZE_SETS: Array<[string, string[]]> = [['S to XL', ['S', 'M', 'L', 'XL']], ['Waist 28 to 36', ['28', '30', '32', '34', '36']], ['One size', []]];

function EditorForm({ start, sections, canEdit }: { start: Draft; sections: string[]; canEdit: boolean }) {
  const navigate = useNavigate();
  const [draft, setDraft] = useState(start);
  const [sizeText, setSizeText] = useState(start.sizes.join(', '));
  const [ownSection, setOwnSection] = useState(false);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const change = (part: Partial<Draft>) => setDraft((current) => ({ ...current, ...part }));
  const changeVariant = (index: number, part: Partial<Variant>) =>
    change({ variants: draft.variants.map((variant, at) => at === index ? { ...variant, ...part } : variant) });
  const changeSizes = (text: string) => {
    setSizeText(text);
    change({ sizes: [...new Set(text.split(',').map((size) => size.trim()).filter(Boolean))] });
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setProblem('');
    try {
      await saveDraft(draft);
      navigate(`/admin/items#${sectionSlug(draft.category)}`);
    } catch (error) {
      setProblem(errorMessage(error));
      setBusy(false);
    }
  };
  const remove = async () => {
    await api<void>('DELETE', `/admin/products/${draft.id}`);
    void useCatalog.getState().load();
    navigate('/admin/items');
  };

  return (
    <form className="editor" onSubmit={(event) => void save(event)}>
      <div className="editor-photo">
        <PhotoPicker label="photo" value={draft} onChange={(photo) => change(photo)} />
        <p className="muted">Use a real photo of this item. Upright photos look best.</p>
        {/* With several colours the shop shows the photo of each colour instead. */}
        {draft.variants.length === 1 && draft.image && <PhotoPicker
          label="second photo" canRemove value={{ imageId: draft.hoverImageId, image: draft.hoverImage }}
          onChange={({ imageId, image }) => change({ hoverImageId: imageId, hoverImage: image })}
        />}
      </div>
      <div className="editor-fields">
        <label className="field"><span>Name</span><input required minLength={2} maxLength={120} value={draft.title} onChange={(event) => change({ title: event.target.value })} /></label>
        <div className="editor-pair">
          <label className="field"><span>Price in rupees</span><input type="number" required min="1" step="1" inputMode="numeric" value={draft.price} onChange={(event) => change({ price: event.target.value })} /></label>
          <label className="field"><span>Section</span>
            {ownSection
              ? <input required autoFocus minLength={2} maxLength={40} placeholder="Name the new section" value={draft.category} onChange={(event) => change({ category: event.target.value })} />
              : <select required value={draft.category} onChange={(event) => {
                  if (event.target.value === '+') { setOwnSection(true); change({ category: '' }); } else change({ category: event.target.value });
                }}>
                  <option value="">Choose a section</option>
                  {sections.map((name) => <option key={name}>{name}</option>)}
                  <option value="+">New section…</option>
                </select>}
          </label>
        </div>
        <label className="field"><span>Description</span><textarea required minLength={10} maxLength={1500} rows={4} value={draft.description} onChange={(event) => change({ description: event.target.value })} /></label>
        <label className="field"><span>Details, one per line (fabric, fit, care)</span><textarea rows={3} value={draft.features} onChange={(event) => change({ features: event.target.value })} /></label>
        <label className="field"><span>Search words, separated by commas</span><input value={draft.searchTerms} maxLength={600} placeholder="rain jacket, windcheater, winter" onChange={(event) => change({ searchTerms: event.target.value })} />
          <small>Other words buyers may type to find this item. The name, section and colours already work.</small></label>

        <div className="field">
          <label htmlFor="sizes">Sizes, separated by commas</label>
          <input id="sizes" value={sizeText} placeholder="S, M, L, XL" onChange={(event) => changeSizes(event.target.value)} />
          <p className="size-sets">{SIZE_SETS.map(([label, sizes]) => <button type="button" className="text-button" key={label} onClick={() => changeSizes(sizes.join(', '))}>{label}</button>)}</p>
          <p className="muted">At least 2 sizes. Bags, accessories and sections you added can be one size.</p>
        </div>

        <fieldset className="editor-colours">
          <legend>Colours</legend>
          <p className="muted">With more than one colour, each needs its own photo.</p>
          {draft.variants.map((variant, index) => (
            <div key={variant.key ?? index}>
              <input type="color" aria-label="Swatch" value={variant.hex} onChange={(event) => changeVariant(index, { hex: event.target.value })} />
              <input aria-label="Colour name" required maxLength={40} value={variant.name} placeholder="Colour name" onChange={(event) => changeVariant(index, { name: event.target.value })} />
              <PhotoPicker label="photo in this colour" value={variant} canRemove onChange={(photo) => changeVariant(index, photo)} />
              {draft.variants.length > 1 && <button type="button" className="text-button" onClick={() => change({ variants: draft.variants.filter((_, at) => at !== index) })}>Remove colour</button>}
            </div>
          ))}
          <button type="button" className="button button-line" onClick={() => change({ variants: [...draft.variants, { ...NEW_VARIANT, name: '', hex: '#8a8d91' }] })}>Add a colour</button>
        </fieldset>

        <fieldset><legend>How many do you have?</legend><StockTable draft={draft} onChange={(variants) => change({ variants })} /></fieldset>

        <label className="check"><input type="checkbox" checked={draft.isActive} onChange={(event) => change({ isActive: event.target.checked })} /> Show in the shop</label>
        <label className="check"><input type="checkbox" checked={draft.isNewArrival} onChange={(event) => change({ isNewArrival: event.target.checked })} /> Show under New in</label>

        {problem && <p className="error" role="alert">{problem}</p>}
        <div className="editor-actions">
          <button type="submit" className="button button-red" disabled={busy || !canEdit}>{busy ? 'Saving…' : draft.id ? 'Save changes' : 'Add item'}</button>
          <Link to="/admin/items" className="button button-line">Back without saving</Link>
          {draft.id && <button type="button" className="text-button" disabled={!canEdit} onClick={() => setDeleting(true)}>Delete item</button>}
        </div>
      </div>
      {deleting && <ConfirmDialog
        title={`Delete ${draft.title}?`}
        body="It leaves the shop for good. Past orders keep their details. To take it down for a while, hide it instead."
        action="Delete item" keep="Keep it" onConfirm={remove} onClose={() => setDeleting(false)}
      />}
    </form>
  );
}

export function AdminProductEditor() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { products, sections: names, canEdit, problem } = useProducts();
  if (problem) return <p className="error" role="alert">{problem}</p>;
  if (!products) return <p>Loading…</p>;
  const isNew = id === 'new';
  const product = products.find((item) => item.id === id);
  if (!isNew && !product) return <p>This item no longer exists. <Link to="/admin/items">Back to items</Link></p>;
  const start: Draft = product ? toDraft(product) : {
    title: '', price: '', category: params.get('section') ?? '', description: '', features: '', searchTerms: '', sizes: [],
    isActive: true, isNewArrival: true, imageId: null, image: null, hoverImageId: null, hoverImage: null, variants: [NEW_VARIANT]
  };
  const sections = [...new Set([...names, ...groupBySection(products).map(({ name }) => name)])];
  return (
    <>
      <div className="admin-title"><h1>{product ? product.title : 'Add an item'}</h1>{product && <Link to={`/admin?find=${encodeURIComponent(product.title)}`} className="button button-line">See its orders</Link>}</div>
      {!canEdit && <p className="admin-warning" role="alert">Saving is off: the server has no SANITY_API_TOKEN. The README explains how to add it.</p>}
      <EditorForm start={start} sections={sections} canEdit={canEdit} />
    </>
  );
}
