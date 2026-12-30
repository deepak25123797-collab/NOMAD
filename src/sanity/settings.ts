export type SanitySiteSettings = Partial<Record<
  | 'announcement' | 'homeHeroTitle' | 'homeHeroEyebrow' | 'homeHeroCta' | 'homeHeroImage' | 'homeHeroImageAlt'
  | 'homeArrivalsTitle' | 'lookbookTitle' | 'lookbookImage' | 'storyHeading' | 'storyBody'
  | 'contactTitle' | 'contactBody' | 'contactPhone' | 'whatsappNumber' | 'contactEmail'
  | 'instagramUrl' | 'facebookUrl' | 'tiktokUrl' | 'returnsPolicy' | 'esewaNumber' | 'khaltiNumber' | 'walletName'
  | 'esewaCode' | 'khaltiCode' | 'businessName' | 'businessAddress' | 'panNumber',
  string | null
>>;

export const siteSettingsQuery = `*[_type == "siteSettings"][0] {
  announcement,
  homeHeroTitle, homeHeroEyebrow, homeHeroCta, homeHeroImageAlt,
  "homeHeroImage": homeHeroImage.asset->url,
  homeArrivalsTitle,
  lookbookTitle,
  "lookbookImage": lookbookImage.asset->url,
  storyHeading, storyBody,
  contactTitle, contactBody, contactPhone, whatsappNumber, contactEmail,
  instagramUrl, facebookUrl, tiktokUrl,
  returnsPolicy,
  esewaNumber, khaltiNumber, walletName, esewaCode, khaltiCode,
  businessName, businessAddress, panNumber
}`;

/** Social links go straight into the footer, so anything that is not an https address is left out. */
export function safeSettings(settings: SanitySiteSettings | null): SanitySiteSettings {
  const clean = { ...settings };
  for (const key of ['instagramUrl', 'facebookUrl', 'tiktokUrl'] as const) {
    if (clean[key] && !/^https:\/\/\S+$/i.test(clean[key])) clean[key] = null;
  }
  return clean;
}

export function whatsappLink(number: string, message: string) {
  const digits = number.replace(/\D/g, '');
  return `https://wa.me/${digits.length === 10 ? `977${digits}` : digits}?text=${encodeURIComponent(message)}`;
}
