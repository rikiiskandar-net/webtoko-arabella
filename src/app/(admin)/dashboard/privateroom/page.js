"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Lock,
  Unlock,
  KeyRound,
  FileText,
  ArrowRight,
  Delete,
  Check,
  ShieldCheck,
  X,
} from "lucide-react";
import { useSession } from "@/lib/SessionContext";
import styles from "./PrivateRoom.module.css";

const PIN_HASH_KEY = "arabella_privateroom_pin_hash";
const UNLOCK_SESSION_KEY = "arabella_privateroom_unlocked";
const MIN_PIN_LEN = 4;
const MAX_PIN_LEN = 6;

async function hashPin(pin) {
  const encoded = new TextEncoder().encode(pin);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export default function PrivateRoomPage() {
  const session = useSession();

  const [ready, setReady] = useState(false);
  const [hasPin, setHasPin] = useState(false);
  const [unlocked, setUnlocked] = useState(false);

  // PIN input state
  const [pinInput, setPinInput] = useState("");
  const [setupStep, setSetupStep] = useState("create"); // "create" | "confirm"
  const [firstPin, setFirstPin] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [shake, setShake] = useState(false);

  // Modals inside Private Room
  const [notesPreviewOpen, setNotesPreviewOpen] = useState(false);
  const [changePinOpen, setChangePinOpen] = useState(false);
  const [oldPin, setOldPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmNewPin, setConfirmNewPin] = useState("");
  const [pinModalError, setPinModalError] = useState("");

  useEffect(() => {
    const savedHash = localStorage.getItem(PIN_HASH_KEY);
    const isSessionUnlocked = sessionStorage.getItem(UNLOCK_SESSION_KEY) === "1";
    setHasPin(Boolean(savedHash));
    setUnlocked(Boolean(savedHash && isSessionUnlocked));
    setReady(true);
  }, []);

  const triggerError = useCallback((msg) => {
    setErrorMsg(msg);
    setShake(true);
    setTimeout(() => setShake(false), 450);
  }, []);

  const handleDigit = useCallback(
    (digit) => {
      setErrorMsg("");
      setPinInput((prev) => (prev.length < MAX_PIN_LEN ? prev + digit : prev));
    },
    []
  );

  const handleBackspace = useCallback(() => {
    setErrorMsg("");
    setPinInput((prev) => prev.slice(0, -1));
  }, []);

  const handleSubmitPin = useCallback(async () => {
    if (pinInput.length < MIN_PIN_LEN) {
      triggerError(`Minimal ${MIN_PIN_LEN} digit PIN`);
      return;
    }

    if (!hasPin) {
      if (setupStep === "create") {
        setFirstPin(pinInput);
        setPinInput("");
        setSetupStep("confirm");
        return;
      }

      if (pinInput !== firstPin) {
        triggerError("Konfirmasi PIN tidak cocok, ulangi");
        setPinInput("");
        setFirstPin("");
        setSetupStep("create");
        return;
      }

      const hashed = await hashPin(pinInput);
      localStorage.setItem(PIN_HASH_KEY, hashed);
      sessionStorage.setItem(UNLOCK_SESSION_KEY, "1");
      setHasPin(true);
      setUnlocked(true);
      setPinInput("");
      return;
    }

    const savedHash = localStorage.getItem(PIN_HASH_KEY);
    const enteredHash = await hashPin(pinInput);
    if (enteredHash === savedHash) {
      sessionStorage.setItem(UNLOCK_SESSION_KEY, "1");
      setUnlocked(true);
      setPinInput("");
      setErrorMsg("");
    } else {
      triggerError("PIN salah, coba lagi");
      setPinInput("");
    }
  }, [pinInput, hasPin, setupStep, firstPin, triggerError]);

  // Keyboard support on Lock Screen
  useEffect(() => {
    if (!ready || unlocked) return;
    const onKeyDown = (e) => {
      if (e.key >= "0" && e.key <= "9") {
        handleDigit(e.key);
      } else if (e.key === "Backspace") {
        handleBackspace();
      } else if (e.key === "Enter" && pinInput.length >= MIN_PIN_LEN) {
        handleSubmitPin();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [ready, unlocked, pinInput, handleDigit, handleBackspace, handleSubmitPin]);

  const handleLockNow = () => {
    sessionStorage.removeItem(UNLOCK_SESSION_KEY);
    setUnlocked(false);
    setPinInput("");
    setErrorMsg("");
  };

  const handleChangePinSubmit = async (e) => {
    e.preventDefault();
    setPinModalError("");

    const savedHash = localStorage.getItem(PIN_HASH_KEY);
    const oldHash = await hashPin(oldPin);
    if (oldHash !== savedHash) {
      setPinModalError("PIN lama tidak sesuai.");
      return;
    }
    if (!/^\d{4,6}$/.test(newPin)) {
      setPinModalError("PIN baru harus 4–6 digit angka.");
      return;
    }
    if (newPin !== confirmNewPin) {
      setPinModalError("Konfirmasi PIN baru tidak cocok.");
      return;
    }

    const nextHash = await hashPin(newPin);
    localStorage.setItem(PIN_HASH_KEY, nextHash);
    setChangePinOpen(false);
    setOldPin("");
    setNewPin("");
    setConfirmNewPin("");
  };

  if (!ready) return null;

  if (!unlocked) {
    const title = !hasPin
      ? setupStep === "create"
        ? "Buat PIN Private Room"
        : "Konfirmasi PIN Baru"
      : "Private Room Terkunci";

    const subtitle = !hasPin
      ? setupStep === "create"
        ? "Atur 4–6 digit PIN untuk mengamankan ruang privat Anda."
        : "Masukkan kembali PIN yang baru Anda buat."
      : "Masukkan PIN 4–6 digit untuk membuka akses.";

    return (
      <div className={styles.container}>
        <div className={styles.lockWrapper}>
          <div className={`${styles.lockCard} ${shake ? styles.shake : ""}`}>
            <div className={styles.lockIconRing}>
              <Lock size={28} />
            </div>

            <div>
              <h1 className={styles.lockTitle}>{title}</h1>
              <p className={styles.lockSubtitle}>{subtitle}</p>
            </div>

            <div className={styles.pinDotsRow} aria-label="PIN progress">
              {Array.from({ length: MAX_PIN_LEN }).map((_, idx) => {
                const isFilled = idx < pinInput.length;
                return (
                  <span
                    key={idx}
                    className={`${styles.pinDot} ${isFilled ? styles.filled : ""} ${
                      errorMsg ? styles.error : ""
                    }`}
                  />
                );
              })}
            </div>

            {errorMsg && <p className={styles.errorText}>{errorMsg}</p>}

            <div className={styles.numpad}>
              {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((num) => (
                <button
                  key={num}
                  type="button"
                  className={styles.numBtn}
                  onClick={() => handleDigit(num)}
                >
                  {num}
                </button>
              ))}
              <button
                type="button"
                className={`${styles.numBtn} ${styles.utility}`}
                onClick={handleBackspace}
                title="Hapus"
              >
                <Delete size={20} />
              </button>
              <button
                type="button"
                className={styles.numBtn}
                onClick={() => handleDigit("0")}
              >
                0
              </button>
              <button
                type="button"
                className={`${styles.numBtn} ${styles.submit}`}
                onClick={handleSubmitPin}
                disabled={pinInput.length < MIN_PIN_LEN}
                title="Masuk"
              >
                <Check size={20} />
              </button>
            </div>

            <p className={styles.pinHint}>
              Bisa ketik angka langsung lewat keyboard lalu tekan Enter.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleGroup}>
          <div className={styles.iconBadge}>
            <Unlock size={22} />
          </div>
          <div>
            <h1>Private Room</h1>
            <p>
              Halo, <strong>{session?.name || "Admin"}</strong> — pilih modul privat yang ingin diakses.
            </p>
          </div>
        </div>

        <div className={styles.headerActions}>
          <span className={styles.statusPill}>
            <span className={styles.statusDot} />
            Terbuka
          </span>
          <button
            type="button"
            className={styles.headerBtn}
            onClick={() => {
              setPinModalError("");
              setChangePinOpen(true);
            }}
          >
            <ShieldCheck size={16} />
            Ubah PIN
          </button>
          <button
            type="button"
            className={`${styles.headerBtn} ${styles.lockAction}`}
            onClick={handleLockNow}
          >
            <Lock size={16} />
            Kunci
          </button>
        </div>
      </div>

      {/* Modern Icon Launcher Grid */}
      <div className={styles.launcherGrid}>
        <button
          type="button"
          className={styles.launcherCard}
          onClick={() => setNotesPreviewOpen(true)}
        >
          <div className={styles.launcherTop}>
            <div className={`${styles.launcherIconBox} ${styles.notes}`}>
              <FileText size={28} />
            </div>
            <span className={styles.launcherBadge}>Segera</span>
          </div>
          <div className={styles.launcherBody}>
            <h2>Notes</h2>
            <p>
              Catatan pribadi, memo internal, dan daftar ide penting khusus owner/admin.
            </p>
          </div>
          <div className={styles.launcherFooter}>
            <span>Buka Notes</span>
            <ArrowRight size={16} className={styles.launcherArrow} />
          </div>
        </button>

        <Link href="/dashboard/accounts" className={styles.launcherCard}>
          <div className={styles.launcherTop}>
            <div className={`${styles.launcherIconBox} ${styles.account}`}>
              <KeyRound size={28} />
            </div>
            <span className={`${styles.launcherBadge} ${styles.active}`}>Aktif</span>
          </div>
          <div className={styles.launcherBody}>
            <h2>Account</h2>
            <p>
              Akses cepat ke Pengelola Akun &amp; Sandi terenkripsi milik Dapur Arabella.
            </p>
          </div>
          <div className={styles.launcherFooter}>
            <span>Buka Pengelola Akun</span>
            <ArrowRight size={16} className={styles.launcherArrow} />
          </div>
        </Link>
      </div>

      {/* Notes Coming Soon Modal */}
      {notesPreviewOpen && (
        <div className={styles.modalOverlay} onClick={() => setNotesPreviewOpen(false)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>Notes — Dalam Pengembangan</h3>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => setNotesPreviewOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            <div className={styles.modalBody}>
              <p>
                Tombol <strong>Notes</strong> sudah siap. Di tahap pengembangan berikutnya,
                menu ini akan dihubungkan ke catatan privat tersimpan di database.
              </p>
            </div>
            <div className={styles.modalFooter}>
              <button
                type="button"
                className={styles.saveBtn}
                onClick={() => setNotesPreviewOpen(false)}
              >
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Change PIN Modal */}
      {changePinOpen && (
        <div className={styles.modalOverlay} onClick={() => setChangePinOpen(false)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>Ubah PIN Private Room</h3>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => setChangePinOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleChangePinSubmit}>
              <div className={styles.modalBody}>
                {pinModalError && <p className={styles.errorText}>{pinModalError}</p>}
                <div className={styles.formGroup}>
                  <label>PIN Lama</label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={oldPin}
                    onChange={(e) => setOldPin(e.target.value.replace(/\D/g, ""))}
                    required
                    placeholder="••••"
                  />
                </div>
                <div className={styles.formGroup}>
                  <label>PIN Baru (4–6 digit)</label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ""))}
                    required
                    placeholder="••••"
                  />
                </div>
                <div className={styles.formGroup}>
                  <label>Konfirmasi PIN Baru</label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={confirmNewPin}
                    onChange={(e) => setConfirmNewPin(e.target.value.replace(/\D/g, ""))}
                    required
                    placeholder="••••"
                  />
                </div>
              </div>
              <div className={styles.modalFooter}>
                <button
                  type="button"
                  className={styles.cancelBtn}
                  onClick={() => setChangePinOpen(false)}
                >
                  Batal
                </button>
                <button type="submit" className={styles.saveBtn}>
                  Simpan PIN
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
