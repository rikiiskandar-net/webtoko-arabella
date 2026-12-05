"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { ArrowLeft, RefreshCw, Download, Search, Eye, X, Trash2 } from "lucide-react";
import Toast from "@/components/Toast";
import styles from "./Logs.module.css";

export default function AdminAccessLogsPage() {
  const [logs, setLogs] = useState([]);
  const [stats, setStats] = useState({ totalLogin: 0, todayLogin: 0, failedLogin: 0, lastLogin: null, uniqueIps: 0 });
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);\n  const [canManageLogs, setCanManageLogs] = useState(false);\n  const [deleting, setDeleting] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [adminFilter, setAdminFilter] = useState("ALL");
  const [dateFilter, setDateFilter] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [selectedLog, setSelectedLog] = useState(null);
  const [toast, setToast] = useState({ visible: false, message: "", type: "success" });

  const showToast = (message, type = "success") => {
    setToast({ visible: true, message, type });
    setTimeout(() => setToast({ visible: false, message: "", type: "success" }), 3000);
  };

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("page", String(page));
      if (searchQuery.trim()) params.set("search", searchQuery.trim());
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (adminFilter !== "ALL") params.set("admin", adminFilter);
      if (dateFilter) params.set("date", dateFilter);

      const res = await fetch(`/api/admin/privateroom/logs?${params.toString()}`);
      if (!res.ok) throw new Error("Gagal memuat log aktivitas");
      const data = await res.json();
      setCanManageLogs(Boolean(data.canManageLogs));\n      setLogs(data.logs || []);
      setStats(data.stats || {});
      setAdmins(data.admins || []);
      setTotalPages(data.totalPages || 1);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  }, [page, searchQuery, statusFilter, adminFilter, dateFilter]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const handleDeleteLog = async (log) => {\n    if (!window.confirm(`Hapus log aktivitas ${log.adminName} pada ${new Date(log.createdAt).toLocaleString("id-ID")}? Tindakan ini tidak dapat dibatalkan.`)) return;\n    setDeleting(true);\n    try {\n      const res = await fetch("/api/admin/privateroom/logs", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "delete-one", id: log.id }) });\n      const data = await res.json();\n      if (!res.ok) throw new Error(data.error || "Gagal menghapus log");\n      showToast("Log berhasil dihapus");\n      if (logs.length === 1 && page > 1) setPage((value) => value - 1);\n      else fetchLogs();\n    } catch (error) { showToast(error.message, "error"); }\n    finally { setDeleting(false); }\n  };\n\n  const handleCleanupOldLogs = async () => {\n    if (!window.confirm("Hapus permanen semua log yang lebih lama dari 90 hari? Log 90 hari terakhir akan tetap disimpan. Tindakan ini tidak dapat dibatalkan.")) return;\n    setDeleting(true);\n    try {\n      const res = await fetch("/api/admin/privateroom/logs", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "delete-older-than", days: 90 }) });\n      const data = await res.json();\n      if (!res.ok) throw new Error(data.error || "Gagal membersihkan log");\n      showToast(`${data.deletedCount || 0} log lama berhasil dihapus`);\n      setPage(1);\n      fetchLogs();\n    } catch (error) { showToast(error.message, "error"); }\n    finally { setDeleting(false); }\n  };\n\n  const handleExportCsv = () => {
    const headers = ["NO", "ADMIN", "USERNAME", "DATE", "TIME", "IP ADDRESS", "DEVICE", "OS", "BROWSER", "STATUS"];
    const rows = logs.map((l, idx) => {
      const d = new Date(l.createdAt);
      const dateStr = d.toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta" });
      const timeStr = d.toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour12: false });
      return [idx + 1, l.adminName, l.username, dateStr, timeStr, l.ipAddress, l.deviceType, l.os, l.browser, l.status]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",");
    });
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `privateroom-access-log-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("CSV berhasil diekspor");
  };

  return (
    <div className={styles.commandShell}>
      <Toast isVisible={toast.visible} message={toast.message} type={toast.type} onClose={() => setToast({ ...toast, visible: false })} />

      <header className={styles.topBar}>
        <div className={styles.titleGroup}>
          <Link href="/dashboard/privateroom" className={styles.backBtn} title="Kembali ke Private Room">
            <ArrowLeft size={17} />
          </Link>
          <div>
            <h1>LOG AKTIVITAS — ADMIN ACCESS LOG</h1>
            <p className={styles.mono}>MOD-05 // APPEND-ONLY AUTHENTICATION AUDIT TRAIL (WIB)</p>
          </div>
        </div>

        <div className={styles.headerActions}>
          <button type="button" className={styles.cmdBtn} onClick={fetchLogs}>
            <RefreshCw size={14} /> Refresh
          </button>
          {canManageLogs && <button type="button" className={`${styles.cmdBtn} ${styles.dangerBtn}`} onClick={handleCleanupOldLogs} disabled={deleting}>\n            <Trash2 size={14} /> {deleting ? "Menghapus..." : "Bersihkan log >90 hari"}\n          </button>}\n          <button type="button" className={styles.cmdBtn} onClick={handleExportCsv}>
            <Download size={14} /> Export CSV
          </button>
        </div>
      </header>

      {/* B. ACTIVITY DASHBOARD */}
      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <span className={`${styles.statLabel} ${styles.mono}`}>Total Login</span>
          <span className={styles.statValue}>{stats.totalLogin}</span>
        </div>
        <div className={styles.statCard}>
          <span className={`${styles.statLabel} ${styles.mono}`}>Login Hari Ini</span>
          <span className={styles.statValue}>{stats.todayLogin}</span>
        </div>
        <div className={styles.statCard}>
          <span className={`${styles.statLabel} ${styles.mono}`}>Failed Login</span>
          <span className={`${styles.statValue} ${styles.danger}`}>{stats.failedLogin}</span>
        </div>
        <div className={styles.statCard}>
          <span className={`${styles.statLabel} ${styles.mono}`}>Unique IP Address</span>
          <span className={styles.statValue}>{stats.uniqueIps}</span>
        </div>
        <div className={styles.statCard}>
          <span className={`${styles.statLabel} ${styles.mono}`}>Last Login</span>
          <span className={`${styles.statValue} ${styles.small} ${styles.mono}`}>
            {stats.lastLogin
              ? new Date(stats.lastLogin).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })
              : "—"}
          </span>
        </div>
      </div>

      {/* C. TOOLBAR & ACTIVITY TABLE */}
      <div className={styles.toolbar}>
        <div className={styles.searchBox}>
          <Search size={15} color="#94A3B8" />
          <input
            type="text"
            placeholder="Cari admin, IP, atau browser..."
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
          />
        </div>

        <div className={styles.filterGroup}>
          <input
            type="date"
            className={styles.selectInput}
            value={dateFilter}
            onChange={(e) => { setDateFilter(e.target.value); setPage(1); }}
          />
          <select className={styles.selectInput} value={adminFilter} onChange={(e) => { setAdminFilter(e.target.value); setPage(1); }}>
            <option value="ALL">Semua Admin</option>
            {admins.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
          <select className={styles.selectInput} value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
            <option value="ALL">Semua Status</option>
            <option value="SUCCESS">SUCCESS</option>
            <option value="FAILED">FAILED</option>
            <option value="LOGOUT">LOGOUT</option>
          </select>
        </div>
      </div>

      <div className={styles.tableCard}>
        <div className={styles.tableScroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>NO.</th>
                <th>ADMIN</th>
                <th>DATE</th>
                <th>TIME</th>
                <th>IP ADDRESS</th>
                <th>DEVICE</th>
                <th>BROWSER</th>
                <th>STATUS</th>
                <th>ACTION</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={9} className={styles.emptyState}>Memuat log aktivitas...</td></tr>
              ) : logs.length === 0 ? (
                <tr><td colSpan={9} className={styles.emptyState}>Belum ada catatan aktivitas.</td></tr>
              ) : (
                logs.map((log, idx) => {
                  const dt = new Date(log.createdAt);
                  const dateStr = dt.toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "short", year: "numeric" });
                  const timeStr = dt.toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour12: false });
                  return (
                    <tr key={log.id}>
                      <td className={styles.mono}>{(page - 1) * 15 + idx + 1}</td>
                      <td><strong>{log.adminName}</strong></td>
                      <td className={styles.mono}>{dateStr}</td>
                      <td className={styles.mono}>{timeStr}</td>
                      <td className={styles.mono}>{log.ipAddress}</td>
                      <td>{log.deviceType} ({log.os})</td>
                      <td>{log.browser}</td>
                      <td><span className={`${styles.statusBadge} ${styles[log.status] || ""} ${styles.mono}`}>{log.status}</span></td>
                      <td>
                        <button type="button" className={styles.detailBtn} onClick={() => setSelectedLog(log)}>
                          <Eye size={13} /> Detail
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className={styles.pagination}>
          <span>Halaman {page} dari {totalPages}</span>
          <div style={{ display: "flex", gap: "0.4rem" }}>
            <button type="button" className={styles.cmdBtn} disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Prev</button>
            <button type="button" className={styles.cmdBtn} disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</button>
          </div>
        </div>
      </div>

      {/* D. ACTIVITY DETAIL MODAL */}
      {selectedLog && (
        <div className={styles.modalOverlay} onClick={() => setSelectedLog(null)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>Detail Aktivitas Administrator</h3>
              <button type="button" className={styles.cmdBtn} onClick={() => setSelectedLog(null)}><X size={15} /></button>
            </div>
            <div className={styles.modalBody}>
              <div className={styles.detailItem}><span className={styles.detailLabel}>Admin</span><span className={styles.detailValue}>{selectedLog.adminName}</span></div>
              <div className={styles.detailItem}><span className={styles.detailLabel}>Username</span><span className={styles.detailValue}>{selectedLog.username}</span></div>
              <div className={styles.detailItem}><span className={styles.detailLabel}>Status</span><span className={styles.detailValue}>{selectedLog.status}</span></div>
              <div className={styles.detailItem}><span className={styles.detailLabel}>IP Address</span><span className={`${styles.detailValue} ${styles.mono}`}>{selectedLog.ipAddress}</span></div>
              <div className={styles.detailItem}><span className={styles.detailLabel}>Browser</span><span className={styles.detailValue}>{selectedLog.browser}</span></div>
              <div className={styles.detailItem}><span className={styles.detailLabel}>OS / Device</span><span className={styles.detailValue}>{selectedLog.os} / {selectedLog.deviceType}</span></div>
              <div className={styles.detailItem}><span className={styles.detailLabel}>Session Audit ID</span><span className={`${styles.detailValue} ${styles.mono}`}>{selectedLog.sessionId || "—"}</span></div>
              <div className={styles.detailItem}><span className={styles.detailLabel}>Waktu (WIB)</span><span className={`${styles.detailValue} ${styles.mono}`}>{new Date(selectedLog.createdAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}</span></div>
              <div className={styles.detailItem} style={{ gridColumn: "1 / -1" }}><span className={styles.detailLabel}>User Agent</span><span className={`${styles.detailValue} ${styles.mono}`}>{selectedLog.userAgent}</span></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
