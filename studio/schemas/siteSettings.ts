import { defineField, defineType, type UrlRule } from 'sanity';
import { EsewaQrInput, KhaltiQrInput } from '../components/QrInput';

// The same fields as Admin > Website. Adding one? See "Add a website text" in the README.
/** Social links open from the shop's footer, so only a web address may go there: never javascript: or similar. */
const httpsOnly = (rule: UrlRule) => rule.uri({ scheme: ['https'] });

export const siteSettings = defineType({
  name: 'siteSettings',
  title: 'Website content',
  type: 'document',
  fields: [
    defineField({ name: 'announcement', title: 'Line at the very top', type: 'string', validation: (rule) => rule.max(180) }),
    defineField({ name: 'homeHeroImage', title: 'Front page photo', type: 'image', options: { hotspot: true } }),
    defineField({ name: 'homeHeroImageAlt', title: 'Front page photo description (for screen readers)', type: 'string', validation: (rule) => rule.max(180) }),
    defineField({ name: 'homeHeroTitle', title: 'Front page headline', type: 'string', validation: (rule) => rule.max(120) }),
    defineField({ name: 'homeHeroEyebrow', title: 'Small line under the headline', type: 'string', validation: (rule) => rule.max(120) }),
    defineField({ name: 'homeHeroCta', title: 'Front page button text', type: 'string', validation: (rule) => rule.max(60) }),
    defineField({ name: 'homeArrivalsTitle', title: 'Heading over the new items', type: 'string', validation: (rule) => rule.max(120) }),
    defineField({ name: 'lookbookImage', title: 'Story photo', type: 'image', options: { hotspot: true } }),
    defineField({ name: 'lookbookTitle', title: 'Story heading on the front page', type: 'string', validation: (rule) => rule.max(120) }),
    defineField({ name: 'storyHeading', title: 'Heading on the story page', type: 'string', validation: (rule) => rule.max(120) }),
    defineField({ name: 'storyBody', title: 'Story', type: 'text', rows: 5, validation: (rule) => rule.max(2000) }),
    defineField({ name: 'contactTitle', title: 'Heading on the contact page', type: 'string', validation: (rule) => rule.max(120) }),
    defineField({ name: 'contactBody', title: 'Text on the contact page', type: 'text', rows: 5, validation: (rule) => rule.max(500) }),
    defineField({ name: 'contactPhone', title: 'Phone', type: 'string', validation: (rule) => rule.max(30) }),
    defineField({ name: 'whatsappNumber', title: 'WhatsApp number', type: 'string', validation: (rule) => rule.max(30) }),
    defineField({ name: 'contactEmail', title: 'Email', type: 'string', validation: (rule) => rule.max(120) }),
    defineField({ name: 'instagramUrl', title: 'Instagram link', type: 'url', validation: httpsOnly }),
    defineField({ name: 'facebookUrl', title: 'Facebook link', type: 'url', validation: httpsOnly }),
    defineField({ name: 'tiktokUrl', title: 'TikTok link', type: 'url', validation: httpsOnly }),
    defineField({ name: 'returnsPolicy', title: 'Returns and exchanges', type: 'text', rows: 5, description: 'Shown on the Returns and refunds page and the Delivery page. Say how many days people have to return or exchange, what condition items must be in, who pays the return delivery, and how and when refunds are paid.', validation: (rule) => rule.max(2000) }),
    defineField({ name: 'businessName', title: 'Registered business name', type: 'string', description: 'The name the business is registered under. Shown on the contact, privacy, terms and returns pages.', validation: (rule) => rule.max(120) }),
    defineField({ name: 'businessAddress', title: 'Business address', type: 'text', rows: 3, description: 'Where customers and officials can reach the business by post.', validation: (rule) => rule.max(300) }),
    defineField({ name: 'panNumber', title: 'PAN or VAT number', type: 'string', description: 'Only charge 13% VAT if the business is VAT-registered.', validation: (rule) => rule.regex(/^\d{9}$/, { name: '9-digit number' }) }),
    defineField({ name: 'esewaNumber', title: 'eSewa number', type: 'string', description: 'Leave empty to hide eSewa at checkout.', validation: (rule) => rule.regex(/^9\d{9}$/, { name: '10-digit number' }) }),
    defineField({ name: 'khaltiNumber', title: 'Khalti number', type: 'string', description: 'Leave empty to hide Khalti at checkout.', validation: (rule) => rule.regex(/^9\d{9}$/, { name: '10-digit number' }) }),
    defineField({ name: 'walletName', title: 'Name on the wallet account', type: 'string', validation: (rule) => rule.max(80) }),
    defineField({ name: 'esewaCode', title: 'eSewa QR code', type: 'string', components: { input: EsewaQrInput }, validation: (rule) => rule.max(1000) }),
    defineField({ name: 'khaltiCode', title: 'Khalti QR code', type: 'string', components: { input: KhaltiQrInput }, validation: (rule) => rule.max(1000) }),
    // No longer shown on the site. Kept so the text already saved here is not lost.
    defineField({ name: 'lookbookEyebrow', title: 'Old lookbook line', type: 'string', hidden: true })
  ],
  preview: {
    prepare: () => ({ title: 'Website content' })
  }
});
