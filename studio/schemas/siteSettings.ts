import { defineField, defineType } from 'sanity';

export const siteSettings = defineType({
  name: 'siteSettings',
  title: 'Website content',
  type: 'document',
  fields: [
    defineField({
      name: 'announcement',
      title: 'Announcement bar text',
      type: 'string',
      validation: (rule) => rule.max(180)
    }),
    defineField({
      name: 'announcementCta',
      title: 'Announcement button label',
      type: 'string',
      validation: (rule) => rule.max(60)
    }),
    defineField({
      name: 'homeHeroEyebrow',
      title: 'Home hero eyebrow',
      type: 'string',
      validation: (rule) => rule.max(120)
    }),
    defineField({
      name: 'homeHeroTitle',
      title: 'Home hero heading',
      type: 'string',
      validation: (rule) => rule.max(120)
    }),
    defineField({
      name: 'homeHeroCta',
      title: 'Home hero button label',
      type: 'string',
      validation: (rule) => rule.max(60)
    }),
    defineField({
      name: 'homeHeroImageAlt',
      title: 'Home hero image description',
      type: 'string',
      validation: (rule) => rule.max(180)
    }),
    defineField({
      name: 'homeHeroImage',
      title: 'Home hero image',
      type: 'image',
      options: { hotspot: true }
    }),
    defineField({
      name: 'homeArrivalsEyebrow',
      title: 'Home arrivals eyebrow',
      type: 'string',
      validation: (rule) => rule.max(120)
    }),
    defineField({
      name: 'homeArrivalsTitle',
      title: 'Home arrivals heading',
      type: 'string',
      validation: (rule) => rule.max(120)
    }),
    defineField({
      name: 'homeArrivalsCta',
      title: 'Home arrivals button label',
      type: 'string',
      validation: (rule) => rule.max(60)
    }),
    defineField({
      name: 'homeArrivalsEmpty',
      title: 'Home arrivals empty message',
      type: 'string',
      validation: (rule) => rule.max(180)
    }),
    defineField({
      name: 'shopEyebrow',
      title: 'Shop page eyebrow',
      type: 'string',
      validation: (rule) => rule.max(120)
    }),
    defineField({
      name: 'shopTitle',
      title: 'Shop page heading',
      type: 'string',
      validation: (rule) => rule.max(120)
    }),
    defineField({
      name: 'newArrivalsEyebrow',
      title: 'New arrivals eyebrow',
      type: 'string',
      validation: (rule) => rule.max(120)
    }),
    defineField({
      name: 'newArrivalsTitle',
      title: 'New arrivals heading',
      type: 'string',
      validation: (rule) => rule.max(120)
    }),
    defineField({
      name: 'noProductsText',
      title: 'Empty shop message',
      type: 'string',
      validation: (rule) => rule.max(180)
    }),
    defineField({
      name: 'noSearchResultsText',
      title: 'No search results message',
      type: 'string',
      validation: (rule) => rule.max(180)
    }),
    defineField({
      name: 'recommendationsEyebrow',
      title: 'Recommendations eyebrow',
      type: 'string',
      validation: (rule) => rule.max(120)
    }),
    defineField({
      name: 'recommendationsTitle',
      title: 'Recommendations heading',
      type: 'string',
      validation: (rule) => rule.max(120)
    }),
    defineField({
      name: 'storyEyebrow',
      title: 'Story page eyebrow',
      type: 'string',
      validation: (rule) => rule.max(120)
    }),
    defineField({
      name: 'storyHeading',
      title: 'Story page heading',
      type: 'string',
      validation: (rule) => rule.max(120)
    }),
    defineField({
      name: 'storyBody',
      title: 'Story page text',
      type: 'text',
      rows: 5,
      validation: (rule) => rule.max(2000)
    }),
    defineField({
      name: 'storyDesignNoteLabel',
      title: 'Story design note label',
      description: 'Use {number} where the two-digit note number should appear.',
      type: 'string',
      validation: (rule) => rule.max(80)
    }),
    defineField({
      name: 'storyShopCta',
      title: 'Story page button label',
      type: 'string',
      validation: (rule) => rule.max(60)
    }),
    defineField({
      name: 'lookbookEyebrow',
      title: 'Lookbook eyebrow',
      type: 'string',
      validation: (rule) => rule.max(120)
    }),
    defineField({
      name: 'lookbookTitle',
      title: 'Lookbook heading',
      type: 'string',
      validation: (rule) => rule.max(120)
    }),
    defineField({
      name: 'lookbookCta',
      title: 'Lookbook button label',
      type: 'string',
      validation: (rule) => rule.max(60)
    }),
    defineField({
      name: 'lookbookImage',
      title: 'Lookbook image',
      type: 'image',
      options: { hotspot: true }
    }),
    defineField({
      name: 'contactEyebrow',
      title: 'Contact page eyebrow',
      type: 'string',
      validation: (rule) => rule.max(120)
    }),
    defineField({
      name: 'contactTitle',
      title: 'Contact page heading',
      type: 'string',
      validation: (rule) => rule.max(120)
    }),
    defineField({
      name: 'contactBody',
      title: 'Contact page introduction',
      type: 'text',
      rows: 3,
      validation: (rule) => rule.max(500)
    }),
    defineField({
      name: 'contactEmailTitle',
      title: 'Contact email heading',
      type: 'string',
      validation: (rule) => rule.max(80)
    }),
    defineField({
      name: 'contactEmailBody',
      title: 'Contact email text',
      type: 'text',
      rows: 3,
      validation: (rule) => rule.max(500)
    }),
    defineField({
      name: 'contactLocationTitle',
      title: 'Contact location heading',
      type: 'string',
      validation: (rule) => rule.max(80)
    }),
    defineField({
      name: 'contactLocationBody',
      title: 'Contact location text',
      type: 'text',
      rows: 3,
      validation: (rule) => rule.max(500)
    }),
    defineField({
      name: 'footerTagline',
      title: 'Footer brand tagline',
      type: 'string',
      validation: (rule) => rule.max(120)
    }),
    defineField({
      name: 'footerHelpTitle',
      title: 'Footer help heading',
      type: 'string',
      validation: (rule) => rule.max(60)
    }),
    defineField({
      name: 'footerShippingLabel',
      title: 'Footer shipping link label',
      type: 'string',
      validation: (rule) => rule.max(80)
    }),
    defineField({
      name: 'footerSizeGuideLabel',
      title: 'Footer size guide link label',
      type: 'string',
      validation: (rule) => rule.max(80)
    }),
    defineField({
      name: 'footerContactLabel',
      title: 'Footer contact link label',
      type: 'string',
      validation: (rule) => rule.max(80)
    }),
    defineField({
      name: 'footerFollowTitle',
      title: 'Footer follow heading',
      type: 'string',
      validation: (rule) => rule.max(60)
    }),
    defineField({
      name: 'footerInstagramLabel',
      title: 'Footer Instagram label',
      type: 'string',
      validation: (rule) => rule.max(60)
    }),
    defineField({
      name: 'footerTiktokLabel',
      title: 'Footer TikTok label',
      type: 'string',
      validation: (rule) => rule.max(60)
    }),
    defineField({
      name: 'footerFacebookLabel',
      title: 'Footer Facebook label',
      type: 'string',
      validation: (rule) => rule.max(60)
    }),
  ],
  preview: {
    prepare: () => ({ title: 'Website content' })
  }
});
