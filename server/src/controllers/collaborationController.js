import { z } from 'zod';
import { query, withTransaction } from '../db/pool.js';
import { env } from '../config/env.js';
import { recordAuditLog, createNotification } from '../middleware/auth.js';
import {
  generateIcsUid,
  buildGoogleCalendarUrl,
  buildIcsInvite,
} from '../services/calendar/icsBuilder.js';
import { sendInterviewScheduleEmail } from '../services/email/emailService.js';

const internalNoteSchema = z.object({
  authorName: z.string().trim().min(2).max(160).optional(),
  body: z.string().trim().min(2, 'Isi catatan minimal 2 karakter.').max(3000),
  isPinned: z.boolean().optional().default(false),
});

const createScheduleSchema = z
  .object({
    stageTitle: z.string().trim().min(3).max(180),
    interviewMode: z.enum(['online', 'onsite']).default('online'),
    scheduledStart: z.string().datetime({ offset: true }).or(z.string().min(10)),
    scheduledEnd: z.string().datetime({ offset: true }).or(z.string().min(10)),
    timezone: z.string().trim().min(2).max(60).default('Asia/Jakarta'),
    locationOrUrl: z.string().trim().min(2, 'Cantumkan tautan rapat atau alamat lokasi.').max(1000),
    interviewerName: z.string().trim().max(160).optional().default(''),
    candidateInstructions: z.string().trim().max(2000).optional().default(''),
    moveToShortlisted: z.boolean().optional().default(true),
    sendEmail: z.boolean().optional().default(true),
  })
  .refine((d) => new Date(d.scheduledEnd).getTime() > new Date(d.scheduledStart).getTime(), {
    path: ['scheduledEnd'],
    message: 'Waktu selesai harus setelah waktu mulai wawancara.',
  });

const updateScheduleSchema = z
  .object({
    stageTitle: z.string().trim().min(3).max(180).optional(),
    interviewMode: z.enum(['online', 'onsite']).optional(),
    scheduledStart: z.string().min(10).optional(),
    scheduledEnd: z.string().min(10).optional(),
    timezone: z.string().trim().min(2).max(60).optional(),
    locationOrUrl: z.string().trim().min(2).max(1000).optional(),
    interviewerName: z.string().trim().max(160).optional(),
    candidateInstructions: z.string().trim().max(2000).optional(),
    status: z.enum(['scheduled', 'rescheduled', 'completed', 'cancelled']).optional(),
    sendEmail: z.boolean().optional().default(true),
  });

export function enrichScheduleWithCalendar(row) {
  if (!row) return null;
  return {
    ...row,
    google_calendar_url: buildGoogleCalendarUrl({
      stageTitle: row.stage_title,
      jobTitle: row.job_title || 'Wawancara Kerja',
      companyName: row.company_name || 'Perusahaan',
      scheduledStart: row.scheduled_start,
      scheduledEnd: row.scheduled_end,
      timezone: row.timezone || 'Asia/Jakarta',
      locationOrUrl: row.location_or_url,
      interviewerName: row.interviewer_name,
      candidateInstructions: row.candidate_instructions,
    }),
  };
}

export async function addApplicantInternalNote(req, res, next) {
  try {
    const payload = internalNoteSchema.parse(req.body);
    const companyId = req.auth.companyId;
    const applicationId = Number(req.params.applicationId);

    const appCheck = await query(
      `SELECT id FROM applications WHERE id = $1 AND company_id = $2 LIMIT 1`,
      [applicationId, companyId]
    );
    if (appCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'APPLICANT_NOT_FOUND', message: 'Data pelamar tidak ditemukan.' },
      });
    }

    const authorName = payload.authorName?.trim() || req.auth.displayName || 'Tim HR';
    const { rows } = await query(
      `INSERT INTO application_internal_notes
         (application_id, company_id, author_user_id, author_name, body, is_pinned)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [applicationId, companyId, req.auth.userId, authorName, payload.body, payload.isPinned]
    );

    await recordAuditLog({
      actorUserId: req.auth.userId,
      action: 'INTERNAL_NOTE_CREATED',
      entityType: 'application_internal_note',
      entityId: rows[0].id,
      metadata: { applicationId },
    });

    return res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function togglePinInternalNote(req, res, next) {
  try {
    const companyId = req.auth.companyId;
    const applicationId = Number(req.params.applicationId);
    const noteId = Number(req.params.noteId);

    const { rows } = await query(
      `UPDATE application_internal_notes
       SET is_pinned = NOT is_pinned, updated_at = NOW()
       WHERE id = $1 AND application_id = $2 AND company_id = $3
       RETURNING *`,
      [noteId, applicationId, companyId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOTE_NOT_FOUND', message: 'Catatan internal tidak ditemukan.' },
      });
    }

    return res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function deleteApplicantInternalNote(req, res, next) {
  try {
    const companyId = req.auth.companyId;
    const applicationId = Number(req.params.applicationId);
    const noteId = Number(req.params.noteId);

    const { rowCount } = await query(
      `DELETE FROM application_internal_notes
       WHERE id = $1 AND application_id = $2 AND company_id = $3`,
      [noteId, applicationId, companyId]
    );

    if (rowCount === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOTE_NOT_FOUND', message: 'Catatan internal tidak ditemukan.' },
      });
    }

    return res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
}

export async function listCompanySchedules(req, res, next) {
  try {
    const companyId = req.auth.companyId;
    const { rows } = await query(
      `SELECT s.*,
              cp.full_name AS candidate_name, cp.email AS candidate_email, cp.phone AS candidate_phone,
              j.title AS job_title, j.department,
              comp.company_name
       FROM interview_schedules s
       JOIN candidate_profiles cp ON cp.id = s.candidate_id
       JOIN jobs j ON j.id = s.job_id
       JOIN company_profiles comp ON comp.id = s.company_id
       WHERE s.company_id = $1
       ORDER BY
         CASE WHEN s.status IN ('scheduled', 'rescheduled') THEN 0 ELSE 1 END,
         s.scheduled_start ASC`,
      [companyId]
    );

    return res.json({
      success: true,
      data: rows.map(enrichScheduleWithCalendar),
    });
  } catch (err) {
    next(err);
  }
}

export async function createApplicantSchedule(req, res, next) {
  try {
    const payload = createScheduleSchema.parse(req.body);
    const companyId = req.auth.companyId;
    const applicationId = Number(req.params.applicationId);

    const appRes = await query(
      `SELECT a.id, a.status, a.candidate_id, a.job_id,
              cp.user_id AS candidate_user_id, cp.full_name AS candidate_name, cp.email AS candidate_email,
              j.title AS job_title,
              comp.company_name, comp.contact_email
       FROM applications a
       JOIN candidate_profiles cp ON cp.id = a.candidate_id
       JOIN jobs j ON j.id = a.job_id
       JOIN company_profiles comp ON comp.id = a.company_id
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

    const appRow = appRes.rows[0];
    const startIso = new Date(payload.scheduledStart).toISOString();
    const endIso = new Date(payload.scheduledEnd).toISOString();
    const icsUid = generateIcsUid(applicationId);
    const actorName = payload.interviewerName?.trim() || req.auth.displayName || 'Tim HR';

    const createdSchedule = await withTransaction(async (txQuery) => {
      const sRes = await txQuery(
        `INSERT INTO interview_schedules
           (application_id, company_id, candidate_id, job_id, stage_title, interview_mode,
            scheduled_start, scheduled_end, timezone, location_or_url, interviewer_name,
            candidate_instructions, status, ics_uid, sequence_num, created_by_user_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'scheduled', $13, 0, $14)
         RETURNING *`,
        [
          applicationId,
          companyId,
          appRow.candidate_id,
          appRow.job_id,
          payload.stageTitle,
          payload.interviewMode,
          startIso,
          endIso,
          payload.timezone,
          payload.locationOrUrl,
          payload.interviewerName,
          payload.candidateInstructions,
          icsUid,
          req.auth.userId,
        ]
      );

      await txQuery(
        `INSERT INTO application_events (application_id, event_type, notes)
         VALUES ($1, 'FOLLOWUP_INTERVIEW_SCHEDULED', $2)`,
        [applicationId, `Jadwal "${payload.stageTitle}" dibuat pada ${startIso}.`]
      );

      const earlyStatuses = ['Applied', 'CV Screening', 'Interview Pending', 'Interview Completed', 'HR Review'];
      if (payload.moveToShortlisted && earlyStatuses.includes(appRow.status)) {
        await txQuery(
          `UPDATE applications SET status = 'Shortlisted', updated_at = NOW() WHERE id = $1`,
          [applicationId]
        );
        await txQuery(
          `INSERT INTO application_status_logs
             (application_id, company_id, actor_user_id, actor_name, from_status, to_status, reason_note)
           VALUES ($1, $2, $3, $4, $5, 'Shortlisted', $6)`,
          [
            applicationId,
            companyId,
            req.auth.userId,
            actorName,
            appRow.status,
            `Dijadwalkan ke tahap "${payload.stageTitle}".`,
          ]
        );
      }

      return sRes.rows[0];
    });

    const enriched = enrichScheduleWithCalendar({
      ...createdSchedule,
      job_title: appRow.job_title,
      company_name: appRow.company_name,
      candidate_name: appRow.candidate_name,
      candidate_email: appRow.candidate_email,
    });

    await createNotification({
      userId: appRow.candidate_user_id,
      title: `Undangan Wawancara: ${payload.stageTitle}`,
      message: `${appRow.company_name} menjadwalkan wawancara untuk posisi ${appRow.job_title}.`,
    });

    let emailDelivery = null;
    if (payload.sendEmail !== false) {
      const icsContent = buildIcsInvite({
        icsUid: createdSchedule.ics_uid,
        sequenceNum: 0,
        status: 'scheduled',
        stageTitle: createdSchedule.stage_title,
        jobTitle: appRow.job_title,
        companyName: appRow.company_name,
        organizerEmail: appRow.contact_email || env.EMAIL_FROM,
        candidateName: appRow.candidate_name,
        candidateEmail: appRow.candidate_email,
        scheduledStart: createdSchedule.scheduled_start,
        scheduledEnd: createdSchedule.scheduled_end,
        locationOrUrl: createdSchedule.location_or_url,
        interviewerName: createdSchedule.interviewer_name,
        candidateInstructions: createdSchedule.candidate_instructions,
      });

      emailDelivery = await sendInterviewScheduleEmail({
        companyId,
        applicationId,
        scheduleId: createdSchedule.id,
        eventKind: 'INTERVIEW_SCHEDULED',
        candidateName: appRow.candidate_name,
        candidateEmail: appRow.candidate_email,
        companyName: appRow.company_name,
        jobTitle: appRow.job_title,
        stageTitle: createdSchedule.stage_title,
        interviewMode: createdSchedule.interview_mode,
        scheduledStart: createdSchedule.scheduled_start,
        scheduledEnd: createdSchedule.scheduled_end,
        timezone: createdSchedule.timezone,
        locationOrUrl: createdSchedule.location_or_url,
        interviewerName: createdSchedule.interviewer_name,
        candidateInstructions: createdSchedule.candidate_instructions,
        googleCalendarUrl: enriched.google_calendar_url,
        icsContent,
      });
    }

    await recordAuditLog({
      actorUserId: req.auth.userId,
      action: 'INTERVIEW_SCHEDULE_CREATED',
      entityType: 'interview_schedule',
      entityId: createdSchedule.id,
      metadata: { applicationId, stageTitle: payload.stageTitle },
    });

    return res.status(201).json({
      success: true,
      data: {
        schedule: enriched,
        emailDelivery,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateCompanySchedule(req, res, next) {
  try {
    const payload = updateScheduleSchema.parse(req.body);
    const companyId = req.auth.companyId;
    const scheduleId = Number(req.params.scheduleId);

    const existingRes = await query(
      `SELECT s.*,
              cp.user_id AS candidate_user_id, cp.full_name AS candidate_name, cp.email AS candidate_email,
              j.title AS job_title,
              comp.company_name, comp.contact_email
       FROM interview_schedules s
       JOIN candidate_profiles cp ON cp.id = s.candidate_id
       JOIN jobs j ON j.id = s.job_id
       JOIN company_profiles comp ON comp.id = s.company_id
       WHERE s.id = $1 AND s.company_id = $2
       LIMIT 1`,
      [scheduleId, companyId]
    );

    if (existingRes.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'SCHEDULE_NOT_FOUND', message: 'Jadwal wawancara tidak ditemukan.' },
      });
    }

    const cur = existingRes.rows[0];
    const nextStart = payload.scheduledStart
      ? new Date(payload.scheduledStart).toISOString()
      : new Date(cur.scheduled_start).toISOString();
    const nextEnd = payload.scheduledEnd
      ? new Date(payload.scheduledEnd).toISOString()
      : new Date(cur.scheduled_end).toISOString();

    if (new Date(nextEnd).getTime() <= new Date(nextStart).getTime()) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_TIME_RANGE',
          message: 'Waktu selesai harus setelah waktu mulai wawancara.',
        },
      });
    }

    const timeChanged =
      nextStart !== new Date(cur.scheduled_start).toISOString() ||
      nextEnd !== new Date(cur.scheduled_end).toISOString();
    const nextStatus = payload.status || (timeChanged ? 'rescheduled' : cur.status);
    const nextSeq = Number(cur.sequence_num || 0) + 1;

    const updRes = await query(
      `UPDATE interview_schedules
       SET stage_title = $1,
           interview_mode = $2,
           scheduled_start = $3,
           scheduled_end = $4,
           timezone = $5,
           location_or_url = $6,
           interviewer_name = $7,
           candidate_instructions = $8,
           status = $9,
           sequence_num = $10,
           updated_at = NOW()
       WHERE id = $11 AND company_id = $12
       RETURNING *`,
      [
        payload.stageTitle ?? cur.stage_title,
        payload.interviewMode ?? cur.interview_mode,
        nextStart,
        nextEnd,
        payload.timezone ?? cur.timezone,
        payload.locationOrUrl ?? cur.location_or_url,
        payload.interviewerName ?? cur.interviewer_name,
        payload.candidateInstructions ?? cur.candidate_instructions,
        nextStatus,
        nextSeq,
        scheduleId,
        companyId,
      ]
    );

    const updated = updRes.rows[0];
    const enriched = enrichScheduleWithCalendar({
      ...updated,
      job_title: cur.job_title,
      company_name: cur.company_name,
      candidate_name: cur.candidate_name,
      candidate_email: cur.candidate_email,
    });

    let emailDelivery = null;
    if (payload.sendEmail !== false && (nextStatus === 'cancelled' || timeChanged || nextStatus === 'rescheduled')) {
      const eventKind =
        nextStatus === 'cancelled' ? 'INTERVIEW_CANCELLED' : 'INTERVIEW_RESCHEDULED';
      const icsContent = buildIcsInvite({
        icsUid: updated.ics_uid,
        sequenceNum: updated.sequence_num,
        status: updated.status,
        stageTitle: updated.stage_title,
        jobTitle: cur.job_title,
        companyName: cur.company_name,
        organizerEmail: cur.contact_email || env.EMAIL_FROM,
        candidateName: cur.candidate_name,
        candidateEmail: cur.candidate_email,
        scheduledStart: updated.scheduled_start,
        scheduledEnd: updated.scheduled_end,
        locationOrUrl: updated.location_or_url,
        interviewerName: updated.interviewer_name,
        candidateInstructions: updated.candidate_instructions,
      });

      emailDelivery = await sendInterviewScheduleEmail({
        companyId,
        applicationId: updated.application_id,
        scheduleId: updated.id,
        eventKind,
        candidateName: cur.candidate_name,
        candidateEmail: cur.candidate_email,
        companyName: cur.company_name,
        jobTitle: cur.job_title,
        stageTitle: updated.stage_title,
        interviewMode: updated.interview_mode,
        scheduledStart: updated.scheduled_start,
        scheduledEnd: updated.scheduled_end,
        timezone: updated.timezone,
        locationOrUrl: updated.location_or_url,
        interviewerName: updated.interviewer_name,
        candidateInstructions: updated.candidate_instructions,
        googleCalendarUrl: enriched.google_calendar_url,
        icsContent,
      });
    }

    return res.json({
      success: true,
      data: {
        schedule: enriched,
        emailDelivery,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function downloadScheduleIcs(req, res, next) {
  try {
    const scheduleId = Number(req.params.scheduleId);
    const { rows } = await query(
      `SELECT s.*,
              cp.full_name AS candidate_name, cp.email AS candidate_email,
              j.title AS job_title,
              comp.company_name, comp.contact_email
       FROM interview_schedules s
       JOIN candidate_profiles cp ON cp.id = s.candidate_id
       JOIN jobs j ON j.id = s.job_id
       JOIN company_profiles comp ON comp.id = s.company_id
       WHERE s.id = $1
       LIMIT 1`,
      [scheduleId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'SCHEDULE_NOT_FOUND', message: 'Jadwal wawancara tidak ditemukan.' },
      });
    }

    const s = rows[0];
    const isAuthorizedCompany = req.auth.role === 'company' && s.company_id === req.auth.companyId;
    const isAuthorizedCandidate = req.auth.role === 'user' && s.candidate_id === req.auth.candidateId;

    if (!isAuthorizedCompany && !isAuthorizedCandidate) {
      return res.status(404).json({
        success: false,
        error: { code: 'SCHEDULE_NOT_FOUND', message: 'Jadwal wawancara tidak ditemukan.' },
      });
    }

    const icsText = buildIcsInvite({
      icsUid: s.ics_uid,
      sequenceNum: s.sequence_num,
      status: s.status,
      stageTitle: s.stage_title,
      jobTitle: s.job_title,
      companyName: s.company_name,
      organizerEmail: s.contact_email || env.EMAIL_FROM,
      candidateName: s.candidate_name,
      candidateEmail: s.candidate_email,
      scheduledStart: s.scheduled_start,
      scheduledEnd: s.scheduled_end,
      locationOrUrl: s.location_or_url,
      interviewerName: s.interviewer_name,
      candidateInstructions: s.candidate_instructions,
    });

    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="jadwal-wawancara-${s.id}.ics"`);
    return res.status(200).send(icsText);
  } catch (err) {
    next(err);
  }
}
