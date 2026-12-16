import { defineField, defineType } from 'sanity';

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
  title: 'Colour variant',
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
      title: 'Swatch colour (hex)',
      type: 'string',
      validation: (rule) => rule.required().regex(/^#[0-9a-fA-F]{6}$/)
    }),
    defineField({
      name: 'image',
      title: 'Product photo in this colour',
      type: 'image',
      options: { hotspot: true },
      validation: (rule) => rule.required()
    }),
    defineField({
      name: 'stockBySize',
      title: 'Stock by size',
      description: 'Add one row for every available product size (use "One size" for one-size products). Set quantities to zero when sold out.',
      type: 'array',
      of: [{ type: 'productStockLevel' }],
      validation: (rule) => rule.unique((entry) => entry.size).warning('Each size should have one stock row.')
    })
  ],
  preview: {
    select: { title: 'name', media: 'image' }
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
      options: {
        list: ['T-Shirts', 'Hoodies', 'Jeans', 'Pants', 'Jackets', 'Co-ords', 'Bags', 'Accessories']
      },
      validation: (rule) => rule.required()
    }),
    defineField({
      name: 'productGroup',
      title: 'Product group',
      description: 'Choose how shoppers should find this item: upper-body, lower-body, bags, or accessories.',
      type: 'string',
      options: {
        list: ['Upper-body clothing', 'Lower-body clothing', 'Bags', 'Accessories']
      }
    }),
    defineField({
      name: 'searchTerms',
      title: 'Search aliases',
      description: 'Add alternate names shoppers may use, such as bag, tote, carryall, or pants.',
      type: 'array',
      of: [{ type: 'string' }],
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
      name: 'colours',
      title: 'Colours (hex values)',
      description: 'Legacy swatches. Use Colour variants below to connect each colour to its product image.',
      type: 'array',
      of: [{ type: 'string' }],
      hidden: ({ document }) => Boolean(document?.colorVariants)
    }),
    defineField({
      name: 'colorVariants',
      title: 'Colour variants',
      description: 'Add one image for each colour so selecting a swatch changes the product photo.',
      type: 'array',
      of: [{ type: 'productColorVariant' }],
      validation: (rule) => rule.max(12)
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
      name: 'sizes',
      title: 'Available sizes',
      description: 'Leave empty for one-size products.',
      type: 'array',
      of: [{ type: 'string' }]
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
      subtitle: 'category',
      media: 'mainImage'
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
