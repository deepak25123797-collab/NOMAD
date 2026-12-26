import { randomUUID } from 'node:crypto';
import express from 'express';
import { z } from 'zod';
import { isRevisionConflict, isTokenRejected, noteTokenResult, sanityClient, sanityWriteClient } from './inventory.js';
import { firstIssue } from './validation.js';

const productGroups: Record<string, string> = {
  'T-Shirts': 'Upper-body clothing', Hoodies: 'Upper-body clothing', Jackets: 'Upper-body clothing',
  Jeans: 'Lower-body clothing', Pants: 'Lower-body clothing', 'Co-ords': 'Upper-body clothing', Bags: 'Bags', Accessories: 'Accessories'
};

// The list of sections is one small document, which the Studio edits too (studio/categories.ts).
// Until someone changes it, there is no document and the standard sections above are used.
const SECTION_LIST = 'shopCategories';
const readSections = async () => {
  const stored = await sanityClient.fetch<{ _rev: string; names?: string[] } | null>('*[_id == $id][0] { _rev, names }', { id: SECTION_LIST });
  return { rev: stored?._rev, names: stored?.names ?? Object.keys(productGroups) };
};
// The same rule as sectionSlug in the shop: "t shirts" and "T-Shirts" would share an address, so they are one section.
const sectionKey = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
const sectionName = z.string().trim().min(2, 'Choose a section.').max(40, 'That section name is too long.')
  .transform((name) => name.replace(/\s+/g, ' ')).refine((name) => sectionKey(name) !== '', 'Use letters in the section name.');

// Clothing is sold in at least this many sizes. Bags, accessories and sections the owner added can be one size. The Studio has the same rule.
const MIN_SIZES = 2;
const isClothing = (category: string) => productGroups[category]?.endsWith('clothing') ?? false;

const imageId = z.string().regex(/^image-[A-Za-z0-9]+-\d+x\d+-[a-z]+$/, 'Upload the photo again.');
const productSchema = z.object({
  rev: z.string().max(100).optional(),
  title: z.string().trim().min(2, 'Give the item a name.').max(120, 'That name is too long.'),
  price: z.number('Enter a price.').int('Use a whole number for the price.').positive('Enter a price above 0.').max(10_000_000),
  category: sectionName,
  description: z.string().trim().min(10, 'Write at least a sentence about the item.').max(1500, 'That description is too long.'),
  features: z.array(z.string().trim().min(1).max(100, 'Keep each detail under 100 characters.')).max(8, 'Use at most 8 details.'),
  // These two are left as they are when they are not sent.
  searchTerms: z.array(z.string().trim().min(1).max(60, 'Keep each search word under 60 characters.')).max(20, 'Use at most 20 search words.').optional(),
  hoverImageId: imageId.nullable().optional(),
  sizes: z.array(z.string().trim().min(1).max(30)).max(20),
  isActive: z.boolean(),
  isNewArrival: z.boolean(),
  imageId: imageId.nullable(),
  variants: z.array(z.object({
    key: z.string().max(60).optional(),
    name: z.string().trim().min(1, 'Give each colour a name.').max(40),
    hex: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Pick a swatch for each colour.'),
    imageId: imageId.nullable(),
    stock: z.array(z.object({
      size: z.string().trim().min(1).max(30),
      quantity: z.number('Stock must be a number.').int('Stock must be a whole number.').min(0, 'Stock cannot be negative.').max(100_000)
    })).max(20)
  })).min(1, 'Add at least one colour.').max(12, 'Use at most 12 colours.')
})
  .refine(({ variants }) => new Set(variants.map(({ name }) => name.toLowerCase())).size === variants.length, 'Two colours have the same name.')
  .refine((input) => Boolean(input.imageId) || !input.isActive, 'Add a photo before showing this item in the shop.')
  .refine((input) => !input.isActive || !isClothing(input.category) || new Set(input.sizes).size >= MIN_SIZES, `Add at least ${MIN_SIZES} sizes.`)
  .refine((input) => !input.isActive || input.category in productGroups || input.sizes.length !== 1 || input.sizes[0] === 'One size', `Add at least ${MIN_SIZES} sizes, or leave sizes empty for one size.`)
  .refine((input) => !input.isActive || input.variants.length === 1 || input.variants.every((variant) => variant.imageId), 'Add a photo for each colour, so shoppers see the colour they pick.')
  .refine(({ variants }) => {
    const photos = variants.flatMap((variant) => variant.imageId ?? []);
    return variants.length === 1 || new Set(photos).size === photos.length;
  }, 'Two colours use the same photo. Give each colour its own.');

const text = (max: number) => z.string().trim().max(max, `Keep that under ${max} characters.`);
const link = z.union([z.literal(''), z.string().trim().max(300).regex(/^https:\/\/\S+$/, 'Links must start with https://')]);
const walletNumber = z.union([z.literal(''), z.string().trim().regex(/^9\d{9}$/, 'A wallet number has 10 digits and starts with 9.')]);
const settingsSchema = z.object({
  announcement: text(180), homeHeroImageAlt: text(180), homeHeroTitle: text(120), homeHeroEyebrow: text(120), homeHeroCta: text(60),
  homeArrivalsTitle: text(120), lookbookTitle: text(120), storyHeading: text(120), storyBody: text(2000),
  contactTitle: text(120), contactBody: text(500), contactPhone: text(30),
  whatsappNumber: z.union([z.literal(''), z.string().trim().regex(/^\+?[\d -]{8,20}$/, 'Enter a valid WhatsApp number.')]),
  contactEmail: z.union([z.literal(''), z.string().trim().email('Enter a valid email address.')]),
  instagramUrl: link, facebookUrl: link, tiktokUrl: link, returnsPolicy: text(2000),
  esewaNumber: walletNumber, khaltiNumber: walletNumber, walletName: text(80),
  // The exact text inside the owner's own QR code, read from a screenshot in the browser.
  esewaCode: text(1000), khaltiCode: text(1000),
  homeHeroImageId: imageId.nullable(), lookbookImageId: imageId.nullable()
}).partial();

const productProjection = `{
  "id": _id, "rev": _rev, title, "slug": slug.current, price, category, description, features, searchTerms, sizes, isActive, isNewArrival, colours,
  "imageId": mainImage.asset._ref, "image": mainImage.asset->url,
  "hoverImageId": hoverImage.asset._ref, "hoverImage": hoverImage.asset->url,
  "variants": colorVariants[] { "key": _key, name, hex, "imageId": image.asset._ref, "image": image.asset->url, "stock": stockBySize[] { size, quantity } }
}`;
const settingsQuery = `*[_type == "siteSettings"][0] {
  ..., "homeHeroImageId": homeHeroImage.asset._ref, "homeHeroImageUrl": homeHeroImage.asset->url,
  "lookbookImageId": lookbookImage.asset._ref, "lookbookImageUrl": lookbookImage.asset->url
}`;

type StoredImage = { asset?: { _ref?: string } };
type StoredProduct = { _rev: string; category?: string; mainImage?: StoredImage; hoverImage?: StoredImage; colorVariants?: Array<{ _key: string; image?: StoredImage; tryOnImage?: StoredImage }> };
const newKey = () => randomUUID().slice(0, 12);
// Keeping the stored object when the photo is unchanged preserves any crop or focus point set in Sanity.
const imageField = (id: string, stored?: StoredImage) =>
  stored?.asset?._ref === id ? stored : { _type: 'image', asset: { _type: 'reference', _ref: id } };
const slugify = (title: string) =>
  title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').slice(0, 80).replace(/^-|-$/g, '') || 'item';

function productFields(input: z.infer<typeof productSchema>, stored?: StoredProduct) {
  const group = productGroups[input.category];
  return {
    set: {
      title: input.title, price: input.price, category: input.category, description: input.description,
      features: input.features, sizes: input.sizes, isActive: input.isActive, isNewArrival: input.isNewArrival,
      ...(group ? { productGroup: group } : {}),
      ...(input.searchTerms ? { searchTerms: [...new Set(input.searchTerms)] } : {}),
      ...(input.imageId ? { mainImage: imageField(input.imageId, stored?.mainImage) } : {}),
      ...(input.hoverImageId ? { hoverImage: imageField(input.hoverImageId, stored?.hoverImage) } : {}),
      colorVariants: input.variants.map((variant) => {
        const storedVariant = stored?.colorVariants?.find((entry) => entry._key === variant.key);
        // With a single colour, the main photo is the photo of that colour, so they change together.
        const followsMain = input.variants.length === 1 && (!variant.imageId || variant.imageId === stored?.mainImage?.asset?._ref);
        const photoId = followsMain ? input.imageId : variant.imageId;
        return {
          _type: 'productColorVariant', _key: storedVariant?._key ?? newKey(), name: variant.name, hex: variant.hex,
          ...(photoId ? { image: imageField(photoId, storedVariant?.image) } : {}),
          // Set only in the Studio: kept as it is when the item is saved here.
          ...(storedVariant?.tryOnImage ? { tryOnImage: storedVariant.tryOnImage } : {}),
          stockBySize: variant.stock.map((row) => ({ _type: 'productStockLevel', _key: newKey(), ...row }))
        };
      })
    },
    unset: [
      // A renamed section keeps the group its items had. Moving an item to another section does not.
      ...(group || stored?.category === input.category ? [] : ['productGroup']),
      ...(input.imageId ? [] : ['mainImage']), ...(input.hoverImageId === null ? ['hoverImage'] : [])
    ]
  };
}

/** JPG, PNG or WebP, judged by the file's signature bytes. */
function isPhoto(file: Buffer) {
  const jpg = file[0] === 0xff && file[1] === 0xd8 && file[2] === 0xff;
  const png = file.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const webp = file.subarray(0, 4).toString('latin1') === 'RIFF' && file.subarray(8, 12).toString('latin1') === 'WEBP';
  return jpg || png || webp;
}

/** Everything an admin can change without opening Sanity: products, photos and website text. */
export function catalogRouter(requireAdmin: express.RequestHandler) {
  const router = express.Router();
  router.use(requireAdmin);

  const readProduct = (id: string) => sanityClient.fetch(`*[_type == "product" && _id == $id][0] ${productProjection}`, { id });

  router.get('/products', async (_request, response) => {
    const [products, { names }] = await Promise.all([
      sanityClient.fetch(`*[_type == "product"] | order(title asc) ${productProjection}`), readSections()
    ]);
    response.json({ products, sections: names, canEdit: Boolean(sanityWriteClient) });
  });

  router.get('/settings', async (_request, response) => {
    response.json({ settings: await sanityClient.fetch(settingsQuery) ?? {} });
  });

  if (!sanityWriteClient) {
    router.use((_request, response) => {
      response.status(503).json({ error: 'Add SANITY_API_TOKEN to the server settings to make changes here. The README explains how.' });
    });
    return router;
  }
  const sanity = sanityWriteClient;

  /** `also` adds changes that must succeed or fail together with the list. */
  const changeSections = async (change: (names: string[]) => string[], also = (transaction: ReturnType<typeof sanity.transaction>) => transaction) => {
    await sanity.createIfNotExists({ _id: SECTION_LIST, _type: 'categoryList', names: Object.keys(productGroups) });
    for (let attempt = 0; ; attempt += 1) {
      const { rev, names } = await readSections();
      const next = change(names);
      try {
        await also(sanity.transaction().patch(SECTION_LIST, (patch) => patch.ifRevisionId(rev ?? '').set({ names: next }))).commit();
        return next;
      } catch (error) {
        if (!isRevisionConflict(error) || attempt === 2) throw error;
      }
    }
  };
  /** Adds the section unless it is already there, and returns the name as it is spelled in the list. */
  const ensureSection = async (name: string) => {
    const find = (names: string[]) => names.find((entry) => sectionKey(entry) === sectionKey(name));
    const existing = find((await readSections()).names);
    if (existing) return existing;
    return find(await changeSections((names) => find(names) ? names : [...names, name])) ?? name;
  };

  router.post('/sections', async (request, response) => {
    const parsed = sectionName.safeParse(request.body?.name);
    if (!parsed.success) {
      response.status(400).json({ error: firstIssue(parsed.error, 'Type a name for the section.') });
      return;
    }
    await ensureSection(parsed.data);
    response.json({ sections: (await readSections()).names });
  });

  router.patch('/sections/:name', async (request, response) => {
    const old = String(request.params.name);
    const parsed = sectionName.safeParse(request.body?.name);
    if (!parsed.success) {
      response.status(400).json({ error: firstIssue(parsed.error, 'Type a name for the section.') });
      return;
    }
    const name = parsed.data;
    const twin = (await readSections()).names.find((entry) => entry !== old && sectionKey(entry) === sectionKey(name));
    if (twin) {
      response.status(409).json({ error: `${twin} is already a section. Choose another name.` });
      return;
    }
    // Drafts count too: publishing one would bring the old name back.
    const items = await sanity.fetch<string[]>('*[_type == "product" && category == $old]._id', { old }, { perspective: 'raw' });
    // The standard sections say what kind of clothing they hold. The items remember it under the new name.
    const group = productGroups[old];
    const sections = await changeSections(
      (names) => names.includes(old) ? names.map((entry) => entry === old ? name : entry) : [...names, name],
      (transaction) => items.reduce((all, id) => all.patch(id, (patch) => group ? patch.set({ category: name }).setIfMissing({ productGroup: group }) : patch.set({ category: name })), transaction)
    );
    response.json({ sections });
  });

  router.delete('/sections/:name', async (request, response) => {
    const name = String(request.params.name);
    // Drafts count too: publishing one would bring the section back.
    const items = await sanity.fetch<string[]>('array::unique(*[_type == "product" && category == $name].title)', { name }, { perspective: 'raw' });
    if (items.length > 0) {
      response.status(409).json({ error: `${name} is still used by ${items.slice(0, 3).join(', ')}${items.length > 3 ? ` and ${items.length - 3} more` : ''}. Move or delete those items first.` });
      return;
    }
    response.json({ sections: await changeSections((names) => names.filter((entry) => entry !== name)) });
  });

  router.post('/images', express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '10mb' }), async (request, response) => {
    if (!Buffer.isBuffer(request.body) || request.body.length === 0) {
      response.status(400).json({ error: 'Choose a JPG, PNG or WebP photo.' });
      return;
    }
    // The browser's label can be anything, so the file's own first bytes must say it is a photo.
    if (!isPhoto(request.body)) {
      response.status(400).json({ error: 'That file is not a JPG, PNG or WebP photo.' });
      return;
    }
    const asset = await sanity.assets.upload('image', request.body, { contentType: request.get('content-type') });
    response.status(201).json({ imageId: asset._id, url: asset.url });
  });

  router.post('/products', async (request, response) => {
    const parsed = productSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ error: firstIssue(parsed.error, 'Check the item details.') });
      return;
    }
    parsed.data.category = await ensureSection(parsed.data.category);
    const slug = slugify(parsed.data.title);
    const taken = await sanityClient.fetch<number>('count(*[_type == "product" && slug.current == $slug])', { slug });
    const created = await sanity.create({
      _type: 'product',
      slug: { _type: 'slug', current: taken ? `${slug}-${randomUUID().slice(0, 5)}` : slug },
      ...productFields(parsed.data).set
    });
    response.status(201).json({ product: await readProduct(created._id) });
  });

  router.put('/products/:id', async (request, response) => {
    const id = String(request.params.id);
    const parsed = productSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ error: firstIssue(parsed.error, 'Check the item details.') });
      return;
    }
    const stored = await sanityClient.fetch<StoredProduct | null>('*[_type == "product" && _id == $id][0] { _rev, category, mainImage, hoverImage, colorVariants }', { id });
    if (!stored) {
      response.status(404).json({ error: 'This item no longer exists.' });
      return;
    }
    parsed.data.category = await ensureSection(parsed.data.category);
    const { set, unset } = productFields(parsed.data, stored);
    try {
      // The revision check stops a save from undoing stock taken by an order placed in the meantime.
      await sanity.patch(id).ifRevisionId(parsed.data.rev ?? stored._rev).set(set).unset(unset).commit();
    } catch (error) {
      if (!isRevisionConflict(error)) throw error;
      response.status(409).json({ error: 'This item changed while you were editing, probably because someone ordered it. Close it, refresh and make your change again.' });
      return;
    }
    response.json({ product: await readProduct(id) });
  });

  router.delete('/products/:id', async (request, response) => {
    const id = String(request.params.id);
    const isProduct = await sanityClient.fetch<boolean>('count(*[_type == "product" && _id == $id]) > 0', { id });
    if (!isProduct) {
      response.status(404).json({ error: 'This item no longer exists.' });
      return;
    }
    await sanity.transaction().delete(id).delete(`drafts.${id}`).commit();
    response.status(204).end();
  });

  router.put('/settings', async (request, response) => {
    const parsed = settingsSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ error: firstIssue(parsed.error, 'Check the website details.') });
      return;
    }
    const { homeHeroImageId, lookbookImageId, ...fields } = parsed.data;
    const stored = await sanityClient.fetch<{ _id: string; homeHeroImage?: StoredImage; lookbookImage?: StoredImage } | null>(
      '*[_type == "siteSettings"][0] { _id, homeHeroImage, lookbookImage }'
    );
    const set: Record<string, unknown> = {};
    const unset: string[] = [];
    for (const [name, value] of Object.entries(fields)) {
      if (value) set[name] = value;
      else unset.push(name);
    }
    if (homeHeroImageId) set.homeHeroImage = imageField(homeHeroImageId, stored?.homeHeroImage);
    if (lookbookImageId) set.lookbookImage = imageField(lookbookImageId, stored?.lookbookImage);
    const id = stored?._id ?? 'siteSettings';
    await sanity.transaction()
      .createIfNotExists({ _id: id, _type: 'siteSettings' })
      .patch(id, (patch) => patch.set(set).unset(unset))
      .commit();
    response.json({ settings: await sanityClient.fetch(settingsQuery) });
  });

  // Any change refused because of the token gets a clear answer instead of "Something went wrong".
  router.use((error: unknown, _request: express.Request, response: express.Response, next: express.NextFunction) => {
    noteTokenResult(error);
    if (!isTokenRejected(error)) {
      next(error);
      return;
    }
    response.status(503).json({ error: 'Sanity refused the shop\'s token, so changes cannot be saved. Make a new Editor token in Sanity and put it in SANITY_API_TOKEN in the server settings. The shop itself keeps working.' });
  });

  return router;
}
