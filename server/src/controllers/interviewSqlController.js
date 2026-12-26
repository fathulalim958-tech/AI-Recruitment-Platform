import { z } from 'zod';
import { query, withTransaction } from '../db/pool.js';
import { DEFAULT_RUBRIC } from '../validators/schemas.js';
import {
  evaluateCandidateAnswer,
  decideNextStep,
  updateInterviewMemory,
  generateOpeningQuestion,
} from '../services/interview/adaptiveEngine.js';
import { generateFinalReport } from '../services/evaluation/reportBuilder.js';
import { createNotification, recordAuditLog } from '../middleware/auth.js';

const startSqlInterviewSchema = z.object({
  applicationId: z.number().int().positive().optional().nullable(),
  jobId: z.number().int().positive().optional().nullable(),
  targetPosition: z.string().trim().min(2).max(160).optional(),
  language: z.enum(['id', 'en']).optional(),
  maxQuestions: z.number().int().min(3).max(12).default(5),
  consentGiven: z.boolean().default(true),
});

const integritySchema = z
  .object({
    score: z.number().min(0).max(100).default(100),
    noFaceCount: z.number().int().min(0).max(999).default(0),
    lookAwayCount: z.number().int().min(0).max(999).default(0),
    multiFaceCount: z.number().int().min(0).max(999).default(0),
    tabSwitchCount: z.number().int().min(0).max(999).default(0),
    noiseSpikeCount: z.number().int().min(0).max(999).default(0),
    detectorMode: z.string().max(40).optional().default('browser-fallback'),
    warnings: z.array(z.string().max(240)).max(25).optional().default([]),
  })
  .optional()
  .nullable();

const answerSqlSchema = z.object({
  interviewId: z.number().int().positive(),
  answer: z.string().max(6000).default(''),
  action: z.enum(['answer', 'skip']).default('answer'),
  inputMode: z.enum(['voice', 'text']).default('text'),
  elapsedSeconds: z.number().int().min(0).max(14400).default(0),
  integrity: integritySchema,
});

const finishSqlSchema = z.object({
  interviewId: z.number().int().positive(),
  elapsedSeconds: z.number().int().min(0).max(14400).default(0),
  earlyTermination: z.boolean().default(false),
  integrity: integritySchema,
});

function applyIntegrityToReport(report, integrity, jobRubric = null) {
  const weights = jobRubric || report.rubric || DEFAULT_RUBRIC;
  const dims = report.dimensions || {};

  const noFaceCount = Math.max(0, Number(integrity?.noFaceCount) || 0);
  const lookAwayCount = Math.max(0, Number(integrity?.lookAwayCount) || 0);
  const multiFaceCount = Math.max(0, Number(integrity?.multiFaceCount) || 0);
  const tabSwitchCount = Math.max(0, Number(integrity?.tabSwitchCount) || 0);
  const noiseSpikeCount = Math.max(0, Number(integrity?.noiseSpikeCount) || 0);

  // Explicit violation penalty points deducted directly from the interview score
  const totalPenalty = noFaceCount * 4 + multiFaceCount * 10 + tabSwitchCount * 8;
  const intScore = Math.max(0, Math.min(100, 100 - totalPenalty));

  // Compute base interview score from the 5 evaluation dimensions
  const rawScore = Number(report.score) || 0;
  let baseScore = rawScore;
  if (rawScore > 0) {
    const baseW =
      (Number(weights.technical_accuracy) || 0) +
      (Number(weights.conceptual_understanding) || 0) +
      (Number(weights.answer_relevance) || 0) +
      (Number(weights.problem_solving) || 0) +
      (Number(weights.communication) || 0);
    if (baseW > 0) {
      const weightedSum =
        (Number(dims.technical_accuracy) || 0) * (Number(weights.technical_accuracy) || 0) +
        (Number(dims.conceptual_understanding) || 0) * (Number(weights.conceptual_understanding) || 0) +
        (Number(dims.answer_relevance) || 0) * (Number(weights.answer_relevance) || 0) +
        (Number(dims.problem_solving) || 0) * (Number(weights.problem_solving) || 0) +
        (Number(dims.communication) || 0) * (Number(weights.communication) || 0);
      baseScore = Math.round(weightedSum / baseW);
    }
  }

  // Apply real penalty deduction directly to final score (clamped 0-100)
  const finalScore = baseScore > 0 ? Math.max(0, Math.min(100, baseScore - totalPenalty)) : 0;

  return {
    ...report,
    rubric: weights,
    score: finalScore,
    integrityScore: intScore,
    integrityMetrics: {
      rawInterviewScore: baseScore,
      totalPenalty,
      noFaceCount,
      lookAwayCount,
      multiFaceCount,
      tabSwitchCount,
      noiseSpikeCount,
      detectorMode: integrity?.detectorMode || 'browser-fallback',
      warnings: integrity?.warnings || [],
    },
  };
}

async function loadAdaptiveState(interviewId, candidateId) {
  const intRes = await query(
    `SELECT i.*, cp.full_name AS candidate_name, cp.work_experience, cp.skills,
            j.title AS job_title, j.description AS job_description,
            j.rubric_weights AS job_rubric_weights,
            comp.company_name, comp.user_id AS company_user_id
     FROM interviews i
     JOIN candidate_profiles cp ON cp.id = i.candidate_id
     LEFT JOIN jobs j ON j.id = i.job_id
     LEFT JOIN company_profiles comp ON comp.id = i.company_id
     WHERE i.id = $1 AND i.candidate_id = $2
     LIMIT 1`,
    [interviewId, candidateId]
  );

  if (intRes.rows.length === 0) return null;
  const row = intRes.rows[0];

  const qRes = await query(
    `SELECT q.*, a.answer_text, a.input_mode, a.technical_accuracy, a.conceptual_understanding,
            a.answer_relevance, a.problem_solving, a.communication, a.answer_quality,
            a.answer_summary, a.strengths AS ans_strengths, a.gaps AS ans_gaps, a.english_metrics
     FROM interview_questions q
     LEFT JOIN interview_answers a ON a.question_id = q.id
     WHERE q.interview_id = $1
     ORDER BY q.turn_number ASC`,
    [interviewId]
  );

  const mem = row.memory_state || {};
  const answeredTurns = qRes.rows
    .filter((q) => q.answer_text !== null && q.answer_quality !== null)
    .map((q) => ({
      turnNumber: q.turn_number,
      stage: q.stage,
      difficulty: q.difficulty,
      topic: q.topic,
      question: q.question_text,
      answer: q.answer_text,
      action: q.answer_quality === 'NO_ANSWER' ? 'skip' : 'answer',
      evaluation: {
        technical_accuracy: q.technical_accuracy,
        conceptual_understanding: q.conceptual_understanding,
        answer_relevance: q.answer_relevance,
        problem_solving: q.problem_solving,
        communication: q.communication,
        answer_quality: q.answer_quality,
        answer_summary: q.answer_summary,
        identified_strengths: q.ans_strengths || [],
        identified_gaps: q.ans_gaps || [],
        english_metrics: q.english_metrics || null,
      },
    }));

  const currentQuestionRow = qRes.rows.find((q) => q.answer_text === null) || qRes.rows[qRes.rows.length - 1];

  return {
    dbRow: row,
    currentQuestionRow,
    engineObj: {
      id: row.id,
      candidateName: row.candidate_name,
      position: row.target_position,
      experience: row.work_experience || 'Kandidat umum',
      language: row.language,
      maxQuestions: row.max_questions,
      rubric: row.rubric_weights || DEFAULT_RUBRIC,
      cvContextText: mem.cvContextText || '',
      cvTailoredQuestions: mem.cvTailoredQuestions || [],
      memory: {
        currentStage: row.current_stage,
        currentDifficulty: row.current_difficulty,
        followUpCount: row.follow_up_count,
        strengths: mem.strengths || [],
        gaps: mem.gaps || [],
        topicsCovered: mem.topicsCovered || ['Introduction'],
      },
      turns: answeredTurns,
    },
  };
}

async function persistAssessmentAndRoadmap({ interviewId, candidateId, applicationId, companyUserId, candidateName, position, report }) {
  await withTransaction(async (txQuery) => {
    const assessRes = await txQuery(
      `INSERT INTO interview_assessments
         (interview_id, overall_score, technical_score, conceptual_score, relevance_score,
          problem_solving_score, communication_score, verdict, overall_summary,
          strengths, improvement_areas, recommendations, strongest_answers, english_feedback,
          integrity_score, integrity_metrics)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11::jsonb, $12::jsonb, $13::jsonb, $14::jsonb, $15, $16::jsonb)
       ON CONFLICT (interview_id) DO UPDATE
       SET overall_score = EXCLUDED.overall_score,
           verdict = EXCLUDED.verdict,
           overall_summary = EXCLUDED.overall_summary,
           integrity_score = EXCLUDED.integrity_score,
           integrity_metrics = EXCLUDED.integrity_metrics
       RETURNING id`,
      [
        interviewId,
        report.score,
        report.dimensions.technical_accuracy,
        report.dimensions.conceptual_understanding,
        report.dimensions.answer_relevance,
        report.dimensions.problem_solving,
        report.dimensions.communication,
        report.verdict,
        report.overallSummary,
        JSON.stringify(report.strengths || []),
        JSON.stringify(report.weaknesses || []),
        JSON.stringify(report.recommendations || []),
        JSON.stringify(report.strongestAnswers || []),
        report.englishFeedback ? JSON.stringify(report.englishFeedback) : null,
        report.integrityScore ?? 100,
        JSON.stringify(report.integrityMetrics || {}),
      ]
    );
    const assessmentId = assessRes.rows[0].id;

    const rubric = report.rubric || DEFAULT_RUBRIC;
    const criteriaEntries = [
      ['Technical Accuracy', rubric.technical_accuracy, report.dimensions.technical_accuracy],
      ['Conceptual Understanding', rubric.conceptual_understanding, report.dimensions.conceptual_understanding],
      ['Answer Relevance', rubric.answer_relevance, report.dimensions.answer_relevance],
      ['Problem Solving', rubric.problem_solving, report.dimensions.problem_solving],
      ['Communication', rubric.communication, report.dimensions.communication],
    ];

    for (const [name, weight, score] of criteriaEntries) {
      await txQuery(
        `INSERT INTO assessment_criteria (assessment_id, criterion_name, weight, score)
         VALUES ($1, $2, $3, $4)`,
        [assessmentId, name, weight, score]
      );
    }

    // Generate personalized learning materials from roadmap & weaknesses
    const roadmap = Array.isArray(report.learningRoadmap) ? report.learningRoadmap : [];
    for (const item of roadmap) {
      await txQuery(
        `INSERT INTO learning_materials
           (candidate_id, interview_id, competency_tag, title, explanation, practice_question, priority, timeframe)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          candidateId,
          interviewId,
          position,
          item.topic,
          item.action,
          `Latih jawaban terstruktur menggunakan metode STAR terkait topik "${item.topic}" pada peran ${position}.`,
          item.priority || 'MEDIUM',
          item.timeframe || 'Minggu 1',
        ]
      );
    }

    if (applicationId) {
      const prevAppRes = await txQuery(
        `SELECT status, company_id FROM applications WHERE id = $1 LIMIT 1`,
        [applicationId]
      );
      await txQuery(
        `UPDATE applications SET status = 'Interview Completed', updated_at = NOW() WHERE id = $1`,
        [applicationId]
      );
      await txQuery(
        `INSERT INTO application_events (application_id, event_type, notes)
         VALUES ($1, 'INTERVIEW_COMPLETED', $2)`,
        [applicationId, `Wawancara AI selesai dengan skor ${report.score}/100`]
      );
      if (prevAppRes.rows[0]?.company_id) {
        await txQuery(
          `INSERT INTO application_status_logs
             (application_id, company_id, actor_user_id, actor_name, from_status, to_status, reason_note)
           VALUES ($1, $2, NULL, 'Sistem Evaluasi Wawancara', $3, 'Interview Completed', $4)`,
          [
            applicationId,
            prevAppRes.rows[0].company_id,
            prevAppRes.rows[0].status,
            `Wawancara adaptif diselesaikan kandidat (skor ${report.score}/100).`,
          ]
        );
      }
    }
  });

  if (companyUserId) {
    await createNotification({
      userId: companyUserId,
      title: `Wawancara Selesai: ${candidateName}`,
      message: `${candidateName} telah menyelesaikan wawancara AI untuk posisi ${position} (Skor: ${report.score}/100).`,
    });
  }
}

export async function startSqlInterview(req, res, next) {
  try {
    const payload = startSqlInterviewSchema.parse(req.body);
    const candidateId = req.auth.candidateId;

    const candRes = await query(`SELECT * FROM candidate_profiles WHERE id = $1`, [candidateId]);
    const cand = candRes.rows[0];

    let companyId = null;
    let jobId = payload.jobId || null;
    let applicationId = payload.applicationId || null;
    let targetPosition = payload.targetPosition || cand.target_position || 'Software Engineer';
    let language = payload.language || 'id';
    let rubric = DEFAULT_RUBRIC;
    let jobDetailsText = '';

    let jobRubric = null;

    if (applicationId) {
      const appRes = await query(
        `SELECT a.*, j.title, j.description, j.interview_language, j.company_id, j.rubric_weights AS job_rubric_weights
         FROM applications a
         JOIN jobs j ON j.id = a.job_id
         WHERE a.id = $1 AND a.candidate_id = $2
         LIMIT 1`,
        [applicationId, candidateId]
      );
      if (!appRes.rows[0]) {
        return res.status(404).json({
          success: false,
          error: {
            code: 'APPLICATION_NOT_FOUND',
            message: 'Lamaran tidak ditemukan atau bukan milik akun Anda.',
          },
        });
      }
      const appRow = appRes.rows[0];
      companyId = appRow.company_id;
      jobId = appRow.job_id;
      targetPosition = appRow.title;
      language = payload.language || appRow.interview_language || 'id';
      jobDetailsText = `Deskripsi Lowongan: ${appRow.description || ''}`;
      jobRubric = appRow.job_rubric_weights || null;
    } else if (jobId) {
      const jRes = await query(`SELECT * FROM jobs WHERE id = $1 LIMIT 1`, [jobId]);
      if (jRes.rows[0]) {
        companyId = jRes.rows[0].company_id;
        targetPosition = jRes.rows[0].title;
        language = payload.language || jRes.rows[0].interview_language || 'id';
        jobDetailsText = `Deskripsi Lowongan: ${jRes.rows[0].description || ''}`;
        jobRubric = jRes.rows[0].rubric_weights || null;
      }
    }

    if (jobRubric) {
      rubric = jobRubric;
    } else if (companyId) {
      const setRes = await query(`SELECT * FROM company_settings WHERE company_id = $1`, [companyId]);
      if (setRes.rows[0]?.rubric_weights) {
        rubric = setRes.rows[0].rubric_weights;
      }
    }

    // Load latest CV analysis facts if available
    const cvRes = await query(
      `SELECT extracted_facts, tailored_questions
       FROM cv_analyses
       WHERE candidate_id = $1
       ORDER BY analyzed_at DESC
       LIMIT 1`,
      [candidateId]
    );
    const cvFacts = cvRes.rows[0]?.extracted_facts || null;
    const cvTailoredQuestions = cvRes.rows[0]?.tailored_questions || [];

    const cvContextParts = [];
    if (jobDetailsText) cvContextParts.push(jobDetailsText);
    if (cvFacts?.summary) cvContextParts.push(`Ringkasan CV: ${cvFacts.summary}`);
    if (cvFacts?.technicalSkills?.length) cvContextParts.push(`Skill CV: ${cvFacts.technicalSkills.join(', ')}`);

    const openingQuestion = generateOpeningQuestion({
      candidateName: cand.full_name,
      position: targetPosition,
      experience: cand.work_experience || 'Fresh Graduate',
      language,
      cvFacts,
    });

    const memoryState = {
      strengths: [],
      gaps: [],
      topicsCovered: ['Introduction'],
      cvContextText: cvContextParts.join('\n'),
      cvTailoredQuestions,
    };

    const created = await withTransaction(async (txQuery) => {
      const intRes = await txQuery(
        `INSERT INTO interviews
           (candidate_id, company_id, job_id, application_id, target_position, language,
            status, current_stage, current_difficulty, max_questions, consent_given, rubric_weights, memory_state)
         VALUES ($1, $2, $3, $4, $5, $6, 'in_progress', 'INTRODUCTION', 'MEDIUM', $7, $8, $9::jsonb, $10::jsonb)
         RETURNING *`,
        [
          candidateId,
          companyId,
          jobId,
          applicationId,
          targetPosition,
          language,
          payload.maxQuestions,
          payload.consentGiven,
          JSON.stringify(rubric),
          JSON.stringify(memoryState),
        ]
      );
      const interview = intRes.rows[0];

      const qRes = await txQuery(
        `INSERT INTO interview_questions
           (interview_id, turn_number, stage, difficulty, topic, question_text, decision_type)
         VALUES ($1, 1, 'INTRODUCTION', 'MEDIUM', 'Perkenalan', $2, 'OPENING')
         RETURNING *`,
        [interview.id, openingQuestion]
      );

      return { interview, firstQuestion: qRes.rows[0] };
    });

    await recordAuditLog({
      actorUserId: req.auth.userId,
      action: 'INTERVIEW_STARTED',
      entityType: 'interview',
      entityId: created.interview.id,
      metadata: { jobId, applicationId, language },
    });

    return res.status(201).json({
      success: true,
      data: {
        interviewId: created.interview.id,
        questionId: created.firstQuestion.id,
        question: created.firstQuestion.question_text,
        stage: created.interview.current_stage,
        difficulty: created.interview.current_difficulty,
        questionNumber: 1,
        maxQuestions: created.interview.max_questions,
        language: created.interview.language,
        targetPosition: created.interview.target_position,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function submitSqlAnswer(req, res, next) {
  try {
    const payload = answerSqlSchema.parse(req.body);
    const candidateId = req.auth.candidateId;

    const state = await loadAdaptiveState(payload.interviewId, candidateId);
    if (!state) {
      return res.status(404).json({
        success: false,
        error: { code: 'INTERVIEW_NOT_FOUND', message: 'Sesi wawancara tidak ditemukan.' },
      });
    }

    const { dbRow, currentQuestionRow, engineObj } = state;
    if (dbRow.status !== 'in_progress') {
      return res.status(409).json({
        success: false,
        error: { code: 'INTERVIEW_FINISHED', message: 'Sesi wawancara ini telah selesai.' },
      });
    }

    const evalRes = await evaluateCandidateAnswer({
      interview: engineObj,
      question: currentQuestionRow.question_text,
      answer: payload.answer,
      action: payload.action,
    });
    const ev = evalRes.evaluation;

    // Save answer evaluation row
    await query(
      `INSERT INTO interview_answers
         (question_id, interview_id, answer_text, input_mode, technical_accuracy,
          conceptual_understanding, answer_relevance, problem_solving, communication,
          answer_quality, answer_summary, strengths, gaps, english_metrics)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, $13::jsonb, $14::jsonb)`,
      [
        currentQuestionRow.id,
        dbRow.id,
        payload.action === 'skip' ? '' : payload.answer.trim(),
        payload.inputMode,
        ev.technical_accuracy,
        ev.conceptual_understanding,
        ev.answer_relevance,
        ev.problem_solving,
        ev.communication,
        ev.answer_quality,
        ev.answer_summary,
        JSON.stringify(ev.identified_strengths || []),
        JSON.stringify(ev.identified_gaps || []),
        ev.english_metrics ? JSON.stringify(ev.english_metrics) : null,
      ]
    );

    engineObj.turns.push({
      turnNumber: currentQuestionRow.turn_number,
      stage: currentQuestionRow.stage,
      difficulty: currentQuestionRow.difficulty,
      question: currentQuestionRow.question_text,
      answer: payload.answer.trim(),
      action: payload.action,
      evaluation: ev,
    });

    const decRes = await decideNextStep({
      interview: engineObj,
      latestEvaluation: ev,
    });
    const dec = decRes.decision;

    updateInterviewMemory(engineObj, ev, dec);
    const updatedMemoryState = {
      ...(dbRow.memory_state || {}),
      strengths: engineObj.memory.strengths,
      gaps: engineObj.memory.gaps,
      topicsCovered: engineObj.memory.topicsCovered,
    };

    const isCompleted =
      dec.decision === 'COMPLETE_INTERVIEW' || engineObj.turns.length >= dbRow.max_questions;

    if (isCompleted) {
      await query(
        `UPDATE interviews
         SET status = 'completed', current_stage = 'CLOSING', duration_seconds = $1,
             memory_state = $2::jsonb, completed_at = NOW()
         WHERE id = $3`,
        [payload.elapsedSeconds, JSON.stringify(updatedMemoryState), dbRow.id]
      );

      const rawReport = await generateFinalReport(engineObj, false);
      const report = applyIntegrityToReport(rawReport, payload.integrity, dbRow.job_rubric_weights);
      await persistAssessmentAndRoadmap({
        interviewId: dbRow.id,
        candidateId,
        applicationId: dbRow.application_id,
        companyUserId: dbRow.company_user_id,
        candidateName: dbRow.candidate_name,
        position: dbRow.target_position,
        report,
      });

      return res.json({
        success: true,
        data: {
          completed: true,
          closingMessage: dec.next_question,
          interviewerReaction: dec.interviewer_reaction,
          evaluation: ev,
          decision: dec,
          report,
        },
      });
    }

    const nextTurn = engineObj.turns.length + 1;
    const nextQRes = await query(
      `INSERT INTO interview_questions
         (interview_id, turn_number, stage, difficulty, topic, question_text, interviewer_reaction, decision_type, decision_reason)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        dbRow.id,
        nextTurn,
        dec.stage,
        dec.difficulty,
        dec.topic,
        dec.next_question,
        dec.interviewer_reaction || '',
        dec.decision,
        dec.reason,
      ]
    );

    await query(
      `UPDATE interviews
       SET current_stage = $1, current_difficulty = $2, follow_up_count = $3,
           duration_seconds = $4, memory_state = $5::jsonb
       WHERE id = $6`,
      [
        engineObj.memory.currentStage,
        engineObj.memory.currentDifficulty,
        engineObj.memory.followUpCount,
        payload.elapsedSeconds,
        JSON.stringify(updatedMemoryState),
        dbRow.id,
      ]
    );

    return res.json({
      success: true,
      data: {
        completed: false,
        questionId: nextQRes.rows[0].id,
        interviewerReaction: dec.interviewer_reaction,
        question: dec.next_question,
        stage: dec.stage,
        difficulty: dec.difficulty,
        topic: dec.topic,
        questionNumber: nextTurn,
        maxQuestions: dbRow.max_questions,
        evaluation: ev,
        decision: dec,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function finishSqlInterview(req, res, next) {
  try {
    const payload = finishSqlSchema.parse(req.body);
    const candidateId = req.auth.candidateId;
    const state = await loadAdaptiveState(payload.interviewId, candidateId);

    if (!state) {
      return res.status(404).json({
        success: false,
        error: { code: 'INTERVIEW_NOT_FOUND', message: 'Sesi wawancara tidak ditemukan.' },
      });
    }

    const { dbRow, engineObj } = state;
    if (dbRow.status !== 'completed') {
      await query(
        `UPDATE interviews
         SET status = 'completed', duration_seconds = $1, completed_at = NOW()
         WHERE id = $2`,
        [payload.elapsedSeconds, dbRow.id]
      );

      const rawReport = await generateFinalReport(engineObj, payload.earlyTermination);
      const report = applyIntegrityToReport(rawReport, payload.integrity, dbRow.job_rubric_weights);
      await persistAssessmentAndRoadmap({
        interviewId: dbRow.id,
        candidateId,
        applicationId: dbRow.application_id,
        companyUserId: dbRow.company_user_id,
        candidateName: dbRow.candidate_name,
        position: dbRow.target_position,
        report,
      });
    }

    return res.json({ success: true, data: { interviewId: dbRow.id } });
  } catch (err) {
    next(err);
  }
}

export async function listSqlInterviewHistory(req, res, next) {
  try {
    const candidateId = req.auth.candidateId;
    const { rows } = await query(
      `SELECT i.id, i.target_position, i.language, i.status, i.duration_seconds,
              i.started_at, i.completed_at,
              COALESCE(cp.company_name, 'Latihan Mandiri') AS company_name,
              COALESCE(ia.overall_score, 0) AS overall_score,
              COALESCE(ia.verdict, 'Dalam Proses') AS verdict
       FROM interviews i
       LEFT JOIN company_profiles cp ON cp.id = i.company_id
       LEFT JOIN interview_assessments ia ON ia.interview_id = i.id
       WHERE i.candidate_id = $1
       ORDER BY i.started_at DESC`,
      [candidateId]
    );

    return res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

export async function getSqlInterviewDetail(req, res, next) {
  try {
    const interviewId = Number(req.params.id);
    const candidateId = req.auth.candidateId;

    const intRes = await query(
      `SELECT i.*, cp.full_name AS candidate_name,
              j.rubric_weights AS job_rubric_weights,
              COALESCE(comp.company_name, 'Latihan Mandiri') AS company_name
       FROM interviews i
       JOIN candidate_profiles cp ON cp.id = i.candidate_id
       LEFT JOIN jobs j ON j.id = i.job_id
       LEFT JOIN company_profiles comp ON comp.id = i.company_id
       WHERE i.id = $1 AND i.candidate_id = $2
       LIMIT 1`,
      [interviewId, candidateId]
    );

    if (intRes.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'INTERVIEW_NOT_FOUND', message: 'Detail wawancara tidak ditemukan.' },
      });
    }

    const [qaRes, assessRes, critRes] = await Promise.all([
      query(
        `SELECT q.id, q.turn_number, q.stage, q.difficulty, q.topic, q.question_text,
                q.decision_type, q.decision_reason,
                a.answer_text, a.input_mode, a.technical_accuracy, a.conceptual_understanding,
                a.answer_relevance, a.problem_solving, a.communication,
                a.answer_quality, a.answer_summary, a.strengths, a.gaps
         FROM interview_questions q
         LEFT JOIN interview_answers a ON a.question_id = q.id
         WHERE q.interview_id = $1
         ORDER BY q.turn_number ASC`,
        [interviewId]
      ),
      query(`SELECT * FROM interview_assessments WHERE interview_id = $1 LIMIT 1`, [interviewId]),
      query(
        `SELECT ac.*
         FROM assessment_criteria ac
         JOIN interview_assessments ia ON ia.id = ac.assessment_id
         WHERE ia.interview_id = $1`,
        [interviewId]
      ),
    ]);

    return res.json({
      success: true,
      data: {
        interview: intRes.rows[0],
        questionsAndAnswers: qaRes.rows,
        assessment: assessRes.rows[0] || null,
        criteria: critRes.rows,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteSqlInterview(req, res, next) {
  try {
    const interviewId = Number(req.params.id);
    const candidateId = req.auth.candidateId;

    const delRes = await query(
      `DELETE FROM interviews WHERE id = $1 AND candidate_id = $2 RETURNING id`,
      [interviewId, candidateId]
    );

    if (delRes.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'INTERVIEW_NOT_FOUND', message: 'Sesi wawancara tidak ditemukan.' },
      });
    }

    return res.json({
      success: true,
      data: { deletedId: interviewId },
    });
  } catch (err) {
    return next(err);
  }
}
