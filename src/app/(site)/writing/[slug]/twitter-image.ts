// X reads twitter:image first; it is the same picture as the link preview.
export {
  default,
  contentType,
  generateStaticParams,
  size,
} from "./opengraph-image";

// Route settings must be written out here: Next.js cannot re-export them.
export const dynamic = "force-static";
export const dynamicParams = false;
