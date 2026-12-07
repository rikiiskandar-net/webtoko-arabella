import { notFound } from "next/navigation";
import prisma from "@/lib/prisma";
import ArticleDetailClient from "./ArticleDetailClient";

export const dynamic = "force-dynamic";

async function findPost(slugOrId) {
  return prisma.blogPost.findFirst({
    where: {
      published: true,
      OR: [{ slug: slugOrId }, { id: slugOrId }],
    },
  });
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const post = await findPost(slug).catch(() => null);
  if (!post) {
    return { title: "Artikel Tidak Ditemukan | Arabella Journal" };
  }

  const seoTitle = post.metaTitle || post.title;
  const seoDesc = post.metaDescription || post.excerpt || post.title;
  const seoImage = post.ogImage || post.coverImage;

  return {
    title: `${seoTitle} | Arabella Journal`,
    description: seoDesc,
    alternates: {
      canonical: post.canonicalUrl || `/blog/${post.slug}`,
    },
    openGraph: {
      title: seoTitle,
      description: seoDesc,
      type: "article",
      publishedTime: post.createdAt.toISOString(),
      modifiedTime: post.updatedAt.toISOString(),
      images: seoImage ? [{ url: seoImage }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: seoTitle,
      description: seoDesc,
      images: seoImage ? [seoImage] : undefined,
    },
  };
}

export default async function BlogDetailPage({ params }) {
  const { slug } = await params;
  const post = await findPost(slug).catch(() => null);

  if (!post) {
    notFound();
  }

  let relatedPosts = [];
  try {
    relatedPosts = await prisma.blogPost.findMany({
      where: {
        published: true,
        id: { not: post.id },
        category: post.category,
      },
      orderBy: { createdAt: "desc" },
      take: 3,
      select: {
        id: true,
        slug: true,
        title: true,
        category: true,
        coverImage: true,
      },
    });
  } catch {
    relatedPosts = [];
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.excerpt || post.title,
    image: post.coverImage || undefined,
    datePublished: post.createdAt.toISOString(),
    dateModified: post.updatedAt.toISOString(),
    author: {
      "@type": "Person",
      name: post.authorName || "Arabella Journal",
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ArticleDetailClient post={post} relatedPosts={relatedPosts} />
    </>
  );
}
