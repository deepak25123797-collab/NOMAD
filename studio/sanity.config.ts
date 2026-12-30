import { AddIcon } from '@sanity/icons/Add';
import { BasketIcon } from '@sanity/icons/Basket';
import { HomeIcon } from '@sanity/icons/Home';
import { map } from 'rxjs';
import { defineConfig } from 'sanity';
import { structureTool } from 'sanity/structure';
import { ALL_PRODUCTS, API_VERSION, categoriesQuery, categoryId, namesOf } from './categories';
import type { StoredCategories } from './categories';
import { PlateMark } from './components/Brand';
import { CategoryManager } from './components/CategoryManager';
import { ShopAdmin } from './components/ShopAdmin';
import { ShopNavbar, ShopSignIn } from './components/ShopSignIn';
import { Today } from './components/Today';
import { product, productColorVariant, productStockLevel } from './schemas/product';
import { siteSettings } from './schemas/siteSettings';
import { shopTheme } from './theme';

const productGroups: Record<string, string> = {
  'T-Shirts': 'Upper-body clothing',
  Hoodies: 'Upper-body clothing',
  Jackets: 'Upper-body clothing',
  'Co-ords': 'Upper-body clothing',
  Jeans: 'Lower-body clothing',
  Pants: 'Lower-body clothing',
  Bags: 'Bags',
  Accessories: 'Accessories'
};

export default defineConfig({
  name: 'nomad-studio',
  title: 'NOMAD नेपाल',
  icon: PlateMark,
  theme: shopTheme,
  basePath: '/studio',
  projectId: 'mivmcb1n',
  dataset: 'production',
  // The shop owner signs in here first. Studio is then the one place for items, website, orders and customers.
  studio: { components: { layout: ShopSignIn, navbar: ShopNavbar } },
  // Today first: it is where the owner lands, with what needs doing and every item's stock.
  tools: (existing) => [
    { name: 'today', title: 'Today', icon: HomeIcon, component: Today },
    ...existing,
    { name: 'orders', title: 'Orders and customers', icon: BasketIcon, component: ShopAdmin }
  ],
  plugins: [structureTool({
    title: 'Items and website',
    structure: (S, { documentStore }) => S.list()
      .title('NOMAD content')
      .items([
        S.listItem()
          .title('Products')
          .child(S.component(CategoryManager)
            .id('products')
            .title('Products')
            .menuItems([S.menuItem().title('Add a category').icon(AddIcon).action('add').showAsAction(true)])
            .child((id) => {
              const all = S.documentTypeList('product')
                .title('All products')
                .defaultOrdering([{ field: 'title', direction: 'asc' }]);
              if (id === ALL_PRODUCTS) return all;
              // Listening keeps the open list right when its category is renamed or removed.
              return documentStore.listenQuery(categoriesQuery, {}, { apiVersion: API_VERSION }).pipe(map((stored: StoredCategories) => {
                const category = namesOf(stored).find((name) => categoryId(name) === id);
                return category
                  ? S.documentTypeList('product')
                    .title(category)
                    .apiVersion(API_VERSION)
                    .filter('_type == "product" && category == $category')
                    .params({ category })
                    .defaultOrdering([{ field: 'title', direction: 'asc' }])
                    .initialValueTemplates([S.initialValueTemplateItem('product-in-category', { category })])
                  : all;
              }));
            })),
        S.documentTypeListItem('siteSettings').title('Website content')
      ])
  })],
  schema: {
    types: [productStockLevel, productColorVariant, product, siteSettings],
    templates: (templates) => [
      ...templates,
      // "Create" inside a category list starts in that category.
      {
        id: 'product-in-category',
        title: 'New item in this category',
        schemaType: 'product',
        parameters: [{ name: 'category', type: 'string' }],
        value: ({ category }: { category: string }) => ({
          category, isNewArrival: true, isActive: true, ...(productGroups[category] ? { productGroup: productGroups[category] } : {})
        })
      },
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
        id: 'sample-summit-graphic-tee',
        title: 'Sample: Summit Graphic Tee',
        schemaType: 'product',
        value: {
          title: 'Summit Graphic Tee', slug: { _type: 'slug', current: 'summit-graphic-tee' },
          category: 'T-Shirts', productGroup: 'Upper-body clothing',
          searchTerms: ['tee', 'graphic shirt', 'cotton top'], price: 2400,
          description: 'A breathable printed tee inspired by Himalayan trails.',
          features: ['100% soft cotton', 'Relaxed unisex fit', 'Screen-printed artwork', 'Pre-shrunk fabric'],
          colorVariants: [{ _type: 'productColorVariant', _key: 'cream', name: 'Cream', hex: '#F3F1EB' }, { _type: 'productColorVariant', _key: 'forest', name: 'Forest', hex: '#4E6045' }],
          sizes: ['S', 'M', 'L', 'XL'], isNewArrival: true, isActive: false
        }
      },
      {
        id: 'sample-kathmandu-zip-hoodie',
        title: 'Sample: Kathmandu Zip Hoodie',
        schemaType: 'product',
        value: {
          title: 'Kathmandu Zip Hoodie', slug: { _type: 'slug', current: 'kathmandu-zip-hoodie' },
          category: 'Hoodies', productGroup: 'Upper-body clothing',
          searchTerms: ['hoodie', 'zip hoodie', 'sweatshirt'], price: 4800,
          description: 'A midweight zip hoodie for changing Nepal weather.',
          features: ['Midweight fleece', 'Full-length zipper', 'Two side pockets', 'Adjustable hood'],
          colorVariants: [{ _type: 'productColorVariant', _key: 'navy', name: 'Navy', hex: '#27394D' }, { _type: 'productColorVariant', _key: 'stone', name: 'Stone', hex: '#B6B0A4' }],
          sizes: ['S', 'M', 'L', 'XL'], isNewArrival: true, isActive: false
        }
      },
      {
        id: 'sample-washed-ridge-jeans',
        title: 'Sample: Washed Ridge Jeans',
        schemaType: 'product',
        value: {
          title: 'Washed Ridge Jeans', slug: { _type: 'slug', current: 'washed-ridge-jeans' },
          category: 'Jeans', productGroup: 'Lower-body clothing',
          searchTerms: ['jeans', 'denim', 'pants'], price: 4300,
          description: 'Relaxed denim jeans washed for a soft, lived-in feel.',
          features: ['Cotton denim', 'Relaxed straight leg', 'Five-pocket design', 'Classic zipper fly'],
          colorVariants: [{ _type: 'productColorVariant', _key: 'washed-blue', name: 'Washed blue', hex: '#7890A8' }, { _type: 'productColorVariant', _key: 'black', name: 'Black', hex: '#171717' }],
          sizes: ['28', '30', '32', '34'], isNewArrival: true, isActive: false
        }
      },
      {
        id: 'sample-monsoon-shell-jacket',
        title: 'Sample: Monsoon Shell Jacket',
        schemaType: 'product',
        value: {
          title: 'Monsoon Shell Jacket', slug: { _type: 'slug', current: 'monsoon-shell-jacket' },
          category: 'Jackets', productGroup: 'Upper-body clothing',
          searchTerms: ['jacket', 'rain jacket', 'shell'], price: 5200,
          description: 'A lightweight weather shell for rain and windy journeys.',
          features: ['Water-resistant shell', 'Adjustable hood', 'Secure zip pockets', 'Packable design'],
          colorVariants: [{ _type: 'productColorVariant', _key: 'ochre', name: 'Ochre', hex: '#B68A45' }, { _type: 'productColorVariant', _key: 'charcoal', name: 'Charcoal', hex: '#444444' }],
          sizes: ['S', 'M', 'L', 'XL'], isNewArrival: true, isActive: false
        }
      },
      {
        id: 'sample-travel-utility-jacket',
        title: 'Sample: Travel Utility Jacket',
        schemaType: 'product',
        value: {
          title: 'Travel Utility Jacket', slug: { _type: 'slug', current: 'travel-utility-jacket' },
          category: 'Jackets', productGroup: 'Upper-body clothing',
          searchTerms: ['jacket', 'utility jacket', 'overshirt'], price: 4900,
          description: 'A versatile utility jacket with practical everyday storage.',
          features: ['Cotton twill', 'Four utility pockets', 'Relaxed fit', 'Corrosion-resistant buttons'],
          colorVariants: [{ _type: 'productColorVariant', _key: 'olive', name: 'Olive', hex: '#68705A' }, { _type: 'productColorVariant', _key: 'sand', name: 'Sand', hex: '#C8B99D' }],
          sizes: ['S', 'M', 'L', 'XL'], isNewArrival: true, isActive: false
        }
      },
      {
        id: 'sample-river-coord-set',
        title: 'Sample: River Co-ord Set',
        schemaType: 'product',
        value: {
          title: 'River Co-ord Set', slug: { _type: 'slug', current: 'river-coord-set' },
          category: 'Co-ords', productGroup: 'Upper-body clothing',
          searchTerms: ['co-ord', 'matching set', 'two piece'], price: 4400,
          description: 'A coordinated two-piece set for easy everyday styling.',
          features: ['Two-piece set', 'Soft breathable blend', 'Relaxed silhouette', 'Wear together or separately'],
          colorVariants: [{ _type: 'productColorVariant', _key: 'sage', name: 'Sage', hex: '#9FA88F' }, { _type: 'productColorVariant', _key: 'rust', name: 'Rust', hex: '#9B533A' }],
          sizes: ['S', 'M', 'L', 'XL'], isNewArrival: true, isActive: false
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
