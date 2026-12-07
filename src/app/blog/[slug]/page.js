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

  return {
    title: `${post.title} | Arabella Journal`,
    description: post.excerpt || post.title,
    alternates: {
      canonical: `/blog/${post.slug}`,
    },
    openGraph: {
      title: post.title,
      description: post.excerpt || post.title,
      type: "article",
      publishedTime: post.createdAt.toISOString(),
      modifiedTime: post.updatedAt.toISOString(),
      images: post.coverImage ? [{ url: post.coverImage }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.excerpt || post.title,
      images: post.coverImage ? [post.coverImage] : undefined,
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
