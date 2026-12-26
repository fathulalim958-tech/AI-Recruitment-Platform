import { z } from 'zod';
import { query, withTransaction } from '../db/pool.js';
import { recordAuditLog, createNotification } from '../middleware/auth.js';
import { enrichScheduleWithCalendar } from './collaborationController.js';

const updateCandidateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(160),
  phone: z.string().trim().max(60).optional().default(''),
  address: z.string().trim().max(500).optional().default(''),
  education: z.string().trim().max(1500).optional().default(''),
  skills: z.string().trim().max(1500).optional().default(''),
  workExperience: z.string().trim().max(2500).optional().default(''),
  certifications: z.string().trim().max(1500).optional().default(''),
  portfolioUrl: z.string().trim().max(255).optional().default(''),
  linkedinUrl: z.string().trim().max(255).optional().default(''),
  githubUrl: z.string().trim().max(255).optional().default(''),
  photoUrl: z.string().trim().max(50000).optional().default(''),
  targetPosition: z.string().trim().max(160).optional().default(''),
});

const submitApplicationSchema = z.object({
  jobId: z.number().int().positive(),
  submissionMethod: z.enum(['manual', 'cv']),
  documentId: z.number().int().positive().optional().nullable(),
  cvAnalysisId: z.number().int().positive().optional().nullable(),
  biodata: z.object({
    fullName: z.string().trim().min(2).max(160),
    email: z.string().trim().email(),
    phone: z.string().trim().max(60).optional().default(''),
    address: z.string().trim().max(500).optional().default(''),
    education: z.string().trim().max(1500).optional().default(''),
    skills: z.string().trim().max(1500).optional().default(''),
    workExperience: z.string().trim().max(2500).optional().default(''),
    portfolioUrl: z.string().trim().max(255).optional().default(''),
    linkedinUrl: z.string().trim().max(255).optional().default(''),
    githubUrl: z.string().trim().max(255).optional().default(''),
  }),
});

function computeProfileCompletion(p) {
  if (!p) return 0;
  const checks = [
    Boolean(p.full_name),
    Boolean(p.email),
    Boolean(p.phone),
    Boolean(p.address),
    Boolean(p.education),
    Boolean(p.skills),
    Boolean(p.work_experience),
    Boolean(p.portfolio_url || p.linkedin_url || p.github_url),
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

export async function getCandidateDashboard(req, res, next) {
  try {
    const candidateId = req.auth.candidateId;

    const [profRes, intStatsRes, recentIntRes, jobsRes, learnRes, appsRes, schedulesRes, latestCvRes] =
      await Promise.all([
        query(`SELECT * FROM candidate_profiles WHERE id = $1`, [candidateId]),
        query(
          `SELECT COUNT(*) AS total_interviews
           FROM interviews
           WHERE candidate_id = $1 AND status = 'completed'`,
          [candidateId]
        ),
        query(
          `SELECT i.id, i.target_position, i.status, i.started_at, i.completed_at, i.duration_seconds,
                  cp.company_name, j.title AS job_title,
                  COALESCE(ia.overall_score, 0) AS overall_score,
                  COALESCE(ia.verdict, 'Selesai') AS verdict
           FROM interviews i
           LEFT JOIN company_profiles cp ON cp.id = i.company_id
           LEFT JOIN jobs j ON j.id = i.job_id
           LEFT JOIN interview_assessments ia ON ia.interview_id = i.id
           WHERE i.candidate_id = $1
           ORDER BY i.started_at DESC
           LIMIT 5`,
          [candidateId]
        ),
        query(
          `SELECT j.id, j.title, j.department, j.employment_type, j.location, j.interview_language, j.created_at,
                  cp.id AS company_id, cp.company_name, cp.industry, cp.logo_url
           FROM jobs j
           JOIN company_profiles cp ON cp.id = j.company_id
           WHERE j.status = 'active' AND cp.profile_status = 'active'
           ORDER BY j.created_at DESC
           LIMIT 6`
        ),
        query(
          `SELECT lm.id, lm.competency_tag, lm.title, lm.priority, lm.timeframe,
                  COALESCE(lp.status, 'not_started') AS progress_status
           FROM learning_materials lm
           LEFT JOIN learning_progress lp ON lp.material_id = lm.id AND lp.candidate_id = $1
           WHERE lm.candidate_id = $1
           ORDER BY lm.created_at DESC
           LIMIT 4`,
          [candidateId]
        ),
        query(
          `SELECT a.id AS application_id, a.job_id, a.status, a.created_at, a.updated_at,
                  j.title AS job_title, j.location, j.employment_type,
                  cp.company_name
           FROM applications a
           JOIN jobs j ON j.id = a.job_id
           JOIN company_profiles cp ON cp.id = a.company_id
           WHERE a.candidate_id = $1
           ORDER BY a.updated_at DESC`,
          [candidateId]
        ),
        query(
          `SELECT s.id, s.application_id, s.stage_title, s.interview_mode,
                  s.scheduled_start, s.scheduled_end, s.timezone, s.location_or_url,
                  s.interviewer_name, s.candidate_instructions, s.status,
                  j.title AS job_title,
                  cp.company_name
           FROM interview_schedules s
           JOIN jobs j ON j.id = s.job_id
           JOIN company_profiles cp ON cp.id = s.company_id
           WHERE s.candidate_id = $1 AND s.status IN ('scheduled', 'rescheduled', 'cancelled')
           ORDER BY s.scheduled_start ASC
           LIMIT 10`,
          [candidateId]
        ),
        query(
          `SELECT ca.id, ca.target_position, ca.match_score, ca.extracted_facts,
                  ca.skills_analysis, ca.strengths, ca.missing_qualifications,
                  ca.ai_explanation, ca.analyzed_at, cd.file_name
           FROM cv_analyses ca
           LEFT JOIN candidate_documents cd ON cd.id = ca.document_id
           WHERE ca.candidate_id = $1
           ORDER BY ca.analyzed_at DESC
           LIMIT 1`,
          [candidateId]
        ),
      ]);

    const profile = profRes.rows[0];
    const stats = intStatsRes.rows[0] || { total_interviews: 0, avg_score: 0 };
    const appliedMap = new Map(appsRes.rows.map((r) => [r.job_id, r]));

    const recommendedJobs = jobsRes.rows.map((j) => ({
      ...j,
      appliedApplication: appliedMap.get(j.id) || null,
    }));

    return res.json({
      success: true,
      data: {
        profile,
        profileCompletion: computeProfileCompletion(profile),
        totalInterviews: stats.total_interviews,
        averageScore: stats.avg_score,
        activeVacanciesCount: jobsRes.rows.length,
        latestInterview: recentIntRes.rows[0] || null,
        recentInterviews: recentIntRes.rows,
        recommendedJobs,
        learningMaterials: learnRes.rows,
        myApplications: appsRes.rows,
        upcomingSchedules: schedulesRes.rows.map(enrichScheduleWithCalendar),
        latestCvAnalysis: latestCvRes.rows[0] || null,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getCandidateProfile(req, res, next) {
  try {
    const candidateId = req.auth.candidateId;
    const [profRes, docsRes] = await Promise.all([
      query(`SELECT * FROM candidate_profiles WHERE id = $1`, [candidateId]),
      query(
        `SELECT id, file_name, file_type, file_size, created_at
         FROM candidate_documents
         WHERE candidate_id = $1
         ORDER BY created_at DESC`,
        [candidateId]
      ),
    ]);

    return res.json({
      success: true,
      data: {
        profile: profRes.rows[0],
        profileCompletion: computeProfileCompletion(profRes.rows[0]),
        documents: docsRes.rows,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateCandidateProfile(req, res, next) {
  try {
    const payload = updateCandidateProfileSchema.parse(req.body);
    const candidateId = req.auth.candidateId;

    const { rows } = await query(
      `UPDATE candidate_profiles
       SET full_name = $1, phone = $2, address = $3, education = $4, skills = $5,
           work_experience = $6, certifications = $7, portfolio_url = $8,
           linkedin_url = $9, github_url = $10, photo_url = $11, target_position = $12,
           updated_at = NOW()
       WHERE id = $13
       RETURNING *`,
      [
        payload.fullName,
        payload.phone,
        payload.address,
        payload.education,
        payload.skills,
        payload.workExperience,
        payload.certifications,
        payload.portfolioUrl,
        payload.linkedinUrl,
        payload.githubUrl,
        payload.photoUrl,
        payload.targetPosition,
        candidateId,
      ]
    );

    await recordAuditLog({
      actorUserId: req.auth.userId,
      action: 'CANDIDATE_PROFILE_UPDATED',
      entityType: 'candidate_profile',
      entityId: candidateId,
    });

    return res.json({
      success: true,
      data: {
        profile: rows[0],
        profileCompletion: computeProfileCompletion(rows[0]),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getEligibleCompaniesAndJobs(req, res, next) {
  try {
    const candidateId = req.auth.candidateId;

    const companiesRes = await query(
      `SELECT DISTINCT cp.id, cp.company_name, cp.logo_url, cp.industry, cp.description, cp.address, cp.website
       FROM company_profiles cp
       JOIN jobs j ON j.company_id = cp.id
       WHERE cp.profile_status = 'active' AND j.status = 'active'
       ORDER BY cp.company_name ASC`
    );

    const jobsRes = await query(
      `SELECT j.*
       FROM jobs j
       JOIN company_profiles cp ON cp.id = j.company_id
       WHERE cp.profile_status = 'active' AND j.status = 'active'
       ORDER BY j.created_at DESC`
    );

    const jobIds = jobsRes.rows.map((j) => j.id);
    let reqs = [], skills = [], comps = [], existingApps = [];

    if (jobIds.length > 0) {
      const [reqRes, skRes, compRes, appRes] = await Promise.all([
        query(`SELECT job_id, requirement_text FROM job_requirements WHERE job_id = ANY($1::int[])`, [jobIds]),
        query(`SELECT job_id, skill_name, skill_type FROM job_skills WHERE job_id = ANY($1::int[])`, [jobIds]),
        query(`SELECT job_id, competency_name, weight FROM job_competencies WHERE job_id = ANY($1::int[])`, [jobIds]),
        query(
          `SELECT a.id, a.job_id, a.status, i.id AS interview_id, i.status AS interview_status
           FROM applications a
           LEFT JOIN interviews i ON i.application_id = a.id
           WHERE a.candidate_id = $1 AND a.job_id = ANY($2::int[])`,
          [candidateId, jobIds]
        ),
      ]);
      reqs = reqRes.rows;
      skills = skRes.rows;
      comps = compRes.rows;
      existingApps = appRes.rows;
    }

    const enrichedJobs = jobsRes.rows.map((j) => ({
      ...j,
      requirements: reqs.filter((r) => r.job_id === j.id).map((r) => r.requirement_text),
      technicalSkills: skills.filter((s) => s.job_id === j.id && s.skill_type === 'technical').map((s) => s.skill_name),
      softSkills: skills.filter((s) => s.job_id === j.id && s.skill_type === 'soft').map((s) => s.skill_name),
      competencies: comps.filter((c) => c.job_id === j.id),
      existingApplication: existingApps.find((a) => a.job_id === j.id) || null,
    }));

    const companies = companiesRes.rows.map((c) => ({
      ...c,
      jobs: enrichedJobs.filter((j) => j.company_id === c.id),
    }));

    return res.json({ success: true, data: companies });
  } catch (err) {
    next(err);
  }
}

export async function submitApplication(req, res, next) {
  try {
    const payload = submitApplicationSchema.parse(req.body);
    const candidateId = req.auth.candidateId;

    const jobRes = await query(
      `SELECT j.id, j.company_id, j.title, j.status, cp.user_id AS company_user_id, cp.company_name
       FROM jobs j
       JOIN company_profiles cp ON cp.id = j.company_id
       WHERE j.id = $1 AND j.status = 'active' AND cp.profile_status = 'active'
       LIMIT 1`,
      [payload.jobId]
    );

    if (jobRes.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'JOB_NOT_AVAILABLE', message: 'Lowongan kerja tidak ditemukan atau sudah ditutup.' },
      });
    }

    const job = jobRes.rows[0];

    const dupCheck = await query(
      `SELECT id, status FROM applications WHERE candidate_id = $1 AND job_id = $2 LIMIT 1`,
      [candidateId, job.id]
    );
    if (dupCheck.rows.length > 0) {
      return res.status(409).json({
        success: false,
        error: {
          code: 'DUPLICATE_APPLICATION',
          message: 'Anda sudah melamar pada lowongan ini. Silakan lanjutkan ke tahap wawancara.',
          applicationId: dupCheck.rows[0].id,
        },
      });
    }

    const b = payload.biodata;
    const application = await withTransaction(async (txQuery) => {
      // Sync confirmed biodata to candidate_profiles
      await txQuery(
        `UPDATE candidate_profiles
         SET full_name = $1, phone = $2, address = $3, education = $4, skills = $5,
             work_experience = $6, portfolio_url = $7, linkedin_url = $8, github_url = $9,
             updated_at = NOW()
         WHERE id = $10`,
        [
          b.fullName,
          b.phone,
          b.address,
          b.education,
          b.skills,
          b.workExperience,
          b.portfolioUrl,
          b.linkedinUrl,
          b.githubUrl,
          candidateId,
        ]
      );

      const appRes = await txQuery(
        `INSERT INTO applications
           (candidate_id, company_id, job_id, document_id, submission_method, applicant_snapshot, status)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, 'Interview Pending')
         RETURNING *`,
        [
          candidateId,
          job.company_id,
          job.id,
          payload.documentId || null,
          payload.submissionMethod,
          JSON.stringify(b),
        ]
      );
      const createdApp = appRes.rows[0];

      await txQuery(
        `INSERT INTO application_events (application_id, event_type, notes)
         VALUES ($1, 'APPLICATION_SUBMITTED', $2)`,
        [createdApp.id, `Lamaran dikirim melalui metode ${payload.submissionMethod.toUpperCase()}`]
      );

      await txQuery(
        `INSERT INTO application_status_logs
           (application_id, company_id, actor_user_id, actor_name, from_status, to_status, reason_note)
         VALUES ($1, $2, $3, $4, NULL, 'Interview Pending', $5)`,
        [
          createdApp.id,
          job.company_id,
          req.auth.userId,
          b.fullName,
          `Lamaran dikirim kandidat (${payload.submissionMethod.toUpperCase()}).`,
        ]
      );

      if (payload.cvAnalysisId) {
        await txQuery(
          `UPDATE cv_analyses SET application_id = $1, job_id = $2 WHERE id = $3 AND candidate_id = $4`,
          [createdApp.id, job.id, payload.cvAnalysisId, candidateId]
        );
      }

      return createdApp;
    });

    await query(
      `INSERT INTO application_status_logs
         (application_id, company_id, actor_user_id, actor_name, from_status, to_status, reason_note)
       VALUES ($1, $2, $3, $4, NULL, 'Applied', 'Lamaran dikirim oleh kandidat')`,
      [application.id, job.company_id, req.auth.userId, b.fullName || 'Kandidat']
    );

    await createNotification({
      userId: job.company_user_id,
      title: `Pelamar Baru: ${b.fullName}`,
      message: `${b.fullName} telah melamar untuk posisi ${job.title}.`,
    });

    await recordAuditLog({
      actorUserId: req.auth.userId,
      action: 'APPLICATION_SUBMITTED',
      entityType: 'application',
      entityId: application.id,
      metadata: { jobId: job.id, companyId: job.company_id },
    });

    return res.status(201).json({
      success: true,
      data: {
        application,
        jobTitle: job.title,
        companyName: job.company_name,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function listCandidateApplications(req, res, next) {
  try {
    const candidateId = req.auth.candidateId;
    const appsRes = await query(
      `SELECT a.id, a.job_id, a.company_id, a.status, a.submission_method,
              a.created_at, a.updated_at,
              j.title AS job_title, j.location AS job_location, j.employment_type,
              comp.company_name, comp.industry AS company_industry,
              (SELECT ia.overall_score
               FROM interviews i
               JOIN interview_assessments ia ON ia.interview_id = i.id
               WHERE i.application_id = a.id
               ORDER BY i.started_at DESC
               LIMIT 1) AS interview_score
       FROM applications a
       JOIN jobs j ON j.id = a.job_id
       JOIN company_profiles comp ON comp.id = a.company_id
       WHERE a.candidate_id = $1
       ORDER BY a.updated_at DESC, a.created_at DESC`,
      [candidateId]
    );

    const appIds = appsRes.rows.map((r) => r.id);
    let logsByApp = {};

    if (appIds.length > 0) {
      const logsRes = await query(
        `SELECT id, application_id, actor_name, from_status, to_status, created_at
         FROM application_status_logs
         WHERE application_id = ANY($1::int[])
         ORDER BY created_at DESC, id DESC`,
        [appIds]
      );

      for (const log of logsRes.rows) {
        if (!logsByApp[log.application_id]) logsByApp[log.application_id] = [];
        logsByApp[log.application_id].push(log);
      }
    }

    const items = appsRes.rows.map((app) => {
      const logs = logsByApp[app.id] || [];
      const hasInitial = logs.some((l) => l.from_status === null && l.to_status === 'Applied');
      const statusHistory = hasInitial
        ? logs
        : [
            ...logs,
            {
              id: `init-${app.id}`,
              application_id: app.id,
              actor_name: 'Sistem',
              from_status: null,
              to_status: 'Applied',
              reason_note: 'Lamaran berhasil dikirim.',
              created_at: app.created_at,
            },
          ];

      return {
        ...app,
        statusHistory,
      };
    });

    return res.json({
      success: true,
      data: items,
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteCandidateApplication(req, res, next) {
  try {
    const applicationId = Number(req.params.id);
    const candidateId = req.auth.candidateId;

    const checkRes = await query(
      `SELECT id, status FROM applications WHERE id = $1 AND candidate_id = $2 LIMIT 1`,
      [applicationId, candidateId]
    );

    if (checkRes.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'APPLICATION_NOT_FOUND', message: 'Data lamaran tidak ditemukan.' },
      });
    }

    const { status } = checkRes.rows[0];
    if (status !== 'Accepted' && status !== 'Rejected') {
      return res.status(400).json({
        success: false,
        error: {
          code: 'APPLICATION_NOT_FINAL',
          message: 'Hanya lamaran yang sudah berstatus Diterima atau Ditolak yang dapat dihapus.',
        },
      });
    }

    await query(`DELETE FROM applications WHERE id = $1 AND candidate_id = $2`, [
      applicationId,
      candidateId,
    ]);

    return res.json({
      success: true,
      data: { deletedId: applicationId },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getCandidateAnalytics(req, res, next) {
  try {
    const candidateId = req.auth.candidateId;
    const { rows } = await query(
      `SELECT i.id, i.target_position, i.started_at, cp.company_name,
              ia.overall_score, ia.technical_score, ia.conceptual_score,
              ia.relevance_score, ia.problem_solving_score, ia.communication_score,
              ia.strengths, ia.improvement_areas, ia.recommendations
       FROM interviews i
       JOIN interview_assessments ia ON ia.interview_id = i.id
       LEFT JOIN company_profiles cp ON cp.id = i.company_id
       WHERE i.candidate_id = $1 AND i.status = 'completed'
       ORDER BY i.started_at ASC`,
      [candidateId]
    );

    if (rows.length === 0) {
      return res.json({
        success: true,
        data: {
          hasData: false,
          averages: null,
          trend: [],
          strengths: [],
          weaknesses: [],
          recommendations: [],
        },
      });
    }

    const count = rows.length;
    const avg = (key) => Math.round(rows.reduce((s, r) => s + (Number(r[key]) || 0), 0) / count);

    const latest = rows[rows.length - 1];

    return res.json({
      success: true,
      data: {
        hasData: true,
        totalCompleted: count,
        averages: {
          overall: avg('overall_score'),
          technical: avg('technical_score'),
          conceptual: avg('conceptual_score'),
          relevance: avg('relevance_score'),
          problemSolving: avg('problem_solving_score'),
          communication: avg('communication_score'),
        },
        trend: rows.map((r, idx) => ({
          id: r.id,
          label: new Date(r.started_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }),
          sessionNumber: idx + 1,
          position: r.target_position,
          companyName: r.company_name || 'Simulasi Mandiri',
          score: r.overall_score,
        })),
        strengths: Array.isArray(latest.strengths) ? latest.strengths : [],
        weaknesses: Array.isArray(latest.improvement_areas) ? latest.improvement_areas : [],
        recommendations: Array.isArray(latest.recommendations) ? latest.recommendations : [],
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getLearningGuide(req, res, next) {
  try {
    const candidateId = req.auth.candidateId;
    const { rows } = await query(
      `SELECT lm.*, COALESCE(lp.status, 'not_started') AS progress_status
       FROM learning_materials lm
       LEFT JOIN learning_progress lp ON lp.material_id = lm.id AND lp.candidate_id = $1
       WHERE lm.candidate_id = $1
       ORDER BY
         CASE lm.priority WHEN 'HIGH' THEN 1 WHEN 'MEDIUM' THEN 2 ELSE 3 END,
         lm.created_at DESC`,
      [candidateId]
    );

    return res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

export async function updateLearningProgress(req, res, next) {
  try {
    const schema = z.object({ status: z.enum(['not_started', 'in_progress', 'completed']) });
    const { status } = schema.parse(req.body);
    const candidateId = req.auth.candidateId;
    const materialId = Number(req.params.materialId);

    const matCheck = await query(
      `SELECT id FROM learning_materials WHERE id = $1 AND candidate_id = $2`,
      [materialId, candidateId]
    );
    if (matCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'MATERIAL_NOT_FOUND', message: 'Materi belajar tidak ditemukan.' },
      });
    }

    await query(
      `INSERT INTO learning_progress (candidate_id, material_id, status, updated_at)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (candidate_id, material_id)
       DO UPDATE SET status = EXCLUDED.status, updated_at = NOW()`,
      [candidateId, materialId, status]
    );

    return res.json({ success: true, data: { materialId, status } });
  } catch (err) {
    next(err);
  }
}
