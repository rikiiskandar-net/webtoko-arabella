"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Plus, Pencil, Trash2, ExternalLink, ArrowLeft, Save } from "lucide-react";
import Toast from "@/components/Toast";
import RichTextEditor from "../privateroom/notes/RichTextEditor";
import styles from "./BlogAdmin.module.css";

const CATEGORIES = ["Artikel", "Resep", "Tips Dapur", "Promo", "Cerita Arabella"];

export default function AdminBlogPage() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState({ visible: false, message: "", type: "success" });

  const [form, setForm] = useState({
    id: null,
    title: "",
    slug: "",
    category: "Artikel",
    coverImage: "",
    excerpt: "",
    content: "",
    published: true,
  });

  const showToast = (message, type = "success") => {
    setToast({ visible: true, message, type });
    setTimeout(() => setToast({ visible: false, message: "", type: "success" }), 3000);
  };

  const fetchPosts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/blog");
      if (!res.ok) throw new Error("Gagal memuat artikel");
      setPosts(await res.json());
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPosts();
  }, [fetchPosts]);

  const openNew = () => {
    setForm({
      id: null,
      title: "",
      slug: "",
      category: "Artikel",
      coverImage: "",
      excerpt: "",
      content: "",
      published: true,
    });
    setEditing(true);
  };

  const openEdit = (post) => {
    setForm({
      id: post.id,
      title: post.title,
      slug: post.slug,
      category: post.category || "Artikel",
      coverImage: post.coverImage || "",
      excerpt: post.excerpt || "",
      content: post.content || "",
      published: Boolean(post.published),
    });
    setEditing(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const method = form.id ? "PUT" : "POST";
      const res = await fetch("/api/admin/blog", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan artikel");
      showToast(form.id ? "Artikel diperbarui" : "Artikel diterbitkan");
      setEditing(false);
      fetchPosts();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm("Hapus artikel ini?")) return;
    try {
      const res = await fetch(`/api/admin/blog?id=${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Gagal menghapus artikel");
      showToast("Artikel dihapus");
      fetchPosts();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  return (
    <div className={styles.container}>
      <Toast isVisible={toast.visible} message={toast.message} type={toast.type} onClose={() => setToast({ ...toast, visible: false })} />

      <div className={styles.header}>
        <div>
          <h1>Manajemen Blog &amp; Artikel</h1>
          <p>Kelola postingan untuk arabella.web.id/blog</p>
        </div>
        {!editing ? (
          <button type="button" className={styles.addBtn} onClick={openNew}>
            <Plus size={16} /> Tulis Artikel
          </button>
        ) : (
          <button type="button" className={styles.iconBtn} onClick={() => setEditing(false)}>
            <ArrowLeft size={15} style={{ marginRight: 4 }} /> Kembali
          </button>
        )}
      </div>

      {editing ? (
        <form className={styles.editorCard} onSubmit={handleSave}>
          <div className={styles.formGrid}>
            <div className={styles.formGroup}>
              <label>Judul Artikel</label>
              <input type="text" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required placeholder="Misal: Rahasia Risoles Mayo Lumer" />
            </div>
            <div className={styles.formGroup}>
              <label>Kategori</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>

          <div className={styles.formGrid}>
            <div className={styles.formGroup}>
              <label>URL Cover Image (Opsional)</label>
              <input type="text" value={form.coverImage} onChange={(e) => setForm({ ...form, coverImage: e.target.value })} placeholder="https://..." />
            </div>
            <div className={styles.formGroup}>
              <label>Status Publikasi</label>
              <select value={form.published ? "1" : "0"} onChange={(e) => setForm({ ...form, published: e.target.value === "1" })}>
                <option value="1">Published (Tampil di Blog)</option>
                <option value="0">Draft (Disembunyikan)</option>
              </select>
            </div>
          </div>

          <div className={styles.formGroup}>
            <label>Ringkasan Singkat (Excerpt)</label>
            <textarea rows={2} value={form.excerpt} onChange={(e) => setForm({ ...form, excerpt: e.target.value })} placeholder="Ringkasan 1–2 kalimat untuk kartu blog..." />
          </div>

          <div className={styles.formGroup}>
            <label>Isi Artikel</label>
            <RichTextEditor value={form.content} onChange={(html) => setForm((p) => ({ ...p, content: html }))} />
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.6rem" }}>
            <button type="button" className={styles.iconBtn} onClick={() => setEditing(false)}>Batal</button>
            <button type="submit" className={styles.addBtn} disabled={submitting}>
              <Save size={15} /> {submitting ? "Menyimpan..." : "Simpan Artikel"}
            </button>
          </div>
        </form>
      ) : (
        <div className={styles.tableCard}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Judul</th>
                <th>Kategori</th>
                <th>Status</th>
                <th>Tanggal</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} style={{ textAlign: "center", padding: "2rem" }}>Memuat artikel...</td></tr>
              ) : posts.length === 0 ? (
                <tr><td colSpan={5} style={{ textAlign: "center", padding: "2rem" }}>Belum ada artikel. Klik <strong>Tulis Artikel</strong>.</td></tr>
              ) : (
                posts.map((post) => (
                  <tr key={post.id}>
                    <td><strong>{post.title}</strong></td>
                    <td>{post.category}</td>
                    <td>
                      <span className={`${styles.badge} ${post.published ? styles.published : styles.draft}`}>
                        {post.published ? "Published" : "Draft"}
                      </span>
                    </td>
                    <td>{new Date(post.createdAt).toLocaleDateString("id-ID")}</td>
                    <td>
                      <div className={styles.actions}>
                        <Link href={`/blog/${post.slug}`} target="_blank" className={styles.iconBtn} title="Lihat di Blog">
                          <ExternalLink size={14} />
                        </Link>
                        <button type="button" className={styles.iconBtn} onClick={() => openEdit(post)} title="Edit">
                          <Pencil size={14} />
                        </button>
                        <button type="button" className={styles.iconBtn} onClick={() => handleDelete(post.id)} title="Hapus">
                          <Trash2 size={14} color="#EF4444" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
