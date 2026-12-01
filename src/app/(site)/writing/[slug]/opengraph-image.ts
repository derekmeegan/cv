// Each article's link preview on X, LinkedIn, Messages and the rest: its
// picture cropped to 1200×630, the size they all show large (LinkedIn wants
// at least 1200×627), as a JPEG, which every one of them accepts. Made when
// the site is built and served from this site, so a preview never depends on
// Medium's image host. An article without a picture gets the D m mark.

import { readFile } from "node:fs/promises";
import path from "node:path";

import sharp from "sharp";

import { PREVIEW_IMAGE, PREVIEW_SIZE } from "@/constants/preview";
import { coverImage, getArticles } from "@/lib/articles";
import type { Article } from "@/types/articles";

interface Props {
  params: Promise<{ slug: string }>;
}

export const size = PREVIEW_SIZE;
export const contentType = "image/jpeg";

// Built once per article with the pages; anything else is a 404.
export const dynamic = "force-static";
export const dynamicParams = false;

export async function generateStaticParams() {
  return (await getArticles()).map((article) => ({ slug: article.slug }));
}

async function find(params: Props["params"]) {
  const { slug } = await params;
  return (await getArticles()).find((article) => article.slug === slug);
}

const fromPublic = (src: string) =>
  readFile(path.join(process.cwd(), "public", src));

/** The article's picture as bytes, or the D m mark if it has none. */
async function picture(article: Article | undefined): Promise<Buffer> {
  const cover = article ? coverImage(article) : null;
  if (cover?.src.startsWith("/")) return fromPublic(cover.src);
  if (cover) {
    // Medium's CDN: ask for a rendition big enough to fill the preview.
    const src = cover.src.replace(/\/max\/\d+\//, "/max/1200/");
    try {
      const response = await fetch(src, {
        cache: "force-cache",
        signal: AbortSignal.timeout(20_000),
      });
      if (!response.ok) throw new Error(`status ${response.status}`);
      return Buffer.from(await response.arrayBuffer());
    } catch (error) {
      console.warn(
        `Link preview for ${article!.slug}: could not fetch ${src} (${error instanceof Error ? error.message : error}); using the D m mark.`,
      );
    }
  }
  return fromPublic(PREVIEW_IMAGE.url);
}

// A picture this much taller than the preview would lose too much to a crop
// (a meme's caption, the head of a figure), so it is shown whole, over a
// blurred copy of itself, instead.
const TALL = 1.55;

async function fit(input: Buffer) {
  const flat = await sharp(input)
    .rotate()
    .flatten({ background: "#ffffff" })
    .toBuffer();
  const { width = 1, height = 1 } = await sharp(flat).metadata();
  const fill = sharp(flat).resize(size.width, size.height, { fit: "cover" });
  if (width / height >= TALL) return fill;

  const whole = await sharp(flat)
    .resize(size.width, size.height, { fit: "inside" })
    .toBuffer();
  return sharp(await fill.blur(40).toBuffer()).composite([
    { input: whole, gravity: "center" },
  ]);
}

export default async function Image({ params }: Props) {
  const preview = await fit(await picture(await find(params)));
  const jpeg = await preview.jpeg({ quality: 84, mozjpeg: true }).toBuffer();

  return new Response(new Uint8Array(jpeg), {
    headers: { "Content-Type": contentType },
  });
}
