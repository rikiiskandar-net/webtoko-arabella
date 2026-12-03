"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Lock,
  ShieldAlert,
  ShieldCheck,
  KeyRound,
  FileText,
  ArrowRight,
  Delete,
  Check,
  X,
  Pencil,
  Upload,
  Trash2,
  Server,
  Database,
  RefreshCw,
  Wrench,
} from "lucide-react";
import { useSession } from "@/lib/SessionContext";
import styles from "./PrivateRoom.module.css";

const PIN_HASH_KEY = "arabella_privateroom_pin_hash";
const UNLOCK_SESSION_KEY = "arabella_privateroom_unlocked";
const AGENT_PROFILE_KEY = "arabella_privateroom_agent_profile";
const MIN_PIN_LEN = 4;
const MAX_PIN_LEN = 6;

async function hashPin(pin) {
  const encoded = new TextEncoder().encode(pin);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function compressImageToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");

        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function PrivateRoomPage() {
  const session = useSession();

  const [ready, setReady] = useState(false);
  const [hasPin, setHasPin] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [accessGranted, setAccessGranted] = useState(false);

  // PIN input state
  const [pinInput, setPinInput] = useState("");
  const [setupStep, setSetupStep] = useState("create");
  const [firstPin, setFirstPin] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [shake, setShake] = useState(false);

  // Live clock
  const [clockText, setClockText] = useState("");

  // Editable Mini Agent ID Card
  const [agentProfile, setAgentProfile] = useState({
    name: "",
    codename: "CHIEF OPERATOR // FULL INFRASTRUCTURE CONTROL",
    agentId: "AGENT-01 // LEVEL 5",
    photo: "",
  });
  const [editIdOpen, setEditIdOpen] = useState(false);
  const [idForm, setIdForm] = useState({
    name: "",
    codename: "",
    agentId: "",
    photo: "",
  });

  // Server & DB Telemetry
  const [telemetry, setTelemetry] = useState(null);
  const [telemetryLoading, setTelemetryLoading] = useState(false);

  // Modals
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

    try {
      const savedProfile = localStorage.getItem(AGENT_PROFILE_KEY);
      if (savedProfile) {
        setAgentProfile((prev) => ({ ...prev, ...JSON.parse(savedProfile) }));
      }
    } catch {
      // ignore invalid stored profile
    }

    setReady(true);
  }, []);

  useEffect(() => {
    if (!session?.name) return;
    setAgentProfile((prev) => (prev.name ? prev : { ...prev, name: session.name }));
  }, [session?.name]);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setClockText(
        now.toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        }) + " WIB"
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  const fetchTelemetry = useCallback(async () => {
    setTelemetryLoading(true);
    try {
      const res = await fetch("/api/admin/privateroom/telemetry");
      if (res.ok) {
        setTelemetry(await res.json());
      }
    } catch {
      // ignore network error
    } finally {
      setTelemetryLoading(false);
    }
  }, []);

  useEffect(() => {
    if (unlocked) {
      fetchTelemetry();
    }
  }, [unlocked, fetchTelemetry]);

  const triggerError = useCallback((msg) => {
    setErrorMsg(msg);
    setShake(true);
    setTimeout(() => setShake(false), 450);
  }, []);

  const handleDigit = useCallback((digit) => {
    setErrorMsg("");
    setPinInput((prev) => (prev.length < MAX_PIN_LEN ? prev + digit : prev));
  }, []);

  const handleBackspace = useCallback(() => {
    setErrorMsg("");
    setPinInput((prev) => prev.slice(0, -1));
  }, []);

  const grantAccess = useCallback(() => {
    setAccessGranted(true);
    sessionStorage.setItem(UNLOCK_SESSION_KEY, "1");
    setTimeout(() => {
      setUnlocked(true);
      setAccessGranted(false);
      setPinInput("");
      setErrorMsg("");
    }, 650);
  }, []);

  const handleSubmitPin = useCallback(async () => {
    if (pinInput.length < MIN_PIN_LEN) {
      triggerError(`MINIMAL ${MIN_PIN_LEN} DIGIT CLEARANCE PIN`);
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
        triggerError("PIN TIDAK COCOK — ULANGI SETUP");
        setPinInput("");
        setFirstPin("");
        setSetupStep("create");
        return;
      }

      const hashed = await hashPin(pinInput);
      localStorage.setItem(PIN_HASH_KEY, hashed);
      setHasPin(true);
      grantAccess();
      return;
    }

    const savedHash = localStorage.getItem(PIN_HASH_KEY);
    const enteredHash = await hashPin(pinInput);
    if (enteredHash === savedHash) {
      grantAccess();
    } else {
      triggerError("ACCESS DENIED — PIN TIDAK VALID");
      setPinInput("");
    }
  }, [pinInput, hasPin, setupStep, firstPin, triggerError, grantAccess]);

  useEffect(() => {
    if (!ready || unlocked || accessGranted) return;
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
  }, [ready, unlocked, accessGranted, pinInput, handleDigit, handleBackspace, handleSubmitPin]);

  const handleLockdown = () => {
    sessionStorage.removeItem(UNLOCK_SESSION_KEY);
    setUnlocked(false);
    setPinInput("");
    setErrorMsg("");
  };

  const openEditIdModal = () => {
    setIdForm({
      name: agentProfile.name || session?.name || "Admin",
      codename: agentProfile.codename,
      agentId: agentProfile.agentId,
      photo: agentProfile.photo || "",
    });
    setEditIdOpen(true);
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setIdForm((prev) => ({ ...prev, photo: dataUrl }));
    } catch {
      // ignore failed image read
    }
  };

  const handleSaveIdCard = (e) => {
    e.preventDefault();
    const updated = {
      name: idForm.name.trim() || session?.name || "Admin",
      codename: idForm.codename.trim() || "CHIEF OPERATOR",
      agentId: idForm.agentId.trim() || "AGENT-01 // LEVEL 5",
      photo: idForm.photo.trim(),
    };
    setAgentProfile(updated);
    localStorage.setItem(AGENT_PROFILE_KEY, JSON.stringify(updated));
    setEditIdOpen(false);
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
    const title = accessGranted
      ? "ACCESS GRANTED"
      : !hasPin
      ? setupStep === "create"
        ? "INISIALISASI CLEARANCE PIN"
        : "KONFIRMASI CLEARANCE PIN"
      : "SECURITY CLEARANCE GATE";

    const subtitle = accessGranted
      ? "Identitas terverifikasi. Membuka ruang komando..."
      : !hasPin
      ? setupStep === "create"
        ? "Tetapkan 4–6 digit kode otorisasi untuk mengamankan Private Room."
        : "Masukkan ulang kode otorisasi Anda untuk aktivasi."
      : "Akses tidak sah dicatat sistem. Masukkan kode otorisasi 4–6 digit.";

    return (
      <div className={styles.commandShell}>
        <div className={styles.lockWrapper}>
          <div
            className={`${styles.lockCard} ${shake ? styles.shake : ""} ${
              accessGranted ? styles.granted : ""
            }`}
          >
            {accessGranted ? (
              <div className={`${styles.grantedBanner} ${styles.mono}`}>
                <ShieldCheck size={14} /> CLEARANCE VERIFIED // ENTERING
              </div>
            ) : (
              <div className={`${styles.warningBanner} ${styles.mono}`}>
                <ShieldAlert size={14} /> RESTRICTED ZONE // LEVEL-5 CLEARANCE
              </div>
            )}

            <div className={`${styles.lockIconRing} ${accessGranted ? styles.grantedIcon : ""}`}>
              {accessGranted ? <ShieldCheck size={30} /> : <Lock size={28} />}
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

            {errorMsg && <p className={`${styles.errorText} ${styles.mono}`}>{errorMsg}</p>}

            <div className={styles.numpad}>
              {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((num) => (
                <button
                  key={num}
                  type="button"
                  className={`${styles.numBtn} ${styles.mono}`}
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
                <Delete size={19} />
              </button>
              <button
                type="button"
                className={`${styles.numBtn} ${styles.mono}`}
                onClick={() => handleDigit("0")}
              >
                0
              </button>
              <button
                type="button"
                className={`${styles.numBtn} ${styles.submit}`}
                onClick={handleSubmitPin}
                disabled={pinInput.length < MIN_PIN_LEN}
                title="Otorisasi"
              >
                <Check size={20} />
              </button>
            </div>

            <p className={`${styles.pinHint} ${styles.mono}`}>
              INPUT KEYBOARD AKTIF // TEKAN ENTER UNTUK OTORISASI
            </p>
          </div>
        </div>
      </div>
    );
  }

  const displayName = agentProfile.name || session?.name || "Admin";
  const displayInitial = displayName.charAt(0).toUpperCase();

  return (
    <div className={styles.commandShell}>
      {/* Command Telemetry Top Bar */}
      <div className={styles.commandBar}>
        <div className={styles.commandLeft}>
          <span className={`${styles.classifiedTag} ${styles.mono}`}>
            <ShieldAlert size={13} /> CLASSIFIED // PRIVATE ROOM
          </span>
          <span className={`${styles.liveIndicator} ${styles.mono}`}>
            <span className={styles.pulseDot} /> AES-256 SESSION
          </span>
          <span className={`${styles.clockPill} ${styles.mono}`}>{clockText}</span>
        </div>

        <div className={styles.commandActions}>
          <button
            type="button"
            className={styles.cmdBtn}
            onClick={() => {
              setPinModalError("");
              setChangePinOpen(true);
            }}
          >
            <ShieldCheck size={15} />
            Ubah PIN
          </button>
          <button
            type="button"
            className={`${styles.cmdBtn} ${styles.lockdown} ${styles.mono}`}
            onClick={handleLockdown}
          >
            <Lock size={14} />
            LOCKDOWN
          </button>
        </div>
      </div>

      {/* Editable Mini Agent ID Card */}
      <div className={styles.agentCard}>
        <div className={styles.agentIdentity}>
          <div className={styles.agentPhotoBox}>
            {agentProfile.photo ? (
              <img src={agentProfile.photo} alt={displayName} className={styles.agentPhotoImg} />
            ) : (
              <span className={`${styles.agentMonogram} ${styles.mono}`}>{displayInitial}</span>
            )}
          </div>

          <div className={styles.agentMeta}>
            <div className={styles.agentCodeRow}>
              <span className={`${styles.agentCodeBadge} ${styles.mono}`}>
                {agentProfile.agentId}
              </span>
              <span className={`${styles.agentRoleBadge} ${styles.mono}`}>
                {session?.role === "superadmin" ? "SUPERADMIN" : "ADMIN"}
              </span>
            </div>
            <h1 className={styles.agentName}>{displayName}</h1>
            <p className={`${styles.agentTitle} ${styles.mono}`}>{agentProfile.codename}</p>
          </div>
        </div>

        <div className={styles.agentRight}>
          <button type="button" className={styles.editIdBtn} onClick={openEditIdModal}>
            <Pencil size={14} />
            Edit ID &amp; Foto
          </button>
        </div>
      </div>

      {/* Tactical Launcher Grid: Notes & Account */}
      <div className={styles.launcherGrid}>
        <Link
          href="/dashboard/privateroom/notes"
          className={`${styles.dossierCard} ${styles.notesCard}`}
        >
          <div className={styles.dossierTop}>
            <div className={`${styles.dossierIconBox} ${styles.notes}`}>
              <FileText size={26} />
            </div>
            <span className={`${styles.modTag} ${styles.mono}`}>MOD-01 // INTEL NOTES</span>
          </div>
          <div className={styles.dossierBody}>
            <h2>Notes</h2>
            <p>
              Catatan operasi rahasia, memo internal owner, dan arsip sensitif (tahap pengembangan).
            </p>
          </div>
          <div className={`${styles.dossierFooter} ${styles.mono}`}>
            <span>OPEN DOSSIER</span>
            <ArrowRight size={16} className={styles.dossierArrow} />
          </div>
        </Link>

        <Link href="/dashboard/privateroom/tools" className={`${styles.dossierCard} ${styles.toolsCard}`}>
          <div className={styles.dossierTop}>
            <div className={`${styles.dossierIconBox} ${styles.tools}`}>
              <Wrench size={26} />
            </div>
            <span className={`${styles.modTag} ${styles.live} ${styles.mono}`}>
              MOD-02 // TACTICAL TOOLS
            </span>
          </div>
          <div className={styles.dossierBody}>
            <h2>Tools</h2>
            <p>
              Pusat utilitas &amp; berbagai tools internal khusus admin Dapur Arabella.
            </p>
          </div>
          <div className={`${styles.dossierFooter} ${styles.mono}`}>
            <span>OPEN TOOLS</span>
            <ArrowRight size={16} className={styles.dossierArrow} />
          </div>
        </Link>

        <Link href="/dashboard/accounts" className={styles.dossierCard}>
          <div className={styles.dossierTop}>
            <div className={`${styles.dossierIconBox} ${styles.account}`}>
              <KeyRound size={26} />
            </div>
            <span className={`${styles.modTag} ${styles.live} ${styles.mono}`}>
              MOD-03 // VAULT ACTIVE
            </span>
          </div>
          <div className={styles.dossierBody}>
            <h2>Account</h2>
            <p>
              Brankas kredensial, akses server, dan pengelolaan sandi terenkripsi Dapur Arabella.
            </p>
          </div>
          <div className={`${styles.dossierFooter} ${styles.mono}`}>
            <span>ACCESS VAULT</span>
            <ArrowRight size={16} className={styles.dossierArrow} />
          </div>
        </Link>
      </div>

      {/* Server & Database Telemetry Panel */}
      <div className={styles.telemetryPanel}>
        <div className={styles.telemetryHeader}>
          <span className={`${styles.telemetryTitle} ${styles.mono}`}>
            <Server size={15} /> SERVER &amp; DATABASE TELEMETRY
          </span>
          <button
            type="button"
            className={styles.cmdBtn}
            onClick={fetchTelemetry}
            disabled={telemetryLoading}
          >
            <RefreshCw size={13} />
            {telemetryLoading ? "Scanning..." : "Ping Node"}
          </button>
        </div>

        <div className={styles.telemetryGrid}>
          <div className={styles.telemetryMetric}>
            <span className={`${styles.metricLabel} ${styles.mono}`}>DATABASE STATUS</span>
            <span
              className={`${styles.metricValue} ${styles.mono} ${
                telemetry?.dbConnected ? styles.ok : styles.warn
              }`}
            >
              <Database size={15} />
              {telemetry ? (telemetry.dbConnected ? "CONNECTED" : "OFFLINE") : "CHECKING..."}
            </span>
          </div>
          <div className={styles.telemetryMetric}>
            <span className={`${styles.metricLabel} ${styles.mono}`}>DB LATENCY</span>
            <span className={`${styles.metricValue} ${styles.mono}`}>
              {telemetry?.latencyMs != null ? `${telemetry.latencyMs} ms` : "—"}
            </span>
          </div>
          <div className={styles.telemetryMetric}>
            <span className={`${styles.metricLabel} ${styles.mono}`}>STORAGE USED</span>
            <span className={`${styles.metricValue} ${styles.mono}`}>
              {telemetry?.dbSizeMB != null ? `${telemetry.dbSizeMB} MB` : "—"}
            </span>
          </div>
          <div className={styles.telemetryMetric}>
            <span className={`${styles.metricLabel} ${styles.mono}`}>ENVIRONMENT</span>
            <span className={`${styles.metricValue} ${styles.mono}`}>
              {telemetry ? `${telemetry.environment.toUpperCase()} (${telemetry.region})` : "—"}
            </span>
          </div>
        </div>
      </div>

      {/* Edit Mini Agent ID Modal */}
      {editIdOpen && (
        <div className={styles.modalOverlay} onClick={() => setEditIdOpen(false)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>Edit Kartu Identitas Agen</h3>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => setEditIdOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveIdCard}>
              <div className={styles.modalBody}>
                <div className={styles.photoEditRow}>
                  <div className={styles.agentPhotoBox}>
                    {idForm.photo ? (
                      <img src={idForm.photo} alt="Preview" className={styles.agentPhotoImg} />
                    ) : (
                      <span className={`${styles.agentMonogram} ${styles.mono}`}>
                        {(idForm.name || "A").charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className={styles.photoUploadActions}>
                    <label className={styles.uploadLabelBtn}>
                      <Upload size={14} /> Upload Foto
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoUpload}
                        style={{ display: "none" }}
                      />
                    </label>
                    {idForm.photo && (
                      <button
                        type="button"
                        className={styles.removePhotoBtn}
                        onClick={() => setIdForm((prev) => ({ ...prev, photo: "" }))}
                      >
                        <Trash2 size={13} /> Hapus Foto
                      </button>
                    )}
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label>URL Foto (Opsional jika tidak upload)</label>
                  <input
                    type="text"
                    value={idForm.photo}
                    onChange={(e) => setIdForm((prev) => ({ ...prev, photo: e.target.value }))}
                    placeholder="https://..."
                  />
                </div>
                <div className={styles.formGroup}>
                  <label>Nama Admin / Agen</label>
                  <input
                    type="text"
                    value={idForm.name}
                    onChange={(e) => setIdForm((prev) => ({ ...prev, name: e.target.value }))}
                    required
                  />
                </div>
                <div className={styles.formGroup}>
                  <label>Codename / Jabatan</label>
                  <input
                    type="text"
                    value={idForm.codename}
                    onChange={(e) => setIdForm((prev) => ({ ...prev, codename: e.target.value }))}
                    placeholder="CHIEF OPERATOR // FULL CONTROL"
                  />
                </div>
                <div className={styles.formGroup}>
                  <label>Kode Agen / Clearance</label>
                  <input
                    type="text"
                    value={idForm.agentId}
                    onChange={(e) => setIdForm((prev) => ({ ...prev, agentId: e.target.value }))}
                    placeholder="AGENT-01 // LEVEL 5"
                  />
                </div>
              </div>
              <div className={styles.modalFooter}>
                <button
                  type="button"
                  className={styles.cancelBtn}
                  onClick={() => setEditIdOpen(false)}
                >
                  Batal
                </button>
                <button type="submit" className={styles.saveBtn}>
                  Simpan Identitas
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Notes Coming Soon Modal */}
      {notesPreviewOpen && (
        <div className={styles.modalOverlay} onClick={() => setNotesPreviewOpen(false)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>MOD-01 // Intel Notes</h3>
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
                Modul <strong>Notes</strong> sudah siap secara antarmuka. Pada tahap berikutnya,
                kita bisa menghubungkannya ke database Supabase untuk menyimpan catatan terenkripsi
                dan dokumen internal owner.
              </p>
            </div>
            <div className={styles.modalFooter}>
              <button
                type="button"
                className={styles.saveBtn}
                onClick={() => setNotesPreviewOpen(false)}
              >
                Tutup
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
              <h3>Ubah Clearance PIN</h3>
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
