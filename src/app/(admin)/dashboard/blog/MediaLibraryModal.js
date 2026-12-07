"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { X, UploadCloud, Search, Copy, Check, Trash2 } from "lucide-react";
import styles from "./BlogAdmin.module.css";

export default function MediaLibraryModal({ isOpen, onClose, onSelect }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [uploading, setUploading] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState("");
  const fileRef = useRef(null);

  const loadMedia = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/media");
      if (res.ok) {
        const data = await res.json();
        setItems(Array.isArray(data) ? data : data.files || []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) loadMedia();
  }, [isOpen, loadMedia]);

  const handleUpload = async (files) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      for (const file of files) {
        const formData = new FormData();
        formData.append("file", file);
        const res = await fetch("/api/upload", { method: "POST", body: formData });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || "Upload gagal");
        }
      }
      await loadMedia();
    } catch (err) {
      alert(err.message);
    } finally {
      setUploading(false);
    }
  };

  if (!isOpen) return null;

  const filtered = items.filter((m) =>
    (m.name || m.url || "").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div className={styles.mediaModal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <h3>Media Library</h3>
          <button type="button" className={styles.iconBtn} onClick={onClose}>
            <X size={18} strokeWidth={1.75} />
          </button>
        </div>

        <div className={styles.mediaToolbar}>
          <div className={styles.searchBox}>
            <Search size={15} color="#8492A6" />
            <input
              type="text"
              placeholder="Cari gambar..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button
            type="button"
            className={styles.primaryBtn}
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
          >
            <UploadCloud size={15} strokeWidth={1.75} />
            {uploading ? "Uploading..." : "Upload Baru"}
          </button>
          <input
            ref={fileRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,image/gif"
            style={{ display: "none" }}
            onChange={(e) => handleUpload(Array.from(e.target.files || []))}
          />
        </div>

        <div className={styles.mediaGrid}>
          {loading ? (
            <p className={styles.mutedText}>Memuat media...</p>
          ) : filtered.length === 0 ? (
            <p className={styles.mutedText}>Belum ada gambar di Media Library.</p>
          ) : (
            filtered.map((item, idx) => {
              const url = item.url || item;
              const name = item.name || url.split("/").pop();
              return (
                <div key={idx} className={styles.mediaCard}>
                  <div
                    className={styles.mediaThumb}
                    onClick={() => {
                      onSelect(url);
                      onClose();
                    }}
                  >
                    <img src={url} alt={name} />
                  </div>
                  <div className={styles.mediaMeta}>
                    <span title={name}>{name}</span>
                    <button
                      type="button"
                      className={styles.iconBtn}
                      onClick={() => {
                        navigator.clipboard.writeText(url);
                        setCopiedUrl(url);
                        setTimeout(() => setCopiedUrl(""), 1500);
                      }}
                      title="Copy URL"
                    >
                      {copiedUrl === url ? <Check size={13} color="#10B981" /> : <Copy size={13} />}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
