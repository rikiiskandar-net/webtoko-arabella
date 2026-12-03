"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Plus,
  Search,
  FileText,
  Trash2,
  Pencil,
  CheckCircle2,
  Circle,
  Save,
  X,
  Star,
  Clock,
  Folder,
  Archive,
  LayoutGrid,
  List as ListIcon,
  PanelLeftClose,
  PanelLeftOpen,
  Maximize2,
} from "lucide-react";
import Toast from "@/components/Toast";
import RichTextEditor from "./RichTextEditor";
import styles from "./Notes.module.css";

const CATEGORIES = ["Umum", "Operasional", "Rahasia", "Ide"];
const FAVORITES_KEY = "arabella_notes_favorites";
const ARCHIVE_KEY = "arabella_notes_archived";
const RECENT_KEY = "arabella_notes_recent";

function stripHtml(html) {
  if (!html) return "";
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

export default function PrivateNotesPage() {
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState({ visible: false, message: "", type: "success" });

  // Secondary sidebar & workspace state
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [navSection, setNavSection] = useState("ALL"); // ALL | ACTIVE | DONE | FAVORITES | RECENT | ARCHIVE | CAT:<name>
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("NEWEST"); // NEWEST | OLDEST | TITLE
  const [viewLayout, setViewLayout] = useState("list"); // list | grid
  const [selectedIds, setSelectedIds] = useState([]);

  // Local metadata (Favorites, Archive, Recently Opened)
  const [favoriteIds, setFavoriteIds] = useState([]);
  const [archivedIds, setArchivedIds] = useState([]);
  const [recentIds, setRecentIds] = useState([]);

  // Preview Panel & Editor state
  const [previewNote, setPreviewNote] = useState(null);
  const [previewWidth, setPreviewWidth] = useState(400);
  const isResizingRef = useRef(false);
  const [isEditing, setIsEditing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ id: null, title: "", category: "Umum", content: "" });

  const showToast = (message, type = "success") => {
    setToast({ visible: true, message, type });
    setTimeout(() => setToast({ visible: false, message: "", type: "success" }), 3000);
  };

  useEffect(() => {
    try {
      setFavoriteIds(JSON.parse(localStorage.getItem(FAVORITES_KEY) || "[]"));
      setArchivedIds(JSON.parse(localStorage.getItem(ARCHIVE_KEY) || "[]"));
      setRecentIds(JSON.parse(localStorage.getItem(RECENT_KEY) || "[]"));
    } catch {
      // ignore invalid storage
    }
  }, []);

  const fetchNotes = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/privateroom/notes");
      if (!res.ok) throw new Error("Gagal memuat dokumen");
      const data = await res.json();
      setNotes(Array.isArray(data) ? data : []);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotes();
  }, [fetchNotes]);

  // Resizable Preview Panel handlers
  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!isResizingRef.current) return;
      const nextWidth = Math.min(620, Math.max(280, window.innerWidth - e.clientX - 32));
      setPreviewWidth(nextWidth);
    };
    const handleMouseUp = () => {
      isResizingRef.current = false;
    };
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, []);

  const toggleFavorite = (id, e) => {
    if (e) e.stopPropagation();
    setFavoriteIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
      return next;
    });
  };

  const toggleArchive = (id, e) => {
    if (e) e.stopPropagation();
    setArchivedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      localStorage.setItem(ARCHIVE_KEY, JSON.stringify(next));
      return next;
    });
    showToast(archivedIds.includes(id) ? "Dikembalikan dari Arsip" : "Dipindahkan ke Arsip");
  };

  const openPreview = (note) => {
    setPreviewNote(note);
    setIsEditing(false);
    setRecentIds((prev) => {
      const next = [note.id, ...prev.filter((x) => x !== note.id)].slice(0, 15);
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      return next;
    });
  };

  const openNewEditor = () => {
    setForm({ id: null, title: "", category: "Umum", content: "" });
    setIsEditing(true);
  };

  const openFullEditor = (note) => {
    setForm({
      id: note.id,
      title: note.title,
      category: note.category || "Umum",
      content: note.content || "",
    });
    setPreviewNote(note);
    setIsEditing(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const method = form.id ? "PUT" : "POST";
      const res = await fetch("/api/admin/privateroom/notes", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const saved = await res.json();
      if (!res.ok) throw new Error(saved.error || "Gagal menyimpan dokumen");

      showToast(form.id ? "Dokumen diperbarui" : "Dokumen disimpan");
      setIsEditing(false);
      setPreviewNote(saved);
      fetchNotes();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleDone = async (note, e) => {
    if (e) e.stopPropagation();
    try {
      const res = await fetch("/api/admin/privateroom/notes", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: note.id, isDone: !note.isDone }),
      });
      const updated = await res.json();
      if (!res.ok) throw new Error("Gagal mengubah status");
      if (previewNote?.id === note.id) setPreviewNote(updated);
      fetchNotes();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleDeleteOne = async (id, e) => {
    if (e) e.stopPropagation();
    if (!confirm("Hapus dokumen ini?")) return;
    try {
      const res = await fetch(`/api/admin/privateroom/notes?id=${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Gagal menghapus dokumen");
      showToast("Dokumen dihapus");
      setSelectedIds((prev) => prev.filter((item) => item !== id));
      if (previewNote?.id === id) setPreviewNote(null);
      fetchNotes();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleBulkDone = async (isDone) => {
    try {
      const res = await fetch("/api/admin/privateroom/notes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selectedIds, isDone }),
      });
      if (!res.ok) throw new Error("Gagal memperbarui dokumen");
      showToast(`${selectedIds.length} dokumen diperbarui`);
      setSelectedIds([]);
      fetchNotes();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleBulkDelete = async () => {
    if (!confirm(`Hapus ${selectedIds.length} dokumen terpilih?`)) return;
    try {
      const res = await fetch("/api/admin/privateroom/notes", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selectedIds }),
      });
      if (!res.ok) throw new Error("Gagal menghapus dokumen");
      showToast(`${selectedIds.length} dokumen dihapus`);
      if (previewNote && selectedIds.includes(previewNote.id)) setPreviewNote(null);
      setSelectedIds([]);
      fetchNotes();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const filteredNotes = useMemo(() => {
    let list = [...notes];

    if (navSection === "ARCHIVE") {
      list = list.filter((n) => archivedIds.includes(n.id));
    } else {
      list = list.filter((n) => !archivedIds.includes(n.id));
      if (navSection === "ACTIVE") list = list.filter((n) => !n.isDone);
      else if (navSection === "DONE") list = list.filter((n) => n.isDone);
      else if (navSection === "FAVORITES") list = list.filter((n) => favoriteIds.includes(n.id));
      else if (navSection === "RECENT") {
        list = list.filter((n) => recentIds.includes(n.id));
      } else if (navSection.startsWith("CAT:")) {
        const cat = navSection.slice(4);
        list = list.filter((n) => (n.category || "Umum") === cat);
      }
    }

    if (categoryFilter !== "ALL") {
      list = list.filter((n) => (n.category || "Umum") === categoryFilter);
    }
    if (statusFilter === "ACTIVE") list = list.filter((n) => !n.isDone);
    if (statusFilter === "DONE") list = list.filter((n) => n.isDone);

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (n) =>
          n.title.toLowerCase().includes(q) ||
          stripHtml(n.content).toLowerCase().includes(q) ||
          (n.category || "").toLowerCase().includes(q)
      );
    }

    list.sort((a, b) => {
      if (sortBy === "OLDEST") return new Date(a.updatedAt) - new Date(b.updatedAt);
      if (sortBy === "TITLE") return a.title.localeCompare(b.title);
      return new Date(b.updatedAt) - new Date(a.updatedAt);
    });

    return list;
  }, [notes, navSection, archivedIds, favoriteIds, recentIds, categoryFilter, statusFilter, searchQuery, sortBy]);

  const nonArchivedNotes = useMemo(
    () => notes.filter((n) => !archivedIds.includes(n.id)),
    [notes, archivedIds]
  );

  const allSelected = filteredNotes.length > 0 && selectedIds.length === filteredNotes.length;
  const toggleSelectAll = () => setSelectedIds(allSelected ? [] : filteredNotes.map((n) => n.id));
  const toggleSelectOne = (id, e) => {
    e.stopPropagation();
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className={styles.commandShell}>
      <Toast
        isVisible={toast.visible}
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ ...toast, visible: false })}
      />

      <div className={styles.workspaceFrame}>
        {/* SECONDARY SIDEBAR (220px, Collapsible) */}
        <aside className={`${styles.secondarySidebar} ${sidebarCollapsed ? styles.collapsed : ""}`}>
          <div className={styles.sidebarTop}>
            {!sidebarCollapsed && <span className={`${styles.sidebarTitle} ${styles.mono}`}>Notes Vault</span>}
            <button
              type="button"
              className={styles.collapseBtn}
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              title={sidebarCollapsed ? "Perluas Sidebar" : "Lipat Sidebar"}
            >
              {sidebarCollapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
            </button>
          </div>

          <div className={styles.navSection}>
            {[
              { key: "ALL", label: "All Notes", icon: FileText, count: nonArchivedNotes.length },
              { key: "ACTIVE", label: "Active Notes", icon: Circle, count: nonArchivedNotes.filter((n) => !n.isDone).length },
              { key: "DONE", label: "Completed Notes", icon: CheckCircle2, count: nonArchivedNotes.filter((n) => n.isDone).length },
              { key: "FAVORITES", label: "Favorites", icon: Star, count: nonArchivedNotes.filter((n) => favoriteIds.includes(n.id)).length },
              { key: "RECENT", label: "Recently Opened", icon: Clock, count: nonArchivedNotes.filter((n) => recentIds.includes(n.id)).length },
              { key: "ARCHIVE", label: "Archive", icon: Archive, count: notes.filter((n) => archivedIds.includes(n.id)).length },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.key}
                  type="button"
                  className={`${styles.navItem} ${navSection === item.key ? styles.active : ""}`}
                  onClick={() => {
                    setNavSection(item.key);
                    setIsEditing(false);
                  }}
                  title={item.label}
                >
                  <span className={styles.navItemLeft}>
                    <Icon size={15} />
                    {!sidebarCollapsed && <span className={styles.navItemText}>{item.label}</span>}
                  </span>
                  {!sidebarCollapsed && <span className={styles.navCount}>{item.count}</span>}
                </button>
              );
            })}
          </div>

          {!sidebarCollapsed && (
            <div className={styles.navSection}>
              <span className={`${styles.navSectionLabel} ${styles.mono}`}>Categories</span>
              {CATEGORIES.map((cat) => {
                const count = nonArchivedNotes.filter((n) => (n.category || "Umum") === cat).length;
                return (
                  <button
                    key={cat}
                    type="button"
                    className={`${styles.navItem} ${navSection === `CAT:${cat}` ? styles.active : ""}`}
                    onClick={() => {
                      setNavSection(`CAT:${cat}`);
                      setIsEditing(false);
                    }}
                  >
                    <span className={styles.navItemLeft}>
                      <Folder size={15} />
                      <span className={styles.navItemText}>{cat}</span>
                    </span>
                    <span className={styles.navCount}>{count}</span>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* DOCUMENT WORKSPACE */}
        <div className={styles.workspaceMain}>
          {/* Header */}
          <div className={styles.workspaceHeader}>
            <div className={styles.headerLeft}>
              <Link href="/dashboard/privateroom" className={styles.backBtn} title="Kembali ke Private Room">
                <ArrowLeft size={17} />
              </Link>
              <div>
                <div className={styles.headerTitleRow}>
                  <h1>Intelligence Archive</h1>
                  <span className={`${styles.docCountBadge} ${styles.mono}`}>
                    {filteredNotes.length} / {notes.length} Dokumen
                  </span>
                </div>
                <p>Pusat arsip dokumen rahasia, catatan operasional, dan memo privat admin.</p>
              </div>
            </div>

            <button type="button" className={styles.addBtn} onClick={openNewEditor}>
              <Plus size={17} />
              New Document
            </button>
          </div>

          {isEditing ? (
            /* FULL RICH TEXT EDITOR */
            <form className={styles.docCard} onSubmit={handleSave}>
              <div className={styles.editorMetaGrid}>
                <div className={styles.formGroup}>
                  <label>Judul Dokumen</label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    required
                    placeholder="Misal: SOP Dapur & Resep Rahasia"
                  />
                </div>
                <div className={styles.formGroup}>
                  <label>Kategori</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className={styles.formGroup}>
                <label>Isi Dokumen</label>
                <RichTextEditor
                  value={form.content}
                  onChange={(html) => setForm((prev) => ({ ...prev, content: html }))}
                />
              </div>

              <div className={styles.docActions} style={{ justifyContent: "flex-end" }}>
                <button type="button" className={styles.cancelBtn} onClick={() => setIsEditing(false)}>
                  <X size={14} style={{ marginRight: 4, verticalAlign: "middle" }} />
                  Batal
                </button>
                <button type="submit" className={styles.addBtn} disabled={submitting}>
                  <Save size={15} />
                  {submitting ? "Menyimpan..." : "Simpan Dokumen"}
                </button>
              </div>
            </form>
          ) : (
            <>
              {/* Toolbar */}
              <div className={styles.toolbar}>
                <div className={styles.searchBox}>
                  <Search size={15} color="#94A3B8" />
                  <input
                    type="text"
                    placeholder="Cari dokumen..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>

                <div className={styles.toolbarControls}>
                  <select
                    className={styles.selectInput}
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    aria-label="Filter kategori"
                  >
                    <option value="ALL">Semua Kategori</option>
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>

                  <select
                    className={styles.selectInput}
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    aria-label="Filter status"
                  >
                    <option value="ALL">Semua Status</option>
                    <option value="ACTIVE">Aktif</option>
                    <option value="DONE">Selesai</option>
                  </select>

                  <select
                    className={styles.selectInput}
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    aria-label="Urutkan"
                  >
                    <option value="NEWEST">Terbaru</option>
                    <option value="OLDEST">Terlama</option>
                    <option value="TITLE">Judul A-Z</option>
                  </select>

                  <div className={styles.viewToggle}>
                    <button
                      type="button"
                      className={`${styles.viewBtn} ${viewLayout === "list" ? styles.active : ""}`}
                      onClick={() => setViewLayout("list")}
                      title="List View"
                    >
                      <ListIcon size={15} />
                    </button>
                    <button
                      type="button"
                      className={`${styles.viewBtn} ${viewLayout === "grid" ? styles.active : ""}`}
                      onClick={() => setViewLayout("grid")}
                      title="Grid View"
                    >
                      <LayoutGrid size={15} />
                    </button>
                  </div>
                </div>
              </div>

              {selectedIds.length > 0 && (
                <div className={styles.bulkBar}>
                  <span><strong>{selectedIds.length}</strong> dokumen dipilih</span>
                  <div className={styles.bulkActions}>
                    <button type="button" className={styles.bulkBtn} onClick={() => handleBulkDone(true)}>
                      <CheckCircle2 size={14} /> Tandai Selesai
                    </button>
                    <button type="button" className={styles.bulkBtn} onClick={() => handleBulkDone(false)}>
                      <Circle size={14} /> Tandai Aktif
                    </button>
                    <button type="button" className={`${styles.bulkBtn} ${styles.danger}`} onClick={handleBulkDelete}>
                      <Trash2 size={14} /> Hapus Terpilih
                    </button>
                  </div>
                </div>
              )}

              {/* Split Area: Document List/Grid + Resizable Preview Panel */}
              <div className={styles.contentSplit}>
                <div className={styles.listPane}>
                  {viewLayout === "list" ? (
                    <div className={styles.tableCard}>
                      <div className={styles.tableScroll}>
                        <table className={styles.table}>
                          <thead>
                            <tr>
                              <th style={{ width: 38 }}>
                                <input
                                  type="checkbox"
                                  className={styles.checkbox}
                                  checked={allSelected}
                                  onChange={toggleSelectAll}
                                  aria-label="Pilih semua"
                                />
                              </th>
                              <th>Dokumen</th>
                              <th>Kategori</th>
                              <th>Status</th>
                              <th>Diubah</th>
                              <th style={{ width: 112 }}>Aksi</th>
                            </tr>
                          </thead>
                          <tbody>
                            {loading ? (
                              <tr><td colSpan={6} className={styles.emptyState}>Memuat dokumen...</td></tr>
                            ) : filteredNotes.length === 0 ? (
                              <tr>
                                <td colSpan={6} className={styles.emptyState}>
                                  Tidak ada dokumen yang cocok.
                                </td>
                              </tr>
                            ) : (
                              filteredNotes.map((note) => (
                                <tr
                                  key={note.id}
                                  className={`${note.isDone ? styles.doneRow : ""} ${
                                    previewNote?.id === note.id ? styles.selectedRow : ""
                                  }`}
                                  onClick={() => openPreview(note)}
                                >
                                  <td onClick={(e) => e.stopPropagation()}>
                                    <input
                                      type="checkbox"
                                      className={styles.checkbox}
                                      checked={selectedIds.includes(note.id)}
                                      onChange={(e) => toggleSelectOne(note.id, e)}
                                    />
                                  </td>
                                  <td>
                                    <div className={styles.fileCell}>
                                      <div className={styles.fileIcon}><FileText size={15} /></div>
                                      <div>
                                        <p className={styles.noteTitle}>{note.title}</p>
                                        <p className={styles.notePreview}>{stripHtml(note.content) || "Dokumen kosong"}</p>
                                      </div>
                                    </div>
                                  </td>
                                  <td><span className={styles.catBadge}>{note.category || "Umum"}</span></td>
                                  <td>
                                    <button
                                      type="button"
                                      className={`${styles.statusBtn} ${note.isDone ? styles.done : ""}`}
                                      onClick={(e) => handleToggleDone(note, e)}
                                    >
                                      {note.isDone ? <CheckCircle2 size={12} /> : <Circle size={12} />}
                                      {note.isDone ? "Selesai" : "Aktif"}
                                    </button>
                                  </td>
                                  <td className={styles.mono} style={{ fontSize: "0.73rem", color: "#94A3B8" }}>
                                    {new Date(note.updatedAt).toLocaleString("id-ID", {
                                      day: "2-digit",
                                      month: "short",
                                      hour: "2-digit",
                                      minute: "2-digit",
                                    })}
                                  </td>
                                  <td>
                                    <div className={styles.rowActions}>
                                      <button
                                        type="button"
                                        className={`${styles.iconActionBtn} ${favoriteIds.includes(note.id) ? styles.favActive : ""}`}
                                        onClick={(e) => toggleFavorite(note.id, e)}
                                        title="Favorit"
                                      >
                                        <Star size={13} />
                                      </button>
                                      <button
                                        type="button"
                                        className={styles.iconActionBtn}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          openFullEditor(note);
                                        }}
                                        title="Edit"
                                      >
                                        <Pencil size={13} />
                                      </button>
                                      <button
                                        type="button"
                                        className={`${styles.iconActionBtn} ${styles.delete}`}
                                        onClick={(e) => handleDeleteOne(note.id, e)}
                                        title="Hapus"
                                      >
                                        <Trash2 size={13} />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ) : (
                    <div className={styles.cardsGrid}>
                      {loading ? (
                        <div className={styles.emptyState}>Memuat dokumen...</div>
                      ) : filteredNotes.length === 0 ? (
                        <div className={styles.emptyState}>Tidak ada dokumen yang cocok.</div>
                      ) : (
                        filteredNotes.map((note) => (
                          <div
                            key={note.id}
                            className={`${styles.gridCard} ${previewNote?.id === note.id ? styles.selectedRow : ""}`}
                            onClick={() => openPreview(note)}
                          >
                            <div>
                              <div className={styles.gridCardTop}>
                                <span className={styles.catBadge}>{note.category || "Umum"}</span>
                                <button
                                  type="button"
                                  className={`${styles.iconActionBtn} ${favoriteIds.includes(note.id) ? styles.favActive : ""}`}
                                  onClick={(e) => toggleFavorite(note.id, e)}
                                >
                                  <Star size={13} />
                                </button>
                              </div>
                              <h3 className={styles.gridCardTitle} style={{ marginTop: "0.6rem" }}>{note.title}</h3>
                              <p className={styles.gridCardPreview}>{stripHtml(note.content) || "Dokumen kosong"}</p>
                            </div>
                            <div className={styles.gridCardFooter}>
                              <button
                                type="button"
                                className={`${styles.statusBtn} ${note.isDone ? styles.done : ""}`}
                                onClick={(e) => handleToggleDone(note, e)}
                              >
                                {note.isDone ? "Selesai" : "Aktif"}
                              </button>
                              <div className={styles.rowActions}>
                                <button
                                  type="button"
                                  className={styles.iconActionBtn}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openFullEditor(note);
                                  }}
                                >
                                  <Pencil size={13} />
                                </button>
                                <button
                                  type="button"
                                  className={`${styles.iconActionBtn} ${styles.delete}`}
                                  onClick={(e) => handleDeleteOne(note.id, e)}
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>

                {/* RESIZABLE RIGHT PREVIEW PANEL */}
                {previewNote && (
                  <aside className={styles.previewPane} style={{ width: `${previewWidth}px` }}>
                    <div
                      className={styles.resizeHandle}
                      onMouseDown={() => {
                        isResizingRef.current = true;
                      }}
                      title="Geser untuk ubah lebar preview"
                    />
                    <div className={styles.previewHeader}>
                      <div>
                        <span className={styles.catBadge}>{previewNote.category || "Umum"}</span>
                        <h3 className={styles.previewTitle}>{previewNote.title}</h3>
                      </div>
                      <button
                        type="button"
                        className={styles.iconActionBtn}
                        onClick={() => setPreviewNote(null)}
                        title="Tutup Preview"
                      >
                        <X size={15} />
                      </button>
                    </div>

                    <div
                      className={styles.previewBody}
                      dangerouslySetInnerHTML={{
                        __html: previewNote.content || "<p style='color:#64748B'>Dokumen kosong.</p>",
                      }}
                    />

                    <div className={styles.previewFooter}>
                      <button
                        type="button"
                        className={styles.addBtn}
                        onClick={() => openFullEditor(previewNote)}
                      >
                        <Maximize2 size={14} />
                        Buka Editor Penuh
                      </button>
                      <button
                        type="button"
                        className={styles.bulkBtn}
                        onClick={(e) => toggleArchive(previewNote.id, e)}
                      >
                        <Archive size={13} />
                        {archivedIds.includes(previewNote.id) ? "Buka Arsip" : "Arsipkan"}
                      </button>
                    </div>
                  </aside>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
