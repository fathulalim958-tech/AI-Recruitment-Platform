# AI Recruitment — Platform Rekrutmen & Wawancara Berbasis AI

AI Recruitment adalah platform rekrutmen dan wawancara berbasis kecerdasan buatan untuk **1 perusahaan** yang menghubungkan **Kandidat (`user`)** dan **Tim HR Perusahaan (`company`)**. Platform menyediakan alur terpadu dari publikasi lowongan perusahaan, pendaftaran kandidat, analisis CV, wawancara AI 3D berbasis suara + kamera live, hingga peninjauan dan keputusan akhir oleh tim HR.

---

## Akun & Autentikasi (2 Role)

Platform ini mendukung tepat **2 peran publik**:
1. **`user` (Pencari Kerja)** — Buat CV ATS-friendly, Analisis CV berbasis AI, jelajahi & lamar lowongan pekerjaan aktif, ikuti wawancara AI 3D berbasis suara + kamera live, pantau status & riwayat lamaran di **Lamaran Saya**, serta lihat riwayat wawancara dan analitik performa.
2. **`company` (Perusahaan)** — Mengelola profil perusahaan, mempublikasikan lowongan kerja beserta bobot penilaian, meninjau pelamar, AI CV Screening, merespon hasil wawancara AI dan memperbarui status lamaran kandidat secara real-time, perbandingan kandidat, dan laporan rekrutmen (PDF/Excel CSV).

> **Catatan Konsep 1 Perusahaan & Login Cepat:**
>
> - Platform ini dirancang khusus untuk **1 perusahaan** (registrasi akun `company` kedua otomatis ditolak jika perusahaan sudah terdaftar).
> - Tersedia fitur **Login Cepat (1 Klik)** di halaman masuk untuk **Kandidat** (`POST /api/auth/quick-login` dengan `role: 'user'`) dan **Perusahaan / HR** (`role: 'company'`).
> - Jika database masih kosong, login cepat otomatis membuat akun awal sehingga aplikasi langsung dapat digunakan.
> - Buka `http://localhost:5174` (Landing Page publik), lalu klik **Masuk** untuk menggunakan login cepat atau mendaftar sebagai kandidat.

---

## Fitur Utama

### 1. Public Landing Page
- Menjelaskan manfaat platform, cara kerja 3 langkah, fitur unggulan, perbedaan keuntungan untuk Pencari Kerja dan Perusahaan, serta tombol **Masuk** dan **Mulai Sekarang**.

### 2. Dashboard & Fitur Pencari Kerja (`user`)
- **Ringkasan (Dashboard):** Statistik nyata dari SQL (total wawancara, rata-rata skor, kelengkapan profil), daftar lowongan aktif dari perusahaan terdaftar, dan aktivitas wawancara terbaru.
- **Buat CV (CV Builder):** Membuat CV ATS-friendly dengan pilihan template (`modern` & `ATS Klasik`), pratinjau A4 langsung, **Checklist Kesiapan ATS live (0–100%)**, sinkronisasi otomatis dari profil, ekspor PDF teks murni (`jsPDF`), serta unggah & analisis 1-klik.
- **Analisis CV:** Upload drag-and-drop PDF/DOCX (maks. 5 MB), ekstraksi fakta eksplisit, skor kecocokan, daftar kualifikasi yang belum tercantum (*bullet list*), langkah perbaikan CV (*numbered list*), dan ekspor PDF.
- **Lowongan Pekerjaan & Wawancara AI:**
  1. Jelajahi daftar lowongan kerja aktif dari perusahaan terdaftar (dengan pencarian & filter perusahaan).
  2. Pilih lowongan untuk masuk ke halaman **Upload CV & Konfirmasi** (wajib mengunggah CV PDF/DOCX sebagai bahan pembahasan wawancara).
  3. Masuk ke ruang **Wawancara AI Adaptif 3D** bertema gelap imersif dengan:
     - **Kamera Live (Picture-in-Picture)** seperti wawancara video sungguhan dengan tombol On/Off.
     - **Jawaban Suara Otomatis (Voice-to-Text Auto-Send)** menggunakan Groq Whisper STT — setelah selesai berbicara, suara otomatis diubah ke teks dan langsung dikirim ke pewawancara AI.
     - **Tombol On/Off Subtitle & Transkrip** yang dapat diatur kapan saja selama sesi berlangsung.
- **Lamaran Saya:** Memantau seluruh lamaran pekerjaan yang dikirim secara real-time dari SQL, lengkap dengan 5 status (*Lamaran Terkirim*, *Sedang Ditinjau*, *Seleksi Lanjutan*, *Diterima*, *Ditolak*), *progress stepper*, *timeline* riwayat perubahan status (`application_status_logs`), notifikasi otomatis saat status berubah, serta fitur **hapus** khusus untuk lamaran yang sudah mencapai tahap akhir (*Diterima* / *Ditolak*).
- **Riwayat Wawancara & Detail:** Filter perusahaan/status, pencarian, paginasi, evaluasi per jawaban (*Kelebihan*, *Kekurangan*, *Rekomendasi Belajar*), ekspor PDF, serta fitur **hapus** untuk setiap sesi wawancara.
- **Analisis Performa:** Grafik tren skor antar sesi dan rincian skor kompetensi (Komunikasi, Problem Solving, Technical Skill, Pemahaman Konsep, Relevansi).

### 3. Dashboard & Fitur Perusahaan (`company`)
- **Dashboard HR:** 6 KPI rekrutmen SQL, Funnel Rekrutmen, pelamar terbaru, wawancara terbaru, dan lowongan aktif.
- **Profil & Pengaturan Perusahaan:** Identitas publik perusahaan, bidang industri, kontak, website, alamat, serta pengaturan keamanan & preferensi wawancara.
- **Lowongan Kerja:** Tambah, edit, aktifkan/nonaktifkan, arsipkan, hapus lowongan, serta atur 5 bobot penilaian wawancara AI (total 100%).
- **Daftar Pelamar & Tinjau HR:** Toggle tampilan **List | Kanban (Drag & Drop)** lintas 6 kolom pipeline (`Lamaran Terkirim`, `Menunggu Wawancara`, `Sedang Ditinjau`, `Seleksi Lanjutan`, `Diterima`, `Ditolak`), **Aksi Massal (Bulk Status Update)**, **Blind Screening Mode (Anti-Bias)**, **Export CSV** sesuai filter aktif (otomatis menghormati Blind Mode), kartu **AI Executive Summary** di atas detail pelamar, tombol cepat **Salin Email & WhatsApp**, serta catatan HR dan notifikasi otomatis ke akun User.
- **Navigasi Cepat:** **Command Palette (`Ctrl+K` / tombol ikon Search di header)** untuk lompat cepat antar menu dan langsung mencari pelamar, serta tombol **Back to Top** global di semua halaman.
- **Hasil Wawancara & Penjadwalan:** Tinjau hasil wawancara AI, **respon & ubah status lamaran langsung** dari daftar hasil wawancara (terintegrasi ke SQL & notifikasi User), serta kelola jadwal wawancara lanjutan HR.
- **Seleksi CV, Perbandingan Kandidat & Laporan Rekrutmen:** Penjelasan kecocokan spesifik lowongan, perbandingan antar kandidat, serta ekspor laporan **PDF** dan **Excel (CSV)**.

---

## Teknologi & Arsitektur

- **Frontend:** React 19, Vite 8, Tailwind CSS v4, Three.js (`@react-three/fiber`, `@react-three/drei`), `jspdf`, `lucide-react`.
- **Backend:** Node.js, Express 4, Helmet, CORS, Rate Limiting, Multer (validasi memori), `pdf-parse`, `mammoth`, `bcryptjs` (hash password), dan Zod.
- **Database (PostgreSQL — Tanpa phpMyAdmin/MySQL):**
  - Mendukung server PostgreSQL eksternal melalui `DATABASE_URL` (`pg`), serta dilengkapi mesin PostgreSQL tersemat (`@electric-sql/pglite`) otomatis di `data/pgdata` pada root repository bila `DATABASE_URL` belum diisi. Lokasi dapat diubah dengan `PGLITE_DATA_DIR`.
  - Tidak memerlukan export/import ke phpMyAdmin karena menggunakan sintaks PostgreSQL dan migrasi SQL otomatis.
  - Skema relasional di `server/src/db/migrations/001_init.sql` mencakup **22 tabel** untuk akun, profil, lowongan, lamaran, CV, wawancara, penilaian, materi belajar, notifikasi, dan audit.
- **AI Engine & Keamanan:** Groq LLM + Groq Whisper (`whisper-large-v3-turbo`) dengan validasi skema Zod, timeout, retry terbatas, isolasi data antar-perusahaan (`company_id`), dan tanpa mengekspos API key di frontend.

### Kegunaan teknologi utama

- **React** membangun UI berbasis komponen dan tampilan berbeda untuk kandidat maupun perusahaan.
- **Vite** menjalankan frontend saat development dan membuat bundle produksi.
- **Tailwind CSS** menyediakan styling responsif; **Three.js** digunakan untuk avatar pewawancara 3D.
- **Framer Motion** menyediakan animasi UI, sedangkan **Lucide React** menyediakan ikon.
- **Express** menangani REST API, autentikasi, validasi, dan akses data.
- **PGlite** menyediakan PostgreSQL lokal tanpa server database terpisah. Untuk deployment, backend juga bisa memakai server PostgreSQL eksternal.
- **Groq** menyediakan model bahasa untuk analisis CV/wawancara adaptif serta model Whisper untuk transkripsi suara.
- **pdf-parse** dan **Mammoth** mengekstrak teks CV PDF dan DOCX; **jsPDF** membantu membuat laporan PDF di frontend.

### Alur teknis singkat

1. Browser memuat aplikasi React di `http://localhost:5174`.
2. Frontend mengirim permintaan ke endpoint REST dengan prefix `/api`; pada development Vite mem-proxy permintaan tersebut ke backend `http://localhost:3001`.
3. Backend memvalidasi permintaan, menjalankan query/transaksi PostgreSQL, dan memanggil Groq dari sisi server untuk fitur AI.
4. Backend mengembalikan hasil ke frontend. API key Groq tidak dikirim ke browser.

### Struktur folder

```text
src/
  components/       Komponen UI bersama
  contexts/         State aplikasi dan autentikasi
  layouts/          Layout dashboard
  pages/            Halaman kandidat dan perusahaan
  services/         Klien API frontend
server/
  src/
    config/         Konfigurasi environment
    controllers/    Logika endpoint API
    db/             Koneksi database dan migrasi SQL
    middleware/     Autentikasi dan penanganan error
    routes/         Pemetaan endpoint API
    services/       Layanan AI, CV, wawancara, dan laporan
```

### Keamanan dan penyimpanan

- Password disimpan sebagai hash, bukan sebagai teks biasa.
- API key Groq harus disimpan di `server/.env`, tidak di kode frontend atau repository.
- Akses data perusahaan dibatasi berdasarkan `company_id`.
- Database PGlite lokal disimpan di `data/pgdata` pada root repository. Cadangkan folder ini jika berisi data yang perlu dipertahankan.

---

## Prasyarat

- **Node.js** yang kompatibel dengan Vite 8 (disarankan Node.js 20.19+ atau 22.12+).
- **npm**, biasanya sudah terpasang bersama Node.js.
- **Groq API key** untuk menggunakan layanan AI dan transkripsi Groq.
- Opsional: server PostgreSQL eksternal jika tidak menggunakan PGlite lokal.

## Cara Menjalankan Proyek

Jalankan semua perintah dari folder root proyek.

1. **Instal dependensi frontend dan backend:**
   ```powershell
   npm install
   npm install --prefix server
   ```

2. **Buat konfigurasi backend** dari file contoh:
   ```powershell
   Copy-Item server\.env.example server\.env
   ```
   Buka `server/.env`, lalu isi `GROQ_API_KEY` dengan API key Groq Anda. Biarkan `DATABASE_URL` kosong untuk menggunakan PGlite lokal, atau isi connection string PostgreSQL eksternal.

3. **Jalankan migrasi secara manual (opsional):**
   ```powershell
   npm --prefix server run migrate
   ```
   Migrasi skema juga dijalankan otomatis saat backend mulai.

4. **Jalankan frontend dan backend bersamaan:**
   ```powershell
   npm run dev
   ```
   Buka **http://localhost:5174**. Backend berjalan di **http://localhost:3001**. Tekan `Ctrl+C` untuk menghentikan proses.

5. **Buat akun dan coba alur aplikasi:**
   - Daftarkan akun Pencari Kerja dan/atau Perusahaan dari landing page.
   - Sebagai Perusahaan, lengkapi profil lalu buat dan aktifkan lowongan.
   - Sebagai Pencari Kerja, lengkapi profil/CV, pilih lowongan aktif, lalu kirim lamaran.
   - Mulai sesi wawancara AI dan tinjau hasilnya melalui riwayat wawancara.

Tidak ada akun default yang di-*hardcode*. Akun dibuat melalui halaman registrasi. Untuk memeriksa status backend, buka `http://localhost:3001/api/health`.

## Konfigurasi Environment

Variabel disimpan di `server/.env`. Nilai default berikut berasal dari `server/.env.example`:

| Variabel | Default | Keterangan |
| --- | --- | --- |
| `PORT` | `3001` | Port backend Express. |
| `CLIENT_ORIGIN` | `http://localhost:5174` | Origin frontend yang diizinkan oleh CORS. |
| `DATABASE_URL` | kosong | Connection string PostgreSQL eksternal. Kosong berarti menggunakan PGlite lokal. |
| `PGLITE_DATA_DIR` | `data/pgdata` | Folder data PGlite lokal (path relatif dihitung dari root repository). Backend tidak berpindah otomatis ke folder database lain jika folder ini gagal dibuka. |
| `GROQ_API_KEY` | — | API key Groq untuk fitur AI dan transkripsi. Jangan commit nilai rahasia ini. |
| `GROQ_CHAT_MODEL` | `llama-3.3-70b-versatile` | Model utama untuk permintaan chat AI. |
| `GROQ_FALLBACK_MODELS` | beberapa model | Daftar model alternatif, dipisahkan dengan koma. |
| `GROQ_TRANSCRIPTION_MODEL` | `whisper-large-v3-turbo` | Model transkripsi suara Groq. |
| `AI_REQUEST_TIMEOUT_MS` | `25000` | Batas waktu permintaan AI dalam milidetik. |

## Perintah Pengembangan dan Verifikasi

Jalankan dari folder root proyek:

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Menjalankan frontend Vite dan backend Express bersamaan. |
| `npm run dev:client` | Menjalankan frontend saja. |
| `npm run dev:server` | Menjalankan backend saja dalam mode pemantauan perubahan file. |
| `npm run lint` | Menjalankan Oxlint pada kode frontend dan backend. |
| `npm run build` | Membuat build frontend produksi di folder `dist/`. |
| `npm run preview` | Menyajikan build frontend untuk pratinjau lokal. |
| `npm run test:api` | Menjalankan API smoke test. |
| `npm --prefix server run migrate` | Menjalankan migrasi database secara manual. |
| `npm --prefix server start` | Menjalankan backend tanpa mode pemantauan perubahan. |

Untuk pratinjau build produksi, jalankan `npm run build`, kemudian `npm run preview`. Backend tetap perlu dijalankan terpisah, misalnya dari terminal lain dengan `npm --prefix server start`.

## Pemecahan Masalah

- **Port sudah digunakan:** hentikan proses lain yang memakai port `5174` atau `3001`; port frontend development diatur di `vite.config.js`.
- **Frontend tidak dapat mengakses API:** pastikan backend berjalan dan `CLIENT_ORIGIN` sesuai dengan alamat frontend. Periksa `http://localhost:3001/api/health`.
- **Fitur AI tidak bekerja:** pastikan `GROQ_API_KEY` valid di `server/.env`, lalu mulai ulang backend.
- **Lowongan lama tidak terlihat:** periksa log backend untuk direktori setelah `[DB] Menggunakan database PGlite`, lalu set `PGLITE_DATA_DIR` ke folder database lama yang benar. Jangan hapus atau pindahkan folder database sebelum mencadangkannya.
- **Perlu mencadangkan data lokal:** hentikan backend terlebih dahulu, lalu cadangkan folder `data/pgdata` (atau folder yang ditentukan oleh `PGLITE_DATA_DIR`).

## Daftar Endpoint REST API

Semua endpoint berikut menggunakan prefix `/api`:

### Autentikasi & Sistem
- `GET /api/health` — Status server, engine SQL, dan koneksi Groq AI
- `GET /api/auth/meta` — Metadata publik perusahaan aktif (mode 1 perusahaan)
- `POST /api/auth/register` — Registrasi akun (`user`; akun `company` dibatasi 1 perusahaan)
- `POST /api/auth/login` — Login dengan email dan password
- `POST /api/auth/quick-login` — Login cepat 1 klik untuk `user` atau `company`
- `POST /api/auth/logout` — Hapus sesi login
- `GET /api/auth/me` — Data akun aktif & notifikasi
- `PUT /api/auth/password` — Ubah password akun

### Pencari Kerja (`user`)
- `GET /api/candidate/dashboard` — Statistik, lowongan aktif, & aktivitas terbaru
- `GET / PUT /api/candidate/profile` — Baca & perbarui biodata kandidat
- `GET /api/candidate/companies` — Daftar perusahaan aktif beserta lowongan aktif
- `GET / POST /api/candidate/applications` & `DELETE /api/candidate/applications/:id` — Lihat daftar & riwayat status lamaran, kirim lamaran, serta hapus lamaran tahap akhir (*Diterima* / *Ditolak*)
- `GET /api/candidate/analytics` — Tren skor & rata-rata dimensi kompetensi
- `POST /api/cv/upload`, `POST /api/cv/analyze`, `PUT /api/cv/:analysisId/confirm`, `GET /api/cv`, `DELETE /api/cv/:analysisId`, `DELETE /api/cv/document/:docId`
- `POST /api/interview/start`, `POST /api/interview/answer`, `POST /api/interview/finish`, `GET /api/interview/history`, `GET /api/interview/:id`, `DELETE /api/interview/:id`
- `POST /api/speech/transcribe` — Transkripsi suara ke teks (Groq Whisper)

### Perusahaan (`company` — data terisolasi per `company_id`)
- `GET /api/company/dashboard` — KPI rekrutmen, funnel, pelamar & wawancara terbaru
- `GET / PUT /api/company/profile` — Kelola profil perusahaan
- `GET / POST /api/company/jobs`, `PUT /api/company/jobs/:id`, `PATCH /api/company/jobs/:id/status`, `DELETE /api/company/jobs/:id`
- `GET /api/company/applicants`, `GET /api/company/applicants/:applicationId`, `PUT /api/company/applicants/:applicationId/review`
- `GET /api/company/cv-screening`, `GET /api/company/comparison`, `GET /api/company/reports`
- `GET / PUT /api/company/settings` — Konfigurasi bahasa wawancara, jumlah pertanyaan, rubrik, & retensi data
