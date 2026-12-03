"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, KeyRound, Copy, Check, Sparkles, ShieldCheck } from "lucide-react";
import Toast from "@/components/Toast";
import styles from "./Tools.module.css";

const LOWER = "abcdefghijklmnopqrstuvwxyz";
const UPPER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const NUMBERS = "0123456789";
const SYMBOLS = "!@#$%^&*_-+=?";

function randomIndex(max) {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return arr[0] % max;
}

function evaluateStrength(pwd) {
  let score = 0;
  if (pwd.length >= 8) score += 1;
  if (pwd.length >= 12) score += 1;
  if (pwd.length >= 16) score += 1;
  if (/[a-z]/.test(pwd)) score += 1;
  if (/[A-Z]/.test(pwd)) score += 1;
  if (/[0-9]/.test(pwd)) score += 1;
  if (/[^A-Za-z0-9]/.test(pwd)) score += 1;

  if (score <= 3) {
    return { label: "Lemah", color: "#EF4444", percent: 33 };
  }
  if (score <= 5) {
    return { label: "Sedang", color: "#F59E0B", percent: 66 };
  }
  return { label: "Kuat", color: "#10B981", percent: 100 };
}

function buildPassword({ baseWord, length, useUpper, useNumbers, useSymbols }) {
  let pool = LOWER;
  if (useUpper) pool += UPPER;
  if (useNumbers) pool += NUMBERS;
  if (useSymbols) pool += SYMBOLS;

  const cleanBase = baseWord.trim().replace(/\s+/g, "");
  if (cleanBase.length > 0) {
    let seed = cleanBase;
    if (useUpper) {
      seed = seed
        .split("")
        .map((ch, idx) => (idx === 0 || randomIndex(3) === 0 ? ch.toUpperCase() : ch))
        .join("");
    }

    if (seed.length >= length) {
      return seed.slice(0, length);
    }

    const remaining = length - seed.length;
    let extra = "";
    if (useSymbols && remaining > 0) extra += SYMBOLS[randomIndex(SYMBOLS.length)];
    if (useNumbers && remaining - extra.length > 0) extra += NUMBERS[randomIndex(NUMBERS.length)];

    while (extra.length < remaining) {
      extra += pool[randomIndex(pool.length)];
    }

    const splitAt = randomIndex(extra.length + 1);
    return extra.slice(0, splitAt) + seed + extra.slice(splitAt);
  }

  const chars = [];
  if (useUpper) chars.push(UPPER[randomIndex(UPPER.length)]);
  if (useNumbers) chars.push(NUMBERS[randomIndex(NUMBERS.length)]);
  if (useSymbols) chars.push(SYMBOLS[randomIndex(SYMBOLS.length)]);
  chars.push(LOWER[randomIndex(LOWER.length)]);

  while (chars.length < length) {
    chars.push(pool[randomIndex(pool.length)]);
  }

  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.slice(0, length).join("");
}

export default function PrivateToolsPage() {
  const [baseWord, setBaseWord] = useState("");
  const [length, setLength] = useState(14);
  const [useUpper, setUseUpper] = useState(true);
  const [useNumbers, setUseNumbers] = useState(true);
  const [useSymbols, setUseSymbols] = useState(true);
  const [count, setCount] = useState(5);
  const [results, setResults] = useState([]);
  const [copiedIdx, setCopiedIdx] = useState(null);
  const [toast, setToast] = useState({ visible: false, message: "", type: "success" });

  const showToast = (message, type = "success") => {
    setToast({ visible: true, message, type });
    setTimeout(() => setToast({ visible: false, message: "", type: "success" }), 2500);
  };

  const handleGenerate = (e) => {
    e.preventDefault();
    const safeCount = Math.min(20, Math.max(1, Number(count) || 1));
    const safeLength = Math.min(64, Math.max(6, Number(length) || 12));

    const generated = Array.from({ length: safeCount }, () => {
      const pwd = buildPassword({
        baseWord,
        length: safeLength,
        useUpper,
        useNumbers,
        useSymbols,
      });
      return {
        value: pwd,
        strength: evaluateStrength(pwd),
      };
    });

    setResults(generated);
    setCopiedIdx(null);
  };

  const handleCopy = (text, idx) => {
    navigator.clipboard.writeText(text);
    setCopiedIdx(idx);
    showToast("Password disalin ke clipboard!");
    setTimeout(() => setCopiedIdx(null), 1500);
  };

  const handleCopyAll = () => {
    if (results.length === 0) return;
    navigator.clipboard.writeText(results.map((r) => r.value).join("\n"));
    showToast(`${results.length} password disalin!`);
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
            <h1>Tactical Tools Hub — Password Generator</h1>
            <p className={styles.mono}>MOD-02 // GENERATOR SANDI &amp; INDIKATOR KEKUATAN</p>
          </div>
        </div>
      </div>

      {/* 2-Column Layout: Left = Options, Right = Results */}
      <div className={styles.splitGrid}>
        <form className={styles.panel} onSubmit={handleGenerate}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>
              <KeyRound size={18} color="#F59E0B" />
              Konfigurasi Password
            </h2>
          </div>

          <div className={styles.formGroup}>
            <label>Kata Dasar (Opsional, misal: Indonesia)</label>
            <input
              type="text"
              className={styles.textInput}
              value={baseWord}
              onChange={(e) => setBaseWord(e.target.value)}
              placeholder="Kosongkan untuk full acak..."
            />
          </div>

          <div className={styles.formGroup}>
            <label>
              <span>Panjang Keseluruhan Password</span>
              <span className={`${styles.valueBadge} ${styles.mono}`}>{length} karakter</span>
            </label>
            <input
              type="range"
              min={6}
              max={64}
              value={length}
              onChange={(e) => setLength(Number(e.target.value))}
              className={styles.rangeInput}
            />
          </div>

          <div className={styles.formGroup}>
            <label>Opsi Karakter Tambahan</label>
            <div className={styles.checkboxGrid}>
              <label className={styles.checkCard}>
                <input
                  type="checkbox"
                  checked={useUpper}
                  onChange={(e) => setUseUpper(e.target.checked)}
                />
                <span>Huruf Kapital (A-Z)</span>
              </label>
              <label className={styles.checkCard}>
                <input
                  type="checkbox"
                  checked={useNumbers}
                  onChange={(e) => setUseNumbers(e.target.checked)}
                />
                <span>Angka (0-9)</span>
              </label>
              <label className={styles.checkCard}>
                <input
                  type="checkbox"
                  checked={useSymbols}
                  onChange={(e) => setUseSymbols(e.target.checked)}
                />
                <span>Karakter / Simbol (!@#)</span>
              </label>
            </div>
          </div>

          <div className={styles.formGroup}>
            <label>
              <span>Jumlah Password yang Dibuat</span>
              <span className={`${styles.valueBadge} ${styles.mono}`}>{count} password</span>
            </label>
            <input
              type="number"
              min={1}
              max={20}
              value={count}
              onChange={(e) => setCount(e.target.value)}
              className={styles.textInput}
            />
          </div>

          <button type="submit" className={styles.generateBtn}>
            <Sparkles size={17} />
            Generate Password
          </button>
        </form>

        <div className={styles.panel}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>
              <ShieldCheck size={18} color="#10B981" />
              Hasil Generate ({results.length})
            </h2>
            {results.length > 1 && (
              <button type="button" className={styles.copyAllBtn} onClick={handleCopyAll}>
                <Copy size={13} /> Copy Semua
              </button>
            )}
          </div>

          {results.length === 0 ? (
            <div className={styles.emptyResult}>
              Pilih opsi di sebelah kiri lalu klik <strong>Generate Password</strong> untuk melihat
              hasilnya di sini.
            </div>
          ) : (
            <div className={styles.resultsList}>
              {results.map((item, idx) => (
                <div key={idx} className={styles.resultItem}>
                  <div className={styles.resultTop}>
                    <p className={`${styles.passwordText} ${styles.mono}`}>{item.value}</p>
                    <button
                      type="button"
                      className={styles.copyBtn}
                      onClick={() => handleCopy(item.value, idx)}
                    >
                      {copiedIdx === idx ? <Check size={13} color="#10B981" /> : <Copy size={13} />}
                      {copiedIdx === idx ? "Disalin" : "Copy"}
                    </button>
                  </div>
                  <div className={styles.strengthRow}>
                    <div className={styles.strengthTrack}>
                      <div
                        className={styles.strengthFill}
                        style={{
                          width: `${item.strength.percent}%`,
                          backgroundColor: item.strength.color,
                        }}
                      />
                    </div>
                    <span
                      className={`${styles.strengthLabel} ${styles.mono}`}
                      style={{ color: item.strength.color }}
                    >
                      {item.strength.label}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
