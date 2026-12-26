# AI Recruitment — Platform Rekrutmen & Wawancara Berbasis AI

AI Recruitment adalah platform rekrutmen dan wawancara berbasis kecerdasan buatan untuk **1 perusahaan** yang menghubungkan **Kandidat (`user`)** dan **Tim HR Perusahaan (`company`)**. Platform menyediakan alur terpadu mulai dari landing page scrollytelling, publikasi lowongan, pendaftaran kandidat, analisis CV berbasis AI, wawancara AI 3D berbasis suara + kamera wajib aktif dengan deteksi wajah, hingga perbandingan kandidat dan laporan rekrutmen PDF.

---

## Akun & Autentikasi (2 Role)

Platform mendukung tepat **2 peran publik**:
1. **`user` (Pencari Kerja)** — Buat CV ATS-friendly, Analisis CV berbasis AI (termasuk Radar Chart 6 indikator kompetensi), jelajahi & lamar lowongan aktif, ikuti wawancara AI 3D berbasis suara (5 pertanyaan adaptif + kamera wajib aktif), pantau status di **Lamaran Saya**, serta lihat riwayat wawancara dan analitik performa.
2. **`company` (Perusahaan / HR)** — Mengelola profil perusahaan, mempublikasikan lowongan beserta bobot penilaian, meninjau pelamar, membandingkan 2–5 kandidat (CV & Wawancara AI), melihat **Laporan Rekrutmen** interaktif, dan mengekspor laporan PDF.

> **Catatan Konsep 1 Perusahaan & Login Cepat:**
> - Platform dirancang untuk **1 perusahaan** (registrasi akun `company` kedua otomatis ditolak).
> - Tersedia fitur **Login Cepat (1 Klik)** di halaman masuk (aktifkan dengan `ENABLE_QUICK_LOGIN=true` di `server/.env`):
>   - **Kandidat (`user`):** `kandidat@demo.local`
>   - **Perusahaan / HR (`company`):** `hr@perusahaan.local`
> - Buka `http://localhost:5174` (Landing Page publik), lalu klik **Masuk** untuk login cepat atau mendaftar sebagai kandidat.

---

## Fitur Utama

### 1. Public Landing Page (Scrollytelling)
- Desain modern adaptif **Light & Dark Mode** dengan navbar glassmorphism dan scroll progress bar (`Framer Motion`).
- **Hero Section 2 kolom** dengan ambient glow mengikuti kursor, toggle bahasa kartu **ID / EN**, simulasi scanning CV, audio waveform, dan efek mengetik pertanyaan.
- **Alur Kerja Scrollytelling 4 Tahap** (sticky split-screen), **Bento Grid Kemampuan** dengan efek spotlight hover, dan **Role Switcher** (*Pengalaman Kandidat* / *Ruang Kerja Tim HR*).

### 2. Dashboard & Fitur Pencari Kerja (`user`)
- **Ringkasan (Dashboard):** KPI skor dengan **Donut Progress Ring** minimalis, kartu **CV Competency Analysis** (Radar Chart 6 indikator: *Technical Skills*, *Work Experience*, *Education*, *Problem Solving*, *Communication Evidence*, *Leadership Evidence*), daftar status lamaran, dan modal **Detail** undangan wawancara lanjutan.
- **Buat CV (CV Builder):**
  - 1 template **ATS Klasik** rapi (header tengah, garis bawah penuh, periode rata kanan, *Experience* & *Education* otomatis terurai dari profil, *Skills & Languages* ringkas).
  - Tombol **Isi Otomatis** (siklus *Frontend Developer → Backend Developer → Data Analyst*) lengkap dengan bukti **Leadership & Communication Evidence**, sementara data diri tetap mengikuti profil akun.
  - Pratinjau A4 langsung, **Checklist Kesiapan ATS**, sinkronisasi profil, ekspor PDF (`jsPDF`), dan tombol **Simpan & Analisis AI**.
- **Analisis CV:**
  - Upload drag-and-drop PDF/DOCX (maks. 5 MB), analisis deterministik (`temperature: 0`, bobot tetap **50% keahlian, 30% pengalaman, 20% pendidikan**), dan caching berbasis isi teks CV.
  - Kartu **CV Competency Analysis** (Radar Chart 6 indikator dengan status *Insufficient Evidence* bila bukti tidak memadai).
  - Riwayat analisis CV dan kartu **Pratinjau CV yang Dipilih** (default menampilkan **Teks Asli CV** utuh tanpa diubah/dipotong + tab opsi *Ringkasan Ekstraksi*).
- **Lowongan Pekerjaan & Wawancara AI 3D:**
  - Lihat detail lowongan, unggah CV wajib, lalu masuk ke ruang **Wawancara AI Adaptif 3D** **layar penuh** adaptif Light/Dark mode (dengan toggle tema di bar atas).
  - **5 pertanyaan adaptif** menggunakan Groq LLM (optimasi latensi dengan `maxTokens: 550`, `maxRetries: 0`, `timeoutMs: 9000`).
  - **Suara AI Natural:** Edge TTS (`id-ID-ArdiNeural` / `en-US-AndrewNeural`) dengan *persistent unlocked audio element*, batas timeout cepat 3 detik, dan fallback otomatis ke suara browser (`speechSynthesis`).
  - **Transkripsi Suara Otomatis:** Groq Whisper STT (`whisper-large-v3`).
  - **Kamera Wajib Selalu Aktif:** Tidak ada tombol *Kamera Off* selama sesi berlangsung. Menggunakan deteksi wajah **`@mediapipe/tasks-vision` `FaceDetector`** dengan fallback YCbCr untuk mencegah false-positive.
  - **Pengurangan Skor Pelanggaran Nyata:** Pelanggaran langsung memotong skor akhir wawancara:
    - Wajah Hilang: **`-4`** poin / kejadian
    - Multi-Wajah: **`-10`** poin / kejadian
    - Pindah Tab: **`-8`** poin / kejadian
- **Lamaran Saya, Riwayat Wawancara & Analisis Performa:** Pantau status lamaran real-time, buka transkrip & evaluasi lengkap, ekspor PDF, dan lihat tren perkembangan skor.

### 3. Dashboard & Fitur Perusahaan (`company`)
- **Lowongan Kerja:** Tabel 7 kolom profesional (`Posisi`, `Departemen`, `Lokasi & Tipe Kerja`, `Pelamar`, `Bobot Penilaian`, `Status`, `Aksi ⋯`).
- **Daftar Pelamar & Tinjau HR:**
  - Status khusus HRD **`Belum Ditinjau`** (menggantikan *Sedang Ditinjau* di sisi HR).
  - Kolom **`Skor Total`** (`40% CV + 60% Wawancara AI`), tata letak *Profil Kandidat* dan *Hasil Lamaran* tersusun atas-bawah.
  - Kartu **AI Executive Summary** menampilkan rumus skor gabungan sekaligus **rincian pengurangan pelanggaran** bila terdeteksi.
  - Kartu **Hasil Deteksi Wajah & Integritas**, **Summary Hasil Wawancara**, **Transkrip Wawancara**, serta tombol **Unduh Laporan PDF**.
  - Modal tinjau lamaran mempertahankan *Status Lamaran* & *Nama Peninjau HR* saat memilih **`Seleksi Lanjutan`** (dengan input jadwal wawancara inline).
- **Perbandingan Kandidat:**
  - Bandingkan 2–5 kandidat pada posisi yang sama, otomatis diurutkan dari **Skor Gabungan tertinggi** (`40% CV + 60% Wawancara AI`).
  - Grafik **kanan-kiri**: *Radar Chart Wawancara AI | Radar Chart Analisis CV* dan *Bar Chart Wawancara AI | Bar Chart Analisis CV*.
  - Parameter perbandingan CV disesuaikan dengan **3 aspek kecocokan lowongan** (`Keahlian 50%`, `Pengalaman 30%`, `Pendidikan 20%`) agar selaras langsung dengan `Skor Kesesuaian CV` (`cv_analyses.match_score`).
  - Matriks perbandingan skor mencakup baris **`Pengurangan Pelanggaran`**, klik sel untuk melihat bukti jawaban (Q&A) & metrik integritas.
  - Kartu **Rekomendasi AI Rekrutmen** beserta alasan pemilihan, peringkat kandidat, dan **Ekspor PDF**.
- **Laporan Rekrutmen:**
  - 2 kartu KPI (**Total Lamaran Masuk** & **Wawancara Selesai**).
  - **Bar Chart Total Pelamar per Lowongan** (interaktif, klik bar untuk membuka drawer kandidat).
  - Tabel full-width **Lamaran per Lowongan** dengan kolom pencarian lowongan.
  - **Slide-Over Detail Drawer** menampilkan daftar kandidat dengan **Skor ATS CV** & **Skor Wawancara AI** terpisah, dropdown ubah status review *real-time*, serta tombol cepat menuju *Perbandingan Kandidat* & *Lihat Laporan*.
  - **Ekspor PDF** (`jsPDF`) yang selaras dengan tampilan halaman (2 KPI, bar chart vektor, dan tabel).

---

## Teknologi & Arsitektur

- **Frontend:** React 19, Vite 8, Tailwind CSS v4, Framer Motion, Three.js (`@react-three/fiber`, `@react-three/drei`), `@mediapipe/tasks-vision`, `jspdf`, `lucide-react`.
- **Backend:** Node.js, Express 4, Helmet, CORS, Rate Limiting, Multer, `pdf-parse`, `mammoth`, `msedge-tts`, `bcryptjs`, dan Zod.
- **Database (PostgreSQL):**
  - Mendukung PostgreSQL eksternal via `DATABASE_URL` (`pg`), atau PGlite embedded lokal (`@electric-sql/pglite`, default `data/pgdata_live_3` atau sesuai `PGLITE_DATA_DIR`).
  - Skema relasional di `server/src/db/migrations/001_init.sql` (22 tabel) dengan migrasi otomatis saat backend mulai.
- **AI Engine & Keamanan:** Groq LLM + Groq Whisper dengan rotasi API key (`groqKeyPool`), validasi Zod, isolasi `company_id`, dan tanpa mengekspos API key di frontend.

---

## Prasyarat & Cara Menjalankan Proyek

### Prasyarat
- **Node.js** 20.19+ atau 22.12+ (disarankan LTS terbaru)
- **Groq API Key** (untuk analisis CV, wawancara adaptif, dan transkripsi Whisper)
- Opsional: **PostgreSQL server** eksternal jika tidak ingin memakai PGlite lokal

### Langkah Menjalankan
Jalankan dari folder root `Ai-Interview 2.0`:

1. **Instal dependensi frontend & backend:**
   ```powershell
   npm install
   npm install --prefix server
   ```

2. **Siapkan environment backend (`server/.env`):**
   ```powershell
   Copy-Item server\.env.example server\.env
   ```
   Isi `GROQ_API_KEY` (atau `GROQ_API_KEYS`), dan tambahkan `ENABLE_QUICK_LOGIN=true` bila ingin mengaktifkan login cepat untuk testing.

3. **Jalankan frontend & backend:**
   ```powershell
   npm run dev
   ```
   - Frontend: **http://localhost:5174**
   - Backend: **http://localhost:3001** (health check: `http://localhost:3001/api/health`)

4. **Isi data uji demo lengkap (opsional):**
   Hentikan backend terlebih dahulu dengan `Ctrl+C`, lalu jalankan:
   ```powershell
   node server/src/db/seedDemoData.js
   ```
   Script ini menambahkan lowongan **Backend Developer** beserta 3 pelamar lengkap (**SITI RAHMA**, **FATHUL ALIM**, **BUDI SANTOSO**) ke akun HR Quick Login (`hr@perusahaan.local`) lengkap dengan CV, 6 indikator Radar CV, 5 Q&A wawancara, dan skor integritas. Password semua akun demo: `demo12345`.

> **Penting untuk PGlite di Windows:** Selalu hentikan backend menggunakan **`Ctrl+C`** (bukan *force kill*) agar `SIGINT` menutup database PGlite dengan bersih dan mencegah error `Aborted()`. Untuk penggunaan produksi atau keandalan penuh, gunakan PostgreSQL eksternal melalui `DATABASE_URL`.

---

## Konfigurasi Environment (`server/.env`)

| Variabel | Default | Keterangan |
| --- | --- | --- |
| `PORT` | `3001` | Port backend Express. |
| `CLIENT_ORIGIN` | `http://localhost:5174` | Origin frontend yang diizinkan oleh CORS. |
| `ENABLE_QUICK_LOGIN` | `false` | Set `true` untuk mengaktifkan endpoint `/api/auth/quick-login`. |
| `DATABASE_URL` | kosong | Connection string PostgreSQL eksternal. Kosong berarti memakai PGlite lokal. |
| `PGLITE_DATA_DIR` | `data/pgdata_live_3` | Folder data PGlite lokal (relatif dari root repository). |
| `GROQ_API_KEY` / `GROQ_API_KEYS` | — | Satu atau beberapa API key Groq (dipisah koma untuk rotasi otomatis). |
| `GROQ_CHAT_MODEL` | `llama-3.3-70b-versatile` | Model utama LLM. |
| `GROQ_FALLBACK_MODELS` | beberapa model | Daftar model fallback (dipisah koma). |
| `GROQ_TRANSCRIPTION_MODEL` | `whisper-large-v3` | Model transkripsi suara Whisper. |
| `EDGE_TTS_VOICE_ID` | `id-ID-ArdiNeural` | Suara Edge TTS Bahasa Indonesia. |
| `EDGE_TTS_VOICE_EN` | `en-US-AndrewNeural` | Suara Edge TTS Bahasa Inggris. |
| `AI_REQUEST_TIMEOUT_MS` | `25000` | Timeout default permintaan AI (milidetik). |

---

## Perintah Pengembangan

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Menjalankan frontend Vite & backend Express bersamaan. |
| `npm run dev:client` | Menjalankan frontend saja. |
| `npm run dev:server` | Menjalankan backend dalam mode watch. |
| `npm run build` | Build frontend produksi ke `dist/`. |
| `npm run preview` | Pratinjau build produksi secara lokal. |
| `npm run lint` | Menjalankan linter pada frontend dan backend. |
| `npm --prefix server start` | Menjalankan backend secara langsung. |
| `npm --prefix server run migrate` | Menjalankan migrasi database secara manual. |
| `node server/src/db/seedDemoData.js` | Menambahkan seed data uji lengkap ke database aktif. |

---

## Daftar Endpoint REST API (Prefix `/api`)

### Autentikasi & Sistem
- `GET /api/health` — Status server, database, dan pool Groq API key
- `GET /api/auth/meta` — Metadata publik perusahaan aktif
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/quick-login`, `POST /api/auth/logout`
- `GET /api/auth/me`, `PUT /api/auth/password`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`

### Pencari Kerja (`user`)
- `GET /api/candidate/dashboard` — Ringkasan KPI, lowongan aktif, dan `latestCvAnalysis`
- `GET / PUT /api/candidate/profile` — Biodata kandidat
- `GET /api/candidate/companies` — Daftar perusahaan & lowongan aktif
- `GET / POST /api/candidate/applications`, `DELETE /api/candidate/applications/:id`
- `GET /api/candidate/analytics`, `GET /api/candidate/learning`, `PUT /api/candidate/learning/:materialId`
- `POST /api/cv/upload`, `POST /api/cv/analyze`, `PUT /api/cv/:analysisId/confirm`, `GET /api/cv`, `DELETE /api/cv/:analysisId`, `DELETE /api/cv/document/:docId`
- `POST /api/interview/start`, `POST /api/interview/answer`, `POST /api/interview/finish`, `GET /api/interview/history`, `GET /api/interview/:id`, `DELETE /api/interview/:id`
- `POST /api/speech/transcribe` — Transkripsi suara ke teks (Groq Whisper)
- `POST /api/speech/tts` — Sintesis suara AI (Edge TTS `id-ID-ArdiNeural` / `en-US-AndrewNeural`)

### Perusahaan (`company` — terisolasi per `company_id`)
- `GET /api/company/dashboard`, `GET / PUT /api/company/profile`, `GET / PUT /api/company/settings`
- `GET / POST /api/company/jobs`, `PUT /api/company/jobs/:id`, `PATCH /api/company/jobs/:id/status`, `DELETE /api/company/jobs/:id`
- `GET /api/company/applicants`, `GET /api/company/applicants/:applicationId`, `PUT /api/company/applicants/:applicationId/review`
- `POST / PATCH / DELETE /api/company/applicants/:applicationId/notes`
- `GET /api/company/schedules`, `POST /api/company/applicants/:applicationId/schedules`, `PUT /api/company/schedules/:scheduleId`, `GET /api/schedules/:scheduleId/ics`
- `GET /api/company/cv-screening`
- `GET /api/company/comparison`, `GET /api/company/comparison/evidence`, `POST /api/company/comparison/insights`
- `GET /api/company/reports`
