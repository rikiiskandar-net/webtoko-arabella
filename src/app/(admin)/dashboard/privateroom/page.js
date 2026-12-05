"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
  Terminal,
  Search,
  Activity,
  Image as ImageIcon,
  History,
} from "lucide-react";
import { useSession } from "@/lib/SessionContext";
import styles from "./PrivateRoom.module.css";

const AGENT_PROFILE_KEY = "arabella_privateroom_agent_profile";
const MIN_PIN_LEN = 4;
const MAX_PIN_LEN = 6;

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
  const router = useRouter();

  const [ready, setReady] = useState(false);
  const [hasPin, setHasPin] = useState(false);
  const [canManagePin, setCanManagePin] = useState(false);
  const [setupStep, setSetupStep] = useState("create");
  const [firstPin, setFirstPin] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [accessGranted, setAccessGranted] = useState(false);

  // PIN input state
  const [pinInput, setPinInput] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [shake, setShake] = useState(false);

  // Live clock
  const [clockText, setClockText] = useState("");

  // Editable Operator Profile
  const [agentProfile, setAgentProfile] = useState({
    name: "",
    codename: "CHIEF OPERATOR",
    agentId: "AGENT-01 // LEVEL 5",
    photo: "",
  });
  const [editIdOpen, setEditIdOpen] = useState(false);
  const [idForm, setIdForm] = useState({ name: "", codename: "", agentId: "", photo: "" });

  // Telemetry & Notes Count & Event Log
  const [telemetry, setTelemetry] = useState(null);
  const [telemetryLoading, setTelemetryLoading] = useState(false);
  const [notesCount, setNotesCount] = useState(null);
  const [eventLog, setEventLog] = useState([]);

  // Command Palette (Ctrl + K) & Change PIN Modal
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState("");
  const [changePinOpen, setChangePinOpen] = useState(false);
  const [oldPin, setOldPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmNewPin, setConfirmNewPin] = useState("");
  const [pinModalError, setPinModalError] = useState("");

  const pushEvent = useCallback((moduleName, activity, status = "SUCCESS") => {
    const time = new Date().toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
    setEventLog((prev) => [{ time, moduleName, activity, status }, ...prev].slice(0, 6));
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/privateroom/pin", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Gagal memeriksa PIN");
        if (!active) return;
        setHasPin(Boolean(data.configured));
        setCanManagePin(Boolean(data.canManage));
        setUnlocked(Boolean(data.unlocked));
      })
      .catch(() => {
        if (active) setErrorMsg("GAGAL MENGHUBUNGI SERVER KEAMANAN");
      })
      .finally(() => { if (active) setReady(true); });

    try {
      const savedProfile = localStorage.getItem(AGENT_PROFILE_KEY);
      if (savedProfile) {
        setAgentProfile((prev) => ({ ...prev, ...JSON.parse(savedProfile) }));
      }
    } catch {
      // ignore
    }
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!session?.name) return;
    setAgentProfile((prev) => (prev.name ? prev : { ...prev, name: session.name }));
  }, [session?.name]);

  useEffect(() => {
    const updateClock = () => {
      setClockText(
        new Date().toLocaleTimeString("id-ID", {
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
        const data = await res.json();
        setTelemetry(data);
        pushEvent("TELEMETRY", `Ping node (${data.latencyMs ?? "-"} ms)`, data.dbConnected ? "ONLINE" : "WARN");
      }
    } catch {
      pushEvent("TELEMETRY", "Ping node failed", "ERROR");
    } finally {
      setTelemetryLoading(false);
    }
  }, [pushEvent]);

  const fetchNotesCount = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/privateroom/notes");
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setNotesCount(data.length);
          pushEvent("INTEL NOTES", `Synced ${data.length} archived documents`, "READY");
        }
      }
    } catch {
      // ignore
    }
  }, [pushEvent]);

  useEffect(() => {
    if (unlocked) {
      pushEvent("COMMAND CENTER", "Clearance session verified", "ACTIVE");
      fetchTelemetry();
      fetchNotesCount();
    }
  }, [unlocked, fetchTelemetry, fetchNotesCount, pushEvent]);

  // Ctrl + K Command Palette shortcut
  useEffect(() => {
    if (!unlocked) return;
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteQuery("");
        setPaletteOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setPaletteOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [unlocked]);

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
    setTimeout(() => {
      setUnlocked(true);
      setAccessGranted(false);
      setPinInput("");
      setErrorMsg("");
    }, 450);
  }, []);

  const handleSubmitPin = useCallback(async () => {
    if (pinInput.length < MIN_PIN_LEN) {
      triggerError(`MINIMAL ${MIN_PIN_LEN} DIGIT CLEARANCE PIN`);
      return;
    }
    try {
      if (!hasPin && setupStep === "create") {
        setFirstPin(pinInput);
        setPinInput("");
        setSetupStep("confirm");
        return;
      }
      if (!hasPin && pinInput !== firstPin) {
        triggerError("KONFIRMASI PIN TIDAK COCOK");
        setPinInput("");
        setFirstPin("");
        setSetupStep("create");
        return;
      }
      const action = hasPin ? "verify" : "setup";
      const res = await fetch("/api/admin/privateroom/pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, pin: pinInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        triggerError(data.error || "PIN TIDAK DAPAT DIPROSES");
        setPinInput("");
        return;
      }
      setHasPin(true);
      grantAccess();
    } catch {
      triggerError("SERVER KEAMANAN TIDAK DAPAT DIHUBUNGI");
    }
  }, [pinInput, hasPin, setupStep, firstPin, triggerError, grantAccess]);

  useEffect(() => {
    if (!ready || unlocked || accessGranted) return;
    const onKeyDown = (e) => {
      if (e.key >= "0" && e.key <= "9") handleDigit(e.key);
      else if (e.key === "Backspace") handleBackspace();
      else if (e.key === "Enter" && pinInput.length >= MIN_PIN_LEN) handleSubmitPin();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [ready, unlocked, accessGranted, pinInput, handleDigit, handleBackspace, handleSubmitPin]);

  const handleLockdown = () => {
    fetch("/api/admin/privateroom/pin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "lock" }) }).catch(() => {});
    setUnlocked(false);
    setPinInput("");
    setErrorMsg("");
    setPaletteOpen(false);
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
      // ignore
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
    pushEvent("OPERATOR ID", "Updated operator identity", "SAVED");
  };

  const handleChangePinSubmit = async (e) => {
    e.preventDefault();
    setPinModalError("");
    if (!/^\d{4,6}$/.test(newPin)) {
      setPinModalError("PIN baru harus 4–6 digit angka.");
      return;
    }
    if (newPin !== confirmNewPin) {
      setPinModalError("Konfirmasi PIN baru tidak cocok.");
      return;
    }
    try {
      const res = await fetch("/api/admin/privateroom/pin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "change", oldPin, newPin, confirmPin: confirmNewPin }) });
      const data = await res.json();
      if (!res.ok) { setPinModalError(data.error || "Gagal mengubah PIN."); return; }
    } catch { setPinModalError("Server tidak dapat dihubungi."); return; }
    setChangePinOpen(false);
    setOldPin("");
    setNewPin("");
    setConfirmNewPin("");
    pushEvent("SECURITY", "Clearance PIN updated", "SAVED");
  };

  const paletteCommands = useMemo(
    () => [
      { label: "Buka Intel Notes (Intelligence Archive)", icon: FileText, action: () => router.push("/dashboard/privateroom/notes") },
      { label: "Buka Tactical Tools (Password Generator)", icon: Wrench, action: () => router.push("/dashboard/privateroom/tools") },
      { label: "Buka Secure Vault (Pengelola Akun)", icon: KeyRound, action: () => router.push("/dashboard/privateroom/account") },
      { label: "Buka Galeri Agent (Intelligence Gallery)", icon: ImageIcon, action: () => router.push("/dashboard/privateroom/gallery") },
      { label: "Buka Log Aktivitas (Admin Access Log)", icon: History, action: () => router.push("/dashboard/privateroom/logs") },
      { label: "Refresh Operational Telemetry", icon: RefreshCw, action: () => { fetchTelemetry(); setPaletteOpen(false); } },
      { label: "Edit Operator Identity", icon: Pencil, action: () => { setPaletteOpen(false); openEditIdModal(); } },
      ...(canManagePin ? [{ label: "Ubah Clearance PIN", icon: ShieldCheck, action: () => { setPaletteOpen(false); setChangePinOpen(true); } }] : []),
      { label: "Lockdown Private Room", icon: Lock, action: handleLockdown },
    ],
    [router, fetchTelemetry]
  );

  const filteredCommands = paletteCommands.filter((c) =>
    c.label.toLowerCase().includes(paletteQuery.toLowerCase())
  );

  if (!ready) return null;

  if (!unlocked) {
    const title = accessGranted
      ? "ACCESS GRANTED"
      : !hasPin
      ? (setupStep === "create" ? "INISIALISASI CLEARANCE PIN" : "KONFIRMASI CLEARANCE PIN")
      : "SECURITY CLEARANCE GATE";

    const subtitle = accessGranted
      ? "Identitas terverifikasi. Membuka ruang komando..."
      : !hasPin
      ? (canManagePin ? (setupStep === "create" ? "Buat PIN bersama 4–6 digit untuk seluruh administrator." : "Masukkan kembali PIN untuk mengonfirmasi.") : "Menunggu superadmin menginisialisasi PIN PrivateRoom.")
      : "Masukkan PIN bersama untuk membuka PrivateRoom.";

    return (
      <div className={styles.commandShell}>
        <div className={styles.lockWrapper}>
          <div className={`${styles.lockCard} ${shake ? styles.shake : ""} ${accessGranted ? styles.granted : ""}`}>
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
              {accessGranted ? <ShieldCheck size={28} /> : <Lock size={26} />}
            </div>

            <div>
              <h1 className={styles.lockTitle}>{title}</h1>
              <p className={styles.lockSubtitle}>{subtitle}</p>
            </div>

            {!hasPin && !canManagePin ? (
              <p className={styles.errorText}>Hubungi superadmin untuk membuat PIN bersama.</p>
            ) : (
              <>
                <div className={styles.pinDotsRow}>
              {Array.from({ length: MAX_PIN_LEN }).map((_, idx) => (
                <span
                  key={idx}
                  className={`${styles.pinDot} ${idx < pinInput.length ? styles.filled : ""} ${
                    errorMsg ? styles.error : ""
                  }`}
                />
              ))}
                </div>

                {errorMsg && <p className={`${styles.errorText} ${styles.mono}`}>{errorMsg}</p>}

                <div className={styles.numpad}>
              {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((num) => (
                <button key={num} type="button" className={`${styles.numBtn} ${styles.mono}`} onClick={() => handleDigit(num)}>
                  {num}
                </button>
              ))}
              <button type="button" className={`${styles.numBtn} ${styles.utility}`} onClick={handleBackspace}>
                <Delete size={19} />
              </button>
              <button type="button" className={`${styles.numBtn} ${styles.mono}`} onClick={() => handleDigit("0")}>
                0
              </button>
              <button
                type="button"
                className={`${styles.numBtn} ${styles.submit}`}
                onClick={handleSubmitPin}
                disabled={pinInput.length < MIN_PIN_LEN || (!hasPin && !canManagePin)}
              >
                <Check size={20} />
              </button>
                </div>
              </>
            )}

            <p className={`${styles.pinHint} ${styles.mono}`}>INPUT KEYBOARD AKTIF // TEKAN ENTER</p>
          </div>
        </div>
      </div>
    );
  }

  const displayName = agentProfile.name || session?.name || "Admin";
  const displayInitial = displayName.charAt(0).toUpperCase();

  return (
    <div className={styles.commandShell}>
      {/* 1. COMMAND HEADER */}
      <header className={styles.commandHeader}>
        <div className={styles.headerIdentity}>
          <div className={styles.headerIconBox}>
            <Terminal size={20} />
          </div>
          <div>
            <h1 className={`${styles.headerTitle} ${styles.mono}`}>PRIVATE INTELLIGENCE COMMAND CENTER</h1>
            <div className={styles.headerSubRow}>
              <span className={`${styles.statusBadge} ${styles.mono}`}>
                <span className={styles.pulseDot} /> SYSTEM ONLINE
              </span>
              <span className={`${styles.metaPill} ${styles.mono}`}>{clockText}</span>
              <span className={`${styles.metaPill} ${styles.mono}`}>SESSION: AES-256 VERIFIED</span>
              <span className={`${styles.metaPill} ${styles.mono}`}>ADMIN: {displayName.toUpperCase()}</span>
            </div>
          </div>
        </div>

        <div className={styles.commandActions}>
          <button type="button" className={`${styles.cmdBtn} ${styles.mono}`} onClick={() => setPaletteOpen(true)}>
            <Search size={14} /> CTRL + K
          </button>
          {canManagePin && <button type="button" className={styles.cmdBtn} onClick={() => { setPinModalError(""); setChangePinOpen(true); }}>
            <ShieldCheck size={14} /> Ubah PIN
          </button>}
          <button type="button" className={`${styles.cmdBtn} ${styles.lockdown} ${styles.mono}`} onClick={handleLockdown}>
            <Lock size={14} /> LOCKDOWN
          </button>
        </div>
      </header>

      {/* 2. ASYMMETRIC COMMAND CENTER GRID */}
      <div className={styles.asymmetricGrid}>
        {/* LEFT COLUMN: Primary Module + Secondary Modules */}
        <div className={styles.leftColumn}>
          {/* 4. PRIMARY MODULE: Intel Notes */}
          <Link href="/dashboard/privateroom/notes" className={styles.primaryModule}>
            <div className={styles.moduleTopRow}>
              <div className={styles.primaryIconBox}>
                <FileText size={28} />
              </div>
              <span className={`${styles.moduleIdTag} ${styles.mono}`}>MOD-01 // PRIMARY MODULE</span>
            </div>

            <div className={styles.primaryBody}>
              <h2>Intel Notes — Intelligence Archive</h2>
              <p>
                Pusat arsip dokumen rahasia, SOP internal, dan catatan terstruktur dengan Rich Text Editor serta panel baca khusus.
              </p>
            </div>

            <div className={styles.primaryFooter}>
              <span className={`${styles.docMetricPill} ${styles.mono}`}>
                <FileText size={14} /> {notesCount !== null ? `${notesCount} Dokumen Tersimpan` : "Memuat Dokumen..."}
              </span>
              <span className={`${styles.openCta} ${styles.mono}`}>
                OPEN ARCHIVE <ArrowRight size={15} className={styles.ctaArrow} />
              </span>
            </div>
          </Link>

          {/* 5. SECONDARY MODULES */}
          <div className={styles.secondaryGrid}>
            <Link href="/dashboard/privateroom/tools" className={styles.secondaryModule}>
              <div className={styles.moduleTopRow}>
                <div className={`${styles.secondaryIconBox} ${styles.tools}`}>
                  <Wrench size={20} />
                </div>
                <span className={`${styles.moduleIdTag} ${styles.mono}`}>MOD-02</span>
              </div>
              <div className={styles.secondaryBody}>
                <h3>Tactical Tools</h3>
                <p>Password Generator &amp; utilitas keamanan taktis admin.</p>
              </div>
            </Link>

            <Link href="/dashboard/privateroom/account" className={styles.secondaryModule}>
              <div className={styles.moduleTopRow}>
                <div className={`${styles.secondaryIconBox} ${styles.vault}`}>
                  <KeyRound size={20} />
                </div>
                <span className={`${styles.moduleIdTag} ${styles.mono}`}>MOD-03</span>
              </div>
              <div className={styles.secondaryBody}>
                <h3>Secure Vault</h3>
                <p>Brankas kredensial &amp; sandi terenkripsi Dapur Arabella.</p>
              </div>
            </Link>

            <Link href="/dashboard/privateroom/gallery" className={styles.secondaryModule}>
              <div className={styles.moduleTopRow}>
                <div className={`${styles.secondaryIconBox} ${styles.tools}`}>
                  <ImageIcon size={20} />
                </div>
                <span className={`${styles.moduleIdTag} ${styles.mono}`}>MOD-04</span>
              </div>
              <div className={styles.secondaryBody}>
                <h3>GALERI AGENT</h3>
                <p>Repositori gambar &amp; aset visual terenkripsi admin.</p>
              </div>
            </Link>

            <Link href="/dashboard/privateroom/logs" className={styles.secondaryModule}>
              <div className={styles.moduleTopRow}>
                <div className={`${styles.secondaryIconBox} ${styles.vault}`}>
                  <History size={20} />
                </div>
                <span className={`${styles.moduleIdTag} ${styles.mono}`}>MOD-05</span>
              </div>
              <div className={styles.secondaryBody}>
                <h3>LOG AKTIVITAS</h3>
                <p>Audit trail login, IP, perangkat &amp; sesi administrator.</p>
              </div>
            </Link>
          </div>
        </div>

        {/* RIGHT COLUMN: Operator Identification + Operational Telemetry */}
        <div className={styles.rightColumn}>
          {/* 3. OPERATOR IDENTIFICATION */}
          <section className={styles.operatorPanel}>
            <div className={styles.panelHeading}>
              <span className={styles.mono}>OPERATOR IDENTIFICATION</span>
              <button type="button" className={styles.cmdBtn} onClick={openEditIdModal}>
                <Pencil size={13} /> Edit ID
              </button>
            </div>

            <div className={styles.operatorProfileRow}>
              <div className={styles.agentPhotoBox}>
                {agentProfile.photo ? (
                  <img src={agentProfile.photo} alt={displayName} className={styles.agentPhotoImg} />
                ) : (
                  <span className={`${styles.agentMonogram} ${styles.mono}`}>{displayInitial}</span>
                )}
              </div>
              <div>
                <h2 className={styles.agentName}>{displayName}</h2>
                <p className={`${styles.agentCodename} ${styles.mono}`}>{agentProfile.codename}</p>
              </div>
            </div>

            <div className={styles.operatorMetaGrid}>
              <div className={styles.metaCell}>
                <span className={`${styles.metaCellLabel} ${styles.mono}`}>Agent ID</span>
                <span className={`${styles.metaCellValue} ${styles.mono}`}>{agentProfile.agentId}</span>
              </div>
              <div className={styles.metaCell}>
                <span className={`${styles.metaCellLabel} ${styles.mono}`}>Access Level</span>
                <span className={`${styles.metaCellValue} ${styles.mono}`}>
                  {session?.role === "superadmin" ? "SUPERADMIN" : "ADMIN"}
                </span>
              </div>
              <div className={styles.metaCell} style={{ gridColumn: "1 / -1" }}>
                <span className={`${styles.metaCellLabel} ${styles.mono}`}>Auth Status</span>
                <span className={`${styles.metaCellValue} ${styles.verified} ${styles.mono}`}>
                  CLEARANCE VERIFIED // ACTIVE SESSION
                </span>
              </div>
            </div>
          </section>

          {/* 6. OPERATIONAL TELEMETRY */}
          <section className={styles.telemetryPanel}>
            <div className={styles.panelHeading}>
              <span className={styles.mono} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <Server size={14} /> OPERATIONAL TELEMETRY
              </span>
              <button type="button" className={styles.cmdBtn} onClick={fetchTelemetry} disabled={telemetryLoading}>
                <RefreshCw size={12} /> {telemetryLoading ? "Scanning" : "Ping"}
              </button>
            </div>

            <div className={styles.telemetryGrid}>
              <div className={styles.telemetryMetric}>
                <span className={`${styles.metricLabel} ${styles.mono}`}>Database</span>
                <span className={`${styles.metricValue} ${styles.mono} ${telemetry?.dbConnected ? styles.ok : styles.warn}`}>
                  <Database size={14} />
                  {telemetry ? (telemetry.dbConnected ? "CONNECTED" : "OFFLINE") : "CHECKING"}
                </span>
              </div>
              <div className={styles.telemetryMetric}>
                <span className={`${styles.metricLabel} ${styles.mono}`}>Server Latency</span>
                <span className={`${styles.metricValue} ${styles.mono}`}>
                  {telemetry?.latencyMs != null ? `${telemetry.latencyMs} ms` : "—"}
                </span>
              </div>
              <div className={styles.telemetryMetric}>
                <span className={`${styles.metricLabel} ${styles.mono}`}>Storage Usage</span>
                <span className={`${styles.metricValue} ${styles.mono}`}>
                  {telemetry?.dbSizeMB != null ? `${telemetry.dbSizeMB} MB` : "—"}
                </span>
              </div>
              <div className={styles.telemetryMetric}>
                <span className={`${styles.metricLabel} ${styles.mono}`}>Environment</span>
                <span className={`${styles.metricValue} ${styles.mono}`}>
                  {telemetry ? `${telemetry.environment.toUpperCase()} (${telemetry.region})` : "—"}
                </span>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* 7. OPERATIONAL EVENT LOG */}
      <section className={styles.eventLogPanel}>
        <div className={styles.panelHeading}>
          <span className={styles.mono} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Activity size={14} /> OPERATIONAL EVENT LOG
          </span>
        </div>
        <div className={styles.logTableWrap}>
          <table className={styles.logTable}>
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Modul</th>
                <th>Aktivitas</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {eventLog.map((ev, idx) => (
                <tr key={idx}>
                  <td className={styles.mono}>{ev.time}</td>
                  <td className={styles.mono}>{ev.moduleName}</td>
                  <td>{ev.activity}</td>
                  <td><span className={`${styles.logStatus} ${styles.mono}`}>{ev.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* COMMAND PALETTE (CTRL + K) */}
      {paletteOpen && (
        <div className={styles.modalOverlay} onClick={() => setPaletteOpen(false)}>
          <div className={`${styles.modal} ${styles.paletteModal}`} onClick={(e) => e.stopPropagation()}>
            <div className={styles.paletteSearchRow}>
              <Search size={17} color="#67E8F9" />
              <input
                type="text"
                autoFocus
                placeholder="Ketik perintah atau modul..."
                value={paletteQuery}
                onChange={(e) => setPaletteQuery(e.target.value)}
              />
              <button type="button" className={styles.closeBtn} onClick={() => setPaletteOpen(false)}>
                <X size={17} />
              </button>
            </div>
            <div className={styles.paletteList}>
              {filteredCommands.map((cmd, idx) => {
                const Icon = cmd.icon;
                return (
                  <button key={idx} type="button" className={styles.paletteItem} onClick={cmd.action}>
                    <span className={styles.paletteItemLeft}>
                      <Icon size={16} color="#67E8F9" />
                      {cmd.label}
                    </span>
                    <ArrowRight size={14} color="#64748B" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* EDIT OPERATOR ID MODAL */}
      {editIdOpen && (
        <div className={styles.modalOverlay} onClick={() => setEditIdOpen(false)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>Edit Operator Identification</h3>
              <button type="button" className={styles.closeBtn} onClick={() => setEditIdOpen(false)}>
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
                      <input type="file" accept="image/*" onChange={handlePhotoUpload} style={{ display: "none" }} />
                    </label>
                    {idForm.photo && (
                      <button type="button" className={styles.removePhotoBtn} onClick={() => setIdForm((p) => ({ ...p, photo: "" }))}>
                        <Trash2 size={13} /> Hapus Foto
                      </button>
                    )}
                  </div>
                </div>
                <div className={styles.formGroup}>
                  <label>URL Foto (Opsional)</label>
                  <input type="text" value={idForm.photo} onChange={(e) => setIdForm((p) => ({ ...p, photo: e.target.value }))} placeholder="https://..." />
                </div>
                <div className={styles.formGroup}>
                  <label>Nama Administrator</label>
                  <input type="text" value={idForm.name} onChange={(e) => setIdForm((p) => ({ ...p, name: e.target.value }))} required />
                </div>
                <div className={styles.formGroup}>
                  <label>Codename / Jabatan</label>
                  <input type="text" value={idForm.codename} onChange={(e) => setIdForm((p) => ({ ...p, codename: e.target.value }))} />
                </div>
                <div className={styles.formGroup}>
                  <label>Agent ID</label>
                  <input type="text" value={idForm.agentId} onChange={(e) => setIdForm((p) => ({ ...p, agentId: e.target.value }))} />
                </div>
              </div>
              <div className={styles.modalFooter}>
                <button type="button" className={styles.cancelBtn} onClick={() => setEditIdOpen(false)}>Batal</button>
                <button type="submit" className={styles.saveBtn}>Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CHANGE PIN MODAL */}
      {changePinOpen && (
        <div className={styles.modalOverlay} onClick={() => setChangePinOpen(false)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>Ubah Clearance PIN</h3>
              <button type="button" className={styles.closeBtn} onClick={() => setChangePinOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleChangePinSubmit}>
              <div className={styles.modalBody}>
                {pinModalError && <p className={styles.errorText}>{pinModalError}</p>}
                <div className={styles.formGroup}>
                  <label>PIN Lama</label>
                  <input type="password" inputMode="numeric" maxLength={6} value={oldPin} onChange={(e) => setOldPin(e.target.value.replace(/\D/g, ""))} required />
                </div>
                <div className={styles.formGroup}>
                  <label>PIN Baru (4–6 digit)</label>
                  <input type="password" inputMode="numeric" maxLength={6} value={newPin} onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ""))} required />
                </div>
                <div className={styles.formGroup}>
                  <label>Konfirmasi PIN Baru</label>
                  <input type="password" inputMode="numeric" maxLength={6} value={confirmNewPin} onChange={(e) => setConfirmNewPin(e.target.value.replace(/\D/g, ""))} required />
                </div>
              </div>
              <div className={styles.modalFooter}>
                <button type="button" className={styles.cancelBtn} onClick={() => setChangePinOpen(false)}>Batal</button>
                <button type="submit" className={styles.saveBtn}>Simpan PIN</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
