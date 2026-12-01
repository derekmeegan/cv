import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "lucide-react";

import { ArticleBody } from "@/components/article-body";
import { PROFILE } from "@/constants/profile";
import {
  excerpt,
  formatDate,
  getArticles,
  readingMinutes,
  sourceName,
} from "@/lib/articles";

import "../article.css";

interface Props {
  params: Promise<{ slug: string }>;
}

// Every article is known when the site is built; anything else is a 404.
export const dynamicParams = false;

export async function generateStaticParams() {
  return (await getArticles()).map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const article = (await getArticles()).find((a) => a.slug === slug);
  if (!article) return {};

  const description = excerpt(article);

  // The preview picture comes from opengraph-image.ts and twitter-image.ts
  // next to this file.
  return {
    title: `${article.title} | ${PROFILE.name}`,
    description,
    // Point search engines at the original: elsewhere if it first appeared
    // there, else this page.
    alternates: { canonical: article.url ?? `/writing/${article.slug}` },
    openGraph: {
      type: "article",
      title: article.title,
      description,
      url: `/writing/${article.slug}`,
      publishedTime: new Date(article.pubDate).toISOString(),
      authors: article.authors,
    },
    twitter: {
      card: "summary_large_image",
      title: article.title,
      description,
    },
  };
}

function names(list: string[]) {
  if (list.length < 3) return list.join(" and ");
  return `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`;
}

export default async function ArticlePage({ params }: Props) {
  const { slug } = await params;
  const article = (await getArticles()).find((a) => a.slug === slug);
  if (!article) notFound();

  return (
    <article className="pb-10">
      <header className="space-y-4">
        <h1 className="text-balance text-2xl font-semibold leading-tight md:text-[28px]">
          {article.title}
        </h1>

        <p className="font-sans text-sm text-muted-foreground">
          <time dateTime={new Date(article.pubDate).toISOString()}>
            {formatDate(article.pubDate)}
          </time>
          <span aria-hidden="true"> · </span>
          {readingMinutes(article)} min read
          {article.authors.length > 1 ? (
            <>
              <span aria-hidden="true"> · </span>
              {names(article.authors)}
            </>
          ) : null}
        </p>
      </header>

      <div className="mt-10">
        <ArticleBody blocks={article.blocks} />
      </div>

      {article.url ? (
        <footer className="mt-14 border-t pt-6 font-sans text-sm text-muted-foreground">
          <p>
            Originally published on{" "}
            <a
              href={article.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-0.5 text-foreground underline decoration-foreground/30 underline-offset-[3px] hover:decoration-foreground"
            >
              {sourceName(article)}
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </a>
          </p>
        </footer>
      ) : null}
    </article>
  );
}
