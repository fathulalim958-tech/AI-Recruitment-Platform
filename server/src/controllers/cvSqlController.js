import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import { query } from '../db/pool.js';
import { extractTextFromCv, analyzeCvText } from '../services/cv/cvParser.js';
import { recordAuditLog } from '../middleware/auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CV_UPLOADS_DIR = path.resolve(__dirname, '../../../data/uploads/cvs');

const analyzeRequestSchema = z.object({
  documentId: z.number().int().positive(),
  targetPosition: z.string().trim().min(2).max(160).optional(),
  jobId: z.number().int().positive().optional().nullable(),
});

const confirmFactsSchema = z.object({
  extractedFacts: z.record(z.any()),
  syncToProfile: z.boolean().default(true),
});

export async function uploadCandidateCv(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: { code: 'NO_FILE_UPLOADED', message: 'Silakan pilih file CV berformat PDF atau DOCX.' },
      });
    }

    const { text, fileType, pages } = await extractTextFromCv({
      buffer: req.file.buffer,
      originalname: req.file.originalname,
      mimetype: req.file.mimetype,
    });

    const { rows } = await query(
      `INSERT INTO candidate_documents (candidate_id, file_name, file_type, file_size, extracted_text)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, file_name, file_type, file_size, created_at`,
      [req.auth.candidateId, req.file.originalname.slice(0, 240), fileType, req.file.size, text]
    );

    try {
      const safeExt = fileType === 'pdf' ? 'pdf' : 'docx';
      fs.mkdirSync(CV_UPLOADS_DIR, { recursive: true });
      fs.writeFileSync(path.join(CV_UPLOADS_DIR, `${rows[0].id}.${safeExt}`), req.file.buffer);
    } catch (saveErr) {
      console.warn('[CV] Gagal menyimpan salinan file asli:', saveErr?.message);
    }

    await recordAuditLog({
      actorUserId: req.auth.userId,
      action: 'CV_UPLOADED',
      entityType: 'candidate_document',
      entityId: rows[0].id,
    });

    return res.status(201).json({
      success: true,
      data: {
        document: rows[0],
        pages,
        previewText: text.slice(0, 1200),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function analyzeCandidateCv(req, res, next) {
  try {
    const payload = analyzeRequestSchema.parse(req.body);
    const candidateId = req.auth.candidateId;

    const docRes = await query(
      `SELECT * FROM candidate_documents WHERE id = $1 AND candidate_id = $2 LIMIT 1`,
      [payload.documentId, candidateId]
    );
    if (docRes.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'DOCUMENT_NOT_FOUND', message: 'Dokumen CV tidak ditemukan.' },
      });
    }
    const doc = docRes.rows[0];

    let jobContext = null;
    let effectiveTarget = payload.targetPosition || 'Profesional Umum';

    let jobUpdatedAt = null;
    if (payload.jobId) {
      const jRes = await query(`SELECT * FROM jobs WHERE id = $1 LIMIT 1`, [payload.jobId]);
      if (jRes.rows[0]) {
        const j = jRes.rows[0];
        effectiveTarget = j.title;
        jobUpdatedAt = j.updated_at || j.created_at || null;
        const [reqRes, skRes] = await Promise.all([
          query(`SELECT requirement_text FROM job_requirements WHERE job_id = $1`, [j.id]),
          query(`SELECT skill_name FROM job_skills WHERE job_id = $1`, [j.id]),
        ]);
        jobContext = {
          title: j.title,
          description: j.description,
          minEducation: j.min_education,
          minExperience: j.min_experience,
          requirements: reqRes.rows.map((r) => r.requirement_text),
          requiredSkills: skRes.rows.map((s) => s.skill_name),
        };
      }
    }

    // Reuse existing analysis when the exact same CV text & job/position was already analyzed
    // (and the job specification has not been modified since) so scores remain 100% consistent.
    const normalizedCvText = String(doc.extracted_text || '').replace(/\s+/g, ' ').trim();
    const cachedRes = await query(
      `SELECT ca.*, cd.extracted_text AS cached_cv_text
       FROM cv_analyses ca
       JOIN candidate_documents cd ON cd.id = ca.document_id
       WHERE ($1::int IS NOT NULL AND ca.job_id = $1)
          OR ($1::int IS NULL AND ca.job_id IS NULL AND LOWER(TRIM(ca.target_position)) = LOWER(TRIM($2)))
       ORDER BY ca.analyzed_at DESC
       LIMIT 30`,
      [payload.jobId || null, effectiveTarget]
    );

    const matchedCached = cachedRes.rows.find((row) => {
      const rowText = String(row.cached_cv_text || '').replace(/\s+/g, ' ').trim();
      if (rowText !== normalizedCvText) return false;
      if (!row.skills_analysis?.cvCompetencyAnalysis?.competencies?.length) return false;
      if (jobUpdatedAt && row.analyzed_at && new Date(row.analyzed_at) < new Date(jobUpdatedAt)) {
        return false;
      }
      return true;
    });

    if (matchedCached) {
      if (matchedCached.candidate_id === candidateId && matchedCached.document_id === doc.id) {
        const { cached_cv_text: _ignored, ...cleanCached } = matchedCached;
        return res.json({
          success: true,
          data: {
            analysis: cleanCached,
            fileName: doc.file_name,
            aiSource: 'cached',
          },
        });
      }

      const clonedRes = await query(
        `INSERT INTO cv_analyses
           (candidate_id, document_id, job_id, target_position, match_score, extracted_facts,
            skills_analysis, strengths, missing_qualifications, recommendations, tailored_questions, ai_explanation)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8::jsonb, $9::jsonb, $10::jsonb, $11::jsonb, $12)
         RETURNING *`,
        [
          candidateId,
          doc.id,
          payload.jobId || null,
          effectiveTarget,
          matchedCached.match_score,
          JSON.stringify(matchedCached.extracted_facts || {}),
          JSON.stringify(matchedCached.skills_analysis || {}),
          JSON.stringify(matchedCached.strengths || []),
          JSON.stringify(matchedCached.missing_qualifications || []),
          JSON.stringify(matchedCached.recommendations || []),
          JSON.stringify(matchedCached.tailored_questions || []),
          matchedCached.ai_explanation || '',
        ]
      );

      return res.json({
        success: true,
        data: {
          analysis: clonedRes.rows[0],
          fileName: doc.file_name,
          aiSource: 'cached',
        },
      });
    }

    const aiResult = await analyzeCvText({
      cvText: doc.extracted_text,
      targetPosition: effectiveTarget,
      jobContext,
    });

    const { extractedFacts, aiInterpretation, cvCompetencyAnalysis } = aiResult.analysis;

    const skillsAnalysis = {
      matchedSkills: aiInterpretation.matchedSkills || [],
      skillsMatchExplanation: aiInterpretation.skillsMatchExplanation || '',
      experienceMatchExplanation: aiInterpretation.experienceMatchExplanation || '',
      educationMatchExplanation: aiInterpretation.educationMatchExplanation || '',
      cvCompetencyAnalysis: cvCompetencyAnalysis || null,
    };

    const insertRes = await query(
      `INSERT INTO cv_analyses
         (candidate_id, document_id, job_id, target_position, match_score, extracted_facts,
          skills_analysis, strengths, missing_qualifications, recommendations, tailored_questions, ai_explanation)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8::jsonb, $9::jsonb, $10::jsonb, $11::jsonb, $12)
       RETURNING *`,
      [
        candidateId,
        doc.id,
        payload.jobId || null,
        effectiveTarget,
        aiInterpretation.matchScore,
        JSON.stringify(extractedFacts),
        JSON.stringify(skillsAnalysis),
        JSON.stringify(aiInterpretation.strengths || []),
        JSON.stringify(aiInterpretation.missingQualifications || []),
        JSON.stringify(aiInterpretation.recommendations || []),
        JSON.stringify(aiInterpretation.tailoredQuestions || []),
        aiInterpretation.matchSummary,
      ]
    );

    return res.json({
      success: true,
      data: {
        analysis: {
          ...insertRes.rows[0],
          previewText: doc.extracted_text || '',
          file_type: doc.file_type,
          file_size: doc.file_size,
        },
        fileName: doc.file_name,
        aiSource: aiResult.source,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function confirmCvExtractedFacts(req, res, next) {
  try {
    const payload = confirmFactsSchema.parse(req.body);
    const analysisId = Number(req.params.analysisId);
    const candidateId = req.auth.candidateId;

    const { rows } = await query(
      `UPDATE cv_analyses
       SET extracted_facts = $1::jsonb
       WHERE id = $2 AND candidate_id = $3
       RETURNING *`,
      [JSON.stringify(payload.extractedFacts), analysisId, candidateId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'ANALYSIS_NOT_FOUND', message: 'Data analisis CV tidak ditemukan.' },
      });
    }

    if (payload.syncToProfile) {
      const f = payload.extractedFacts;
      await query(
        `UPDATE candidate_profiles
         SET full_name = COALESCE(NULLIF($1, ''), full_name),
             phone = COALESCE(NULLIF($2, ''), phone),
             education = COALESCE(NULLIF($3, ''), education),
             skills = COALESCE(NULLIF($4, ''), skills),
             work_experience = COALESCE(NULLIF($5, ''), work_experience),
             certifications = COALESCE(NULLIF($6, ''), certifications),
             portfolio_url = COALESCE(NULLIF($7, ''), portfolio_url),
             linkedin_url = COALESCE(NULLIF($8, ''), linkedin_url),
             github_url = COALESCE(NULLIF($9, ''), github_url),
             updated_at = NOW()
         WHERE id = $10`,
        [
          f.name || '',
          f.phone || '',
          Array.isArray(f.education) ? f.education.join('\n') : String(f.education || ''),
          Array.isArray(f.technicalSkills) ? f.technicalSkills.join(', ') : String(f.skills || ''),
          Array.isArray(f.experience) ? f.experience.join('\n') : String(f.experience || ''),
          Array.isArray(f.certifications) ? f.certifications.join('\n') : '',
          f.portfolioUrl || '',
          f.linkedinUrl || '',
          f.githubUrl || '',
          candidateId,
        ]
      );
    }

    return res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function listCandidateCvAnalyses(req, res, next) {
  try {
    const candidateId = req.auth.candidateId;
    const { rows } = await query(
      `SELECT ca.*, cd.file_name, cd.file_type, cd.file_size, cd.extracted_text
       FROM cv_analyses ca
       LEFT JOIN candidate_documents cd ON cd.id = ca.document_id
       WHERE ca.candidate_id = $1
       ORDER BY ca.analyzed_at DESC`,
      [candidateId]
    );

    const formatted = rows.map((r) => ({
      ...r,
      previewText: r.extracted_text || '',
      extracted_text: undefined,
    }));

    return res.json({ success: true, data: formatted });
  } catch (err) {
    next(err);
  }
}

export async function deleteCandidateCvAnalysis(req, res, next) {
  try {
    const analysisId = Number(req.params.analysisId);
    const { rowCount } = await query(
      `DELETE FROM cv_analyses WHERE id = $1 AND candidate_id = $2`,
      [analysisId, req.auth.candidateId]
    );
    if (rowCount === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'ANALYSIS_NOT_FOUND', message: 'Riwayat analisis CV tidak ditemukan.' },
      });
    }
    await recordAuditLog({
      actorUserId: req.auth.userId,
      action: 'CV_ANALYSIS_DELETED',
      entityType: 'cv_analysis',
      entityId: analysisId,
    });
    return res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
}

export async function deleteCandidateDocument(req, res, next) {
  try {
    const docId = Number(req.params.docId);
    const { rowCount } = await query(
      `DELETE FROM candidate_documents WHERE id = $1 AND candidate_id = $2`,
      [docId, req.auth.candidateId]
    );
    if (rowCount === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'DOCUMENT_NOT_FOUND', message: 'Dokumen CV tidak ditemukan.' },
      });
    }
    await recordAuditLog({
      actorUserId: req.auth.userId,
      action: 'CV_DELETED',
      entityType: 'candidate_document',
      entityId: docId,
    });
    return res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
}

export async function getCompanyApplicantCvFile(req, res, next) {
  try {
    const appId = Number(req.params.applicationId);
    if (!Number.isInteger(appId) || appId <= 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_ID', message: 'ID lamaran tidak valid.' },
      });
    }

    const { rows } = await query(
      `SELECT d.id, d.file_name, d.file_type
       FROM applications a
       JOIN candidate_documents d
         ON d.candidate_id = a.candidate_id
         OR (a.document_id IS NOT NULL AND d.id = a.document_id)
       WHERE a.id = $1 AND a.company_id = $2
       ORDER BY d.created_at DESC, d.id DESC
       LIMIT 1`,
      [appId, req.auth.companyId]
    );

    const doc = rows[0];
    if (!doc) {
      return res.status(404).json({
        success: false,
        error: { code: 'CV_FILE_NOT_FOUND', message: 'File CV tidak ditemukan.' },
      });
    }

    const safeExt = doc.file_type === 'pdf' ? 'pdf' : 'docx';
    const filePath = path.join(CV_UPLOADS_DIR, `${doc.id}.${safeExt}`);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        error: { code: 'CV_BINARY_MISSING', message: 'Salinan file asli tidak tersedia.' },
      });
    }

    const contentType =
      safeExt === 'pdf'
        ? 'application/pdf'
        : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    const safeName = String(doc.file_name || `cv.${safeExt}`).replace(/["\r\n]/g, '_');
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `inline; filename="${safeName}"`);
    return res.sendFile(filePath);
  } catch (err) {
    return next(err);
  }
}

export async function getCandidateDocumentFile(req, res, next) {
  try {
    const docId = Number(req.params.docId);
    if (!Number.isInteger(docId) || docId <= 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_ID', message: 'ID dokumen tidak valid.' },
      });
    }

    const { rows } = await query(
      `SELECT id, file_name, file_type
       FROM candidate_documents
       WHERE id = $1 AND candidate_id = $2
       LIMIT 1`,
      [docId, req.auth.candidateId]
    );

    const doc = rows[0];
    if (!doc) {
      return res.status(404).json({
        success: false,
        error: { code: 'DOCUMENT_NOT_FOUND', message: 'Dokumen CV tidak ditemukan.' },
      });
    }

    const safeExt = doc.file_type === 'pdf' ? 'pdf' : 'docx';
    const filePath = path.join(CV_UPLOADS_DIR, `${doc.id}.${safeExt}`);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        error: { code: 'CV_BINARY_MISSING', message: 'Salinan file asli tidak tersedia.' },
      });
    }

    const contentType =
      safeExt === 'pdf'
        ? 'application/pdf'
        : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    const safeName = String(doc.file_name || `cv.${safeExt}`).replace(/["\r\n]/g, '_');
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `inline; filename="${safeName}"`);
    return res.sendFile(filePath);
  } catch (err) {
    return next(err);
  }
}
