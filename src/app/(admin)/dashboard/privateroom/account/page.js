"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Shield,
  Lock,
  Plus,
  Search,
  Eye,
  EyeOff,
  Copy,
  Pencil,
  Trash2,
  Star,
  Download,
  Sparkles,
  X,
} from "lucide-react";
import Toast from "@/components/Toast";
import { encryptSecret, decryptSecret } from "./cryptoVault";
import { PLATFORMS, PlatformLogo } from "./PlatformLogos";
import styles from "./AccountVault.module.css";

const DEFAULT_CATEGORIES = [
  "Social Media",
  "Google Services",
  "Cloud Storage",
  "Email",
  "Financial",
  "Gaming",
  "Other",
];
const CUSTOM_CATS_KEY = "arabella_vault_custom_categories";
const PAGE_SIZE = 10;
const AUTO_LOCK_MS = 5 * 60 * 1000; // 5 minutes

function generateStrongPassword(len = 16) {
  const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*_-+=";
  const arr = new Uint32Array(len);
  crypto.getRandomValues(arr);
  return Array.from(arr, (n) => chars[n % chars.length]).join("");
}

export default function SecureVaultPage() {
  const [masterPassword, setMasterPassword] = useState("");
  const [unlockInput, setUnlockInput] = useState("");
  const [isUnlocked, setIsUnlocked] = useState(false);

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [decryptedMap, setDecryptedMap] = useState({});
  const [visibleIds, setVisibleIds] = useState({});

  const [customCategories, setCustomCategories] = useState([]);
  const [activeCategory, setActiveCategory] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("DATE_DESC");
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState({ visible: false, message: "", type: "success" });

  const [form, setForm] = useState({
    id: null,
    platform: "Google",
    accountName: "",
    username: "",
    password: "",
    loginUrl: "",
    category: "Google Services",
    isFavorite: false,
    notes: "",
  });

  const showToast = (message, type = "success") => {
    setToast({ visible: true, message, type });
    setTimeout(() => setToast({ visible: false, message: "", type: "success" }), 3000);
  };

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(CUSTOM_CATS_KEY) || "[]");
      if (Array.isArray(saved)) setCustomCategories(saved);
    } catch {
      // ignore
    }
  }, []);

  const allCategories = useMemo(
    () => Array.from(new Set([...DEFAULT_CATEGORIES, ...customCategories])),
    [customCategories]
  );

  const fetchVault = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/privateroom/vault");
      if (!res.ok) throw new Error("Gagal memuat Secure Vault");
      const data = await res.json();
      setItems(Array.isArray(data) ? data : []);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  }, []);

  const handleLockVault = useCallback(() => {
    setIsUnlocked(false);
    setMasterPassword("");
    setDecryptedMap({});
    setVisibleIds({});
  }, []);

  // Auto-lock on inactivity
  useEffect(() => {
    if (!isUnlocked) return;
    let timer = setTimeout(handleLockVault, AUTO_LOCK_MS);
    const resetTimer = () => {
      clearTimeout(timer);
      timer = setTimeout(handleLockVault, AUTO_LOCK_MS);
    };
    window.addEventListener("mousemove", resetTimer);
    window.addEventListener("keydown", resetTimer);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("mousemove", resetTimer);
      window.removeEventListener("keydown", resetTimer);
    };
  }, [isUnlocked, handleLockVault]);

  const handleUnlock = async (e) => {
    e.preventDefault();
    if (unlockInput.length < 4) {
      showToast("Master password minimal 4 karakter", "error");
      return;
    }
    setMasterPassword(unlockInput);
    setUnlockInput("");
    setIsUnlocked(true);
    await fetchVault();
  };

  const decryptItemPassword = async (item) => {
    if (decryptedMap[item.id]) return decryptedMap[item.id];
    try {
      const plain = await decryptSecret(item.ciphertext, item.iv, item.salt, masterPassword);
      setDecryptedMap((prev) => ({ ...prev, [item.id]: plain }));
      return plain;
    } catch {
      showToast("Gagal dekripsi — periksa Master Password Anda", "error");
      return null;
    }
  };

  const toggleShowPassword = async (item) => {
    if (!visibleIds[item.id]) {
      const plain = await decryptItemPassword(item);
      if (!plain) return;
    }
    setVisibleIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }));
  };

  const handleCopyPassword = async (item) => {
    const plain = await decryptItemPassword(item);
    if (!plain) return;
    navigator.clipboard.writeText(plain);
    showToast("Password disalin ke clipboard!");
  };

  const handleCopyUsername = (username) => {
    navigator.clipboard.writeText(username);
    showToast("Username disalin!");
  };

  const openAddModal = () => {
    setForm({
      id: null,
      platform: "Google",
      accountName: "",
      username: "",
      password: "",
      loginUrl: "",
      category: activeCategory !== "ALL" && activeCategory !== "FAVORITES" ? activeCategory : "Google Services",
      isFavorite: false,
      notes: "",
    });
    setModalOpen(true);
  };

  const openEditModal = async (item) => {
    const plain = await decryptItemPassword(item);
    setForm({
      id: item.id,
      platform: item.platform,
      accountName: item.accountName,
      username: item.username,
      password: plain || "",
      loginUrl: item.loginUrl || "",
      category: item.category || "Other",
      isFavorite: Boolean(item.isFavorite),
      notes: item.notes || "",
    });
    setModalOpen(true);
  };

  const handleSaveAccount = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        id: form.id,
        platform: form.platform,
        accountName: form.accountName,
        username: form.username,
        loginUrl: form.loginUrl,
        category: form.category,
        isFavorite: form.isFavorite,
        notes: form.notes,
      };

      if (form.password) {
        const encrypted = await encryptSecret(form.password, masterPassword);
        payload.ciphertext = encrypted.ciphertext;
        payload.iv = encrypted.iv;
        payload.salt = encrypted.salt;
      }

      const method = form.id ? "PUT" : "POST";
      const res = await fetch("/api/admin/privateroom/vault", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Gagal menyimpan akun");
      }

      showToast(form.id ? "Akun diperbarui" : "Akun terenkripsi & disimpan");
      setModalOpen(false);
      setDecryptedMap({});
      fetchVault();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm("Hapus akun ini dari Secure Vault?")) return;
    try {
      const res = await fetch(`/api/admin/privateroom/vault?id=${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Gagal menghapus akun");
      showToast("Akun dihapus");
      fetchVault();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleToggleFavorite = async (item) => {
    try {
      const res = await fetch("/api/admin/privateroom/vault", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, isFavorite: !item.isFavorite }),
      });
      if (!res.ok) throw new Error("Gagal mengubah favorit");
      fetchVault();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleAddCategory = (e) => {
    e.preventDefault();
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    const next = Array.from(new Set([...customCategories, trimmed]));
    setCustomCategories(next);
    localStorage.setItem(CUSTOM_CATS_KEY, JSON.stringify(next));
    setNewCatName("");
    setCatModalOpen(false);
    showToast(`Kategori "${trimmed}" ditambahkan`);
  };

  const handleExportEncryptedBackup = () => {
    const blob = new Blob(
      [JSON.stringify({ exportedAt: new Date().toISOString(), algorithm: "AES-256-GCM+Argon2id", items }, null, 2)],
      { type: "application/json" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `secure-vault-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Backup terenkripsi berhasil diunduh");
  };

  const filteredItems = useMemo(() => {
    let list = [...items];
    if (activeCategory === "FAVORITES") list = list.filter((i) => i.isFavorite);
    else if (activeCategory !== "ALL") list = list.filter((i) => i.category === activeCategory);

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (i) =>
          i.accountName.toLowerCase().includes(q) ||
          i.username.toLowerCase().includes(q) ||
          i.platform.toLowerCase().includes(q)
      );
    }

    list.sort((a, b) => {
      if (sortBy === "NAME_ASC") return a.accountName.localeCompare(b.accountName);
      if (sortBy === "DATE_ASC") return new Date(a.updatedAt) - new Date(b.updatedAt);
      return new Date(b.updatedAt) - new Date(a.updatedAt);
    });

    return list;
  }, [items, activeCategory, searchQuery, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const pagedItems = filteredItems.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  if (!isUnlocked) {
    return (
      <div className={styles.commandShell}>
        <Toast isVisible={toast.visible} message={toast.message} type={toast.type} onClose={() => setToast({ ...toast, visible: false })} />
        <div className={styles.lockWrapper}>
          <form className={styles.lockCard} onSubmit={handleUnlock}>
            <div className={styles.lockTop}>
              <div className={styles.lockIcon}><Shield size={26} /></div>
              <h1>SECURE CREDENTIAL VAULT</h1>
              <p>
                Masukkan <strong>Master Password</strong> untuk membuka vault. Enkripsi AES-256-GCM &amp; Argon2id berjalan 100% di browser Anda.
              </p>
            </div>
            <div className={styles.formGroup}>
              <label>Master Password</label>
              <input
                type="password"
                value={unlockInput}
                onChange={(e) => setUnlockInput(e.target.value)}
                required
                autoFocus
                placeholder="Masukkan Master Password..."
              />
            </div>
            <button type="submit" className={styles.addBtn} style={{ justifyContent: "center", padding: "0.7rem" }}>
              <Lock size={16} /> Buka Secure Vault
            </button>
            <Link href="/dashboard/privateroom" className={styles.cancelBtn} style={{ textAlign: "center", textDecoration: "none" }}>
              Kembali ke Private Room
            </Link>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.commandShell}>
      <Toast isVisible={toast.visible} message={toast.message} type={toast.type} onClose={() => setToast({ ...toast, visible: false })} />

      {/* 1. VAULT HEADER */}
      <header className={styles.vaultHeader}>
        <div className={styles.headerLeft}>
          <Link href="/dashboard/privateroom" className={styles.backBtn} title="Kembali ke Private Room">
            <ArrowLeft size={17} />
          </Link>
          <div>
            <h1>SECURE VAULT</h1>
            <p className={styles.mono}>Encrypted Credential Management // AES-256-GCM + Argon2id</p>
          </div>
        </div>

        <div className={styles.headerActions}>
          <span className={`${styles.statusPill} ${styles.mono}`}>VAULT UNLOCKED</span>
          <button type="button" className={styles.cmdBtn} onClick={handleExportEncryptedBackup}>
            <Download size={14} /> Backup
          </button>
          <button type="button" className={styles.cmdBtn} onClick={handleLockVault}>
            <Lock size={14} /> Lock
          </button>
          <button type="button" className={styles.addBtn} onClick={openAddModal}>
            <Plus size={16} /> Add New Account
          </button>
        </div>
      </header>

      {/* 2. VAULT STATISTICS */}
      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <span className={`${styles.statLabel} ${styles.mono}`}>Total Accounts</span>
          <span className={styles.statValue}>{items.length}</span>
        </div>
        <div className={styles.statCard}>
          <span className={`${styles.statLabel} ${styles.mono}`}>Categories</span>
          <span className={styles.statValue}>{allCategories.length}</span>
        </div>
        <div className={styles.statCard}>
          <span className={`${styles.statLabel} ${styles.mono}`}>Favorites</span>
          <span className={styles.statValue}>{items.filter((i) => i.isFavorite).length}</span>
        </div>
        <div className={styles.statCard}>
          <span className={`${styles.statLabel} ${styles.mono}`}>Vault Security</span>
          <span className={`${styles.statValue} ${styles.ok} ${styles.mono}`}>AES-256-GCM + ARGON2ID</span>
        </div>
      </div>

      {/* 3. CATEGORY SIDEBAR + 4. ACCOUNT DIRECTORY */}
      <div className={styles.vaultWorkspace}>
        <aside className={styles.categorySidebar}>
          <div className={styles.sidebarHeader}>
            <span className={styles.mono}>Categories</span>
            <button type="button" className={styles.miniBtn} onClick={() => setCatModalOpen(true)} title="Tambah Kategori">
              <Plus size={15} />
            </button>
          </div>

          <button
            type="button"
            className={`${styles.catItem} ${activeCategory === "ALL" ? styles.active : ""}`}
            onClick={() => { setActiveCategory("ALL"); setPage(1); }}
          >
            <span>All Accounts</span>
            <span className={styles.catCount}>{items.length}</span>
          </button>
          <button
            type="button"
            className={`${styles.catItem} ${activeCategory === "FAVORITES" ? styles.active : ""}`}
            onClick={() => { setActiveCategory("FAVORITES"); setPage(1); }}
          >
            <span>Favorites</span>
            <span className={styles.catCount}>{items.filter((i) => i.isFavorite).length}</span>
          </button>

          {allCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`${styles.catItem} ${activeCategory === cat ? styles.active : ""}`}
              onClick={() => { setActiveCategory(cat); setPage(1); }}
            >
              <span>{cat}</span>
              <span className={styles.catCount}>{items.filter((i) => i.category === cat).length}</span>
            </button>
          ))}
        </aside>

        <div className={styles.directoryMain}>
          <div className={styles.toolbar}>
            <div className={styles.searchBox}>
              <Search size={15} color="#94A3B8" />
              <input
                type="text"
                placeholder="Cari platform, nama akun, atau username..."
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
              />
            </div>

            <select className={styles.selectInput} value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
              <option value="DATE_DESC">Terbaru</option>
              <option value="DATE_ASC">Terlama</option>
              <option value="NAME_ASC">Nama A-Z</option>
            </select>
          </div>

          {loading ? (
            <div className={styles.emptyState}>Memuat kredensial terenkripsi...</div>
          ) : pagedItems.length === 0 ? (
            <div className={styles.emptyState}>Belum ada akun di kategori ini. Klik <strong>Add New Account</strong>.</div>
          ) : (
            <div className={styles.accountList}>
              {pagedItems.map((item) => {
                const isShown = Boolean(visibleIds[item.id]);
                return (
                  <div key={item.id} className={styles.accountCard}>
                    <div className={styles.platformCol}>
                      <div className={styles.logoBox}>
                        <PlatformLogo platform={item.platform} size={22} />
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <p className={styles.accountName}>{item.accountName}</p>
                        <p className={styles.platformSub}>{item.platform} • {item.category}</p>
                      </div>
                    </div>

                    <div className={styles.credCol}>
                      <span className={`${styles.credText} ${styles.mono}`}>{item.username}</span>
                      <button type="button" className={styles.miniBtn} onClick={() => handleCopyUsername(item.username)} title="Copy Username">
                        <Copy size={14} />
                      </button>
                    </div>

                    <div className={styles.credCol}>
                      <span className={`${styles.credText} ${styles.mono}`}>
                        {isShown ? (decryptedMap[item.id] || "••••••••") : "••••••••••••"}
                      </span>
                      <div style={{ display: "flex", gap: "0.25rem" }}>
                        <button type="button" className={styles.miniBtn} onClick={() => toggleShowPassword(item)} title={isShown ? "Hide" : "Show"}>
                          {isShown ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                        <button type="button" className={styles.miniBtn} onClick={() => handleCopyPassword(item)} title="Copy Password">
                          <Copy size={14} />
                        </button>
                      </div>
                    </div>

                    <div className={styles.actionsCol}>
                      <button
                        type="button"
                        className={`${styles.iconActionBtn} ${item.isFavorite ? styles.favActive : ""}`}
                        onClick={() => handleToggleFavorite(item)}
                        title="Favorite"
                      >
                        <Star size={14} />
                      </button>
                      <button type="button" className={styles.iconActionBtn} onClick={() => openEditModal(item)} title="Edit">
                        <Pencil size={14} />
                      </button>
                      <button type="button" className={`${styles.iconActionBtn} ${styles.delete}`} onClick={() => handleDelete(item.id)} title="Delete">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {totalPages > 1 && (
            <div className={styles.pagination}>
              <span>Halaman {page} dari {totalPages}</span>
              <div style={{ display: "flex", gap: "0.4rem" }}>
                <button type="button" className={styles.cmdBtn} disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Prev</button>
                <button type="button" className={styles.cmdBtn} disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 6. ADD / EDIT ACCOUNT MODAL */}
      {modalOpen && (
        <div className={styles.modalOverlay} onClick={() => setModalOpen(false)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>{form.id ? "Edit Akun" : "Add New Account"}</h3>
              <button type="button" className={styles.miniBtn} onClick={() => setModalOpen(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleSaveAccount}>
              <div className={styles.modalBody}>
                <div className={styles.formGroup}>
                  <label>Platform</label>
                  <select value={form.platform} onChange={(e) => setForm({ ...form, platform: e.target.value })}>
                    {PLATFORMS.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
                <div className={styles.formGroup}>
                  <label>Account Name</label>
                  <input type="text" value={form.accountName} onChange={(e) => setForm({ ...form, accountName: e.target.value })} required placeholder="Misal: Google Workspace Utama" />
                </div>
                <div className={styles.formGroup}>
                  <label>Username / Email</label>
                  <input type="text" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required placeholder="email@domain.com" />
                </div>
                <div className={styles.formGroup}>
                  <label>Password</label>
                  <div className={styles.passwordRow}>
                    <input type="text" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required={!form.id} placeholder="Ketik atau generate..." />
                    <button type="button" className={styles.cmdBtn} onClick={() => setForm({ ...form, password: generateStrongPassword(16) })} title="Generate Password">
                      <Sparkles size={14} /> Generate
                    </button>
                  </div>
                </div>
                <div className={styles.formGroup}>
                  <label>Login URL (Opsional)</label>
                  <input type="text" value={form.loginUrl} onChange={(e) => setForm({ ...form, loginUrl: e.target.value })} placeholder="https://..." />
                </div>
                <div className={styles.formGroup}>
                  <label>Category</label>
                  <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                    {allCategories.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.84rem", cursor: "pointer" }}>
                  <input type="checkbox" checked={form.isFavorite} onChange={(e) => setForm({ ...form, isFavorite: e.target.checked })} />
                  Tandai sebagai Favorite
                </label>
                <div className={styles.formGroup}>
                  <label>Additional Notes (Opsional)</label>
                  <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Catatan pemulihan atau 2FA..." />
                </div>
              </div>
              <div className={styles.modalFooter}>
                <button type="button" className={styles.cancelBtn} onClick={() => setModalOpen(false)}>Batal</button>
                <button type="submit" className={styles.addBtn} disabled={submitting}>
                  {submitting ? "Mengenkripsi..." : "Simpan ke Vault"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD CATEGORY MODAL */}
      {catModalOpen && (
        <div className={styles.modalOverlay} onClick={() => setCatModalOpen(false)}>
          <div className={styles.modal} style={{ maxWidth: 380 }} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>Tambah Kategori Baru</h3>
              <button type="button" className={styles.miniBtn} onClick={() => setCatModalOpen(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleAddCategory}>
              <div className={styles.modalBody}>
                <div className={styles.formGroup}>
                  <label>Nama Kategori</label>
                  <input type="text" value={newCatName} onChange={(e) => setNewCatName(e.target.value)} required placeholder="Misal: Server & VPS" />
                </div>
              </div>
              <div className={styles.modalFooter}>
                <button type="button" className={styles.cancelBtn} onClick={() => setCatModalOpen(false)}>Batal</button>
                <button type="submit" className={styles.addBtn}>Tambah</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
