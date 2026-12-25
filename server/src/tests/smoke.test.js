process.env.PGLITE_DATA_DIR = 'memory://';
process.env.DATABASE_URL = '';
process.env.GROQ_API_KEYS = '';
process.env.GROQ_API_KEY = '';

import assert from 'assert';

const { createApp } = await import('../index.js');
const { closeDb, query, withTransaction } = await import('../db/pool.js');
const { generateSessionToken, hashToken } = await import('../middleware/auth.js');

const app = await createApp();
const server = await new Promise((resolve) => {
  const s = app.listen(0, () => resolve(s));
});

const port = server.address().port;
const baseUrl = `http://127.0.0.1:${port}/api`;

async function req(path, { token, method = 'GET', body } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  return { status: res.status, json };
}

try {
  console.log('1. Testing Health & SQL Engine...');
  const health = await req('/health');
  assert.strictEqual(health.status, 200);
  assert.ok(health.json.data.database.includes('postgresql'));

  console.log('2. Testing Strict Two-Role Registration & Rejection of Invalid Role...');
  const badRole = await req('/auth/register', {
    method: 'POST',
    body: {
      role: 'superadmin',
      name: 'Hacker',
      email: 'hack@test.com',
      password: 'password123',
      passwordConfirmation: 'password123',
    },
  });
  assert.strictEqual(badRole.status, 400);

  const compA = await req('/auth/register', {
    method: 'POST',
    body: {
      role: 'company',
      name: 'PT Teknologi Maju',
      email: 'hr@teknologimaju.co.id',
      password: 'password123',
      passwordConfirmation: 'password123',
    },
  });
  assert.strictEqual(compA.status, 201);
  const tokenCompA = compA.json.data.token;

  const compBBlocked = await req('/auth/register', {
    method: 'POST',
    body: {
      role: 'company',
      name: 'PT Inovasi Lain',
      email: 'hr@inovasilain.co.id',
      password: 'password123',
      passwordConfirmation: 'password123',
    },
  });
  assert.strictEqual(compBBlocked.status, 409);
  assert.strictEqual(compBBlocked.json.error.code, 'COMPANY_ALREADY_EXISTS');

  // Seed second company directly in DB to verify cross-company data isolation
  const tokenCompB = generateSessionToken();
  await withTransaction(async (txQuery) => {
    const uRes = await txQuery(
      `INSERT INTO users (email, password_hash, role) VALUES ($1, $2, 'company') RETURNING id`,
      ['hr@inovasilain.co.id', 'seeded-test-hash']
    );
    const compBUserId = uRes.rows[0].id;
    const cRes = await txQuery(
      `INSERT INTO company_profiles (user_id, company_name, contact_email, profile_status)
       VALUES ($1, $2, $3, 'active') RETURNING id`,
      [compBUserId, 'PT Inovasi Lain', 'hr@inovasilain.co.id']
    );
    await txQuery(`INSERT INTO company_settings (company_id) VALUES ($1)`, [cRes.rows[0].id]);
    await txQuery(
      `INSERT INTO user_sessions (user_id, token_hash, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '14 days')`,
      [compBUserId, hashToken(tokenCompB)]
    );
  });

  const cand = await req('/auth/register', {
    method: 'POST',
    body: {
      role: 'user',
      name: 'Andi Pratama',
      email: 'andi@kandidat.id',
      password: 'password123',
      passwordConfirmation: 'password123',
    },
  });
  assert.strictEqual(cand.status, 201);
  const tokenUser = cand.json.data.token;

  console.log('3. Testing Candidate CV Analysis History Deletion...');
  const candidateProfile = await query(
    `SELECT id FROM candidate_profiles WHERE email = $1`,
    ['andi@kandidat.id']
  );
  const cvDocument = await query(
    `INSERT INTO candidate_documents (candidate_id, file_name, file_type, file_size, extracted_text)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [candidateProfile.rows[0].id, 'resume.pdf', 'pdf', 100, 'Candidate CV text']
  );
  const cvAnalysis = await query(
    `INSERT INTO cv_analyses (candidate_id, document_id, target_position)
     VALUES ($1, $2, $3) RETURNING id`,
    [candidateProfile.rows[0].id, cvDocument.rows[0].id, 'Frontend Developer']
  );
  const deleteCvAnalysis = await req(`/cv/${cvAnalysis.rows[0].id}`, {
    token: tokenUser,
    method: 'DELETE',
  });
  assert.strictEqual(deleteCvAnalysis.status, 200);
  const cvHistory = await req('/cv', { token: tokenUser });
  assert.strictEqual(cvHistory.status, 200);
  assert.ok(!cvHistory.json.data.some((analysis) => analysis.id === cvAnalysis.rows[0].id));
  const documentStillExists = await query(
    `SELECT id FROM candidate_documents WHERE id = $1`,
    [cvDocument.rows[0].id]
  );
  assert.strictEqual(documentStillExists.rows.length, 1);

  console.log('4. Testing Role Permission Isolation...');
  const userTryCompanyRoute = await req('/company/dashboard', { token: tokenUser });
  assert.strictEqual(userTryCompanyRoute.status, 403);

  console.log('5. Testing Company Profile & Job Vacancy Publishing...');
  const profUp = await req('/company/profile', {
    token: tokenCompA,
    method: 'PUT',
    body: {
      companyName: 'PT Teknologi Maju',
      industry: 'Teknologi Informasi',
      description: 'Perusahaan software enterprise nasional.',
      address: 'Jakarta Selatan',
      profileStatus: 'active',
    },
  });
  assert.strictEqual(profUp.status, 200);

  const jobCreate = await req('/company/jobs', {
    token: tokenCompA,
    method: 'POST',
    body: {
      title: 'Frontend Developer',
      department: 'IT',
      employmentType: 'Full-time',
      location: 'Jakarta',
      description: 'Membangun aplikasi React modern dan responsif.',
      minEducation: 'S1 Informatika',
      minExperience: '1 Tahun',
      interviewLanguage: 'id',
      status: 'active',
      requirements: ['Menguasai ekosistem React modern'],
      technicalSkills: ['React', 'JavaScript', 'Tailwind'],
      softSkills: ['Komunikasi'],
      competencies: [
        { name: 'React Architecture', weight: 50 },
        { name: 'Problem Solving', weight: 50 },
      ],
    },
  });
  assert.strictEqual(jobCreate.status, 201);
  const jobId = jobCreate.json.data.id;

  console.log('6. Testing Dynamic Company & Job Listing for Candidate...');
  const eligible = await req('/candidate/companies', { token: tokenUser });
  assert.strictEqual(eligible.status, 200);
  assert.strictEqual(eligible.json.data.length, 1);
  assert.strictEqual(eligible.json.data[0].company_name, 'PT Teknologi Maju');

  console.log('7. Testing Candidate Application & Duplicate Prevention...');
  const appSubmit = await req('/candidate/applications', {
    token: tokenUser,
    method: 'POST',
    body: {
      jobId,
      submissionMethod: 'manual',
      biodata: {
        fullName: 'Andi Pratama',
        email: 'andi@kandidat.id',
        phone: '081234567890',
        education: 'S1 Teknik Informatika',
        skills: 'React, JavaScript, Tailwind, SQL',
        workExperience: '2 tahun membangun dashboard web enterprise',
      },
    },
  });
  assert.strictEqual(appSubmit.status, 201);
  const applicationId = appSubmit.json.data.application.id;

  const dupSubmit = await req('/candidate/applications', {
    token: tokenUser,
    method: 'POST',
    body: {
      jobId,
      submissionMethod: 'manual',
      biodata: { fullName: 'Andi Pratama', email: 'andi@kandidat.id' },
    },
  });
  assert.strictEqual(dupSubmit.status, 409);

  console.log('8. Testing Adaptive AI Interview Flow & Persistence...');
  const intStart = await req('/interview/start', {
    token: tokenUser,
    method: 'POST',
    body: { applicationId, jobId, maxQuestions: 4, consentGiven: true },
  });
  assert.strictEqual(intStart.status, 201);
  const interviewId = intStart.json.data.interviewId;

  const ans1 = await req('/interview/answer', {
    token: tokenUser,
    method: 'POST',
    body: {
      interviewId,
      answer:
        'Saya membangun arsitektur komponen React modular karena tim membutuhkan performa tinggi. Pertama saya mengoptimalkan state dan memoization sehingga waktu render turun 45 persen pada dashboard pelanggan.',
      elapsedSeconds: 50,
    },
  });
  assert.strictEqual(ans1.status, 200);
  assert.strictEqual(ans1.json.data.completed, false);

  const fin = await req('/interview/finish', {
    token: tokenUser,
    method: 'POST',
    body: { interviewId, elapsedSeconds: 180, earlyTermination: false },
  });
  assert.strictEqual(fin.status, 200);

  console.log('9. Testing Candidate Analytics, History & Personalized Learning...');
  const analytics = await req('/candidate/analytics', { token: tokenUser });
  assert.strictEqual(analytics.status, 200);
  assert.strictEqual(analytics.json.data.hasData, true);

  const learning = await req('/candidate/learning', { token: tokenUser });
  assert.strictEqual(learning.status, 200);
  assert.ok(learning.json.data.length > 0);

  console.log('10. Testing Strict Company Data Isolation (Company B MUST NOT access Company A applicant)...');
  const compBTryRead = await req(`/company/applicants/${applicationId}`, { token: tokenCompB });
  assert.strictEqual(compBTryRead.status, 404);

  const compARead = await req(`/company/applicants/${applicationId}`, { token: tokenCompA });
  assert.strictEqual(compARead.status, 200);
  assert.strictEqual(compARead.json.data.application.full_name, 'Andi Pratama');

  console.log('11. Testing HR Review, Candidate Comparison & Recruitment Reports...');
  const hrRev = await req(`/company/applicants/${applicationId}/review`, {
    token: tokenCompA,
    method: 'PUT',
    body: { status: 'Shortlisted', hrNotes: 'Komunikasi dan teknis sangat solid.', hrOverrideScore: 90 },
  });
  assert.strictEqual(hrRev.status, 200);

  const compRes = await req(`/company/comparison?jobId=${jobId}`, { token: tokenCompA });
  assert.strictEqual(compRes.status, 200);
  assert.strictEqual(compRes.json.data[0].overall_score, 90);

  const repRes = await req('/company/reports', { token: tokenCompA });
  assert.strictEqual(repRes.status, 200);
  assert.strictEqual(repRes.json.data.summary.total_applications, 1);

  console.log('12. Testing HR Internal Notes, Status Audit Logs, Email Logs & Privacy Isolation...');
  const addNote = await req(`/company/applicants/${applicationId}/notes`, {
    token: tokenCompA,
    method: 'POST',
    body: {
      authorName: 'Siti (HR Lead)',
      body: 'Catatan rahasia HR: kandidat siap mulai bulan depan.',
      isPinned: true,
    },
  });
  assert.strictEqual(addNote.status, 201);
  const noteId = addNote.json.data.id;

  const compBTryNote = await req(`/company/applicants/${applicationId}/notes/${noteId}`, {
    token: tokenCompB,
    method: 'PATCH',
  });
  assert.strictEqual(compBTryNote.status, 404);

  console.log('13. Testing Follow-up Interview Scheduling, Google Calendar URL & RFC 5545 .ics...');
  const startDt = new Date(Date.now() + 48 * 3600 * 1000).toISOString();
  const endDt = new Date(Date.now() + 49 * 3600 * 1000).toISOString();
  const schedCreate = await req(`/company/applicants/${applicationId}/schedules`, {
    token: tokenCompA,
    method: 'POST',
    body: {
      stageTitle: 'Wawancara User & Engineering Manager',
      interviewMode: 'online',
      scheduledStart: startDt,
      scheduledEnd: endDt,
      timezone: 'Asia/Jakarta',
      locationOrUrl: 'https://meet.google.com/abc-defg-hij',
      interviewerName: 'Budi Santoso (VP Engineering)',
      candidateInstructions: 'Siapkan demo proyek React Anda.',
      sendEmail: true,
    },
  });
  assert.strictEqual(schedCreate.status, 201);
  const scheduleId = schedCreate.json.data.schedule.id;
  assert.ok(schedCreate.json.data.schedule.google_calendar_url.includes('calendar.google.com/calendar/render'));

  // Reschedule & check sequence increment
  const nextEndDt = new Date(Date.now() + 49.5 * 3600 * 1000).toISOString();
  const schedUpdate = await req(`/company/schedules/${scheduleId}`, {
    token: tokenCompA,
    method: 'PUT',
    body: { scheduledEnd: nextEndDt, sendEmail: true },
  });
  assert.strictEqual(schedUpdate.status, 200);
  assert.strictEqual(schedUpdate.json.data.schedule.status, 'rescheduled');
  assert.strictEqual(schedUpdate.json.data.schedule.sequence_num, 1);

  // Verify .ics download for Candidate & 404 isolation for Company B
  const icsCandRes = await fetch(`${baseUrl}/schedules/${scheduleId}/ics`, {
    headers: { Authorization: `Bearer ${tokenUser}` },
  });
  assert.strictEqual(icsCandRes.status, 200);
  const icsText = await icsCandRes.text();
  assert.ok(icsText.includes('BEGIN:VCALENDAR'));
  assert.ok(icsText.includes('BEGIN:VEVENT'));
  assert.ok(icsText.includes('SEQUENCE:1'));

  const icsCompBRes = await fetch(`${baseUrl}/schedules/${scheduleId}/ics`, {
    headers: { Authorization: `Bearer ${tokenCompB}` },
  });
  assert.strictEqual(icsCompBRes.status, 404);

  // Verify Company A detail has notes, statusLogs, schedules, emailLogs
  const detailAfter = await req(`/company/applicants/${applicationId}`, { token: tokenCompA });
  assert.strictEqual(detailAfter.status, 200);
  assert.strictEqual(detailAfter.json.data.internalNotes.length, 1);
  assert.ok(detailAfter.json.data.statusLogs.length >= 3);
  assert.strictEqual(detailAfter.json.data.schedules.length, 1);
  assert.ok(detailAfter.json.data.emailLogs.length >= 2);

  // Verify Candidate Dashboard gets upcomingSchedules WITHOUT any internal HR notes leak
  const candDash = await req('/candidate/dashboard', { token: tokenUser });
  assert.strictEqual(candDash.status, 200);
  assert.strictEqual(candDash.json.data.upcomingSchedules.length, 1);
  const rawCandDashJson = JSON.stringify(candDash.json.data);
  assert.ok(!rawCandDashJson.includes('Catatan rahasia HR'));
  assert.ok(!rawCandDashJson.includes('hr_notes'));

  console.log('ALL 13 END-TO-END SQL, COLLABORATION, SCHEDULING & PRIVACY TESTS PASSED!');
} finally {
  server.close();
  await closeDb();
}
