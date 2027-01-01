import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

import { getInfoPage } from "@/server/shop/public-shop";
import { formatShortDate } from "@/shared/dates";
import { INFO_PAGES, type InfoPageSlug } from "@/shared/shop";
import { Alert } from "@/ui/components/alert";
import { Markdown } from "@/ui/components/markdown";
import { InfoPageNav } from "@/ui/shop/info-page-nav";
import { ArticleSkeleton } from "@/ui/shop/page-skeletons";

import { ShopPage } from "../../_components/shop-page";

import type { Metadata } from "next";

const TITLES: Record<InfoPageSlug, string> = {
  delivery: "Delivery information",
  cancellation: "Cancellation & returns",
  terms: "Terms of use",
  privacy: "Privacy policy",
  about: "About SUVAI",
};

interface InfoPageProps {
  params: Promise<{ slug: string }>;
}

function slugOf(value: string): InfoPageSlug | undefined {
  return INFO_PAGES.find((page) => page === value);
}

export function generateStaticParams() {
  return INFO_PAGES.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: InfoPageProps): Promise<Metadata> {
  const slug = slugOf((await params).slug);
  return { title: slug ? TITLES[slug] : "Page not found" };
}

/** C19 Information pages (FR-020): the policy texts and the pages written from the settings. */
export default async function InfoPage({ params }: InfoPageProps) {
  const slug = slugOf((await params).slug);
  if (!slug) {
    notFound();
  }
  return (
    <ShopPage title="Help & policies">
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start lg:gap-8">
        <InfoPageNav current={slug} />
        <Suspense fallback={<ArticleSkeleton title={TITLES[slug]} />}>
          <InfoContent slug={slug} />
        </Suspense>
      </div>
    </ShopPage>
  );
}

async function InfoContent({ slug }: { slug: InfoPageSlug }) {
  // Read when asked, so a change in Settings shows at once.
  await connection();
  const page = await getInfoPage(slug);
  return (
    <article className="flex flex-col gap-3 rounded-lg bg-surface p-5 shadow-sm lg:p-8">
      <div>
        <h1 className="font-display text-h1">{page.title}</h1>
        <p className="mt-1 text-caption text-ink-600">Updated {formatShortDate(new Date(page.updatedAt))}</p>
      </div>
      {page.isDraft ? (
        <Alert tone="notice" title="Draft — to be checked by our CA before the shop goes live" />
      ) : null}
      <Markdown className="mt-1">{page.body}</Markdown>
    </article>
  );
}
