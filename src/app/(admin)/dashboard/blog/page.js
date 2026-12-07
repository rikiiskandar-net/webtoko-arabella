"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import {
  Plus,
  Pencil,
  Trash2,
  ExternalLink,
  ArrowLeft,
  Save,
  Eye,
  UploadCloud,
  FolderOpen,
  Copy,
  Monitor,
  Tablet,
  Smartphone,
  ChevronDown,
  ChevronUp,
  X,
} from "lucide-react";
import Toast from "@/components/Toast";
import TiptapEditor from "./TiptapEditor";
import MediaLibraryModal from "./MediaLibraryModal";
import styles from "./BlogAdmin.module.css";

const CATEGORIES = [
  "Artificial Intelligence",
  "Technology",
  "Programming",
  "Business",
  "Finance",
  "Science",
  "Digital Lifestyle",
  "Education",
  "Productivity",
  "Insights",
  "Tutorial",
  "Artikel",
];

function countWords(html = "") {
  const text = html.replace(/<[^>]+>/g, " ").trim();
  if (!text) return { words: 0, chars: 0, readingTime: 1 };
  const words = text.split(/\s+/).filter(Boolean).length;
  return {
    words,
    chars: text.length,
    readingTime: Math.max(1, Math.ceil(words / 200)),
  };
}

export default function ArabellaContentStudioPage() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [autosaveStatus, setAutosaveStatus] = useState("Saved");
  const [lastSavedAt, setLastSavedAt] = useState(null);
  const [toast, setToast] = useState({ visible: false, message: "", type: "success" });

  // Modals
  const [mediaModalOpen, setMediaModalOpen] = useState(false);
  const [mediaCallback, setMediaCallback] = useState(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewDevice, setPreviewDevice] = useState("desktop");
  const [openPanels, setOpenPanels] = useState({ pub: true, cat: true, seo: false });

  const coverInputRef = useRef(null);
  const autosaveTimerRef = useRef(null);

  const [form, setForm] = useState({
    id: null,
    title: "",
    slug: "",
    excerpt: "",
    content: "",
    coverImage: "",
    coverAlt: "",
    category: "Technology",
    tags: "",
    status: "draft",
    scheduledAt: "",
    authorName: "Dapur Arabella",
    metaTitle: "",
    metaDescription: "",
    canonicalUrl: "",
    ogImage: "",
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
      excerpt: "",
      content: "",
      coverImage: "",
      coverAlt: "",
      category: "Technology",
      tags: "",
      status: "draft",
      scheduledAt: "",
      authorName: "Dapur Arabella",
      metaTitle: "",
      metaDescription: "",
      canonicalUrl: "",
      ogImage: "",
    });
    setAutosaveStatus("Unsaved changes");
    setEditing(true);
  };

  const openEdit = (post) => {
    setForm({
      id: post.id,
      title: post.title || "",
      slug: post.slug || "",
      excerpt: post.excerpt || "",
      content: post.content || "",
      coverImage: post.coverImage || "",
      coverAlt: post.coverAlt || "",
      category: post.category || "Technology",
      tags: post.tags || "",
      status: post.status || (post.published ? "published" : "draft"),
      scheduledAt: post.scheduledAt ? new Date(post.scheduledAt).toISOString().slice(0, 16) : "",
      authorName: post.authorName || "Dapur Arabella",
      metaTitle: post.metaTitle || "",
      metaDescription: post.metaDescription || "",
      canonicalUrl: post.canonicalUrl || "",
      ogImage: post.ogImage || "",
    });
    setAutosaveStatus("Saved");
    setLastSavedAt(post.updatedAt);
    setEditing(true);
  };

  const saveArticle = useCallback(
    async (overrideStatus = null, silent = false) => {
      if (!form.title.trim() && silent) return;
      if (!silent) setSubmitting(true);
      setAutosaveStatus("Saving...");

      try {
        const nextStatus = overrideStatus || form.status;
        const payload = { ...form, status: nextStatus, published: nextStatus === "published" };
        const method = form.id ? "PUT" : "POST";

        const res = await fetch("/api/admin/blog", {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const saved = await res.json();
        if (!res.ok) throw new Error(saved.error || "Gagal menyimpan");

        setForm((prev) => ({ ...prev, id: saved.id, slug: saved.slug, status: saved.status }));
        setAutosaveStatus("Saved");
        setLastSavedAt(saved.updatedAt || new Date().toISOString());
        if (!silent) {
          showToast(nextStatus === "published" ? "Artikel diterbitkan!" : "Draft tersimpan");
          fetchPosts();
        }
      } catch (err) {
        setAutosaveStatus("Failed to save");
        if (!silent) showToast(err.message, "error");
      } finally {
        if (!silent) setSubmitting(false);
      }
    },
    [form, fetchPosts]
  );

  // Debounced Autosave (only when editing existing or titled article)
  useEffect(() => {
    if (!editing || !form.title.trim()) return;
    setAutosaveStatus("Unsaved changes");
    clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(() => {
      saveArticle(null, true);
    }, 3500);
    return () => clearTimeout(autosaveTimerRef.current);
  }, [form.title, form.excerpt, form.content, form.category, form.tags, form.coverImage, form.metaTitle, form.metaDescription]);

  const handleCoverUpload = async (file) => {
    if (!file) return;
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload cover gagal");
      setForm((p) => ({ ...p, coverImage: data.url }));
      showToast("Cover image berhasil diunggah");
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleDuplicate = async (post) => {
    try {
      const res = await fetch("/api/admin/blog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...post,
          id: undefined,
          slug: `${post.slug}-copy`,
          title: `${post.title} (Copy)`,
          status: "draft",
          published: false,
        }),
      });
      if (!res.ok) throw new Error("Gagal menduplikasi artikel");
      showToast("Artikel diduplikasi sebagai Draft");
      fetchPosts();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleDelete = async (id) => {
    if (!confirm("Hapus artikel ini secara permanen?")) return;
    try {
      const res = await fetch(`/api/admin/blog?id=${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Gagal menghapus artikel");
      showToast("Artikel dihapus");
      fetchPosts();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const stats = countWords(form.content);

  return (
    <div className={styles.studioShell}>
      <Toast isVisible={toast.visible} message={toast.message} type={toast.type} onClose={() => setToast({ ...toast, visible: false })} />

      {!editing ? (
        <>
          <div className={styles.listHeader}>
            <div>
              <h1>Arabella Content Studio</h1>
              <p>Editorial CMS untuk arabella.web.id/blog</p>
            </div>
            <button type="button" className={styles.primaryBtn} onClick={openNew}>
              <Plus size={17} strokeWidth={1.75} /> New Article
            </button>
          </div>

          <div className={styles.tableCard}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Judul Artikel</th>
                  <th>Kategori</th>
                  <th>Status</th>
                  <th>Diperbarui</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={5} style={{ textAlign: "center", padding: "2rem" }}>Memuat artikel...</td></tr>
                ) : posts.length === 0 ? (
                  <tr><td colSpan={5} style={{ textAlign: "center", padding: "2rem" }}>Belum ada artikel. Klik <strong>New Article</strong>.</td></tr>
                ) : (
                  posts.map((post) => {
                    const st = post.status || (post.published ? "published" : "draft");
                    return (
                      <tr key={post.id}>
                        <td><strong>{post.title}</strong></td>
                        <td>{post.category}</td>
                        <td><span className={`${styles.badge} ${styles[st] || styles.draft}`}>{st}</span></td>
                        <td>{new Date(post.updatedAt).toLocaleDateString("id-ID")}</td>
                        <td>
                          <div style={{ display: "flex", gap: "0.35rem" }}>
                            <Link href={`/blog/${post.slug}`} target="_blank" className={styles.iconBtn} title="Lihat Publik">
                              <ExternalLink size={14} strokeWidth={1.75} />
                            </Link>
                            <button type="button" className={styles.iconBtn} onClick={() => openEdit(post)} title="Edit di Studio">
                              <Pencil size={14} strokeWidth={1.75} />
                            </button>
                            <button type="button" className={styles.iconBtn} onClick={() => handleDuplicate(post)} title="Duplicate">
                              <Copy size={14} strokeWidth={1.75} />
                            </button>
                            <button type="button" className={styles.iconBtn} onClick={() => handleDelete(post.id)} title="Hapus">
                              <Trash2 size={14} color="#EF4444" strokeWidth={1.75} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <>
          {/* TOP TOOLBAR */}
          <div className={styles.topToolbar}>
            <div className={styles.toolbarLeft}>
              <button type="button" className={styles.secondaryBtn} onClick={() => { setEditing(false); fetchPosts(); }}>
                <ArrowLeft size={15} strokeWidth={1.75} /> Back to articles
              </button>
              <span className={`${styles.badge} ${styles[form.status] || styles.draft}`}>{form.status}</span>
              <span className={styles.autosaveText}>{autosaveStatus}</span>
            </div>

            <div className={styles.toolbarRight}>
              <button type="button" className={styles.secondaryBtn} onClick={() => setPreviewOpen(true)}>
                <Eye size={15} strokeWidth={1.75} /> Preview
              </button>
              <button type="button" className={styles.secondaryBtn} onClick={() => saveArticle("draft", false)} disabled={submitting}>
                <Save size={15} strokeWidth={1.75} /> Save Draft
              </button>
              <button type="button" className={styles.primaryBtn} onClick={() => saveArticle("published", false)} disabled={submitting}>
                Publish
              </button>
            </div>
          </div>

          {/* 2-COLUMN STUDIO */}
          <div className={styles.studioGrid}>
            {/* LEFT COLUMN: MAIN WRITING AREA */}
            <div className={styles.writingColumn}>
              <input
                type="text"
                className={styles.titleInput}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Article Title..."
              />
              <textarea
                rows={2}
                className={styles.excerptInput}
                value={form.excerpt}
                onChange={(e) => setForm({ ...form, excerpt: e.target.value })}
                placeholder="Tulis ringkasan singkat / subjudul artikel..."
              />

              {/* Cover Image Uploader */}
              {form.coverImage ? (
                <div className={styles.coverPreviewBox}>
                  <img src={form.coverImage} alt={form.coverAlt || form.title} />
                  <div className={styles.coverOverlayActions}>
                    <button type="button" className={styles.secondaryBtn} onClick={() => coverInputRef.current?.click()}>
                      Replace
                    </button>
                    <button type="button" className={styles.secondaryBtn} onClick={() => setForm({ ...form, coverImage: "" })}>
                      Remove
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  className={styles.coverDropZone}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleCoverUpload(e.dataTransfer.files?.[0]);
                  }}
                  onClick={() => coverInputRef.current?.click()}
                >
                  <UploadCloud size={26} color="#398FF5" strokeWidth={1.75} />
                  <strong style={{ fontSize: "0.88rem" }}>Upload Cover Image</strong>
                  <span className={styles.mutedText}>Drag &amp; drop, klik untuk pilih, atau buka Media Library</span>
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    onClick={(e) => {
                      e.stopPropagation();
                      setMediaCallback(() => (url) => setForm((p) => ({ ...p, coverImage: url })));
                      setMediaModalOpen(true);
                    }}
                  >
                    <FolderOpen size={14} strokeWidth={1.75} /> Pilih dari Media Library
                  </button>
                </div>
              )}
              <input
                ref={coverInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                style={{ display: "none" }}
                onChange={(e) => handleCoverUpload(e.target.files?.[0])}
              />

              {/* Tiptap Rich Text Editor */}
              <TiptapEditor
                value={form.content}
                onChange={(html) => setForm((p) => ({ ...p, content: html }))}
                onOpenMediaLibrary={(cb) => {
                  setMediaCallback(() => cb);
                  setMediaModalOpen(true);
                }}
              />
            </div>

            {/* RIGHT COLUMN: ARTICLE SETTINGS */}
            <aside className={styles.settingsColumn}>
              {/* Publication Settings */}
              <div className={styles.panelCard}>
                <button type="button" className={styles.panelHeader} onClick={() => setOpenPanels((p) => ({ ...p, pub: !p.pub }))}>
                  <span>Publication Settings</span>
                  {openPanels.pub ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>
                {openPanels.pub && (
                  <div className={styles.panelBody}>
                    <div className={styles.formGroup}>
                      <label>Status</label>
                      <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                        <option value="draft">Draft</option>
                        <option value="published">Published</option>
                        <option value="scheduled">Scheduled</option>
                        <option value="archived">Archived</option>
                      </select>
                    </div>
                    {form.status === "scheduled" && (
                      <div className={styles.formGroup}>
                        <label>Jadwal Publikasi</label>
                        <input type="datetime-local" value={form.scheduledAt} onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })} />
                      </div>
                    )}
                    <div className={styles.formGroup}>
                      <label>Author</label>
                      <input type="text" value={form.authorName} onChange={(e) => setForm({ ...form, authorName: e.target.value })} />
                    </div>
                  </div>
                )}
              </div>

              {/* Categories & Tags */}
              <div className={styles.panelCard}>
                <button type="button" className={styles.panelHeader} onClick={() => setOpenPanels((p) => ({ ...p, cat: !p.cat }))}>
                  <span>Categories &amp; Tags</span>
                  {openPanels.cat ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>
                {openPanels.cat && (
                  <div className={styles.panelBody}>
                    <div className={styles.formGroup}>
                      <label>Kategori</label>
                      <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                        {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                    <div className={styles.formGroup}>
                      <label>Tags (pisahkan dengan koma)</label>
                      <input type="text" value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="ai, nextjs, tutorial" />
                    </div>
                    <div className={styles.formGroup}>
                      <label>Cover Alt Text</label>
                      <input type="text" value={form.coverAlt} onChange={(e) => setForm({ ...form, coverAlt: e.target.value })} placeholder="Deskripsi gambar sampul..." />
                    </div>
                  </div>
                )}
              </div>

              {/* SEO Settings */}
              <div className={styles.panelCard}>
                <button type="button" className={styles.panelHeader} onClick={() => setOpenPanels((p) => ({ ...p, seo: !p.seo }))}>
                  <span>SEO Settings</span>
                  {openPanels.seo ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>
                {openPanels.seo && (
                  <div className={styles.panelBody}>
                    <div className={styles.formGroup}>
                      <label>URL Slug</label>
                      <input type="text" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="auto-generated-from-title" />
                    </div>
                    <div className={styles.formGroup}>
                      <label>Meta Title ({form.metaTitle.length}/60)</label>
                      <input type="text" value={form.metaTitle} onChange={(e) => setForm({ ...form, metaTitle: e.target.value })} />
                    </div>
                    <div className={styles.formGroup}>
                      <label>Meta Description ({form.metaDescription.length}/160)</label>
                      <textarea rows={2} value={form.metaDescription} onChange={(e) => setForm({ ...form, metaDescription: e.target.value })} />
                    </div>
                    <div className={styles.seoPreviewBox}>
                      <p className={styles.seoTitle}>{form.metaTitle || form.title || "Judul Artikel"}</p>
                      <p className={styles.seoUrl}>arabella.web.id/blog/{form.slug || "slug-artikel"}</p>
                      <p className={styles.seoDesc}>{form.metaDescription || form.excerpt || "Deskripsi artikel di hasil pencarian Google."}</p>
                    </div>
                  </div>
                )}
              </div>
            </aside>
          </div>

          {/* BOTTOM STATUS BAR */}
          <div className={styles.statusBar}>
            <span>
              <strong>{stats.words}</strong> words • <strong>{stats.chars}</strong> characters •{" "}
              <strong>{stats.readingTime} min</strong> reading time
            </span>
            <span>
              Last saved: {lastSavedAt ? new Date(lastSavedAt).toLocaleTimeString("id-ID") : "—"}
            </span>
          </div>
        </>
      )}

      {/* MEDIA LIBRARY MODAL */}
      <MediaLibraryModal
        isOpen={mediaModalOpen}
        onClose={() => setMediaModalOpen(false)}
        onSelect={(url) => mediaCallback && mediaCallback(url)}
      />

      {/* RESPONSIVE PREVIEW MODAL */}
      {previewOpen && (
        <div className={styles.modalOverlay} onClick={() => setPreviewOpen(false)}>
          <div className={styles.previewModal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <strong>Article Preview</strong>
              <div style={{ display: "flex", gap: "0.4rem" }}>
                <button type="button" className={styles.iconBtn} onClick={() => setPreviewDevice("desktop")} title="Desktop"><Monitor size={15} /></button>
                <button type="button" className={styles.iconBtn} onClick={() => setPreviewDevice("tablet")} title="Tablet"><Tablet size={15} /></button>
                <button type="button" className={styles.iconBtn} onClick={() => setPreviewDevice("mobile")} title="Mobile"><Smartphone size={15} /></button>
                <button type="button" className={styles.iconBtn} onClick={() => setPreviewOpen(false)}><X size={16} /></button>
              </div>
            </div>
            <div className={styles.previewStage}>
              <div
                className={styles.previewFrame}
                style={{
                  maxWidth: previewDevice === "mobile" ? "390px" : previewDevice === "tablet" ? "768px" : "860px",
                }}
              >
                <span className={styles.badge} style={{ background: "#DCEBFF", color: "#398FF5" }}>{form.category}</span>
                <h1 style={{ margin: "0.6rem 0", fontSize: "2rem" }}>{form.title || "Untitled Article"}</h1>
                {form.excerpt && <p style={{ color: "#64748B", fontSize: "1.05rem" }}>{form.excerpt}</p>}
                {form.coverImage && (
                  <img src={form.coverImage} alt={form.coverAlt || form.title} style={{ width: "100%", borderRadius: "0.85rem", margin: "1rem 0", maxHeight: 360, objectFit: "cover" }} />
                )}
                <div style={{ lineHeight: 1.8, fontSize: "1.02rem" }} dangerouslySetInnerHTML={{ __html: form.content || "<p>Belum ada konten.</p>" }} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
