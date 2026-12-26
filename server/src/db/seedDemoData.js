import bcrypt from 'bcryptjs';
import { getDb, query, closeDb } from './pool.js';

async function upsertUser(email, password, role) {
  const existing = await query(`SELECT id FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1`, [email]);
  if (existing.rows[0]) return existing.rows[0].id;
  const pwdHash = await bcrypt.hash(password, 10);
  const res = await query(
    `INSERT INTO users (email, password_hash, role) VALUES ($1, $2, $3) RETURNING id`,
    [email, pwdHash, role]
  );
  return res.rows[0].id;
}

async function seed() {
  await getDb();

  // 1. Ensure company PT Teknologi Nusantara exists (matches Quick Login account hr@perusahaan.local)
  const companyUserId = await upsertUser('hr@perusahaan.local', 'demo12345', 'company');
  let compRes = await query(`SELECT id FROM company_profiles WHERE user_id = $1 LIMIT 1`, [companyUserId]);
  if (!compRes.rows[0]) {
    compRes = await query(
      `INSERT INTO company_profiles (user_id, company_name, industry, description, address, website, contact_email, phone, profile_status)
       VALUES ($1, 'PT Teknologi Nusantara', 'Teknologi Informasi & Software',
               'Perusahaan teknologi yang mengembangkan solusi SaaS dan platform AI rekrutmen untuk enterprise di Indonesia.',
               'Bandung / Jakarta', 'https://teknologinusantara.co.id', 'hrd@demo.local', '022-8765-4321', 'active')
       RETURNING id`,
      [companyUserId]
    );
  }
  const companyId = compRes.rows[0].id;

  await query(
    `INSERT INTO company_settings (company_id, default_interview_language, max_questions)
     VALUES ($1, 'id', 5)
     ON CONFLICT (company_id) DO NOTHING`,
    [companyId]
  );

  // 2. Ensure Backend Developer job exists
  let jobRes = await query(
    `SELECT id FROM jobs WHERE company_id = $1 AND LOWER(title) = LOWER('Backend Developer') LIMIT 1`,
    [companyId]
  );
  const rubricWeights = {
    technical_accuracy: 30,
    conceptual_understanding: 20,
    answer_relevance: 15,
    problem_solving: 15,
    communication: 10,
    integrity: 10,
  };
  if (!jobRes.rows[0]) {
    jobRes = await query(
      `INSERT INTO jobs (
         company_id, title, department, employment_type, location, salary_range,
         description, responsibilities, min_education, min_experience,
         interview_language, rubric_weights, status
       )
       VALUES (
         $1, 'Backend Developer', 'Engineering', 'Full-time', 'Bandung / Remote', 'Rp 8.000.000 - Rp 14.000.000',
         'Merancang, membangun, dan memelihara REST API serta layanan backend skalabel menggunakan Node.js, Express, dan PostgreSQL.',
         'Merancang arsitektur API; Optimasi query database; Code review & kolaborasi lintas tim; Menulis dokumentasi teknis.',
         'S1 Teknik Informatika / Sistem Informasi', '1-3 tahun',
         'id', $2::jsonb, 'active'
       )
       RETURNING id`,
      [companyId, JSON.stringify(rubricWeights)]
    );
  }
  const jobId = jobRes.rows[0].id;

  const existingSkills = await query(`SELECT COUNT(*)::int AS c FROM job_skills WHERE job_id = $1`, [jobId]);
  if (existingSkills.rows[0].c === 0) {
    for (const sk of ['Node.js', 'Express.js', 'PostgreSQL', 'REST API', 'JWT Auth', 'Git', 'Docker']) {
      await query(`INSERT INTO job_skills (job_id, skill_name, skill_type) VALUES ($1, $2, 'technical')`, [jobId, sk]);
    }
    for (const sk of ['Komunikasi', 'Pemecahan Masalah', 'Kolaborasi Tim']) {
      await query(`INSERT INTO job_skills (job_id, skill_name, skill_type) VALUES ($1, $2, 'soft')`, [jobId, sk]);
    }
  }

  const existingReqs = await query(`SELECT COUNT(*)::int AS c FROM job_requirements WHERE job_id = $1`, [jobId]);
  if (existingReqs.rows[0].c === 0) {
    for (const req of [
      'Menguasai Node.js, Express.js, dan perancangan RESTful API.',
      'Berpengalaman menggunakan PostgreSQL dan optimasi query.',
      'Memahami autentikasi berbasis token (JWT) dan validasi input.',
      'Mampu berkolaborasi dalam tim Agile serta menulis dokumentasi teknis.',
    ]) {
      await query(`INSERT INTO job_requirements (job_id, requirement_text) VALUES ($1, $2)`, [jobId, req]);
    }
  }

  // 3. Seed 3 complete candidates: Siti Rahma, Fathul Alim, Budi
  const demoCandidates = [
    {
      email: 'kandidat@demo.local',
      fullName: 'SITI RAHMA',
      phone: '0813-9876-5432',
      address: 'Bandung, Jawa Barat',
      education: 'S1 Sistem Informasi — Universitas Pendidikan Bandung (2020 – 2024)',
      skills: 'Node.js, Express.js, PostgreSQL, REST API, JWT Auth, Zod, Docker, Git, Laravel, MySQL',
      workExperience: 'Backend Developer — PT Solusi Digital Nusantara (Jan 2023 – Sekarang); Backend Developer Intern — PT Teknologi Maju Bersama (Jun 2022 – Des 2022)',
      certifications: 'AWS Cloud Practitioner; Dicoding Backend Developer',
      linkedinUrl: 'linkedin.com/in/sitirahma-dev',
      githubUrl: 'github.com/sitirahma-dev',
      fileName: 'CV-SITI_RAHMA.pdf',
      cvMatchScore: 84,
      cvText:
        'SITI RAHMA\nBackend Developer\nBandung, Jawa Barat | 0813-9876-5432 | kandidat@demo.local\n\nSUMMARY\nBackend Developer berpengalaman merancang REST API skalabel dengan Node.js, Express, dan PostgreSQL. Terbiasa memimpin diskusi arsitektur sprint, melakukan mentoring intern, serta mempresentasikan dokumentasi OpenAPI kepada tim produk dan stakeholder.\n\nEXPERIENCE\nPT Solusi Digital Nusantara — Backend Developer (Jan 2023 - Sekarang)\n- Merancang REST API Node.js & Express dan menurunkan latensi query PostgreSQL hingga 40%.\n- Memimpin koordinasi teknis 3 engineer backend & QA selama rilis produk.\n- Mempresentasikan rencana mitigasi risiko sistem kepada manajemen dan klien.\n\nPT Teknologi Maju Bersama — Backend Developer Intern (Jun 2022 - Des 2022)\n- Membangun endpoint CRUD dan dokumentasi API untuk tim frontend.\n\nEDUCATION\nUniversitas Pendidikan Bandung — S1 Sistem Informasi (2020 - 2024)\n\nSKILLS\nNode.js, Express.js, PostgreSQL, REST API, JWT Auth, Zod, Docker, Git, Kepemimpinan, Komunikasi, Mentoring, Pemecahan Masalah',
      cvCompetencies: [
        { name: 'Technical Skills', score: 90, evidenceStatus: 'sufficient', summary: 'Menguasai Node.js, Express.js, PostgreSQL, REST API, JWT, dan Docker.' },
        { name: 'Work Experience', score: 82, evidenceStatus: 'sufficient', summary: 'Pengalaman relevan sebagai Backend Developer dan Intern dengan dampak terukur.' },
        { name: 'Education', score: 80, evidenceStatus: 'sufficient', summary: 'S1 Sistem Informasi disertai sertifikasi cloud dan backend.' },
        { name: 'Problem Solving', score: 85, evidenceStatus: 'sufficient', summary: 'Menurunkan latensi query PostgreSQL hingga 40%.' },
        { name: 'Communication Evidence', score: 78, evidenceStatus: 'sufficient', summary: 'Menyusun dokumentasi OpenAPI dan presentasi kepada manajemen.' },
        { name: 'Leadership Evidence', score: 75, evidenceStatus: 'sufficient', summary: 'Memimpin koordinasi teknis 3 engineer dan mentoring intern.' },
      ],
      interviewScores: {
        tech: 82, concept: 78, relevance: 86, problem: 80, comm: 84,
      },
      integrity: { noFaceCount: 0, multiFaceCount: 0, tabSwitchCount: 1, lookAwayCount: 1 },
      status: 'HR Review',
      verdict: 'Sangat Direkomendasikan',
      summary: 'Siti Rahma menunjukkan penguasaan kuat pada arsitektur REST API, optimasi query PostgreSQL, dan komunikasi yang terstruktur.',
      qas: [
        { q: 'Ceritakan pengalaman Anda membangun API skala produksi menggunakan Node.js dan PostgreSQL.', a: 'Di PT Solusi Digital Nusantara saya merancang REST API untuk modul rekrutmen menggunakan Express, validasi Zod, dan PostgreSQL dengan indexing komposit sehingga latensi turun 40%.', t: 84, c: 80, r: 88, p: 82, m: 85 },
        { q: 'Bagaimana cara Anda mengamankan endpoint API dari akses tidak sah?', a: 'Saya menggunakan autentikasi JWT dengan masa berlaku singkat, middleware verifikasi role/company_id, rate limiting, dan validasi schema ketat di setiap request.', t: 82, c: 78, r: 86, p: 80, m: 84 },
        { q: 'Bagaimana Anda mendiagnosis query database yang lambat?', a: 'Saya memeriksa execution plan memakai EXPLAIN ANALYZE, mengidentifikasi sequential scan, menambahkan index yang relevan, serta menghindari pola N+1 query.', t: 85, c: 82, r: 88, p: 84, m: 83 },
        { q: 'Ceritakan situasi ketika terjadi perbedaan pendapat teknis dalam tim.', a: 'Saya memfasilitasi diskusi berbasis data performa dan trade-off maintainability sehingga tim menyepakati arsitektur yang paling sesuai dengan target rilis.', t: 76, c: 74, r: 82, p: 76, m: 86 },
        { q: 'Apa strategi Anda menjaga kualitas kode sebelum rilis?', a: 'Melakukan code review terstruktur, automated integration test untuk endpoint kritis, dan menyusun dokumentasi API OpenAPI yang selalu diperbarui.', t: 83, c: 76, r: 86, p: 78, m: 82 },
      ],
    },
    {
      email: 'fathul.alim@demo.local',
      fullName: 'FATHUL ALIM',
      phone: '0812-3456-7788',
      address: 'Jakarta Selatan, Indonesia',
      education: 'S1 Teknik Informatika — Universitas Pamulang (2019 – 2023)',
      skills: 'Node.js, Express, MySQL, PostgreSQL, REST API, Git, Postman',
      workExperience: 'Junior Backend Developer — PT Kreasi Aplikasi (2023 – Sekarang)',
      certifications: 'Belajar Fundamental Backend Dicoding',
      linkedinUrl: 'linkedin.com/in/fathul-alim',
      githubUrl: 'github.com/fathul-alim',
      fileName: 'CV-FATHUL_ALIM.pdf',
      cvMatchScore: 68,
      cvText:
        'FATHUL ALIM\nJunior Backend Developer\nJakarta Selatan | 0812-3456-7788 | fathul.alim@demo.local\n\nEXPERIENCE\nPT Kreasi Aplikasi — Junior Backend Developer (2023 - Sekarang)\n- Membangun endpoint CRUD dengan Node.js, Express, dan MySQL.\n- Berkolaborasi dengan tim frontend untuk integrasi REST API.\n\nEDUCATION\nUniversitas Pamulang — S1 Teknik Informatika (2019 - 2023)\n\nSKILLS\nNode.js, Express, MySQL, PostgreSQL, REST API, Git, Postman, Komunikasi',
      cvCompetencies: [
        { name: 'Technical Skills', score: 72, evidenceStatus: 'sufficient', summary: 'Dasar kuat pada Node.js, Express, MySQL, dan REST API.' },
        { name: 'Work Experience', score: 66, evidenceStatus: 'sufficient', summary: 'Pengalaman Junior Backend Developer selama 1 tahun lebih.' },
        { name: 'Education', score: 74, evidenceStatus: 'sufficient', summary: 'S1 Teknik Informatika relevan dengan posisi.' },
        { name: 'Problem Solving', score: 62, evidenceStatus: 'sufficient', summary: 'Pengalaman menangani integrasi API dan perbaikan bug.' },
        { name: 'Communication Evidence', score: 64, evidenceStatus: 'sufficient', summary: 'Berkolaborasi aktif dengan tim frontend saat integrasi.' },
        { name: 'Leadership Evidence', score: null, evidenceStatus: 'insufficient', summary: 'Belum ada bukti pengalaman memimpin tim atau proyek.' },
      ],
      interviewScores: {
        tech: 68, concept: 66, relevance: 74, problem: 64, comm: 76,
      },
      integrity: { noFaceCount: 0, multiFaceCount: 0, tabSwitchCount: 0, lookAwayCount: 0 },
      status: 'HR Review',
      verdict: 'Potensial / Pertimbangkan',
      summary: 'Fathul Alim memiliki dasar teknis backend yang baik dan komunikasi ramah, namun masih perlu pendalaman pada optimasi database skala besar.',
      qas: [
        { q: 'Ceritakan pengalaman Anda membangun API skala produksi menggunakan Node.js dan PostgreSQL.', a: 'Saya membuat beberapa API CRUD menggunakan Express dan MySQL serta baru mulai bermigrasi ke PostgreSQL untuk proyek internal.', t: 68, c: 66, r: 74, p: 64, m: 76 },
        { q: 'Bagaimana cara Anda mengamankan endpoint API dari akses tidak sah?', a: 'Menggunakan JWT login dan mengecek token di middleware sebelum mengakses endpoint yang dilindungi.', t: 66, c: 64, r: 72, p: 62, m: 74 },
        { q: 'Bagaimana Anda mendiagnosis query database yang lambat?', a: 'Mengecek query di log aplikasi lalu menambahkan index pada kolom yang sering dipakai di klausa WHERE.', t: 70, c: 68, r: 76, p: 66, m: 76 },
        { q: 'Ceritakan situasi ketika terjadi perbedaan pendapat teknis dalam tim.', a: 'Biasanya kami berdiskusi bersama senior developer dan mengikuti keputusan yang paling aman untuk deadline sprint.', t: 64, c: 62, r: 72, p: 62, m: 78 },
        { q: 'Apa strategi Anda menjaga kualitas kode sebelum rilis?', a: 'Menguji endpoint di Postman dan meminta rekan tim mereview pull request sebelum merge ke branch utama.', t: 72, c: 70, r: 76, p: 66, m: 76 },
      ],
    },
    {
      email: 'budi.santoso@demo.local',
      fullName: 'BUDI SANTOSO',
      phone: '0856-2233-4455',
      address: 'Yogyakarta, Indonesia',
      education: 'D3 Manajemen Informatika — AMIK Yogyakarta (2019 – 2022)',
      skills: 'PHP, Laravel, MySQL, HTML, CSS, JavaScript, Git',
      workExperience: 'Web Developer — Studio Web Jogja (2022 – Sekarang)',
      certifications: '',
      linkedinUrl: 'linkedin.com/in/budi-santoso-dev',
      githubUrl: 'github.com/budisantoso-dev',
      fileName: 'CV-BUDI_SANTOSO.pdf',
      cvMatchScore: 54,
      cvText:
        'BUDI SANTOSO\nWeb Developer\nYogyakarta | 0856-2233-4455 | budi.santoso@demo.local\n\nEXPERIENCE\nStudio Web Jogja — Web Developer (2022 - Sekarang)\n- Mengembangkan website company profile dan toko online memakai Laravel & MySQL.\n\nEDUCATION\nAMIK Yogyakarta — D3 Manajemen Informatika (2019 - 2022)\n\nSKILLS\nPHP, Laravel, MySQL, HTML, CSS, JavaScript, Git',
      cvCompetencies: [
        { name: 'Technical Skills', score: 56, evidenceStatus: 'sufficient', summary: 'Fokus utama di PHP/Laravel dan MySQL; belum mencantumkan Node.js/PostgreSQL.' },
        { name: 'Work Experience', score: 60, evidenceStatus: 'sufficient', summary: 'Pengalaman web developer 2 tahun untuk proyek UMKM.' },
        { name: 'Education', score: 64, evidenceStatus: 'sufficient', summary: 'D3 Manajemen Informatika.' },
        { name: 'Problem Solving', score: 52, evidenceStatus: 'sufficient', summary: 'Bukti optimasi sistem skala besar masih terbatas.' },
        { name: 'Communication Evidence', score: null, evidenceStatus: 'insufficient', summary: 'Insufficient evidence in CV.' },
        { name: 'Leadership Evidence', score: null, evidenceStatus: 'insufficient', summary: 'Insufficient evidence in CV.' },
      ],
      interviewScores: {
        tech: 52, concept: 50, relevance: 60, problem: 48, comm: 58,
      },
      integrity: { noFaceCount: 2, multiFaceCount: 0, tabSwitchCount: 1, lookAwayCount: 2 },
      status: 'HR Review',
      verdict: 'Perlu Pertimbangan Lebih Lanjut',
      summary: 'Budi memiliki pengalaman web PHP/Laravel, namun belum kuat di ekosistem Node.js & PostgreSQL serta tercatat beberapa pelanggaran fokus selama wawancara.',
      qas: [
        { q: 'Ceritakan pengalaman Anda membangun API skala produksi menggunakan Node.js dan PostgreSQL.', a: 'Saya lebih sering memakai Laravel dan MySQL untuk web profil perusahaan, baru belajar dasar Node.js.', t: 50, c: 48, r: 60, p: 46, m: 58 },
        { q: 'Bagaimana cara Anda mengamankan endpoint API dari akses tidak sah?', a: 'Di Laravel saya pakai Sanctum untuk autentikasi token sederhana.', t: 54, c: 52, r: 62, p: 50, m: 60 },
        { q: 'Bagaimana Anda mendiagnosis query database yang lambat?', a: 'Biasanya saya cek ulang query di phpMyAdmin dan melihat apakah datanya terlalu besar.', t: 48, c: 46, r: 56, p: 44, m: 54 },
        { q: 'Ceritakan situasi ketika terjadi perbedaan pendapat teknis dalam tim.', a: 'Saya jarang berbeda pendapat karena biasanya langsung mengerjakan revisi sesuai arahan PM.', t: 50, c: 48, r: 60, p: 48, m: 58 },
        { q: 'Apa strategi Anda menjaga kualitas kode sebelum rilis?', a: 'Mencoba manual semua halaman di browser sebelum upload ke hosting.', t: 58, c: 56, r: 62, p: 52, m: 60 },
      ],
    },
  ];

  for (const cand of demoCandidates) {
    const userId = await upsertUser(cand.email, 'demo12345', 'user');

    let cpRes = await query(`SELECT id FROM candidate_profiles WHERE user_id = $1 LIMIT 1`, [userId]);
    if (!cpRes.rows[0]) {
      cpRes = await query(
        `INSERT INTO candidate_profiles (
           user_id, full_name, email, phone, address, education, skills,
           work_experience, certifications, linkedin_url, github_url, target_position
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'Backend Developer')
         RETURNING id`,
        [
          userId, cand.fullName, cand.email, cand.phone, cand.address, cand.education,
          cand.skills, cand.workExperience, cand.certifications, cand.linkedinUrl, cand.githubUrl,
        ]
      );
    } else {
      await query(
        `UPDATE candidate_profiles
         SET full_name = $1, phone = $2, address = $3, education = $4, skills = $5,
             work_experience = $6, certifications = $7, linkedin_url = $8, github_url = $9,
             target_position = 'Backend Developer', updated_at = NOW()
         WHERE id = $10`,
        [
          cand.fullName, cand.phone, cand.address, cand.education, cand.skills,
          cand.workExperience, cand.certifications, cand.linkedinUrl, cand.githubUrl, cpRes.rows[0].id,
        ]
      );
    }
    const candidateId = cpRes.rows[0].id;

    // Document
    let docRes = await query(
      `SELECT id FROM candidate_documents WHERE candidate_id = $1 AND file_name = $2 LIMIT 1`,
      [candidateId, cand.fileName]
    );
    if (!docRes.rows[0]) {
      docRes = await query(
        `INSERT INTO candidate_documents (candidate_id, file_name, file_type, file_size, extracted_text)
         VALUES ($1, $2, 'pdf', $3, $4)
         RETURNING id`,
        [candidateId, cand.fileName, 48200, cand.cvText]
      );
    }
    const documentId = docRes.rows[0].id;

    // Application
    let appRes = await query(
      `SELECT id FROM applications WHERE candidate_id = $1 AND job_id = $2 LIMIT 1`,
      [candidateId, jobId]
    );
    if (!appRes.rows[0]) {
      appRes = await query(
        `INSERT INTO applications (candidate_id, company_id, job_id, document_id, submission_method, applicant_snapshot, status)
         VALUES ($1, $2, $3, $4, 'cv', $5::jsonb, $6)
         RETURNING id`,
        [
          candidateId, companyId, jobId, documentId,
          JSON.stringify({
            fullName: cand.fullName, email: cand.email, phone: cand.phone,
            address: cand.address, education: cand.education, skills: cand.skills,
            workExperience: cand.workExperience, linkedinUrl: cand.linkedinUrl, githubUrl: cand.githubUrl,
          }),
          cand.status,
        ]
      );
    }
    const applicationId = appRes.rows[0].id;

    // CV Analysis
    const existingCv = await query(
      `SELECT id FROM cv_analyses WHERE candidate_id = $1 AND job_id = $2 LIMIT 1`,
      [candidateId, jobId]
    );
    const overallComp = Math.round(
      cand.cvCompetencies
        .filter((c) => c.evidenceStatus === 'sufficient' && c.score != null)
        .reduce((s, c) => s + c.score, 0) /
      Math.max(1, cand.cvCompetencies.filter((c) => c.evidenceStatus === 'sufficient' && c.score != null).length)
    );
    if (!existingCv.rows[0]) {
      await query(
        `INSERT INTO cv_analyses (
           candidate_id, document_id, job_id, application_id, target_position, match_score,
           extracted_facts, skills_analysis, strengths, missing_qualifications, recommendations,
           tailored_questions, ai_explanation
         )
         VALUES ($1,$2,$3,$4,'Backend Developer',$5,$6::jsonb,$7::jsonb,$8::jsonb,$9::jsonb,$10::jsonb,$11::jsonb,$12)`,
        [
          candidateId, documentId, jobId, applicationId, cand.cvMatchScore,
          JSON.stringify({
            name: cand.fullName,
            email: cand.email,
            phone: cand.phone,
            address: cand.address,
            education: [cand.education],
            experience: cand.workExperience.split(';').map((s) => s.trim()).filter(Boolean),
            technicalSkills: cand.skills.split(',').map((s) => s.trim()).filter(Boolean),
            softSkills: ['Komunikasi', 'Kolaborasi Tim', 'Pemecahan Masalah'],
            certifications: cand.certifications ? cand.certifications.split(';').map((s) => s.trim()).filter(Boolean) : [],
            linkedinUrl: cand.linkedinUrl,
            githubUrl: cand.githubUrl,
          }),
          JSON.stringify({
            matchedSkills: cand.skills.split(',').slice(0, 5).map((s) => s.trim()),
            skillsMatchExplanation: `Ditemukan keterampilan relevan pada CV ${cand.fullName} untuk posisi Backend Developer.`,
            experienceMatchExplanation: cand.workExperience,
            educationMatchExplanation: cand.education,
            cvCompetencyAnalysis: {
              overallScore: overallComp,
              competencies: cand.cvCompetencies,
              lastAnalyzedAt: new Date().toISOString(),
            },
          }),
          JSON.stringify([
            `Pengalaman relevan: ${cand.workExperience.split(';')[0]}`,
            `Keahlian utama: ${cand.skills.split(',').slice(0, 4).join(', ')}`,
          ]),
          JSON.stringify(
            cand.cvMatchScore < 70
              ? ['Belum mencantumkan pengalaman produksi Node.js & PostgreSQL secara mendalam.']
              : []
          ),
          JSON.stringify([
            'Tambahkan metrik terukur pada pencapaian proyek utama.',
          ]),
          JSON.stringify(cand.qas.map((q) => q.q)),
          `Kesesuaian CV ${cand.fullName} terhadap posisi Backend Developer tercatat ${cand.cvMatchScore}/100.`,
        ]
      );
    }

    // Interview + Questions + Answers + Assessment
    const existingInt = await query(
      `SELECT id FROM interviews WHERE application_id = $1 LIMIT 1`,
      [applicationId]
    );
    if (!existingInt.rows[0]) {
      const baseScore = Math.round(
        (cand.interviewScores.tech * 30 +
          cand.interviewScores.concept * 20 +
          cand.interviewScores.relevance * 15 +
          cand.interviewScores.problem * 15 +
          cand.interviewScores.comm * 10) / 90
      );
      const totalPenalty =
        cand.integrity.noFaceCount * 4 +
        cand.integrity.multiFaceCount * 10 +
        cand.integrity.tabSwitchCount * 8;
      const intScore = Math.max(0, 100 - totalPenalty);
      const finalScore = Math.max(0, baseScore - totalPenalty);

      const intRes = await query(
        `INSERT INTO interviews (
           candidate_id, company_id, job_id, application_id, target_position, language,
           status, current_stage, current_difficulty, max_questions, duration_seconds,
           consent_given, rubric_weights, completed_at
         )
         VALUES ($1,$2,$3,$4,'Backend Developer','id','completed','CLOSING','MEDIUM',5,420,TRUE,$5::jsonb,NOW())
         RETURNING id`,
        [candidateId, companyId, jobId, applicationId, JSON.stringify(rubricWeights)]
      );
      const interviewId = intRes.rows[0].id;

      for (let i = 0; i < cand.qas.length; i++) {
        const qa = cand.qas[i];
        const qRes = await query(
          `INSERT INTO interview_questions (interview_id, turn_number, stage, difficulty, topic, question_text)
           VALUES ($1, $2, 'TECHNICAL_KNOWLEDGE', 'MEDIUM', 'Backend Engineering', $3)
           RETURNING id`,
          [interviewId, i + 1, qa.q]
        );
        await query(
          `INSERT INTO interview_answers (
             question_id, interview_id, answer_text, input_mode,
             technical_accuracy, conceptual_understanding, answer_relevance,
             problem_solving, communication, answer_quality, answer_summary
           )
           VALUES ($1,$2,$3,'voice',$4,$5,$6,$7,$8,$9,$10)`,
          [
            qRes.rows[0].id, interviewId, qa.a,
            qa.t, qa.c, qa.r, qa.p, qa.m,
            qa.t >= 75 ? 'STRONG' : qa.t >= 60 ? 'CORRECT_SHALLOW' : 'PARTIAL',
            `Respons kandidat menunjukkan penguasaan ${qa.t >= 75 ? 'baik' : 'dasar'} pada topik ini.`,
          ]
        );
      }

      await query(
        `INSERT INTO interview_assessments (
           interview_id, overall_score, technical_score, conceptual_score,
           relevance_score, problem_solving_score, communication_score,
           integrity_score, integrity_metrics, verdict, overall_summary,
           strengths, improvement_areas, recommendations
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,$12::jsonb,$13::jsonb,$14::jsonb)`,
        [
          interviewId,
          finalScore,
          cand.interviewScores.tech,
          cand.interviewScores.concept,
          cand.interviewScores.relevance,
          cand.interviewScores.problem,
          cand.interviewScores.comm,
          intScore,
          JSON.stringify({
            rawInterviewScore: baseScore,
            totalPenalty,
            ...cand.integrity,
            detectorMode: 'mediapipe',
            warnings: [],
          }),
          cand.verdict,
          cand.summary,
          JSON.stringify([
            `Komunikasi dan kejelasan jawaban tergolong ${cand.interviewScores.comm >= 75 ? 'baik' : 'cukup'}.`,
          ]),
          JSON.stringify([
            cand.interviewScores.problem < 70
              ? 'Perlu pendalaman studi kasus optimasi & debugging sistem produksi.'
              : 'Dapat memperdalam skenario arsitektur distributed system.',
          ]),
          JSON.stringify([
            'Lanjutkan ke sesi diskusi teknis sesuai pertimbangan tim HRD.',
          ]),
        ]
      );
    }
  }

  console.info('[SeedDemoData] Berhasil menambahkan data uji lengkap: Backend Developer + Siti Rahma, Fathul Alim, Budi Santoso.');
  await closeDb();
}

seed().catch((err) => {
  console.error('[SeedDemoData] Gagal:', err);
  process.exit(1);
});
