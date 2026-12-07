import Link from "next/link";
import { notFound } from "next/navigation";
import prisma from "@/lib/prisma";
import styles from "../Blog.module.css";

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
    openGraph: post.coverImage ? { images: [post.coverImage] } : undefined,
  };
}

export default async function BlogDetailPage({ params }) {
  const { slug } = await params;
  const post = await findPost(slug).catch(() => null);

  if (!post) {
    notFound();
  }

  return (
    <div className={styles.editorialShell}>
      <header className={styles.masthead}>
        <div className={styles.mastheadInner}>
          <div>
            <Link href="/blog" className={styles.brandTitle}>
              Arabella Journal
            </Link>
            <div className={styles.brandSub}>Editorial • Resep • Cerita</div>
          </div>
          <Link href="/" className={styles.storeLink}>
            Kembali ke Toko →
          </Link>
        </div>
      </header>

      <article className={styles.articleContainer}>
        <Link href="/blog" className={styles.backBlog}>
          ← Semua Artikel
        </Link>

        <div>
          <span className={styles.catTag}>{post.category}</span>
          <h1 className={styles.articleTitle}>{post.title}</h1>
          <div className={styles.metaLine}>
            Ditulis oleh <strong>{post.authorName}</strong> •{" "}
            {new Date(post.createdAt).toLocaleDateString("id-ID", {
              day: "2-digit",
              month: "long",
              year: "numeric",
            })}
          </div>
        </div>

        {post.coverImage && (
          <div className={styles.articleCover}>
            <img src={post.coverImage} alt={post.title} />
          </div>
        )}

        <div
          className={styles.articleBody}
          dangerouslySetInnerHTML={{ __html: post.content || "" }}
        />
      </article>
    </div>
  );
}
