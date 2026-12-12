export type SanitySiteSettings = {
  announcement?: string;
  announcementCta?: string;
  homeHeroEyebrow?: string;
  homeHeroTitle?: string;
  homeHeroCta?: string;
  homeHeroImageAlt?: string;
  homeHeroImage?: string;
  homeArrivalsEyebrow?: string;
  homeArrivalsTitle?: string;
  homeArrivalsCta?: string;
  homeArrivalsEmpty?: string;
  storyHeading?: string;
  storyEyebrow?: string;
  storyBody?: string;
  storyDesignNoteLabel?: string;
  storyShopCta?: string;
  lookbookEyebrow?: string;
  lookbookTitle?: string;
  lookbookCta?: string;
  lookbookImage?: string;
  shopEyebrow?: string;
  shopTitle?: string;
  newArrivalsEyebrow?: string;
  newArrivalsTitle?: string;
  noProductsText?: string;
  noSearchResultsText?: string;
  recommendationsEyebrow?: string;
  recommendationsTitle?: string;
  contactEyebrow?: string;
  contactTitle?: string;
  contactBody?: string;
  contactEmailTitle?: string;
  contactEmailBody?: string;
  contactLocationTitle?: string;
  contactLocationBody?: string;
  footerTagline?: string;
  footerHelpTitle?: string;
  footerShippingLabel?: string;
  footerSizeGuideLabel?: string;
  footerContactLabel?: string;
  footerFollowTitle?: string;
  footerInstagramLabel?: string;
  footerTiktokLabel?: string;
  footerFacebookLabel?: string;
};

export const siteSettingsQuery = `*[_type == "siteSettings"][0] {
  announcement,
  announcementCta,
  homeHeroEyebrow,
  homeHeroTitle,
  homeHeroCta,
  homeHeroImageAlt,
  "homeHeroImage": homeHeroImage.asset->url,
  homeArrivalsEyebrow,
  homeArrivalsTitle,
  homeArrivalsCta,
  homeArrivalsEmpty,
  storyEyebrow,
  storyHeading,
  storyBody,
  storyDesignNoteLabel,
  storyShopCta,
  lookbookEyebrow,
  lookbookTitle,
  lookbookCta,
  "lookbookImage": lookbookImage.asset->url,
  shopEyebrow,
  shopTitle,
  newArrivalsEyebrow,
  newArrivalsTitle,
  noProductsText,
  noSearchResultsText,
  recommendationsEyebrow,
  recommendationsTitle,
  contactEyebrow,
  contactTitle,
  contactBody,
  contactEmailTitle,
  contactEmailBody,
  contactLocationTitle,
  contactLocationBody,
  footerTagline,
  footerHelpTitle,
  footerShippingLabel,
  footerSizeGuideLabel,
  footerContactLabel,
  footerFollowTitle,
  footerInstagramLabel,
  footerTiktokLabel,
  footerFacebookLabel
}`;
