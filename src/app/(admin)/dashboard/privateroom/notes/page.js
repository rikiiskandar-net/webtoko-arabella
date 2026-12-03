"use client";

import { useState, useEffect, useCallback } from "react";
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
} from "lucide-react";
import Toast from "@/components/Toast";
import RichTextEditor from "./RichTextEditor";
import styles from "./Notes.module.css";

const CATEGORIES = ["Umum", "Operasional", "Rahasia", "Ide"];

function stripHtml(html) {
  if (!html) return "";
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

export default function PrivateNotesPage() {
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedIds, setSelectedIds] = useState([]);
  const [toast, setToast] = useState({ visible: false, message: "", type: "success" });

  // View mode: "list" | "read" | "edit"
  const [viewMode, setViewMode] = useState("list");
  const [activeNote, setActiveNote] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    id: null,
    title: "",
    category: "Umum",
    content: "",
  });

  const showToast = (message, type = "success") => {
    setToast({ visible: true, message, type });
    setTimeout(() => setToast({ visible: false, message: "", type: "success" }), 3000);
  };

  const fetchNotes = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (searchQuery.trim()) params.set("search", searchQuery.trim());

      const res = await fetch(`/api/admin/privateroom/notes?${params.toString()}`);
      if (!res.ok) throw new Error("Gagal memuat notes");
      const data = await res.json();
      setNotes(Array.isArray(data) ? data : []);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, searchQuery]);

  useEffect(() => {
    fetchNotes();
  }, [fetchNotes]);

  const openCreateEditor = () => {
    setForm({ id: null, title: "", category: "Umum", content: "" });
    setActiveNote(null);
    setViewMode("edit");
  };

  const openReadView = (note) => {
    setActiveNote(note);
    setViewMode("read");
  };

  const openEditView = (note) => {
    setForm({
      id: note.id,
      title: note.title,
      category: note.category || "Umum",
      content: note.content || "",
    });
    setActiveNote(note);
    setViewMode("edit");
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
      if (!res.ok) throw new Error(saved.error || "Gagal menyimpan note");

      showToast(form.id ? "Dokumen diperbarui" : "Dokumen disimpan");
      setActiveNote(saved);
      setViewMode("read");
      fetchNotes();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleDone = async (note) => {
    try {
      const res = await fetch("/api/admin/privateroom/notes", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: note.id, isDone: !note.isDone }),
      });
      const updated = await res.json();
      if (!res.ok) throw new Error("Gagal mengubah status");
      if (activeNote?.id === note.id) setActiveNote(updated);
      fetchNotes();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleDeleteOne = async (id) => {
    if (!confirm("Hapus dokumen ini?")) return;
    try {
      const res = await fetch(`/api/admin/privateroom/notes?id=${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Gagal menghapus note");
      showToast("Dokumen dihapus");
      setSelectedIds((prev) => prev.filter((item) => item !== id));
      if (activeNote?.id === id) {
        setActiveNote(null);
        setViewMode("list");
      }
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
      if (!res.ok) throw new Error("Gagal memperbarui notes");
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
      if (!res.ok) throw new Error("Gagal menghapus notes");
      showToast(`${selectedIds.length} dokumen dihapus`);
      setSelectedIds([]);
      fetchNotes();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const allSelected = notes.length > 0 && selectedIds.length === notes.length;
  const toggleSelectAll = () => {
    setSelectedIds(allSelected ? [] : notes.map((n) => n.id));
  };

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <div className={styles.commandShell}>
      <Toast
        isVisible={toast.visible}
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ ...toast, visible: false })}
      />

      {/* Top Bar */}
      <div className={styles.topBar}>
        <div className={styles.titleGroup}>
          {viewMode === "list" ? (
            <Link href="/dashboard/privateroom" className={styles.backBtn} title="Kembali ke Private Room">
              <ArrowLeft size={18} />
            </Link>
          ) : (
            <button
              type="button"
              className={styles.backBtn}
              onClick={() => setViewMode("list")}
              title="Kembali ke Daftar Notes"
            >
              <ArrowLeft size={18} />
            </button>
          )}
          <div>
            <h1>
              {viewMode === "list"
                ? "Intel Notes — File Manager"
                : viewMode === "read"
                ? "Dokumen Privat"
                : form.id
                ? "Edit Dokumen"
                : "Buat Dokumen Baru"}
            </h1>
            <p className={styles.mono}>MOD-01 // DOKUMEN &amp; CHECKLIST PRIVAT ADMIN</p>
          </div>
        </div>

        {viewMode === "list" && (
          <button type="button" className={styles.addBtn} onClick={openCreateEditor}>
            <Plus size={18} />
            Tambah Note
          </button>
        )}
      </div>

      {/* MODE 1: FILE MANAGER LIST */}
      {viewMode === "list" && (
        <>
          <div className={styles.toolbar}>
            <div className={styles.searchBox}>
              <Search size={16} color="#94A3B8" />
              <input
                type="text"
                placeholder="Cari judul, kategori, atau isi dokumen..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className={styles.filterGroup}>
              {[
                { key: "ALL", label: "Semua" },
                { key: "ACTIVE", label: "Aktif" },
                { key: "DONE", label: "Selesai" },
              ].map((f) => (
                <button
                  key={f.key}
                  type="button"
                  className={`${styles.filterBtn} ${statusFilter === f.key ? styles.active : ""}`}
                  onClick={() => setStatusFilter(f.key)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {selectedIds.length > 0 && (
            <div className={styles.bulkBar}>
              <span>
                <strong>{selectedIds.length}</strong> dokumen dipilih
              </span>
              <div className={styles.bulkActions}>
                <button type="button" className={styles.bulkBtn} onClick={() => handleBulkDone(true)}>
                  <CheckCircle2 size={14} /> Tandai Selesai
                </button>
                <button type="button" className={styles.bulkBtn} onClick={() => handleBulkDone(false)}>
                  <Circle size={14} /> Tandai Aktif
                </button>
                <button
                  type="button"
                  className={`${styles.bulkBtn} ${styles.danger}`}
                  onClick={handleBulkDelete}
                >
                  <Trash2 size={14} /> Hapus Terpilih
                </button>
              </div>
            </div>
          )}

          <div className={styles.tableCard}>
            <div className={styles.tableScroll}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th style={{ width: 42 }}>
                      <input
                        type="checkbox"
                        className={styles.checkbox}
                        checked={allSelected}
                        onChange={toggleSelectAll}
                        aria-label="Pilih semua"
                      />
                    </th>
                    <th>Nama Dokumen / Judul</th>
                    <th>Kategori</th>
                    <th>Status</th>
                    <th>Diubah</th>
                    <th style={{ width: 100 }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={6} className={styles.emptyState}>
                        Memuat dokumen...
                      </td>
                    </tr>
                  ) : notes.length === 0 ? (
                    <tr>
                      <td colSpan={6} className={styles.emptyState}>
                        Belum ada dokumen. Klik <strong>Tambah Note</strong> untuk membuat dokumen baru.
                      </td>
                    </tr>
                  ) : (
                    notes.map((note) => (
                      <tr key={note.id} className={note.isDone ? styles.doneRow : ""}>
                        <td>
                          <input
                            type="checkbox"
                            className={styles.checkbox}
                            checked={selectedIds.includes(note.id)}
                            onChange={() => toggleSelectOne(note.id)}
                            aria-label={`Pilih ${note.title}`}
                          />
                        </td>
                        <td>
                          <div className={styles.fileCell} onClick={() => openReadView(note)}>
                            <div className={styles.fileIcon}>
                              <FileText size={16} />
                            </div>
                            <div>
                              <p className={styles.noteTitle}>{note.title}</p>
                              <p className={styles.notePreview}>
                                {stripHtml(note.content) || "Dokumen kosong"}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className={styles.catBadge}>{note.category || "Umum"}</span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className={`${styles.statusBtn} ${note.isDone ? styles.done : ""}`}
                            onClick={() => handleToggleDone(note)}
                            title="Klik untuk ubah status"
                          >
                            {note.isDone ? <CheckCircle2 size={13} /> : <Circle size={13} />}
                            {note.isDone ? "Selesai" : "Aktif"}
                          </button>
                        </td>
                        <td className={styles.mono} style={{ fontSize: "0.75rem", color: "#94A3B8" }}>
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
                              className={styles.iconActionBtn}
                              onClick={() => openEditView(note)}
                              title="Edit Dokumen"
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              className={`${styles.iconActionBtn} ${styles.delete}`}
                              onClick={() => handleDeleteOne(note.id)}
                              title="Hapus"
                            >
                              <Trash2 size={14} />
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
        </>
      )}

      {/* MODE 2: READ-ONLY DOCUMENT VIEW */}
      {viewMode === "read" && activeNote && (
        <div className={styles.docCard}>
          <div className={styles.docHeader}>
            <div>
              <div className={styles.docMetaRow}>
                <span className={styles.catBadge}>{activeNote.category || "Umum"}</span>
                <button
                  type="button"
                  className={`${styles.statusBtn} ${activeNote.isDone ? styles.done : ""}`}
                  onClick={() => handleToggleDone(activeNote)}
                >
                  {activeNote.isDone ? <CheckCircle2 size={13} /> : <Circle size={13} />}
                  {activeNote.isDone ? "Selesai" : "Aktif"}
                </button>
                <span className={styles.mono} style={{ fontSize: "0.75rem", color: "#94A3B8" }}>
                  Diperbarui{" "}
                  {new Date(activeNote.updatedAt).toLocaleString("id-ID", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
              <h2 className={styles.docTitle}>{activeNote.title}</h2>
            </div>

            <div className={styles.docActions}>
              <button
                type="button"
                className={styles.addBtn}
                onClick={() => openEditView(activeNote)}
              >
                <Pencil size={15} />
                Edit Dokumen
              </button>
              <button
                type="button"
                className={`${styles.bulkBtn} ${styles.danger}`}
                onClick={() => handleDeleteOne(activeNote.id)}
              >
                <Trash2 size={15} />
                Hapus
              </button>
            </div>
          </div>

          <div
            className={styles.docBody}
            dangerouslySetInnerHTML={{
              __html: activeNote.content || "<p style='color:#64748B'>Dokumen ini belum memiliki isi.</p>",
            }}
          />
        </div>
      )}

      {/* MODE 3: RICH TEXT EDITOR VIEW */}
      {viewMode === "edit" && (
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
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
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
            <button
              type="button"
              className={styles.cancelBtn}
              onClick={() => setViewMode(activeNote ? "read" : "list")}
            >
              <X size={14} style={{ marginRight: 4, verticalAlign: "middle" }} />
              Batal
            </button>
            <button type="submit" className={styles.addBtn} disabled={submitting}>
              <Save size={15} />
              {submitting ? "Menyimpan..." : "Simpan Dokumen"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
