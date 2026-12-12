import { defineConfig } from 'sanity';
import { structureTool } from 'sanity/structure';
import { product, productColorVariant } from './schemas/product';
import { siteSettings } from './schemas/siteSettings';

export default defineConfig({
  name: 'nomad-studio',
  title: 'NOMAD Clothing',
  basePath: '/studio',
  projectId: 'mivmcb1n',
  dataset: 'production',
  plugins: [structureTool()],
  schema: {
    types: [productColorVariant, product, siteSettings],
    templates: (templates) => [
      ...templates,
      {
        id: 'sample-urban-uniform-tee',
        title: 'Sample: Urban Uniform Tee',
        schemaType: 'product',
        value: {
          title: 'Urban Uniform Tee',
          slug: { _type: 'slug', current: 'urban-uniform-tee' },
          category: 'T-Shirts',
          productGroup: 'Upper-body clothing',
          searchTerms: ['tee', 'shirt', 'top'],
          price: 2200,
          description: 'A relaxed cotton tee made for everyday layering. Add your own final product story and publish photos before making it available.',
          colorVariants: [
            { _type: 'productColorVariant', _key: 'black', name: 'Black', hex: '#171717' },
            { _type: 'productColorVariant', _key: 'white', name: 'White', hex: '#F3F1EB' }
          ],
          sizes: ['S', 'M', 'L', 'XL'],
          isNewArrival: true,
          isActive: false
        }
      },
      {
        id: 'sample-trail-fleece-hoodie',
        title: 'Sample: Highland Pullover Hoodie',
        schemaType: 'product',
        value: {
          title: 'Highland Pullover Hoodie',
          slug: { _type: 'slug', current: 'highland-pullover-hoodie' },
          category: 'Hoodies',
          productGroup: 'Upper-body clothing',
          searchTerms: ['hoodie', 'sweatshirt', 'fleece', 'top'],
          price: 4200,
          description: 'A soft fleece hoodie designed for cooler days and easy layering. Add your own final product story and publish photos before making it available.',
          colorVariants: [
            { _type: 'productColorVariant', _key: 'charcoal', name: 'Charcoal', hex: '#444444' },
            { _type: 'productColorVariant', _key: 'olive', name: 'Olive', hex: '#68705A' }
          ],
          sizes: ['S', 'M', 'L', 'XL'],
          isNewArrival: true,
          isActive: false
        }
      },
      {
        id: 'sample-ridge-straight-pants',
        title: 'Sample: Valley Utility Pants',
        schemaType: 'product',
        value: {
          title: 'Valley Utility Pants',
          slug: { _type: 'slug', current: 'valley-utility-pants' },
          category: 'Pants',
          productGroup: 'Lower-body clothing',
          searchTerms: ['pants', 'trousers', 'bottoms'],
          price: 3900,
          description: 'Straight-leg everyday pants with a comfortable fit. Add your own final product story and publish photos before making it available.',
          colorVariants: [
            { _type: 'productColorVariant', _key: 'olive', name: 'Olive', hex: '#68705A' },
            { _type: 'productColorVariant', _key: 'black', name: 'Black', hex: '#171717' }
          ],
          sizes: ['S', 'M', 'L', 'XL'],
          isNewArrival: true,
          isActive: false
        }
      },
      {
        id: 'sample-city-denim-jeans',
        title: 'Sample: City Denim Jeans',
        schemaType: 'product',
        value: {
          title: 'City Denim Jeans',
          slug: { _type: 'slug', current: 'city-denim-jeans' },
          category: 'Jeans',
          productGroup: 'Lower-body clothing',
          searchTerms: ['jeans', 'denim', 'pants', 'trousers', 'bottoms'],
          price: 4100,
          description: 'A versatile denim staple with a relaxed straight fit. Add your own final product story and publish photos before making it available.',
          colorVariants: [
            { _type: 'productColorVariant', _key: 'indigo', name: 'Indigo', hex: '#334761' },
            { _type: 'productColorVariant', _key: 'washed-blue', name: 'Washed blue', hex: '#7890A8' }
          ],
          sizes: ['28', '30', '32', '34'],
          isNewArrival: true,
          isActive: false
        }
      },
      {
        id: 'sample-straight-leg-pants',
        title: 'Sample: Straight Leg Pants',
        schemaType: 'product',
        value: {
          title: 'Straight Leg Pants',
          slug: { _type: 'slug', current: 'straight-leg-pants' },
          category: 'Pants',
          productGroup: 'Lower-body clothing',
          searchTerms: ['pants', 'trousers', 'bottoms'],
          price: 3600,
          description: 'Easy straight-leg trousers for everyday wear. Add your own final product story and publish photos before making it available.',
          colorVariants: [
            { _type: 'productColorVariant', _key: 'sand', name: 'Sand', hex: '#C8B99D' },
            { _type: 'productColorVariant', _key: 'black', name: 'Black', hex: '#171717' }
          ],
          sizes: ['S', 'M', 'L', 'XL'],
          isNewArrival: true,
          isActive: false
        }
      },
      {
        id: 'sample-everyday-market-tote',
        title: 'Sample: Everyday Market Tote',
        schemaType: 'product',
        value: {
          title: 'Everyday Market Tote',
          slug: { _type: 'slug', current: 'everyday-market-tote' },
          category: 'Bags',
          productGroup: 'Bags',
          searchTerms: ['bag', 'tote', 'canvas bag', 'carryall', 'market bag'],
          price: 2200,
          description: 'A sturdy canvas tote for daily essentials and weekend plans. Add your own final product story and publish photos before making it available.',
          colorVariants: [
            { _type: 'productColorVariant', _key: 'natural', name: 'Natural', hex: '#D5C6A7' },
            { _type: 'productColorVariant', _key: 'black', name: 'Black', hex: '#171717' }
          ],
          sizes: [],
          isNewArrival: true,
          isActive: false
        }
      },
      {
        id: 'sample-trail-crossbody-bag',
        title: 'Sample: Trail Crossbody Bag',
        schemaType: 'product',
        value: {
          title: 'Trail Crossbody Bag',
          slug: { _type: 'slug', current: 'trail-crossbody-bag' },
          category: 'Bags',
          productGroup: 'Bags',
          searchTerms: ['bag', 'crossbody', 'sling bag', 'shoulder bag'],
          price: 2800,
          description: 'A compact crossbody bag for carrying essentials on the move. Add your own final product story and publish photos before making it available.',
          colorVariants: [
            { _type: 'productColorVariant', _key: 'black', name: 'Black', hex: '#171717' },
            { _type: 'productColorVariant', _key: 'olive', name: 'Olive', hex: '#68705A' }
          ],
          sizes: [],
          isNewArrival: true,
          isActive: false
        }
      },
      {
        id: 'sample-weekend-coord-set',
        title: 'Sample: Weekend Co-ord Set',
        schemaType: 'product',
        value: {
          title: 'Weekend Co-ord Set',
          slug: { _type: 'slug', current: 'weekend-co-ord-set' },
          category: 'Co-ords',
          productGroup: 'Upper-body clothing',
          searchTerms: ['co-ord', 'matching set', 'top', 'bottoms'],
          price: 4600,
          description: 'A coordinated everyday set designed to be worn together or separately. Add your own final product story and publish photos before making it available.',
          colorVariants: [
            { _type: 'productColorVariant', _key: 'stone', name: 'Stone', hex: '#B6B0A4' },
            { _type: 'productColorVariant', _key: 'navy', name: 'Navy', hex: '#27394D' }
          ],
          sizes: ['S', 'M', 'L', 'XL'],
          isNewArrival: true,
          isActive: false
        }
      },
      {
        id: 'sample-ridge-cap',
        title: 'Sample: Ridge Cap',
        schemaType: 'product',
        value: {
          title: 'Ridge Cap',
          slug: { _type: 'slug', current: 'ridge-cap' },
          category: 'Accessories',
          productGroup: 'Accessories',
          searchTerms: ['cap', 'hat', 'headwear'],
          price: 1400,
          description: 'An easy everyday cap with an adjustable fit. Add your own final product story and publish photos before making it available.',
          colorVariants: [
            { _type: 'productColorVariant', _key: 'olive', name: 'Olive', hex: '#68705A' },
            { _type: 'productColorVariant', _key: 'black', name: 'Black', hex: '#171717' }
          ],
          sizes: [],
          isNewArrival: true,
          isActive: false
        }
      },
      {
        id: 'sample-everyday-scarf',
        title: 'Sample: Everyday Scarf',
        schemaType: 'product',
        value: {
          title: 'Everyday Scarf',
          slug: { _type: 'slug', current: 'everyday-scarf' },
          category: 'Accessories',
          productGroup: 'Accessories',
          searchTerms: ['scarf', 'neckwear', 'accessory'],
          price: 1800,
          description: 'A soft, lightweight layer made for changing weather. Add your own final product story and publish photos before making it available.',
          colorVariants: [
            { _type: 'productColorVariant', _key: 'rust', name: 'Rust', hex: '#9B533A' },
            { _type: 'productColorVariant', _key: 'natural', name: 'Natural', hex: '#D5C6A7' }
          ],
          sizes: [],
          isNewArrival: true,
          isActive: false
        }
      }
    ]
  }
});
