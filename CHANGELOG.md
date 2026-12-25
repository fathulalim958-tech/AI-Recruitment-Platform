# Changelog

All notable changes to **AI Recruitment Platform (`devinterview-ai-2`)** are documented in this file.

## [2026-12-26]

### Added
- **Enhanced Recruiting & Comparison Tools:** Added AI comparison insights (`comparisonInsightsService.js`), `CompetencyBarChart` and `CompetencyRadarChart` components, new PDF report generators (`comparisonReportPdf.js`, `interviewReportPdf.js`), and expanded workflows across `CompanyComparisonPage`, `CompanyApplicantsPage`, `CompanyJobsPage`, `CvBuilderPage`, and `InterviewPage` (`9f01160`).

### Fixed
- **Auth Crypto Import:** Imported Node `crypto` module in `authController.js` to fix `crypto.randomBytes is not a function` in `quickLogin` (`29f999a`).

## [2026-12-25]

### Security
- **AI Prompt Hardening:** Wrapped CV text in `<cv_data>` untrusted tags, removed candidate input from system prompts, escaped delimiters, and relabeled CV context as untrusted claims (`09acc72` — SA-08, SA-09, SA-23).
- **API & Error Hardening:** Mapped PostgreSQL `22P02` errors to `400 INVALID_ID` and added `Cache-Control: no-store` for `/api` responses (`09acc72` — SA-35, SA-37).
- **Demo Password & DOCX Guards:** Randomized seeded demo passwords and added 8s timeout + 200k-char cap to DOCX extraction (`1680df5` — SA-02, SA-03).
- **Access Control & Privacy:** Enforced `applicationId` ownership (`404`) when starting interviews and stripped internal HR `reason_note` from candidate responses (`8c7a14b` — SA-04, SA-06).
- **Quick-Login, Reset Link & CSV Safety:** Gated `/auth/quick-login` behind `ENABLE_QUICK_LOGIN=true`, locked reset password links to `CLIENT_ORIGIN`, and neutralized CSV formula prefixes (`721add0` — SA-01, SA-05, SA-15).

### Fixed
- **Speech-to-Text Accuracy:** Switched default Groq Whisper model to `whisper-large-v3` with `temperature=0` and interview context prompts (`c972fbb`).

### Added
- **Filtered CSV Export:** Added an **Export CSV** button in `CompanyApplicantsPage` that downloads the currently filtered applicants (`Nama`, `Email`, `Posisi`, `Skor CV`, `Skor Wawancara`, `Status`, `Tanggal Melamar`) as a clean UTF-8 CSV and respects Blind Screening Mode (`27eba27`).
- **AI Executive Summary Card:** Added a top summary card in the applicant detail view displaying a recommendation badge (`Disarankan Lanjut`, `Pertimbangkan`, `Belum Sesuai`, or `Menunggu Evaluasi`), summary text, and quick metrics for combined score, CV score, and AI interview score (`98f0d8d`).
- **Live ATS Readiness Checklist:** Added a real-time ATS score (`0–100%`) and 6-criteria checklist card in `CvBuilderPage` above the A4 preview (`d678887`).
- **Blind Screening Mode (Anti-Bias):** Toggle `Blind Mode` in `CompanyApplicantsPage` to mask candidate names, emails, avatar initials, and quick contact actions as `Kandidat #N` across List, Kanban, and Detail views (`35a75d8`).
- **Back to Top Button:** Global floating `BackToTop` button in `AppLayout` that appears after scrolling down (`fd55b24`).
- **Quick Contact Actions:** One-tap **Salin Email** and **WhatsApp** (`wa.me`) buttons in the applicant detail sidebar (`abd035d`).
- **Bulk Status Update:** Checkboxes on both mobile cards and desktop table rows with a bulk action bar to move multiple applicants' statuses at once (`b167e00`).
- **Command Palette (`Ctrl+K`):** Quick search modal for navigating menus and jumping directly to applicants (company role), with a visible search icon button in the header for mobile users (`ad43edd`).
- **Kanban Pipeline View:** Toggle between `List` and drag-and-drop `Kanban` board across `Applied`, `Interview Pending`, `HR Review`, `Shortlisted`, `Accepted`, and `Rejected` columns (`25f289c`).

### Changed
- **Lint Configuration:** Fixed `react(purity)` warning in `CompanyDashboardPage` by stabilizing `todayMs` in state and relaxed noisy style-only rules (`react/only-export-components`, `react/set-state-in-effect`) while keeping `react/rules-of-hooks` as an error (`80fc343`).

### Fixed
- **API Smoke Tests:** Cleared `DATABASE_URL` so `smoke.test.js` runs isolated on in-memory PGlite, verified single-company registration returns `409` (`COMPANY_ALREADY_EXISTS`), and seeded the second company directly to preserve cross-company isolation tests (`d8871e8`).

## [2026-12-24]

### Fixed
- **Company Reports:** Replaced `ROUND(AVG(...))` with a PGlite-compatible `AVG` cast in reports (`8940c15`).
- **Server & CV Parsing:** Stabilized PGlite queries and added `pdfjs-dist` fallback for CV parsing (`b841f85`).
