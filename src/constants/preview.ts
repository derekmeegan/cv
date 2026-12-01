// The site's link preview: the D m mark. Both files come from
// `pnpm preview:render`.

export const PREVIEW_SIZE = { width: 1200, height: 630 };

export const PREVIEW_IMAGE = {
  url: "/images/preview/dm.png",
  ...PREVIEW_SIZE,
  type: "image/png",
  alt: "The D m mark: three figures with stars for heads",
};

/** Messages on iOS and macOS plays this in the link bubble. */
export const PREVIEW_VIDEO = "/images/preview/dm.mp4";
