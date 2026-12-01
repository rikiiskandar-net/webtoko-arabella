"use client";

import Link from "next/link";
import { Lock, Shield, ArrowLeft } from "lucide-react";
import { useSession } from "@/lib/SessionContext";
import styles from "./PrivateRoom.module.css";

export default function PrivateRoomPage() {
  const session = useSession();

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleGroup}>
          <div className={styles.iconBadge}>
            <Lock size={22} />
          </div>
          <div>
            <h1>Private Room</h1>
            <p>Ruang khusus admin untuk fitur dan catatan privat.</p>
          </div>
        </div>
      </div>

      <div className={styles.card}>
        <h2 className={styles.cardTitle}>
          <Shield size={18} />
          Akses Terautentikasi
        </h2>
        <p className={styles.cardDesc}>
          Halaman ini dapat diakses dari menu profil pojok kanan atas dan dilindungi oleh sesi admin dashboard.
        </p>

        <div className={styles.infoGrid}>
          <div className={styles.infoBox}>
            <span className={styles.infoLabel}>Admin Aktif</span>
            <span className={styles.infoValue}>{session?.name || "Admin"}</span>
          </div>
          <div className={styles.infoBox}>
            <span className={styles.infoLabel}>Peran</span>
            <span className={styles.infoValue}>
              {session?.role === "superadmin" ? "Superadmin" : "Admin"}
            </span>
          </div>
        </div>

        <div className={styles.actions}>
          <Link href="/dashboard/accounts" className={styles.primaryBtn}>
            <Shield size={16} />
            Buka Pengelola Akun
          </Link>
          <Link href="/dashboard" className={styles.secondaryBtn}>
            <ArrowLeft size={16} />
            Kembali ke Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
