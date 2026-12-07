import Link from "next/link";
import prisma from "@/lib/prisma";
import styles from "./Blog.module.css";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Arabella Journal | Blog & Cerita Dapur Arabella",
  description: "Resep, tips dapur, cerita produk, dan kabar terbaru dari Dapur Arabella.",
};

export default async function BlogIndexPage() {
  let posts = [];
  try {
    posts = await prisma.blogPost.findMany({
      where: { published: true },
      orderBy: { createdAt: "desc" },
    });
  } catch (err) {
    console.error("Blog index fetch error:", err);
  }

  const featured = posts[0] || null;
  const restPosts = posts.slice(1);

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

      <main className={styles.mainContainer}>
        <section className={styles.heroIntro}>
          <div>
            <h1>Catatan &amp; Cerita Dapur</h1>
            <p>
              Kumpulan artikel, inspirasi resep, dan kabar terbaru dari Dapur Arabella.
            </p>
          </div>
        </section>

        {posts.length === 0 ? (
          <div className={styles.emptyState}>
            Belum ada artikel yang diterbitkan. Nantikan tulisan terbaru kami!
          </div>
        ) : (
          <>
            {featured && (
              <Link href={`/blog/${featured.slug}`} className={styles.featuredCard}>
                <div className={styles.featuredImage}>
                  {featured.coverImage && (
                    <img src={featured.coverImage} alt={featured.title} />
                  )}
                </div>
                <div className={styles.featuredContent}>
                  <span className={styles.catTag}>{featured.category}</span>
                  <h2>{featured.title}</h2>
                  <p>{featured.excerpt || "Baca artikel selengkapnya..."}</p>
                  <div className={styles.metaLine}>
                    {featured.authorName} •{" "}
                    {new Date(featured.createdAt).toLocaleDateString("id-ID", {
                      day: "2-digit",
                      month: "long",
                      year: "numeric",
                    })}
                  </div>
                </div>
              </Link>
            )}

            <section className={styles.postsGrid}>
              {restPosts.map((post) => (
                <Link key={post.id} href={`/blog/${post.slug}`} className={styles.postCard}>
                  <div className={styles.cardThumb}>
                    {post.coverImage && <img src={post.coverImage} alt={post.title} />}
                  </div>
                  <span className={styles.catTag}>{post.category}</span>
                  <h3>{post.title}</h3>
                  <p>{post.excerpt || "Baca selengkapnya..."}</p>
                  <div className={styles.metaLine}>
                    {new Date(post.createdAt).toLocaleDateString("id-ID", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </div>
                </Link>
              ))}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
