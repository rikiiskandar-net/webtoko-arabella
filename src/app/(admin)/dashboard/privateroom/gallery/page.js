"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  UploadCloud,
  Search,
  RefreshCw,
  Trash2,
  Download,
  Maximize2,
  ChevronLeft,
  ChevronRight,
  X,
  ImageOff,
} from "lucide-react";
import Toast from "@/components/Toast";
import styles from "./Gallery.module.css";

const CATEGORIES = ["Umum", "Operasional", "Bukti", "Dokumen", "Lainnya"];

function formatBytes(bytes) {
  if (!bytes) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function GaleriAgentPage() {
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [uploadCategory, setUploadCategory] = useState("Umum");

  const [pendingFiles, setPendingFiles] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [brokenIds, setBrokenIds] = useState({});

  const [viewerIndex, setViewerIndex] = useState(null);
  const stageRef = useRef(null);
  const fileInputRef = useRef(null);
  const [toast, setToast] = useState({ visible: false, message: "", type: "success" });

  const showToast = (message, type = "success") => {
    setToast({ visible: true, message, type });
    setTimeout(() => setToast({ visible: false, message: "", type: "success" }), 3200);
  };

  const fetchGallery = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (categoryFilter !== "ALL") params.set("category", categoryFilter);
      if (searchQuery.trim()) params.set("search", searchQuery.trim());

      const res = await fetch(`/api/admin/privateroom/gallery?${params.toString()}`);
      if (!res.ok) throw new Error("Gagal memuat galeri");
      const data = await res.json();
      setImages(Array.isArray(data) ? data : []);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, searchQuery]);

  useEffect(() => {
    fetchGallery();
  }, [fetchGallery]);

  const addPendingFiles = (fileList) => {
    const arr = Array.from(fileList || []).map((file) => ({
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    setPendingFiles((prev) => [...prev, ...arr]);
  };

  const removePending = (idx) => {
    setPendingFiles((prev) => {
      URL.revokeObjectURL(prev[idx].previewUrl);
      return prev.filter((_, i) => i !== idx);
    });
  };

  const handleUpload = async () => {
    if (pendingFiles.length === 0) return;
    setUploading(true);
    setUploadProgress(25);

    try {
      const formData = new FormData();
      formData.append("category", uploadCategory);
      pendingFiles.forEach((p) => formData.append("files", p.file));

      setUploadProgress(65);
      const res = await fetch("/api/admin/privateroom/gallery", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengunggah gambar");

      setUploadProgress(100);
      pendingFiles.forEach((p) => URL.revokeObjectURL(p.previewUrl));
      setPendingFiles([]);
      showToast(`${data.uploaded?.length || 0} gambar berhasil diunggah`);
      if (data.errors?.length) {
        showToast(data.errors[0], "error");
      }
      fetchGallery();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setUploading(false);
      setTimeout(() => setUploadProgress(0), 600);
    }
  };

  const handleDelete = async (id, e) => {
    if (e) e.stopPropagation();
    if (!confirm("Hapus gambar ini secara permanen?")) return;
    try {
      const res = await fetch(`/api/admin/privateroom/gallery?id=${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Gagal menghapus gambar");
      showToast("Gambar dihapus");
      setViewerIndex(null);
      fetchGallery();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleFullscreen = () => {
    if (stageRef.current?.requestFullscreen) {
      stageRef.current.requestFullscreen();
    }
  };

  const activeImage = viewerIndex !== null ? images[viewerIndex] : null;

  return (
    <div className={styles.commandShell}>
      <Toast isVisible={toast.visible} message={toast.message} type={toast.type} onClose={() => setToast({ ...toast, visible: false })} />

      <header className={styles.topBar}>
        <div className={styles.titleGroup}>
          <Link href="/dashboard/privateroom" className={styles.backBtn} title="Kembali ke Private Room">
            <ArrowLeft size={17} />
          </Link>
          <div>
            <h1>GALERI AGENT — INTELLIGENCE GALLERY</h1>
            <p className={styles.mono}>MOD-04 // ENCRYPTED VISUAL ASSET REPOSITORY</p>
          </div>
        </div>

        <div className={styles.headerActions}>
          <span className={`${styles.countBadge} ${styles.mono}`}>{images.length} Gambar</span>
          <button type="button" className={styles.cmdBtn} onClick={fetchGallery}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </header>

      {/* A. IMAGE UPLOAD */}
      <section className={styles.uploadPanel}>
        <div
          className={`${styles.dropZone} ${isDragging ? styles.dragging : ""}`}
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            addPendingFiles(e.dataTransfer.files);
          }}
          onClick={() => fileInputRef.current?.click()}
        >
          <UploadCloud size={28} color="#06B6D4" />
          <p>Drag &amp; drop gambar ke sini, atau klik untuk memilih file</p>
          <span className={styles.mono}>Mendukung JPG, JPEG, PNG, WEBP (Multiple Upload)</span>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            onChange={(e) => addPendingFiles(e.target.files)}
            style={{ display: "none" }}
          />
        </div>

        {pendingFiles.length > 0 && (
          <>
            <div className={styles.previewStrip}>
              {pendingFiles.map((item, idx) => (
                <div key={idx} className={styles.previewItem}>
                  <img src={item.previewUrl} alt={item.file.name} />
                  <button type="button" className={styles.removePreviewBtn} onClick={() => removePending(idx)}>
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>

            {uploading && (
              <div className={styles.progressTrack}>
                <div className={styles.progressFill} style={{ width: `${uploadProgress}%` }} />
              </div>
            )}

            <div className={styles.uploadControls}>
              <select className={styles.selectInput} value={uploadCategory} onChange={(e) => setUploadCategory(e.target.value)}>
                {CATEGORIES.map((c) => <option key={c} value={c}>Kategori: {c}</option>)}
              </select>
              <button type="button" className={styles.primaryBtn} onClick={handleUpload} disabled={uploading}>
                <UploadCloud size={15} />
                {uploading ? "Mengunggah..." : `Upload ${pendingFiles.length} Gambar`}
              </button>
            </div>
          </>
        )}
      </section>

      {/* B. TOOLBAR & GALLERY */}
      <div className={styles.toolbar}>
        <div className={styles.searchBox}>
          <Search size={15} color="#94A3B8" />
          <input
            type="text"
            placeholder="Cari nama file gambar..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <select className={styles.selectInput} value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
          <option value="ALL">Semua Kategori</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {loading ? (
        <div className={styles.emptyState}>Memuat galeri gambar...</div>
      ) : images.length === 0 ? (
        <div className={styles.emptyState}>Belum ada gambar tersimpan di Galeri Agent.</div>
      ) : (
        <div className={styles.galleryGrid}>
          {images.map((img, idx) => (
            <div key={img.id} className={styles.imageCard}>
              <div className={styles.thumbBox} onClick={() => setViewerIndex(idx)}>
                {brokenIds[img.id] ? (
                  <ImageOff size={28} color="#64748B" />
                ) : (
                  <img
                    src={img.url}
                    alt={img.fileName}
                    onError={() => setBrokenIds((prev) => ({ ...prev, [img.id]: true }))}
                  />
                )}
              </div>
              <div className={styles.cardBody}>
                <p className={styles.fileName} title={img.fileName}>{img.fileName}</p>
                <p className={`${styles.metaText} ${styles.mono}`}>
                  {formatBytes(img.sizeBytes)} •{" "}
                  {new Date(img.createdAt).toLocaleDateString("id-ID", {
                    timeZone: "Asia/Jakarta",
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}
                </p>
                <div className={styles.cardFooter}>
                  <span className={styles.catBadge}>{img.category}</span>
                  <button
                    type="button"
                    className={`${styles.iconBtn} ${styles.delete}`}
                    onClick={(e) => handleDelete(img.id, e)}
                    title="Hapus Gambar"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* C. LIGHTBOX / IMAGE VIEWER */}
      {activeImage && (
        <div className={styles.lightboxOverlay} onClick={() => setViewerIndex(null)}>
          <div className={styles.lightboxModal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.lightboxHeader}>
              <span className={styles.fileName}>{activeImage.fileName}</span>
              <div style={{ display: "flex", gap: "0.45rem" }}>
                <button type="button" className={styles.cmdBtn} onClick={handleFullscreen}>
                  <Maximize2 size={14} /> Fullscreen
                </button>
                <a href={activeImage.url} download={activeImage.fileName} target="_blank" rel="noopener noreferrer" className={styles.cmdBtn} style={{ textDecoration: "none" }}>
                  <Download size={14} /> Download
                </a>
                <button type="button" className={styles.iconBtn} onClick={() => setViewerIndex(null)}>
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className={styles.lightboxStage} ref={stageRef}>
              <img src={activeImage.url} alt={activeImage.fileName} />
              {viewerIndex > 0 && (
                <button type="button" className={`${styles.navArrow} ${styles.prev}`} onClick={() => setViewerIndex((i) => i - 1)}>
                  <ChevronLeft size={20} />
                </button>
              )}
              {viewerIndex < images.length - 1 && (
                <button type="button" className={`${styles.navArrow} ${styles.next}`} onClick={() => setViewerIndex((i) => i + 1)}>
                  <ChevronRight size={20} />
                </button>
              )}
            </div>

            <div className={styles.lightboxFooter}>
              <span className={styles.mono}>
                {formatBytes(activeImage.sizeBytes)} • {activeImage.mimeType} • Kategori: {activeImage.category}
              </span>
              <span className={styles.mono}>
                {new Date(activeImage.createdAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
