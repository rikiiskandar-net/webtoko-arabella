"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarDays,
  Clock3,
  Share2,
  Bookmark,
  Check,
  ChevronRight,
} from "lucide-react";
import { BlogNavbar, BlogFooter, estimateReadingTime } from "../BlogChrome";
import styles from "../Blog.module.css";

export default function ArticleDetailClient({ post, relatedPosts }) {
  const [progress, setProgress] = useState(0);
  const [toc, setToc] = useState([]);
  const [activeId, setActiveId] = useState("");
  const [copied, setCopied] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const proseRef = useRef(null);

  useEffect(() => {
    const onScroll = () => {
      const total = document.documentElement.scrollHeight - window.innerHeight;
      if (total > 0) {
        setProgress(Math.min(100, Math.max(0, (window.scrollY / total) * 100)));
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!proseRef.current) return;
    const headings = Array.from(proseRef.current.querySelectorAll("h2, h3"));
    const items = headings.map((el, idx) => {
      const id = el.id || `section-${idx}`;
      el.id = id;
      return { id, text: el.textContent || "", level: el.tagName };
    });
    setToc(items);

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((e) => e.isIntersecting);
        if (visible) setActiveId(visible.target.id);
      },
      { rootMargin: "-20% 0px -65% 0px" }
    );
    headings.forEach((h) => observer.observe(h));
    return () => observer.disconnect();
  }, [post.content]);

  const handleCopyUrl = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const shareUrl = typeof window !== "undefined" ? encodeURIComponent(window.location.href) : "";
  const shareText = encodeURIComponent(post.title);

  return (
    <div className={styles.journalShell}>
      <div className={styles.progressTrack}>
        <div className={styles.progressBar} style={{ width: `${progress}%` }} />
      </div>

      <BlogNavbar />

      <main className={styles.main}>
        <div className={styles.detailLayout}>
          <article className={styles.articleMain}>
            <nav className={styles.breadcrumb} aria-label="Breadcrumb">
              <Link href="/blog">Arabella Journal</Link>
              <ChevronRight size={14} strokeWidth={1.75} />
              <span>{post.category}</span>
              <ChevronRight size={14} strokeWidth={1.75} />
              <Link href="/blog" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                <ArrowLeft size={13} strokeWidth={1.75} /> Kembali ke Artikel
              </Link>
            </nav>

            <header className={styles.articleHeader}>
              <span className={styles.catBadge}>{post.category}</span>
              <h1 className={styles.articleH1}>{post.title}</h1>
              {post.excerpt && <p className={styles.articleLead}>{post.excerpt}</p>}

              <div className={styles.metaRow}>
                <span>
                  Oleh <strong style={{ color: "#202B3C" }}>{post.authorName}</strong>
                </span>
                <span className={styles.metaItem}>
                  <CalendarDays size={14} strokeWidth={1.75} />
                  {new Date(post.createdAt).toLocaleDateString("id-ID", {
                    day: "2-digit",
                    month: "long",
                    year: "numeric",
                  })}
                </span>
                <span className={styles.metaItem}>
                  <Clock3 size={14} strokeWidth={1.75} />
                  {estimateReadingTime(post.content)} min read
                </span>
              </div>

              <div className={styles.shareBar}>
                <button type="button" className={styles.shareBtn} onClick={handleCopyUrl}>
                  {copied ? <Check size={14} color="#10B981" /> : <Share2 size={14} strokeWidth={1.75} />}
                  {copied ? "Link Disalin" : "Copy URL"}
                </button>
                <a
                  href={`https://wa.me/?text=${shareText}%20${shareUrl}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.shareBtn}
                >
                  WhatsApp
                </a>
                <a
                  href={`https://www.facebook.com/sharer/sharer.php?u=${shareUrl}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.shareBtn}
                >
                  Facebook
                </a>
                <button
                  type="button"
                  className={styles.shareBtn}
                  onClick={() => setBookmarked((b) => !b)}
                >
                  <Bookmark size={14} strokeWidth={1.75} color={bookmarked ? "#398FF5" : "currentColor"} />
                  {bookmarked ? "Tersimpan" : "Bookmark"}
                </button>
              </div>
            </header>

            {post.coverImage && (
              <div className={styles.coverFrame}>
                <img src={post.coverImage} alt={post.title} />
              </div>
            )}

            <div
              ref={proseRef}
              className={styles.articleProse}
              dangerouslySetInnerHTML={{ __html: post.content || "" }}
            />

            {relatedPosts.length > 0 && (
              <section className={styles.relatedSection}>
                <div className={styles.sectionLabel}>Related Articles</div>
                <div className={styles.articlesGrid}>
                  {relatedPosts.map((rel) => (
                    <Link key={rel.id} href={`/blog/${rel.slug}`} className={styles.articleCard}>
                      <div className={styles.cardThumb}>
                        {rel.coverImage && <img src={rel.coverImage} alt={rel.title} loading="lazy" />}
                      </div>
                      <div className={styles.cardContent}>
                        <span className={styles.catBadge}>{rel.category}</span>
                        <h3 className={styles.cardTitle}>{rel.title}</h3>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </article>

          {toc.length > 0 && (
            <aside className={styles.tocSidebar} aria-label="Table of Contents">
              <p className={styles.tocTitle}>Daftar Isi</p>
              {toc.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  className={`${styles.tocLink} ${activeId === item.id ? styles.active : ""}`}
                  style={{ paddingLeft: item.level === "H3" ? "1.1rem" : "0.6rem" }}
                >
                  {item.text}
                </a>
              ))}
            </aside>
          )}
        </div>
      </main>

      <BlogFooter />
    </div>
  );
}
