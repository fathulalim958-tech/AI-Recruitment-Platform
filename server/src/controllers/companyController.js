import { z } from 'zod';
import { query, withTransaction } from '../db/pool.js';
import { DEFAULT_RUBRIC } from '../validators/schemas.js';
import { recordAuditLog, createNotification } from '../middleware/auth.js';
import { enrichScheduleWithCalendar } from './collaborationController.js';
import { sendApplicationStatusEmail } from '../services/email/emailService.js';
import { generateComparativeInsights } from '../services/ai/comparisonInsightsService.js';

const jobRubricWeightsSchema = z
  .object({
    technical_accuracy: z.number().min(0).max(100),
    conceptual_understanding: z.number().min(0).max(100),
    answer_relevance: z.number().min(0).max(100),
    problem_solving: z.number().min(0).max(100),
    communication: z.number().min(0).max(100),
    integrity: z.number().min(0).max(100).optional().default(0),
  })
  .refine(
    (w) =>
      Math.round(
        w.technical_accuracy +
          w.conceptual_understanding +
          w.answer_relevance +
          w.problem_solving +
          w.communication +
          (w.integrity || 0)
      ) === 100,
    { message: 'Total bobot penilaian harus berjumlah 100%.' }
  );

const companyProfileSchema = z.object({
  companyName: z.string().trim().min(2).max(200),
  logoUrl: z.string().trim().max(50000).optional().default(''),
  industry: z.string().trim().max(120).optional().default(''),
  description: z.string().trim().max(3000).optional().default(''),
  address: z.string().trim().max(500).optional().default(''),
  website: z.string().trim().max(255).optional().default(''),
  contactEmail: z.string().trim().max(255).optional().default(''),
  phone: z.string().trim().max(60).optional().default(''),
  vision: z.string().trim().max(1500).optional().default(''),
  mission: z.string().trim().max(1500).optional().default(''),
  profileStatus: z.enum(['active', 'inactive']).default('active'),
});

const jobVacancySchema = z.object({
  title: z.string().trim().min(2).max(160),
  department: z.string().trim().min(1).max(120).default('IT'),
  employmentType: z.string().trim().min(1).max(60).default('Full-time'),
  location: z.string().trim().min(1).max(120).default('Jakarta'),
  salaryRange: z.string().trim().max(120).optional().default(''),
  description: z.string().trim().min(5).max(4000),
  responsibilities: z.string().trim().max(3000).optional().default(''),
  minEducation: z.string().trim().max(120).optional().default(''),
  minExperience: z.string().trim().max(120).optional().default(''),
  interviewLanguage: z.enum(['id', 'en']).default('id'),
  status: z.enum(['active', 'inactive', 'archived']).default('active'),
  openedAt: z.string().trim().max(20).optional().nullable().default(null),
  closedAt: z.string().trim().max(20).optional().nullable().default(null),
  requirements: z.array(z.string().trim().min(1)).max(25).default([]),
  technicalSkills: z.array(z.string().trim().min(1)).max(30).default([]),
  softSkills: z.array(z.string().trim().min(1)).max(20).default([]),
  rubricWeights: jobRubricWeightsSchema.optional().default(DEFAULT_RUBRIC),
  competencies: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        weight: z.number().int().min(5).max(100),
      })
    )
    .max(10)
    .default([]),
});

const reviewApplicantSchema = z.object({
  status: z.enum([
    'Applied',
    'CV Screening',
    'Interview Pending',
    'Interview Completed',
    'HR Review',
    'Shortlisted',
    'Accepted',
    'Rejected',
  ]),
  hrNotes: z.string().trim().max(2000).optional().default(''),
  hrOverrideScore: z.number().int().min(0).max(100).optional().nullable(),
  actorName: z.string().trim().max(160).optional(),
  publicCandidateMessage: z.string().trim().max(1000).optional().default(''),
  sendEmail: z.boolean().optional().default(true),
});

const companySettingsSchema = z.object({
  defaultInterviewLanguage: z.enum(['id', 'en']),
  maxQuestions: z.number().int().min(4).max(12),
  emailNotifications: z.boolean().optional().default(true),
  retentionDays: z.number().int().min(30).max(1825),
  rubricWeights: jobRubricWeightsSchema.optional(),
});

export async function getCompanyDashboard(req, res, next) {
  try {
    const companyId = req.auth.companyId;

    const [kpiRes, funnelRes, recentAppRes, recentIntRes, activeJobsRes] = await Promise.all([
      query(
        `SELECT
           (SELECT COUNT(*)::int FROM applications WHERE company_id = $1) AS total_applications,
           (SELECT COUNT(*)::int FROM jobs WHERE company_id = $1 AND status = 'active') AS active_vacancies,
           (SELECT COUNT(*)::int FROM applications WHERE company_id = $1 AND status IN ('Applied', 'CV Screening')) AS waiting_screening,
           (SELECT COUNT(*)::int FROM interviews WHERE company_id = $1 AND status = 'completed') AS completed_interviews,
           (SELECT COUNT(*)::int FROM applications WHERE company_id = $1 AND status IN ('Interview Completed', 'HR Review')) AS awaiting_hr_review,
           (SELECT COUNT(*)::int FROM applications WHERE company_id = $1 AND status IN ('Shortlisted', 'Accepted')) AS shortlisted_count,
           (SELECT COALESCE(AVG(ia.overall_score), 0)::int
            FROM interviews i
            JOIN interview_assessments ia ON ia.interview_id = i.id
            WHERE i.company_id = $1 AND i.status = 'completed') AS avg_score`,
        [companyId]
      ),
      query(
        `SELECT status, COUNT(*)::int AS count
         FROM applications
         WHERE company_id = $1
         GROUP BY status`,
        [companyId]
      ),
      query(
        `SELECT a.id, a.status, a.created_at,
                cp.full_name AS candidate_name, cp.email AS candidate_email,
                j.title AS job_title,
                COALESCE(ia.overall_score, NULL) AS interview_score,
                COALESCE(ca.match_score, NULL) AS cv_match_score
         FROM applications a
         JOIN candidate_profiles cp ON cp.id = a.candidate_id
         JOIN jobs j ON j.id = a.job_id
         LEFT JOIN interviews i ON i.application_id = a.id
         LEFT JOIN interview_assessments ia ON ia.interview_id = i.id
         LEFT JOIN cv_analyses ca ON ca.application_id = a.id
         WHERE a.company_id = $1
         ORDER BY a.created_at DESC
         LIMIT 6`,
        [companyId]
      ),
      query(
        `SELECT i.id, i.target_position, i.completed_at, i.duration_seconds,
                cp.full_name AS candidate_name,
                ia.overall_score, ia.verdict
         FROM interviews i
         JOIN candidate_profiles cp ON cp.id = i.candidate_id
         JOIN interview_assessments ia ON ia.interview_id = i.id
         WHERE i.company_id = $1 AND i.status = 'completed'
         ORDER BY i.completed_at DESC
         LIMIT 5`,
        [companyId]
      ),
      query(
        `SELECT j.id, j.title, j.department, j.location, j.employment_type, j.created_at,
                COUNT(a.id)::int AS applicant_count
         FROM jobs j
         LEFT JOIN applications a ON a.job_id = j.id
         WHERE j.company_id = $1 AND j.status = 'active'
         GROUP BY j.id
         ORDER BY j.created_at DESC
         LIMIT 5`,
        [companyId]
      ),
    ]);

    const kpis = kpiRes.rows[0];
    const statusCounts = Object.fromEntries(funnelRes.rows.map((r) => [r.status, r.count]));

    return res.json({
      success: true,
      data: {
        stats: kpis,
        funnel: [
          { stage: 'Pelamar Masuk', count: kpis.total_applications },
          { stage: 'Wawancara Selesai', count: kpis.completed_interviews },
          { stage: 'Kandidat Lolos / Shortlisted', count: (statusCounts.Shortlisted || 0) + (statusCounts.Accepted || 0) },
          { stage: 'Diterima', count: statusCounts.Accepted || 0 },
        ],
        recentApplicants: recentAppRes.rows,
        latestInterviews: recentIntRes.rows,
        activeJobs: activeJobsRes.rows,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getCompanyProfile(req, res, next) {
  try {
    const { rows } = await query(`SELECT * FROM company_profiles WHERE id = $1`, [req.auth.companyId]);
    return res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function updateCompanyProfile(req, res, next) {
  try {
    const payload = companyProfileSchema.parse(req.body);
    const { rows } = await query(
      `UPDATE company_profiles
       SET company_name = $1, logo_url = $2, industry = $3, description = $4,
           address = $5, website = $6, contact_email = $7, phone = $8,
           vision = $9, mission = $10, profile_status = $11, updated_at = NOW()
       WHERE id = $12
       RETURNING *`,
      [
        payload.companyName,
        payload.logoUrl,
        payload.industry,
        payload.description,
        payload.address,
        payload.website,
        payload.contactEmail,
        payload.phone,
        payload.vision,
        payload.mission,
        payload.profileStatus,
        req.auth.companyId,
      ]
    );

    await recordAuditLog({
      actorUserId: req.auth.userId,
      action: 'COMPANY_PROFILE_UPDATED',
      entityType: 'company_profile',
      entityId: req.auth.companyId,
    });

    return res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function listCompanyJobs(req, res, next) {
  try {
    const companyId = req.auth.companyId;
    const jobsRes = await query(
      `SELECT j.*, COUNT(a.id)::int AS applicant_count
       FROM jobs j
       LEFT JOIN applications a ON a.job_id = j.id
       WHERE j.company_id = $1
       GROUP BY j.id
       ORDER BY j.created_at DESC`,
      [companyId]
    );

    const jobIds = jobsRes.rows.map((j) => j.id);
    let reqs = [], skills = [], comps = [];
    if (jobIds.length > 0) {
      const [rRes, sRes, cRes] = await Promise.all([
        query(`SELECT job_id, requirement_text FROM job_requirements WHERE job_id = ANY($1::int[])`, [jobIds]),
        query(`SELECT job_id, skill_name, skill_type FROM job_skills WHERE job_id = ANY($1::int[])`, [jobIds]),
        query(`SELECT job_id, competency_name, weight FROM job_competencies WHERE job_id = ANY($1::int[])`, [jobIds]),
      ]);
      reqs = rRes.rows;
      skills = sRes.rows;
      comps = cRes.rows;
    }

    const enriched = jobsRes.rows.map((j) => ({
      ...j,
      requirements: reqs.filter((r) => r.job_id === j.id).map((r) => r.requirement_text),
      technicalSkills: skills.filter((s) => s.job_id === j.id && s.skill_type === 'technical').map((s) => s.skill_name),
      softSkills: skills.filter((s) => s.job_id === j.id && s.skill_type === 'soft').map((s) => s.skill_name),
      competencies: comps.filter((c) => c.job_id === j.id).map((c) => ({ name: c.competency_name, weight: c.weight })),
    }));

    return res.json({ success: true, data: enriched });
  } catch (err) {
    next(err);
  }
}

export async function createCompanyJob(req, res, next) {
  try {
    const payload = jobVacancySchema.parse(req.body);
    const companyId = req.auth.companyId;

    const job = await withTransaction(async (txQuery) => {
      const jRes = await txQuery(
        `INSERT INTO jobs
           (company_id, title, department, employment_type, location, salary_range, description,
            responsibilities, min_education, min_experience, interview_language, rubric_weights, status,
            opened_at, closed_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, $13, $14, $15)
         RETURNING *`,
        [
          companyId,
          payload.title,
          payload.department,
          payload.employmentType,
          payload.location,
          payload.salaryRange,
          payload.description,
          payload.responsibilities,
          payload.minEducation,
          payload.minExperience,
          payload.interviewLanguage,
          JSON.stringify(payload.rubricWeights),
          payload.status,
          payload.openedAt || null,
          payload.closedAt || null,
        ]
      );
      const createdJob = jRes.rows[0];

      for (const reqText of payload.requirements) {
        await txQuery(`INSERT INTO job_requirements (job_id, requirement_text) VALUES ($1, $2)`, [createdJob.id, reqText]);
      }
      for (const sk of payload.technicalSkills) {
        await txQuery(`INSERT INTO job_skills (job_id, skill_name, skill_type) VALUES ($1, $2, 'technical')`, [createdJob.id, sk]);
      }
      for (const sk of payload.softSkills) {
        await txQuery(`INSERT INTO job_skills (job_id, skill_name, skill_type) VALUES ($1, $2, 'soft')`, [createdJob.id, sk]);
      }
      for (const comp of payload.competencies) {
        await txQuery(`INSERT INTO job_competencies (job_id, competency_name, weight) VALUES ($1, $2, $3)`, [
          createdJob.id,
          comp.name,
          comp.weight,
        ]);
      }

      return createdJob;
    });

    await recordAuditLog({
      actorUserId: req.auth.userId,
      action: 'JOB_CREATED',
      entityType: 'job',
      entityId: job.id,
      metadata: { title: job.title },
    });

    return res.status(201).json({ success: true, data: job });
  } catch (err) {
    next(err);
  }
}

export async function updateCompanyJob(req, res, next) {
  try {
    const payload = jobVacancySchema.parse(req.body);
    const companyId = req.auth.companyId;
    const jobId = Number(req.params.id);

    const check = await query(`SELECT id FROM jobs WHERE id = $1 AND company_id = $2`, [jobId, companyId]);
    if (check.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'JOB_NOT_FOUND', message: 'Lowongan tidak ditemukan.' },
      });
    }

    const updated = await withTransaction(async (txQuery) => {
      const jRes = await txQuery(
        `UPDATE jobs
         SET title = $1, department = $2, employment_type = $3, location = $4, salary_range = $5,
             description = $6, responsibilities = $7, min_education = $8,
             min_experience = $9, interview_language = $10, rubric_weights = $11::jsonb,
             status = $12, opened_at = $13, closed_at = $14, updated_at = NOW()
         WHERE id = $15 AND company_id = $16
         RETURNING *`,
        [
          payload.title,
          payload.department,
          payload.employmentType,
          payload.location,
          payload.salaryRange,
          payload.description,
          payload.responsibilities,
          payload.minEducation,
          payload.minExperience,
          payload.interviewLanguage,
          JSON.stringify(payload.rubricWeights),
          payload.status,
          payload.openedAt || null,
          payload.closedAt || null,
          jobId,
          companyId,
        ]
      );

      await txQuery(`DELETE FROM job_requirements WHERE job_id = $1`, [jobId]);
      await txQuery(`DELETE FROM job_skills WHERE job_id = $1`, [jobId]);
      await txQuery(`DELETE FROM job_competencies WHERE job_id = $1`, [jobId]);

      for (const reqText of payload.requirements) {
        await txQuery(`INSERT INTO job_requirements (job_id, requirement_text) VALUES ($1, $2)`, [jobId, reqText]);
      }
      for (const sk of payload.technicalSkills) {
        await txQuery(`INSERT INTO job_skills (job_id, skill_name, skill_type) VALUES ($1, $2, 'technical')`, [jobId, sk]);
      }
      for (const sk of payload.softSkills) {
        await txQuery(`INSERT INTO job_skills (job_id, skill_name, skill_type) VALUES ($1, $2, 'soft')`, [jobId, sk]);
      }
      for (const comp of payload.competencies) {
        await txQuery(`INSERT INTO job_competencies (job_id, competency_name, weight) VALUES ($1, $2, $3)`, [
          jobId,
          comp.name,
          comp.weight,
        ]);
      }

      return jRes.rows[0];
    });

    return res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
}

export async function toggleCompanyJobStatus(req, res, next) {
  try {
    const schema = z.object({ status: z.enum(['active', 'inactive', 'archived']) });
    const { status } = schema.parse(req.body);
    const jobId = Number(req.params.id);

    const { rows } = await query(
      `UPDATE jobs SET status = $1, updated_at = NOW()
       WHERE id = $2 AND company_id = $3
       RETURNING *`,
      [status, jobId, req.auth.companyId]
    );
    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'JOB_NOT_FOUND', message: 'Lowongan tidak ditemukan.' },
      });
    }
    return res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function deleteCompanyJob(req, res, next) {
  try {
    const jobId = Number(req.params.id);
    const { rowCount } = await query(
      `DELETE FROM jobs WHERE id = $1 AND company_id = $2`,
      [jobId, req.auth.companyId]
    );
    if (rowCount === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'JOB_NOT_FOUND', message: 'Lowongan tidak ditemukan.' },
      });
    }
    return res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
}

export async function listCompanyApplicants(req, res, next) {
  try {
    const companyId = req.auth.companyId;
    const { rows } = await query(
      `SELECT a.id, a.status, a.submission_method, a.hr_notes, a.created_at,
              cp.id AS candidate_id, cp.full_name AS candidate_name, cp.email AS candidate_email, cp.phone,
              j.id AS job_id, j.title AS job_title, j.department,
              ca.id AS cv_analysis_id, ca.match_score AS cv_match_score,
              i.id AS interview_id, i.status AS interview_status, i.duration_seconds, i.completed_at,
              COALESCE(ia.hr_override_score, ia.overall_score) AS interview_score,
              ia.verdict AS interview_verdict
       FROM applications a
       JOIN candidate_profiles cp ON cp.id = a.candidate_id
       JOIN jobs j ON j.id = a.job_id
       LEFT JOIN LATERAL (
         SELECT id, match_score FROM cv_analyses
         WHERE (application_id = a.id OR (candidate_id = a.candidate_id AND job_id = a.job_id))
         ORDER BY analyzed_at DESC LIMIT 1
       ) ca ON TRUE
       LEFT JOIN LATERAL (
         SELECT id, status, duration_seconds, completed_at FROM interviews
         WHERE application_id = a.id
         ORDER BY started_at DESC LIMIT 1
       ) i ON TRUE
       LEFT JOIN interview_assessments ia ON ia.interview_id = i.id
       WHERE a.company_id = $1
       ORDER BY a.created_at DESC`,
      [companyId]
    );

    return res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

export async function getCompanyApplicantDetail(req, res, next) {
  try {
    const companyId = req.auth.companyId;
    const applicationId = Number(req.params.applicationId);

    const appRes = await query(
      `SELECT a.*, cp.full_name, cp.email, cp.phone, cp.address, cp.education,
              cp.skills, cp.work_experience, cp.portfolio_url, cp.linkedin_url, cp.github_url,
              j.title AS job_title, j.department, j.description AS job_description
       FROM applications a
       JOIN candidate_profiles cp ON cp.id = a.candidate_id
       JOIN jobs j ON j.id = a.job_id
       WHERE a.id = $1 AND a.company_id = $2
       LIMIT 1`,
      [applicationId, companyId]
    );

    if (appRes.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'APPLICANT_NOT_FOUND', message: 'Data pelamar tidak ditemukan.' },
      });
    }
    const app = appRes.rows[0];

    const [cvRes, docRes, intRes, eventsRes, notesRes, statusLogsRes, schedulesRes, emailLogsRes] =
      await Promise.all([
        query(
          `SELECT * FROM cv_analyses
           WHERE application_id = $1 OR candidate_id = $2
           ORDER BY analyzed_at DESC LIMIT 1`,
          [applicationId, app.candidate_id]
        ),
        app.document_id
          ? query(
              `SELECT id, file_name, file_type, file_size, extracted_text, created_at
               FROM candidate_documents
               WHERE id = $1
               LIMIT 1`,
              [app.document_id]
            )
          : query(
              `SELECT id, file_name, file_type, file_size, extracted_text, created_at
               FROM candidate_documents
               WHERE candidate_id = $1
               ORDER BY created_at DESC
               LIMIT 1`,
              [app.candidate_id]
            ),
        query(
          `SELECT * FROM interviews
           WHERE application_id = $1
           ORDER BY started_at DESC LIMIT 1`,
          [applicationId]
        ),
        query(`SELECT * FROM application_events WHERE application_id = $1 ORDER BY created_at DESC`, [
          applicationId,
        ]),
        query(
          `SELECT * FROM application_internal_notes
           WHERE application_id = $1 AND company_id = $2
           ORDER BY is_pinned DESC, created_at DESC`,
          [applicationId, companyId]
        ),
        query(
          `SELECT * FROM application_status_logs
           WHERE application_id = $1 AND company_id = $2
           ORDER BY created_at DESC`,
          [applicationId, companyId]
        ),
        query(
          `SELECT s.*, comp.company_name, j.title AS job_title
           FROM interview_schedules s
           JOIN company_profiles comp ON comp.id = s.company_id
           JOIN jobs j ON j.id = s.job_id
           WHERE s.application_id = $1 AND s.company_id = $2
           ORDER BY s.scheduled_start ASC`,
          [applicationId, companyId]
        ),
        query(
          `SELECT * FROM email_delivery_logs
           WHERE application_id = $1 AND company_id = $2
           ORDER BY created_at DESC
           LIMIT 20`,
          [applicationId, companyId]
        ),
      ]);

    let interviewQuestions = [];
    let assessment = null;
    if (intRes.rows[0]) {
      const intId = intRes.rows[0].id;
      const [qaRes, assRes] = await Promise.all([
        query(
          `SELECT q.*, ans.answer_text, ans.input_mode, ans.technical_accuracy,
                  ans.conceptual_understanding, ans.answer_relevance, ans.problem_solving,
                  ans.communication, ans.answer_quality, ans.answer_summary,
                  ans.strengths AS answer_strengths, ans.gaps AS answer_gaps
           FROM interview_questions q
           LEFT JOIN interview_answers ans ON ans.question_id = q.id
           WHERE q.interview_id = $1
           ORDER BY q.turn_number ASC`,
          [intId]
        ),
        query(`SELECT * FROM interview_assessments WHERE interview_id = $1 LIMIT 1`, [intId]),
      ]);
      interviewQuestions = qaRes.rows;
      assessment = assRes.rows[0] || null;
    }

    const cvAnalysis = cvRes.rows[0] || null;
    const xaiExplanation = {
      scoreBreakdown: assessment
        ? [
            {
              dimension: 'Akurasi Teknis',
              score: Number(assessment.technical_score ?? 0),
              rationale:
                (assessment.strengths || [])[0] ||
                'Dinilai dari ketepatan konsep dan detail teknis pada jawaban wawancara.',
            },
            {
              dimension: 'Komunikasi',
              score: Number(assessment.communication_score ?? 0),
              rationale:
                'Dinilai dari kejelasan penyampaian, struktur jawaban, dan relevansi terhadap pertanyaan.',
            },
            {
              dimension: 'Pemecahan Masalah',
              score: Number(assessment.problem_solving_score ?? 0),
              rationale:
                (assessment.weaknesses || [])[0]
                  ? `Area perhatian: ${(assessment.weaknesses || [])[0]}`
                  : 'Dinilai dari pendekatan analitis dan solusi yang diajukan kandidat.',
            },
          ]
        : [],
      evidenceQuotes: interviewQuestions
        .filter((q) => q.answer_text && String(q.answer_text).trim().length > 0)
        .map((q) => ({
          turnNumber: q.turn_number,
          question: q.question_text,
          quote: String(q.answer_text).trim().slice(0, 260),
          quality: q.answer_quality || 'Memadai',
          summary: q.answer_summary || '',
          strengths: Array.isArray(q.answer_strengths) ? q.answer_strengths : [],
          gaps: Array.isArray(q.answer_gaps) ? q.answer_gaps : [],
          scores: {
            technical: Number(q.technical_accuracy ?? 0),
            communication: Number(q.communication ?? 0),
            problemSolving: Number(q.problem_solving ?? 0),
          },
        })),
      cvEvidence: cvAnalysis
        ? {
            overallScore: Number(cvAnalysis.overall_score ?? 0),
            matchedSkills: Array.isArray(cvAnalysis.matched_skills) ? cvAnalysis.matched_skills : [],
            missingSkills: Array.isArray(cvAnalysis.missing_skills) ? cvAnalysis.missing_skills : [],
            summary: cvAnalysis.summary || '',
          }
        : null,
    };

    return res.json({
      success: true,
      data: {
        application: app,
        cvAnalysis,
        cvDocument: docRes.rows[0] || null,
        interview: intRes.rows[0] || null,
        assessment,
        xaiExplanation,
        questionsAndAnswers: interviewQuestions,
        events: eventsRes.rows,
        internalNotes: notesRes.rows,
        statusLogs: statusLogsRes.rows,
        schedules: schedulesRes.rows.map(enrichScheduleWithCalendar),
        emailLogs: emailLogsRes.rows,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function reviewCompanyApplicant(req, res, next) {
  try {
    const payload = reviewApplicantSchema.parse(req.body);
    const companyId = req.auth.companyId;
    const applicationId = Number(req.params.applicationId);

    const appCheck = await query(
      `SELECT a.id, a.status AS previous_status, a.candidate_id,
              cp.user_id AS candidate_user_id, cp.full_name AS candidate_name, cp.email AS candidate_email,
              j.title, comp.company_name
       FROM applications a
       JOIN candidate_profiles cp ON cp.id = a.candidate_id
       JOIN jobs j ON j.id = a.job_id
       JOIN company_profiles comp ON comp.id = a.company_id
       WHERE a.id = $1 AND a.company_id = $2
       LIMIT 1`,
      [applicationId, companyId]
    );
    if (appCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'APPLICANT_NOT_FOUND', message: 'Data pelamar tidak ditemukan.' },
      });
    }

    const currentApp = appCheck.rows[0];
    const statusChanged = currentApp.previous_status !== payload.status;
    const actorName = payload.actorName?.trim() || req.auth.displayName || 'Tim HR';

    await withTransaction(async (txQuery) => {
      await txQuery(
        `UPDATE applications
         SET status = $1, hr_notes = $2, updated_at = NOW()
         WHERE id = $3 AND company_id = $4`,
        [payload.status, payload.hrNotes, applicationId, companyId]
      );

      await txQuery(
        `INSERT INTO application_events (application_id, event_type, notes)
         VALUES ($1, 'HR_STATUS_UPDATE', $2)`,
        [applicationId, `Status diperbarui menjadi ${payload.status}. ${payload.hrNotes}`.trim()]
      );

      if (statusChanged || payload.hrNotes) {
        await txQuery(
          `INSERT INTO application_status_logs
             (application_id, company_id, actor_user_id, actor_name, from_status, to_status, reason_note)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            applicationId,
            companyId,
            req.auth.userId,
            actorName,
            currentApp.previous_status,
            payload.status,
            payload.hrNotes,
          ]
        );
      }

      if (payload.hrOverrideScore !== undefined) {
        await txQuery(
          `UPDATE interview_assessments
           SET hr_override_score = $1, hr_review_notes = $2
           WHERE interview_id IN (SELECT id FROM interviews WHERE application_id = $3)`,
          [payload.hrOverrideScore, payload.hrNotes, applicationId]
        );
      }
    });

    const STATUS_LABELS_ID = {
      Applied: 'Lamaran Terkirim',
      'CV Screening': 'Sedang Ditinjau',
      'Interview Pending': 'Sedang Ditinjau',
      'Interview Completed': 'Sedang Ditinjau',
      'HR Review': 'Sedang Ditinjau',
      Shortlisted: 'Seleksi Lanjutan',
      Accepted: 'Diterima',
      Rejected: 'Ditolak',
    };
    const readableStatus = STATUS_LABELS_ID[payload.status] || payload.status;

    await createNotification({
      userId: currentApp.candidate_user_id,
      title: `Status Lamaran: ${readableStatus} (${currentApp.title})`,
      message: `Perusahaan ${currentApp.company_name} memperbarui status lamaran Anda untuk posisi ${currentApp.title} menjadi "${readableStatus}".`,
    });

    let emailDelivery = null;
    if (statusChanged && payload.sendEmail !== false) {
      emailDelivery = await sendApplicationStatusEmail({
        companyId,
        applicationId,
        candidateName: currentApp.candidate_name,
        candidateEmail: currentApp.candidate_email,
        companyName: currentApp.company_name,
        jobTitle: currentApp.title,
        newStatus: payload.status,
        publicMessage: payload.publicCandidateMessage,
      });
    }

    await recordAuditLog({
      actorUserId: req.auth.userId,
      action: 'APPLICANT_REVIEWED',
      entityType: 'application',
      entityId: applicationId,
      metadata: {
        fromStatus: currentApp.previous_status,
        toStatus: payload.status,
        actorName,
      },
    });

    return res.json({
      success: true,
      data: {
        updated: true,
        status: payload.status,
        statusChanged,
        emailDelivery,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getCompanyCvScreening(req, res, next) {
  try {
    const companyId = req.auth.companyId;
    const { rows } = await query(
      `SELECT a.id AS application_id, a.status AS application_status, a.created_at AS applied_at,
              cp.full_name AS candidate_name, cp.email AS candidate_email,
              j.id AS job_id, j.title AS job_title,
              ca.id AS analysis_id, ca.match_score, ca.extracted_facts, ca.skills_analysis,
              ca.strengths, ca.missing_qualifications, ca.ai_explanation, ca.analyzed_at
       FROM applications a
       JOIN candidate_profiles cp ON cp.id = a.candidate_id
       JOIN jobs j ON j.id = a.job_id
       LEFT JOIN LATERAL (
         SELECT * FROM cv_analyses
         WHERE application_id = a.id OR candidate_id = a.candidate_id
         ORDER BY analyzed_at DESC LIMIT 1
       ) ca ON TRUE
       WHERE a.company_id = $1
       ORDER BY COALESCE(ca.match_score, 0) DESC, a.created_at DESC`,
      [companyId]
    );

    return res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

export async function getCompanyCandidateComparison(req, res, next) {
  try {
    const companyId = req.auth.companyId;
    const jobId = req.query.jobId ? Number(req.query.jobId) : null;

    const params = [companyId];
    let jobFilter = '';
    if (jobId) {
      params.push(jobId);
      jobFilter = `AND a.job_id = $2`;
    }

    const { rows } = await query(
      `SELECT a.id AS application_id, a.status AS application_status, a.job_id,
              j.title AS job_title, j.department AS job_department,
              j.rubric_weights AS job_rubric_weights,
              cp.full_name AS candidate_name, cp.email AS candidate_email,
              cp.work_experience, cp.skills,
              COALESCE(ca.match_score, 0) AS cv_match_score,
              ca.strengths AS cv_strengths,
              ca.missing_qualifications AS cv_gaps,
              ca.skills_analysis AS cv_skills_analysis,
              ca.extracted_facts AS cv_extracted_facts,
              i.id AS interview_id,
              i.status AS interview_status,
              i.completed_at AS interview_completed_at,
              COALESCE(i.duration_seconds, 0) AS duration_seconds,
              COALESCE(qa_stats.total_questions, 0)::int AS total_questions,
              COALESCE(qa_stats.answered_count, 0)::int AS answered_count,
              (i.status = 'completed' AND ia.id IS NOT NULL AND COALESCE(qa_stats.answered_count, 0) > 0) AS is_interview_complete,
              COALESCE(ia.hr_override_score, ia.overall_score, 0) AS overall_score,
              COALESCE(ia.technical_score, 0) AS technical_score,
              COALESCE(ia.problem_solving_score, 0) AS problem_solving_score,
              COALESCE(ia.communication_score, 0) AS communication_score,
              COALESCE(ia.conceptual_score, 0) AS conceptual_score,
              COALESCE(ia.relevance_score, 0) AS relevance_score,
              COALESCE(ia.integrity_score, 100) AS integrity_score,
              ia.integrity_metrics,
              ia.verdict, ia.overall_summary,
              ia.strengths, ia.improvement_areas
       FROM applications a
       JOIN candidate_profiles cp ON cp.id = a.candidate_id
       JOIN jobs j ON j.id = a.job_id
       LEFT JOIN LATERAL (
         SELECT match_score, strengths, missing_qualifications, skills_analysis, extracted_facts FROM cv_analyses
         WHERE application_id = a.id OR (candidate_id = a.candidate_id AND job_id = a.job_id)
         ORDER BY (application_id = a.id) DESC, analyzed_at DESC LIMIT 1
       ) ca ON TRUE
       LEFT JOIN LATERAL (
         SELECT id, status, completed_at, duration_seconds
         FROM interviews
         WHERE application_id = a.id
         ORDER BY (status = 'completed') DESC, started_at DESC
         LIMIT 1
       ) i ON TRUE
       LEFT JOIN interview_assessments ia ON ia.interview_id = i.id
       LEFT JOIN LATERAL (
         SELECT
           COUNT(q.id)::int AS total_questions,
           COUNT(ans.id) FILTER (
             WHERE TRIM(COALESCE(ans.answer_text, '')) <> ''
               AND LOWER(TRIM(ans.answer_text)) <> '[dilewati]'
           )::int AS answered_count
         FROM interview_questions q
         LEFT JOIN interview_answers ans ON ans.question_id = q.id
         WHERE q.interview_id = i.id
       ) qa_stats ON TRUE
       WHERE a.company_id = $1 ${jobFilter}
       ORDER BY is_interview_complete DESC, overall_score DESC, a.created_at DESC`,
      params
    );

    return res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

export async function getCompanyComparisonEvidence(req, res, next) {
  try {
    const companyId = req.auth.companyId;
    const rawIds = String(req.query.applicationIds || '')
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n > 0)
      .slice(0, 5);

    if (rawIds.length === 0) {
      return res.json({ success: true, data: {} });
    }

    const { rows: appRows } = await query(
      `SELECT a.id AS application_id, i.id AS interview_id
       FROM applications a
       LEFT JOIN LATERAL (
         SELECT id FROM interviews
         WHERE application_id = a.id AND status = 'completed'
         ORDER BY completed_at DESC NULLS LAST, started_at DESC
         LIMIT 1
       ) i ON TRUE
       WHERE a.company_id = $1 AND a.id = ANY($2::int[])`,
      [companyId, rawIds]
    );

    const interviewIds = appRows.map((r) => r.interview_id).filter(Boolean);
    const appByInterview = new Map(
      appRows.filter((r) => r.interview_id).map((r) => [r.interview_id, r.application_id])
    );

    const evidenceMap = {};
    for (const r of appRows) {
      evidenceMap[r.application_id] = {
        interview_id: r.interview_id || null,
        questions_and_answers: [],
      };
    }

    if (interviewIds.length > 0) {
      const { rows: qaRows } = await query(
        `SELECT q.id, q.interview_id, q.turn_number, q.stage, q.difficulty, q.topic, q.question_text,
                ans.answer_text, ans.technical_accuracy, ans.conceptual_understanding,
                ans.answer_relevance, ans.problem_solving, ans.communication,
                ans.answer_quality, ans.answer_summary, ans.strengths, ans.gaps
         FROM interview_questions q
         LEFT JOIN interview_answers ans ON ans.question_id = q.id
         WHERE q.interview_id = ANY($1::int[])
         ORDER BY q.interview_id ASC, q.turn_number ASC`,
        [interviewIds]
      );

      for (const qa of qaRows) {
        const appId = appByInterview.get(qa.interview_id);
        if (appId && evidenceMap[appId]) {
          evidenceMap[appId].questions_and_answers.push(qa);
        }
      }
    }

    return res.json({ success: true, data: evidenceMap });
  } catch (err) {
    next(err);
  }
}

export async function generateCompanyComparisonInsights(req, res, next) {
  try {
    const companyId = req.auth.companyId;
    const jobId = Number(req.body?.jobId);
    const applicationIds = Array.isArray(req.body?.applicationIds)
      ? req.body.applicationIds.map(Number).filter((n) => Number.isInteger(n) && n > 0)
      : [];

    const uniqueIds = [...new Set(applicationIds)];
    if (!Number.isInteger(jobId) || jobId <= 0) {
      return res.status(400).json({ success: false, message: 'Pilih posisi pekerjaan terlebih dahulu.' });
    }
    if (uniqueIds.length < 2 || uniqueIds.length > 5) {
      return res.status(400).json({
        success: false,
        message: 'Pilih minimal 2 dan maksimal 5 kandidat untuk dianalisis.',
      });
    }

    const { rows: candidateRows } = await query(
      `SELECT a.id AS application_id, a.job_id,
              j.title AS job_title, j.department AS job_department, j.rubric_weights,
              cp.full_name AS candidate_name,
              i.id AS interview_id, i.status AS interview_status,
              COALESCE(ia.hr_override_score, ia.overall_score, 0) AS overall_score,
              COALESCE(ia.technical_score, 0) AS technical_score,
              COALESCE(ia.conceptual_score, 0) AS conceptual_score,
              COALESCE(ia.relevance_score, 0) AS relevance_score,
              COALESCE(ia.problem_solving_score, 0) AS problem_solving_score,
              COALESCE(ia.communication_score, 0) AS communication_score,
              COALESCE(ia.integrity_score, 100) AS integrity_score,
              ia.verdict, ia.overall_summary, ia.strengths, ia.improvement_areas
       FROM applications a
       JOIN candidate_profiles cp ON cp.id = a.candidate_id
       JOIN jobs j ON j.id = a.job_id
       JOIN interviews i ON i.application_id = a.id AND i.status = 'completed'
       JOIN interview_assessments ia ON ia.interview_id = i.id
       WHERE a.company_id = $1 AND a.job_id = $2 AND a.id = ANY($3::int[])
       ORDER BY overall_score DESC`,
      [companyId, jobId, uniqueIds]
    );

    if (candidateRows.length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Minimal 2 kandidat dengan sesi wawancara lengkap dibutuhkan untuk AI Comparative Insights.',
      });
    }

    const interviewIds = candidateRows.map((c) => c.interview_id);
    const { rows: qaRows } = await query(
      `SELECT q.interview_id, q.turn_number, q.question_text,
              ans.answer_text, ans.technical_accuracy, ans.conceptual_understanding,
              ans.answer_relevance, ans.problem_solving, ans.communication,
              ans.answer_summary
       FROM interview_questions q
       LEFT JOIN interview_answers ans ON ans.question_id = q.id
       WHERE q.interview_id = ANY($1::int[])
       ORDER BY q.interview_id ASC, q.turn_number ASC`,
      [interviewIds]
    );

    const qaByInterview = new Map();
    for (const qa of qaRows) {
      if (!qaByInterview.has(qa.interview_id)) qaByInterview.set(qa.interview_id, []);
      qaByInterview.get(qa.interview_id).push(qa);
    }

    const enrichedCandidates = candidateRows.map((c) => ({
      ...c,
      questions_and_answers: qaByInterview.get(c.interview_id) || [],
    }));

    const aiRes = await generateComparativeInsights({
      jobTitle: candidateRows[0].job_title,
      department: candidateRows[0].job_department,
      rubricWeights: candidateRows[0].rubric_weights,
      candidates: enrichedCandidates,
    });

    if (!aiRes.ok) {
      return res.status(503).json({
        success: false,
        message: 'Analisis AI sementara tidak tersedia. Data skor dan grafik tetap dapat digunakan, silakan coba lagi.',
        detail: aiRes.error,
      });
    }

    return res.json({ success: true, data: aiRes.data });
  } catch (err) {
    next(err);
  }
}

export async function getCompanyRecruitmentReports(req, res, next) {
  try {
    const companyId = req.auth.companyId;

    const [byJobRes, byStatusRes, summaryRes, byMonthRes] = await Promise.all([
      query(
        `SELECT j.id, j.title, j.department, j.status,
                COUNT(a.id)::int AS total_applicants,
                COUNT(i.id) FILTER (WHERE i.status = 'completed')::int AS completed_interviews,
                COALESCE(AVG(ia.overall_score), 0)::int AS avg_interview_score
         FROM jobs j
         LEFT JOIN applications a ON a.job_id = j.id
         LEFT JOIN interviews i ON i.application_id = a.id
         LEFT JOIN interview_assessments ia ON ia.interview_id = i.id
         WHERE j.company_id = $1
         GROUP BY j.id
         ORDER BY total_applicants DESC`,
        [companyId]
      ),
      query(
        `SELECT status, COUNT(*)::int AS count
         FROM applications
         WHERE company_id = $1
         GROUP BY status`,
        [companyId]
      ),
      query(
        `SELECT
           COUNT(a.id)::int AS total_applications,
           COUNT(i.id) FILTER (WHERE i.status = 'completed')::int AS completed_interviews,
           COALESCE(AVG(ia.overall_score), 0)::int AS average_score
         FROM applications a
         LEFT JOIN interviews i ON i.application_id = a.id
         LEFT JOIN interview_assessments ia ON ia.interview_id = i.id
         WHERE a.company_id = $1`,
        [companyId]
      ),
      query(
        `SELECT TO_CHAR(created_at, 'YYYY-MM') AS period, COUNT(*)::int AS count
         FROM applications
         WHERE company_id = $1
         GROUP BY TO_CHAR(created_at, 'YYYY-MM')
         ORDER BY period ASC`,
        [companyId]
      ),
    ]);

    const sum = summaryRes.rows[0] || { total_applications: 0, completed_interviews: 0, average_score: 0 };
    const completionRate =
      sum.total_applications > 0
        ? Math.round((sum.completed_interviews / sum.total_applications) * 100)
        : 0;

    return res.json({
      success: true,
      data: {
        summary: { ...sum, completionRate },
        applicationsByJob: byJobRes.rows,
        statusDistribution: byStatusRes.rows,
        applicationsByPeriod: byMonthRes.rows,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getCompanySettings(req, res, next) {
  try {
    const { rows } = await query(`SELECT * FROM company_settings WHERE company_id = $1`, [req.auth.companyId]);
    return res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function updateCompanySettings(req, res, next) {
  try {
    const payload = companySettingsSchema.parse(req.body);
    const { rows } = await query(
      `UPDATE company_settings
       SET default_interview_language = $1, max_questions = $2, email_notifications = $3,
           retention_days = $4,
           rubric_weights = COALESCE($5::jsonb, rubric_weights),
           updated_at = NOW()
       WHERE company_id = $6
       RETURNING *`,
      [
        payload.defaultInterviewLanguage,
        payload.maxQuestions,
        payload.emailNotifications,
        payload.retentionDays,
        payload.rubricWeights ? JSON.stringify(payload.rubricWeights) : null,
        req.auth.companyId,
      ]
    );
    return res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}
