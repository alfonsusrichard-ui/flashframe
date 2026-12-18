# AlfonStore (Next.js + Midtrans + Postgres)

Belum pernah dijalankan di mesin pembuat (tanpa akses internet) — uji di Sandbox sebelum dipakai.

## 1. Database (Neon, gratis)
Buat project di neon.tech → salin connection string → jalankan isi `schema.sql` di SQL Editor.

## 2. Password admin
```
npm install
node -e "console.log(require('bcryptjs').hashSync('PASSWORD_KAMU',10))"
```
Salin hasilnya ke `ADMIN_PASSWORD_HASH`. Buat `AUTH_SECRET`: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

## 3. Jalankan lokal
Salin `.env.example` → `.env.local`, isi nilainya (di `.env.local` tulis hash dengan tanda kutip tunggal agar karakter `$` aman), lalu `npm run dev`.
Admin: http://localhost:3000/admin

## 4. Deploy Vercel
Push ke GitHub → Import di Vercel → isi semua variabel dari `.env.example` di Settings → Environment Variables.

## 5. Midtrans
Dashboard Midtrans (Sandbox) → Settings → Configuration → **Payment Notification URL**:
`https://DOMAIN-KAMU/api/midtrans/notify`
Pengujian: pilih produk → Bayar → gunakan simulator Sandbox. Status pesanan di /admin berubah ke `paid` otomatis.
Setelah akun disetujui: ganti ke key Production dan set `NEXT_PUBLIC_MIDTRANS_IS_PRODUCTION=true`.

## Keamanan
- /admin dan /api/admin dijaga middleware + cek sesi (cookie httpOnly, 8 jam).
- Harga dihitung di server dari database; webhook diverifikasi signature + nominal.
- Belum ada pembatasan percobaan login (rate limit); tambahkan (mis. Vercel WAF / Upstash) sebelum produksi.

## Update V3.5
Untuk update dari V3.4, ikuti [SECURITY-V3.5.md](SECURITY-V3.5.md) dan jalankan `schema_security_v3.5.sql` sebelum deploy. Opsi remember pelanggan, timeout server, dan passkey menggantikan sesi JWT lama.
