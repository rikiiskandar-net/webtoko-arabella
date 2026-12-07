"use client";

import { useState } from "react";
import Link from "next/link";
import { House, Newspaper, Search, Menu, X, ArrowUpRight } from "lucide-react";
import styles from "./Blog.module.css";

export function estimateReadingTime(html = "") {
  const words = html.replace(/<[^>]+>/g, " ").trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

export function BlogNavbar({ onSearchClick }) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className={styles.navbarWrap}>
      <nav className={styles.navbar} aria-label="Blog Navigation">
        <Link href="/blog" className={styles.brandLink}>
          <span className={styles.brandMark}>
            <Newspaper size={18} strokeWidth={1.75} />
          </span>
          <span>ARABELLA JOURNAL</span>
        </Link>

        <div className={styles.navLinks}>
          <Link href="/" className={styles.navItem}>
            <House size={18} strokeWidth={1.75} />
            Home
          </Link>
          <Link href="/blog" className={styles.navItem}>
            <Newspaper size={18} strokeWidth={1.75} />
            Artikel
          </Link>
          {onSearchClick && (
            <button type="button" className={styles.navItem} style={{ border: "none", background: "none", cursor: "pointer" }} onClick={onSearchClick}>
              <Search size={18} strokeWidth={1.75} />
              Search
            </button>
          )}
          <Link href="/" className={styles.navItem}>
            Toko <ArrowUpRight size={16} strokeWidth={1.75} />
          </Link>
        </div>

        <button
          type="button"
          className={styles.mobileMenuBtn}
          onClick={() => setMenuOpen((v) => !v)}
          aria-label="Toggle Menu"
        >
          {menuOpen ? <X size={20} strokeWidth={1.75} /> : <Menu size={20} strokeWidth={1.75} />}
        </button>
      </nav>

      {menuOpen && (
        <div className={styles.mobileDrawer}>
          <Link href="/" className={styles.navItem} onClick={() => setMenuOpen(false)}>
            <House size={18} strokeWidth={1.75} /> Home
          </Link>
          <Link href="/blog" className={styles.navItem} onClick={() => setMenuOpen(false)}>
            <Newspaper size={18} strokeWidth={1.75} /> Artikel
          </Link>
          {onSearchClick && (
            <button
              type="button"
              className={styles.navItem}
              style={{ border: "none", background: "none", cursor: "pointer", textAlign: "left" }}
              onClick={() => { setMenuOpen(false); onSearchClick(); }}
            >
              <Search size={18} strokeWidth={1.75} /> Search
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function BlogFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.footerInner}>
        <div>
          <strong style={{ color: "#202B3C" }}>ARABELLA JOURNAL</strong> — Explore Ideas. Discover Possibilities.
        </div>
        <div>
          © {new Date().getFullYear()} Arabella Journal. All rights reserved.
        </div>
      </div>
    </footer>
  );
}
