"use client";
import { useState, useRef } from "react";
import { enqueue, saveVerifier, verifyOffline } from "@/lib/offline";

const rupiah = (v: number) => (v > 0 ? "Rp " + v.toLocaleString("id-ID") : "Gratis");
const btn = "rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 font-semibold transition hover:border-violet-300 disabled:cursor-not-allowed disabled:opacity-40";
const pri = "rounded-xl bg-violet-300 px-4 py-2.5 font-extrabold text-neutral-950 transition hover:brightness-110 disabled:opacity-40";

type Method = "qris" | "tunai";
export type Pkg = "single" | "double";

export default function PaymentGate({ prices, qrisSrc, onPaid, onBack, ocrEnabled }: { ocrEnabled: boolean; prices: { single: number; double: number; singleEnabled: boolean }; qrisSrc: string; onPaid: (m: Method, p: Pkg) => void; onBack: () => void }) {
  const [pkg, setPkg] = useState<Pkg>(prices.singleEnabled ? "single" : "double");
  const [method, setMethod] = useState<Method | null>(null);
  const [pin, setPin] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [ocrBusy, setOcrBusy] = useState(false);
  const [ocrText, setOcrText] = useState("");
  const [ocrError, setOcrError] = useState("");
  const scanId = useRef(0);
  const scan = async (file?: File) => {
    if (!file) return;
    const id = ++scanId.current;
    setOcrText(""); setOcrError("");
    if (!/^(image\/png|image\/jpeg|image\/webp)$/.test(file.type) || file.size > 8 * 1024 * 1024) { setOcrError("Gunakan PNG, JPG atau WebP maksimal 8 MB."); return; }
    setOcrBusy(true);
    try {
      const { createWorker } = await import("tesseract.js");
      const worker = await createWorker("eng");
      try { const result = await worker.recognize(file); if (id === scanId.current) setOcrText(result.data.text.trim() || "Tidak ada teks terbaca."); }
      finally { await worker.terminate(); }
    } catch { if (id === scanId.current) setOcrError("OCR tidak tersedia. Petugas dapat memeriksa bukti secara manual dan memasukkan PIN."); }
    finally { if (id === scanId.current) setOcrBusy(false); }
  };
  const hasDouble = prices.double > 0;
  const price = pkg === "double" ? prices.double : prices.single;

  const confirm = async () => {
    if (!method || !pin) return;
    setBusy(true); setErr("");
    try {
      let r: Response | null = null;
      try { r = await fetch("/api/staff/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pin, method, pkg }) }); } catch { r = null; }
      if (r) {
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.error || "Verifikasi gagal.");
        if (j.offline) saveVerifier(j.offline); // keep a verifier so the PIN also works without internet
        onPaid(method, pkg);
        return;
      }
      // no connection: check the PIN against the verifier saved on this device and queue the payment for later sync
      const ok = await verifyOffline(pin);
      if (ok === null) throw new Error("Tidak ada internet dan perangkat ini belum menyimpan PIN. Konfirmasi satu pembayaran saat online terlebih dahulu.");
      if (!ok) throw new Error("PIN salah.");
      enqueue({ k: "pay", method, pkg, ts: Date.now() });
      onPaid(method, pkg);
    } catch (e) {
      setErr((e as Error).message); setPin("");
    } finally { setBusy(false); }
  };

  return (
    <section className="ff-enter mx-auto max-w-md py-10 text-center">
      <h2 className="text-3xl font-extrabold tracking-tight">Pembayaran</h2>

      {hasDouble && (
        <div className="mt-6 grid gap-3" style={{ gridTemplateColumns: prices.singleEnabled ? "repeat(2,minmax(0,1fr))" : "1fr" }}>
          {([["single", "1 strip", "4 foto", prices.single], ["double", "2 strip", "8 foto, cetak 4R", prices.double]] as [Pkg, string, string, number][]).filter(([k]) => k !== "single" || prices.singleEnabled).map(([k, t, d, p]) => (
            <button key={k} onClick={() => setPkg(k)} className={`${btn} py-4 ${pkg === k ? "!border-transparent !bg-violet-300 !text-neutral-950" : ""}`}>
              <span className="block text-lg font-extrabold">{t}</span><span className="block text-xs opacity-80">{d}</span><span className="mt-1 block text-sm font-bold">{rupiah(p)}</span>
            </button>
          ))}
        </div>
      )}

      {price > 0 && <p className="mt-5 text-5xl font-extrabold text-violet-300">{rupiah(price)}</p>}
      <p className="mt-2 text-neutral-400">Pilih cara bayar, lalu minta petugas mengonfirmasi.</p>

      <div className="mt-6 grid grid-cols-2 gap-3">
        {([["qris", "QRIS"], ["tunai", "Tunai"]] as [Method, string][]).map(([k, l]) => (
          <button key={k} onClick={() => { setMethod(k); setErr(""); }} className={`${btn} py-4 text-lg ${method === k ? "!border-transparent !bg-violet-300 !text-neutral-950" : ""}`}>{l}</button>
        ))}
      </div>

      {method === "qris" && (
        <div className="mt-6 rounded-2xl border border-white/10 bg-white/5 p-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qrisSrc} alt="QRIS" className="mx-auto w-full max-w-xs rounded-xl bg-white p-2" />
          <p className="mt-3 text-sm text-neutral-300">Scan dengan aplikasi bank atau e-wallet{price > 0 ? ` dan bayar ${rupiah(price)}` : ""}. Tunjukkan bukti pembayaran ke petugas.</p>
        </div>
      )}
      {method === "tunai" && (
        <div className="mt-6 rounded-2xl border border-white/10 bg-white/5 p-5 text-neutral-300">
          Serahkan pembayaran tunai{price > 0 ? ` ${rupiah(price)}` : ""} kepada petugas.
        </div>
      )}

      {method === "qris" && ocrEnabled && (
        <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 p-5 text-left">
          <h3 className="font-bold">Scan bukti pembayaran</h3>
          <p className="mt-2 text-sm text-neutral-400">Pilih screenshot dari perangkat ini. Gambar diproses di browser, bukan diunggah ke server. Petugas tetap wajib mengecek dana masuk.</p>
          <input className="mt-3 w-full text-sm" type="file" accept="image/png,image/jpeg,image/webp" disabled={ocrBusy || busy} onChange={e => { void scan(e.target.files?.[0]); }} />
          {ocrBusy && <p role="status" className="mt-3">Membaca bukti pembayaran…</p>}
          {ocrError && <p role="alert" className="mt-3 text-amber-300">{ocrError}</p>}
          {ocrText && <div className="mt-3"><p className="text-sm">Nominal yang harus dibayar: {rupiah(price)}</p><p className="text-xs text-neutral-400">Teks terbaca (belum terverifikasi):</p><pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-black/20 p-3 text-xs">{ocrText}</pre><button className={btn + " mt-2"} onClick={() => setOcrText("")}>Hapus hasil scan</button></div>}
        </div>
      )}
      {method && (
        <div className="mt-6 rounded-2xl border border-white/10 bg-white/5 p-5 text-left">
          <label className="block text-sm text-neutral-400">Khusus petugas: masukkan PIN setelah pembayaran diterima
            <input type="password" inputMode="numeric" autoComplete="off" value={pin} onChange={(e) => setPin(e.target.value)} onKeyDown={(e) => e.key === "Enter" && confirm()} className="mt-2 w-full rounded-lg border border-white/15 bg-white/5 p-3 text-center text-xl tracking-widest text-white" />
          </label>
          {err && <p className="mt-2 text-sm text-red-300">{err}</p>}
          <button className={pri + " mt-4 w-full"} disabled={busy || !pin} onClick={confirm}>{busy ? "Memeriksa…" : "Konfirmasi pembayaran"}</button>
        </div>
      )}

      <button className={btn + " mt-6"} onClick={onBack}>Kembali</button>
    </section>
  );
}
