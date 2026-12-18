import { sql } from './db';
export const LEGAL = {
  'syarat-ketentuan': { key: 'legal_terms', title: 'Syarat dan Ketentuan', body: `Terakhir diperbarui: (isi tanggal)

## 1. Tentang Kami
AlfonStore adalah toko produk digital (aplikasi dan layanan premium) yang berlokasi di Yogyakarta. Dengan memesan di website ini, kamu menyetujui syarat dan ketentuan berikut.

## 2. Pemesanan
- Pemesanan dilakukan melalui website dengan memilih produk dan paket, lalu mengisi data yang diminta dengan benar (nama, nomor WhatsApp, dan email bila diperlukan).
- Setiap pesanan memiliki ID pesanan yang dapat dipakai untuk mengecek status.
- Harga dan stok dapat berubah sewaktu-waktu tanpa pemberitahuan sebelumnya.

## 3. Pembayaran
- Pembayaran dilakukan melalui metode yang tersedia di halaman pembayaran.
- Pada pembayaran manual, transfer harus sesuai nominal yang tertera, termasuk kode unik, sebelum batas waktu yang ditentukan. Pesanan yang tidak dibayar sampai batas waktu akan kedaluwarsa otomatis.
- Pesanan diproses setelah pembayaran kami verifikasi pada jam operasional.

## 4. Pengiriman Produk Digital
- Produk dikirim secara digital melalui WhatsApp atau email yang kamu daftarkan.
- Lama proses bergantung pada produk dan antrean pesanan. Kami akan memberi kabar bila ada keterlambatan.
- Pastikan nomor WhatsApp dan email yang kamu isi benar dan aktif. Kesalahan pengisian data menjadi tanggung jawab pembeli.

## 5. Penggunaan Produk
- Produk digunakan sesuai ketentuan masing-masing platform penyedia layanan.
- Kamu dilarang menyalahgunakan, menjual ulang, atau membagikan produk tanpa izin kami.
- Kami berhak menghentikan layanan bila terjadi pelanggaran ketentuan.

## 6. Garansi dan Pengembalian
Garansi (bila ada) mengikuti keterangan pada masing-masing produk. Ketentuan pengembalian dana dijelaskan pada halaman Kebijakan Pengembalian.

## 7. Batasan Tanggung Jawab
Kami tidak bertanggung jawab atas gangguan atau perubahan kebijakan dari platform penyedia layanan yang berada di luar kendali kami. Kami akan membantu mencari solusi semaksimal mungkin.

## 8. Perubahan Ketentuan
Ketentuan ini dapat diperbarui sewaktu-waktu. Versi terbaru selalu tersedia di halaman ini.

## 9. Kontak
Pertanyaan dapat disampaikan melalui WhatsApp {{WA}} atau Instagram @alfonstoreofficial.` },
  'kebijakan-privasi': { key: 'legal_privacy', title: 'Kebijakan Privasi', body: `Terakhir diperbarui: (isi tanggal)

## 1. Data yang Kami Kumpulkan
- Data pesanan: nama, nomor WhatsApp, email (bila diperlukan), serta produk dan paket yang dipesan.
- Data akun (bila kamu mendaftar): nama, email, nomor WhatsApp, dan password yang disimpan dalam bentuk terenkripsi (hash).
- Data teknis dasar seperti alamat IP untuk keamanan dan pencegahan penyalahgunaan.

## 2. Tujuan Penggunaan Data
- Memproses dan mengirimkan pesanan.
- Menghubungi kamu terkait pesanan melalui WhatsApp atau email.
- Menampilkan riwayat pesanan dan menjaga keamanan layanan.

## 3. Penyimpanan dan Keamanan
Data disimpan pada layanan basis data dan hosting pihak ketiga yang kami gunakan untuk menjalankan website. Kami berupaya menjaga keamanan data, namun tidak ada sistem yang sepenuhnya bebas risiko.

## 4. Pihak Ketiga
Untuk menjalankan layanan, data tertentu dapat diproses oleh penyedia layanan seperti hosting, basis data, layanan pesan untuk notifikasi admin, layanan email, layanan obrolan langsung, dan penyedia pembayaran apabila diaktifkan. Kami tidak menjual data pribadimu.

## 5. Cookie dan Penyimpanan Lokal
Website memakai cookie untuk sesi login, dan penyimpanan lokal di browser untuk menampilkan riwayat pesanan di perangkatmu.

## 6. Hak Kamu
Kamu dapat meminta perubahan atau penghapusan data akun dan pesananmu dengan menghubungi kami.

## 7. Kontak
WhatsApp {{WA}} atau Instagram @alfonstoreofficial.` },
  'pengembalian': { key: 'legal_refund', title: 'Kebijakan Pengembalian', body: `Terakhir diperbarui: (isi tanggal)

## 1. Prinsip Umum
Produk kami berupa produk digital yang langsung dapat digunakan, sehingga pada dasarnya tidak dapat dikembalikan setelah pesanan dikirim dan berhasil diaktifkan.

## 2. Kondisi yang Dapat Diproses
- Produk tidak dapat digunakan atau tidak sesuai dengan yang dipesan karena kesalahan dari pihak kami.
- Pesanan sudah dibayar tetapi tidak dapat dikirim karena stok habis atau kendala dari kami (dana dikembalikan penuh atau diganti produk setara).
- Pembayaran ganda untuk pesanan yang sama.

## 3. Kondisi yang Tidak Dapat Diproses
- Perubahan pikiran setelah produk dikirim.
- Kesalahan pengisian data oleh pembeli (nomor, email, ID game, atau produk yang salah dipilih). Top up yang sudah masuk ke ID yang diisi pembeli tidak dapat dibatalkan.
- Pelanggaran ketentuan platform penyedia oleh pembeli.

## 4. Cara Mengajukan
- Hubungi kami lewat WhatsApp {{WA}} dengan menyebutkan ID pesanan.
- Sertakan penjelasan kendala dan bukti (tangkapan layar) bila ada.
- Batas pengajuan: (isi, misalnya 1x24 jam setelah produk dikirim).

## 5. Proses
Pengajuan kami tinjau pada jam operasional. Bila disetujui, pengembalian dana dilakukan ke rekening atau e-wallet asal dengan waktu yang kami informasikan.` },
};
async function override(key) {
  try { const [r] = await sql`select value from settings where key=${key}`; return typeof r?.value === 'string' && r.value.trim() ? r.value : null; } catch { return null; }
}
export async function getLegalText(slug) {
  const L = LEGAL[slug]; if (!L) return null;
  let wa = ''; try { const [r] = await sql`select value from settings where key='wa'`; if (typeof r?.value === 'string') wa = r.value; } catch {}
  return (await override(L.key) || L.body).replaceAll('{{WA}}', wa ? '+' + wa : '(isi nomor)');
}
export async function getLegalAll() {
  const out = {};
  for (const L of Object.values(LEGAL)) out[L.key] = (await override(L.key)) || L.body;
  return out;
}
