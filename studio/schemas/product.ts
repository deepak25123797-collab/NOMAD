import { defineField, defineType } from 'sanity';
import { CategoryInput } from '../components/CategoryInput';
import { ColoursInput } from '../components/ColoursInput';
import { StockInput } from '../components/StockInput';
import { SwatchInput } from '../components/SwatchInput';
import { CLOTHING_CATEGORIES, MIN_SIZES, ONE_SIZE, productSizes } from './options';

type Variant = { name?: string; image?: { asset?: { _ref?: string } }; stockBySize?: Array<{ size?: string; quantity?: number }> };
type ProductDocument = { category?: string; sizes?: string[]; colorVariants?: Variant[] };
const needsSizes = (product?: ProductDocument) => CLOTHING_CATEGORIES.includes(product?.category ?? '');

export const productStockLevel = defineType({
  name: 'productStockLevel',
  title: 'Size stock',
  type: 'object',
  fields: [
    defineField({
      name: 'size',
      title: 'Size',
      type: 'string',
      validation: (rule) => rule.required().max(30)
    }),
    defineField({
      name: 'quantity',
      title: 'Quantity in stock',
      type: 'number',
      initialValue: 0,
      validation: (rule) => rule.required().integer().min(0)
    })
  ],
  preview: {
    select: { title: 'size', subtitle: 'quantity' },
    prepare: ({ title, subtitle }) => ({ title, subtitle: `${subtitle ?? 0} in stock` })
  }
});

export const productColorVariant = defineType({
  name: 'productColorVariant',
  title: 'Colour',
  type: 'object',
  fields: [
    defineField({
      name: 'name',
      title: 'Colour name',
      type: 'string',
      validation: (rule) => rule.required().max(40)
    }),
    defineField({
      name: 'hex',
      title: 'Swatch colour',
      type: 'string',
      components: { input: SwatchInput },
      validation: (rule) => rule.required().regex(/^#[0-9a-fA-F]{6}$/)
    }),
    defineField({
      name: 'image',
      title: 'Photo of the item in this colour',
      description: 'Shoppers see this photo when they pick this colour.',
      type: 'image',
      options: { hotspot: true },
      validation: (rule) => rule.custom((image) => Boolean(image?.asset) || 'Add a photo of the item in this colour.')
    }),
    defineField({
      name: 'tryOnImage',
      title: 'Try-on photo (optional)',
      description: 'The item alone in this colour, laid flat on a plain background, front side up. The size finder\'s figure wears it in this shape. Leave empty to use the photo above.',
      type: 'image',
      hidden: ({ document }) => ['Bags', 'Accessories'].includes(String((document as ProductDocument | undefined)?.category ?? ''))
    }),
    defineField({
      name: 'stockBySize',
      title: 'How many do you have?',
      description: 'One box for each size ticked on the item. 0 means sold out.',
      type: 'array',
      components: { input: StockInput },
      of: [{ type: 'productStockLevel' }],
      validation: (rule) => rule.custom((rows) => {
        const sizes = ((rows ?? []) as Array<{ size?: string }>).map(({ size }) => size);
        return new Set(sizes).size === sizes.length || 'Each size should have one stock row.';
      })
    })
  ],
  preview: {
    select: { title: 'name', media: 'image', stock: 'stockBySize' },
    prepare: ({ title, media, stock }) => {
      const rows = Object.values(stock ?? {}) as NonNullable<Variant['stockBySize']>;
      const total = rows.reduce((sum, { quantity }) => sum + (quantity ?? 0), 0);
      return {
        title,
        media,
        subtitle: total === 0 ? 'Sold out' : `${total} in stock: ${rows.map(({ size, quantity }) => `${size} ${quantity ?? 0}`).join(', ')}`
      };
    }
  }
});

export const product = defineType({
  name: 'product',
  title: 'Products',
  type: 'document',
  fields: [
    defineField({
      name: 'title',
      title: 'Product name',
      type: 'string',
      validation: (rule) => rule.required().min(2).max(120)
    }),
    defineField({
      name: 'slug',
      title: 'URL slug',
      type: 'slug',
      options: { source: 'title', maxLength: 96 },
      validation: (rule) => rule.required()
    }),
    defineField({
      name: 'price',
      title: 'Price (NPR)',
      type: 'number',
      validation: (rule) => rule.required().integer().positive()
    }),
    defineField({
      name: 'category',
      title: 'Category',
      type: 'string',
      description: 'Add, rename or remove categories with the small icons in the Products list.',
      components: { input: CategoryInput },
      validation: (rule) => rule.required().max(40)
    }),
    defineField({
      name: 'productGroup',
      title: 'Product group',
      // The shop works this out from the category. Kept for items saved with one.
      hidden: true,
      type: 'string',
      options: {
        list: ['Upper-body clothing', 'Lower-body clothing', 'Bags', 'Accessories']
      }
    }),
    defineField({
      name: 'searchTerms',
      title: 'Search words',
      description: 'Type a word buyers may search for and press Enter, such as rain jacket, windcheater or winter. The name, category and colours are already searched.',
      type: 'array',
      of: [{ type: 'string' }],
      options: { layout: 'tags' },
      validation: (rule) => rule.max(20)
    }),
    defineField({
      name: 'mainImage',
      title: 'Main product image',
      type: 'image',
      options: { hotspot: true },
      validation: (rule) => rule.required()
    }),
    defineField({
      name: 'hoverImage',
      title: 'Hover image',
      type: 'image',
      options: { hotspot: true }
    }),
    defineField({
      name: 'description',
      title: 'Product description / story',
      type: 'text',
      rows: 5,
      validation: (rule) => rule.required().min(10).max(1500)
    }),
    defineField({
      name: 'sizes',
      title: 'Sizes you sell',
      description: 'Tick at least 2. Bags, accessories and categories you added can be one size.',
      type: 'array',
      of: [{ type: 'string' }],
      options: { list: productSizes },
      validation: (rule) => [
        rule.unique(),
        rule.custom((sizes: string[] | undefined, { document }) => {
          const product = document as ProductDocument;
          const real = (sizes ?? []).filter((size) => size !== ONE_SIZE);
          if (!needsSizes(product)) {
            const own = product?.category && !['Bags', 'Accessories'].includes(product.category);
            return !own || real.length !== 1 || `Tick at least ${MIN_SIZES} sizes, or only "${ONE_SIZE}".`;
          }
          if (real.length !== (sizes ?? []).length) return `"${ONE_SIZE}" does not fit this category.`;
          return real.length >= MIN_SIZES || `Tick at least ${MIN_SIZES} sizes.`;
        }),
        rule.custom((sizes: string[] | undefined, { document }) => {
          const product = document as ProductDocument;
          if (!needsSizes(product) || (sizes?.length ?? 0) < MIN_SIZES) return true;
          const inStock = (sizes ?? []).filter((size) => product.colorVariants?.some(({ stockBySize }) =>
            stockBySize?.some((row) => row.size === size && (row.quantity ?? 0) > 0)));
          return inStock.length >= MIN_SIZES || `Shoppers should be able to pick from at least ${MIN_SIZES} sizes. In stock now: ${inStock.join(', ') || 'none'}.`;
        }).warning()
      ]
    }),
    defineField({
      name: 'colours',
      title: 'Old colour swatches',
      type: 'array',
      of: [{ type: 'string' }],
      hidden: true
    }),
    defineField({
      name: 'colorVariants',
      title: 'Colours, photos and stock',
      description: 'One card for each colour, with its own photo and stock. Orders placed while you are editing are taken off your numbers too.',
      type: 'array',
      of: [{ type: 'productColorVariant' }],
      components: { input: ColoursInput },
      validation: (rule) => [
        rule.required().min(1).max(12).error('Add at least one colour.'),
        rule.custom((variants) => {
          const names = ((variants ?? []) as Variant[]).map(({ name }) => name?.trim().toLowerCase()).filter(Boolean);
          return new Set(names).size === names.length || 'Two colours have the same name.';
        }),
        rule.custom((variants) => {
          const photos = ((variants ?? []) as Variant[]).map(({ image }) => image?.asset?._ref).filter(Boolean);
          return new Set(photos).size === photos.length || 'Two colours use the same photo. Give each colour its own.';
        })
      ]
    }),
    defineField({
      name: 'features',
      title: 'Product features',
      description: 'Add useful details such as fabric, fit, closure, care, and key design features.',
      type: 'array',
      of: [{ type: 'string', validation: (rule) => rule.required().max(100) }],
      validation: (rule) => rule.required().min(2).max(8).warning('Add at least two product features for a complete listing.')
    }),
    defineField({
      name: 'isNewArrival',
      title: 'Show in New arrivals',
      type: 'boolean',
      initialValue: true
    }),
    defineField({
      name: 'isActive',
      title: 'Available in shop',
      type: 'boolean',
      initialValue: true
    })
  ],
  preview: {
    select: {
      title: 'title',
      category: 'category',
      media: 'mainImage',
      variants: 'colorVariants'
    },
    prepare: ({ title, category, media, variants }) => {
      // Arrays reach previews as plain objects keyed by position.
      const total = (Object.values(variants ?? {}) as Variant[])
        .flatMap(({ stockBySize }) => Object.values(stockBySize ?? {}))
        .reduce((sum, row) => sum + (row.quantity ?? 0), 0);
      return { title, media, subtitle: `${category ?? 'No category'}, ${total === 0 ? 'sold out' : `${total} in stock`}` };
    }
  },
  orderings: [
    {
      title: 'Newest first',
      name: 'createdDesc',
      by: [{ field: '_createdAt', direction: 'desc' }]
    }
  ]
});
