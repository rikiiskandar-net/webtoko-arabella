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
  X,
} from "lucide-react";
import Toast from "@/components/Toast";
import styles from "./Notes.module.css";

const CATEGORIES = ["Umum", "Operasional", "Rahasia", "Ide"];

export default function PrivateNotesPage() {
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedIds, setSelectedIds] = useState([]);
  const [toast, setToast] = useState({ visible: false, message: "", type: "success" });

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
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

  const openCreateModal = () => {
    setForm({ id: null, title: "", category: "Umum", content: "" });
    setModalOpen(true);
  };

  const openEditModal = (note) => {
    setForm({
      id: note.id,
      title: note.title,
      category: note.category || "Umum",
      content: note.content || "",
    });
    setModalOpen(true);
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
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan note");

      showToast(form.id ? "Note diperbarui" : "Note ditambahkan");
      setModalOpen(false);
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
      if (!res.ok) throw new Error("Gagal mengubah status");
      fetchNotes();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleDeleteOne = async (id) => {
    if (!confirm("Hapus note ini?")) return;
    try {
      const res = await fetch(`/api/admin/privateroom/notes?id=${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Gagal menghapus note");
      showToast("Note dihapus");
      setSelectedIds((prev) => prev.filter((item) => item !== id));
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
      showToast(`${selectedIds.length} note diperbarui`);
      setSelectedIds([]);
      fetchNotes();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleBulkDelete = async () => {
    if (!confirm(`Hapus ${selectedIds.length} note terpilih?`)) return;
    try {
      const res = await fetch("/api/admin/privateroom/notes", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selectedIds }),
      });
      if (!res.ok) throw new Error("Gagal menghapus notes");
      showToast(`${selectedIds.length} note dihapus`);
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

      <div className={styles.topBar}>
        <div className={styles.titleGroup}>
          <Link href="/dashboard/privateroom" className={styles.backBtn} title="Kembali ke Private Room">
            <ArrowLeft size={18} />
          </Link>
          <div>
            <h1>Intel Notes — File Manager</h1>
            <p className={styles.mono}>MOD-01 // CATATAN &amp; CHECKLIST PRIVAT ADMIN</p>
          </div>
        </div>

        <button type="button" className={styles.addBtn} onClick={openCreateModal}>
          <Plus size={18} />
          Tambah Note
        </button>
      </div>

      {/* Toolbar */}
      <div className={styles.toolbar}>
        <div className={styles.searchBox}>
          <Search size={16} color="#94A3B8" />
          <input
            type="text"
            placeholder="Cari judul, kategori, atau isi note..."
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

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className={styles.bulkBar}>
          <span>
            <strong>{selectedIds.length}</strong> note dipilih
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

      {/* File Manager Table */}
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
                <th>Nama File / Judul</th>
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
                    Memuat notes...
                  </td>
                </tr>
              ) : notes.length === 0 ? (
                <tr>
                  <td colSpan={6} className={styles.emptyState}>
                    Belum ada note. Klik <strong>Tambah Note</strong> untuk membuat catatan baru.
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
                      <div className={styles.fileCell} onClick={() => openEditModal(note)}>
                        <div className={styles.fileIcon}>
                          <FileText size={16} />
                        </div>
                        <div>
                          <p className={styles.noteTitle}>{note.title}</p>
                          <p className={styles.notePreview}>{note.content || "Tidak ada isi"}</p>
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
                          onClick={() => openEditModal(note)}
                          title="Edit"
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

      {/* Add/Edit Note Modal */}
      {modalOpen && (
        <div className={styles.modalOverlay} onClick={() => setModalOpen(false)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>{form.id ? "Edit Note" : "Tambah Note Baru"}</h3>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => setModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSave}>
              <div className={styles.modalBody}>
                <div className={styles.formGroup}>
                  <label>Judul Note</label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    required
                    placeholder="Misal: Resep & HPP Menu Baru"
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
                <div className={styles.formGroup}>
                  <label>Isi Catatan</label>
                  <textarea
                    rows={6}
                    value={form.content}
                    onChange={(e) => setForm({ ...form, content: e.target.value })}
                    placeholder="Tulis catatan privat Anda di sini..."
                  />
                </div>
              </div>
              <div className={styles.modalFooter}>
                <button
                  type="button"
                  className={styles.cancelBtn}
                  onClick={() => setModalOpen(false)}
                >
                  Batal
                </button>
                <button type="submit" className={styles.saveBtn} disabled={submitting}>
                  {submitting ? "Menyimpan..." : "Simpan Note"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
