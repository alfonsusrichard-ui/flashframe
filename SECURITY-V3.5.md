# Alfonstore V3.5 — Security & Passkey
Base: alfonstore-v3.4-simplified.zip. Fitur V3.4, tema, PWA admin/customer, chat/push dan data sebelumnya dipertahankan. /rewards tidak ditambahkan kembali.

## Deployment (WAJIB)
1. Backup database Neon dan kode V3.4.
2. Jalankan **schema_security_v3.5.sql** sekali di SQL Editor Neon produksi (setelah migrasi lama). SQL bersifat additive dan dapat dijalankan ulang. Jangan jalankan ulang schema.sql untuk update.
3. Extract dan replace source project GitHub dengan isi ZIP. Jangan hapus/ubah environment variables yang sudah ada. package.json dan package-lock.json harus ikut.
4. Di Vercel pilih Node.js 22.x atau 24.x (SimpleWebAuthn minimal Node 20).
5. Pastikan AUTH_SECRET yang sudah ada panjangnya minimal 32 karakter. Jangan commit secret ke GitHub.
6. Tambahkan Environment Variable `WEBAUTHN_ORIGIN=https://alfonstore.web.id` untuk Production. Jika domain kanonis benar-benar memakai www, isi `https://www.alfonstore.web.id` dan pastikan redirect domain alternatif ke domain itu. Tanpa slash/path, HTTPS wajib kecuali localhost untuk pengujian. Preview deployment tidak bisa memakai passkey domain produksi. Untuk localhost: http://localhost:3000.
7. Deploy ulang. Token JWT versi lama tidak didukung; seluruh pelanggan dan admin harus login satu kali setelah update. Data akun dan pesanan lama tidak dihapus. Tidak ada kredensial passkey lama dari V3.4.

## Kebijakan sesi
| Jenis | Tanpa aktivitas | Meninggalkan tab | Maksimum |
| --- | --- | --- | --- |
| Admin | 5 menit | 30 detik | 8 jam |
| Pelanggan normal | 15 menit | 5 menit | 8 jam |
| Pelanggan “Ingat saya 30 hari” | tidak ada idle logout | tidak ada logout tab | 30 hari (tetap, bukan sliding) |

Opsi pelanggan default tidak dicentang dan diberi peringatan hanya untuk perangkat pribadi. Sesi biasa memakai session cookie, sesi ingat saya memakai cookie persisten HttpOnly. Password dan passkey menggunakan policy sama; admin tidak pernah dapat opsi remember. Refresh halaman, polling chat, dan push tidak memperpanjang idle; hanya aktivitas pada tab yang terlihat atau kembali dari tab yang belum melewati batas waktu. Server memeriksa sesi database pada halaman dan endpoint privat. Keluar menghapus sesi server dan cookie. Jika browser mengirim event visibility/pagehide, server memendekkan batas sesi saat tab ditinggalkan; jika browser membekukan proses atau offline sebelum mengirim, batas idle server 5/15 menit tetap berlaku. Logout satu tab berlaku untuk semua tab dengan sesi role yang sama; penyingkatan tab dapat memengaruhi tab lain. Push notification tetap bekerja seperti sebelumnya (notifikasi umum; membaca chat perlu login).

## Cara penggunaan
- Pelanggan: /akun > centang Ingat saya bila di perangkat pribadi, lalu masuk dengan password/passkey.
- Pelanggan yang sudah login: Akun Saya > Keamanan > Passkey > masukkan password akun > Tambahkan passkey. Beri nama passkey opsional. Pilih sidik jari/wajah/PIN/kunci keamanan yang tersedia di perangkat.
- Admin: Dashboard > Pengaturan > Keamanan > Passkey, atau gunakan tombol passkey di /admin/login setelah pendaftaran.
- Pengelolaan daftar/hapus passkey memerlukan sesi yang valid; penambahan/penghapusan juga meminta password. Maksimal 10 passkey. Menghapus passkey mencegah login berikutnya dengan credential tersebut, bukan menghapus data biometrik atau login sesi aktif lainnya.
- Ubah password pelanggan mengakhiri seluruh sesi pelanggan. Reset password melalui email juga menghapus passkey terdaftar agar akun dapat dipulihkan dengan aman. Perubahan ADMIN_EMAIL atau ADMIN_PASSWORD_HASH membuat sesi dan passkey admin lama tidak berlaku.
- Browser tanpa WebAuthn tetap menggunakan password.

## Pemeriksaan setelah deploy
- Admin login password, pindah tab >30 detik, kembali dan pastikan harus masuk ulang.
- Pelanggan login normal, diam >15 menit, pastikan API privat menolak sesi kedaluwarsa.
- Centang Ingat saya, login dan tutup/buka browser kembali setelah >15 menit pada perangkat pribadi. Logout manual lalu pastikan tidak dapat membuka riwayat pesanan sebelum login.
- Daftar passkey di Keamanan, logout, tekan Masuk dengan passkey. Coba pembatalan prompt, hapus passkey, dan password sebagai fallback.
- Coba akun admin dan pelanggan terpisah; passkey tidak dapat melintasi role.
- Uji checkout, invoice, chat, push dan PWA. Tidak ada perubahan skema pesanan/loyalty.
- Build/kompilasi lokal telah berhasil saat pembuatan, tetapi Neon produksi dan verifikasi biometrik perangkat fisik belum diuji. Log build tanpa DATABASE_URL menunjukkan database lokal tidak terhubung. Lakukan pengujian di deployment staging/DB test sebelum mengandalkan keamanan produksi.

## Teknis
Paket @simplewebauthn v13.3.0 server/browser, challenge acak sekali pakai 2 menit, verifikasi origin, RP ID, user verification, signature dan counter; password konfirmasi untuk pendaftaran/penghapusan. Public key tersimpan di DB, private key dan biometrik tidak dikirim ke Alfonstore. Session ID dibungkus JWT yang ditandatangani, waktu idle/absolute diverifikasi server. Opsi remember bersifat pengurangan keamanan secara sadar, bukan jaminan keamanan 30 hari.
