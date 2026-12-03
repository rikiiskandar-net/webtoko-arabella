"use client";

import Link from "next/link";
import { ArrowLeft, Wrench } from "lucide-react";
import styles from "./Tools.module.css";

export default function PrivateToolsPage() {
  return (
    <div className={styles.commandShell}>
      <div className={styles.topBar}>
        <div className={styles.titleGroup}>
          <Link href="/dashboard/privateroom" className={styles.backBtn} title="Kembali ke Private Room">
            <ArrowLeft size={18} />
          </Link>
          <div>
            <h1>Tactical Tools Hub</h1>
            <p className={styles.mono}>MOD-02 // PUSAT UTILITAS &amp; TOOLS PRIVAT</p>
          </div>
        </div>
      </div>

      <div className={styles.emptyCard}>
        <div className={styles.iconBox}>
          <Wrench size={26} />
        </div>
        <h2>Siap Diisi Berbagai Tools</h2>
        <p>
          Halaman ini adalah wadah khusus untuk tools internal dan utilitas admin.
          Nanti lo tinggal sebutin tools apa saja yang mau ditambahkan ke sini.
        </p>
      </div>
    </div>
  );
}
