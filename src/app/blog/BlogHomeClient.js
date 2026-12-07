"use client";

import { useState, useMemo, useRef } from "react";
import Link from "next/link";
import {
  Search,
  X,
  TrendingUp,
  Clock3,
  CalendarDays,
  ArrowUpRight,
  Newspaper,
} from "lucide-react";
import { BlogNavbar, BlogFooter, estimateReadingTime } from "./BlogChrome";
import styles from "./Blog.module.css";

const PAGE_SIZE = 9;

export default function BlogHomeClient({ initialPosts }) {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("ALL");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const searchInputRef = useRef(null);

  const categories = useMemo(() => {
    const set = new Set(initialPosts.map((p) => p.category || "Artikel"));
    return Array.from(set);
  }, [initialPosts]);

  const filteredPosts = useMemo(() => {
    let list = initialPosts;
    if (activeCategory !== "ALL") {
      list = list.filter((p) => (p.category || "Artikel") === activeCategory);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          (p.excerpt || "").toLowerCase().includes(q) ||
          (p.category || "").toLowerCase().includes(q)
      );
    }
    return list;
  }, [initialPosts, activeCategory, searchQuery]);

  const showFeatured = activeCategory === "ALL" && !searchQuery.trim() && filteredPosts.length > 0;
  const featuredPost = showFeatured ? filteredPosts[0] : null;
  const gridPosts = showFeatured ? filteredPosts.slice(1) : filteredPosts;
  const visibleGridPosts = gridPosts.slice(0, visibleCount);

  return (
    <div className={styles.journalShell}>
      <BlogNavbar onSearchClick={() => searchInputRef.current?.focus()} />

      <main className={styles.main}>
        {/* Hero Section */}
        <section className={styles.hero}>
          <div className={styles.heroOrbOne} />
          <div className={styles.heroOrbTwo} />

          <span className={styles.heroTag}>
            <TrendingUp size={14} strokeWidth={1.75} /> ARABELLA JOURNAL
          </span>
          <h1 className={styles.heroTitle}>Explore the World of Ideas.</h1>
          <p className={styles.heroSubtitle}>
            Discover insights, technology, innovation, and ideas shaping our digital world.
          </p>

          <div className={styles.heroSearchWrap}>
            <Search size={18} color="#8492A6" strokeWidth={1.75} />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Cari artikel, topik, atau kata kunci..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
            />
            {searchQuery && (
              <button
                type="button"
                className={styles.clearBtn}
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
              >
                <X size={14} strokeWidth={1.75} />
              </button>
            )}
          </div>
        </section>

        {/* Dynamic Categories */}
        <div className={styles.categoriesBar} role="tablist" aria-label="Kategori Artikel">
          <button
            type="button"
            className={`${styles.catChip} ${activeCategory === "ALL" ? styles.active : ""}`}
            onClick={() => {
              setActiveCategory("ALL");
              setVisibleCount(PAGE_SIZE);
            }}
          >
            Semua Topik
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`${styles.catChip} ${activeCategory === cat ? styles.active : ""}`}
              onClick={() => {
                setActiveCategory(cat);
                setVisibleCount(PAGE_SIZE);
              }}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Featured Article */}
        {featuredPost && (
          <section>
            <div className={styles.sectionLabel}>
              <TrendingUp size={15} strokeWidth={1.75} /> Featured Article
            </div>
            <Link href={`/blog/${featuredPost.slug}`} className={styles.featuredCard}>
              <div className={styles.featuredImage}>
                {featuredPost.coverImage && (
                  <img src={featuredPost.coverImage} alt={featuredPost.title} loading="eager" />
                )}
              </div>
              <div className={styles.featuredBody}>
                <span className={styles.catBadge}>{featuredPost.category}</span>
                <h2 className={styles.featuredTitle}>{featuredPost.title}</h2>
                <p className={styles.featuredExcerpt}>
                  {featuredPost.excerpt || "Baca artikel selengkapnya di Arabella Journal."}
                </p>
                <div className={styles.metaRow}>
                  <span className={styles.metaItem}>
                    <CalendarDays size={14} strokeWidth={1.75} />
                    {new Date(featuredPost.createdAt).toLocaleDateString("id-ID", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                  <span className={styles.metaItem}>
                    <Clock3 size={14} strokeWidth={1.75} />
                    {estimateReadingTime(featuredPost.content)} min read
                  </span>
                </div>
                <span className={styles.readCta}>
                  Read Article <ArrowUpRight size={15} strokeWidth={1.75} />
                </span>
              </div>
            </Link>
          </section>
        )}

        {/* Latest Articles */}
        <section>
          <div className={styles.sectionLabel}>
            <Newspaper size={15} strokeWidth={1.75} />
            {searchQuery || activeCategory !== "ALL" ? "Filtered Articles" : "Latest Articles"}
          </div>

          {filteredPosts.length === 0 ? (
            <div className={styles.emptyState}>
              <Newspaper size={32} color="#8BAEF5" strokeWidth={1.5} />
              <strong style={{ color: "#202B3C" }}>Tidak ada artikel ditemukan</strong>
              <span>
                {searchQuery
                  ? `Tidak ada hasil untuk "${searchQuery}". Coba kata kunci lain.`
                  : "Belum ada artikel yang diterbitkan pada kategori ini."}
              </span>
            </div>
          ) : (
            <>
              <div className={styles.articlesGrid}>
                {visibleGridPosts.map((post) => (
                  <Link key={post.id} href={`/blog/${post.slug}`} className={styles.articleCard}>
                    <div className={styles.cardThumb}>
                      {post.coverImage && (
                        <img src={post.coverImage} alt={post.title} loading="lazy" />
                      )}
                    </div>
                    <div className={styles.cardContent}>
                      <span className={styles.catBadge}>{post.category}</span>
                      <h3 className={styles.cardTitle}>{post.title}</h3>
                      <p className={styles.cardExcerpt}>
                        {post.excerpt || "Baca artikel selengkapnya..."}
                      </p>
                      <div className={styles.metaRow}>
                        <span className={styles.metaItem}>
                          <CalendarDays size={13} strokeWidth={1.75} />
                          {new Date(post.createdAt).toLocaleDateString("id-ID", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </span>
                        <span className={styles.metaItem}>
                          <Clock3 size={13} strokeWidth={1.75} />
                          {estimateReadingTime(post.content)} min
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>

              {visibleCount < gridPosts.length && (
                <div className={styles.loadMoreWrap}>
                  <button
                    type="button"
                    className={styles.loadMoreBtn}
                    onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                  >
                    Muat Lebih Banyak ({gridPosts.length - visibleCount} lagi)
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </main>

      <BlogFooter />
    </div>
  );
}
