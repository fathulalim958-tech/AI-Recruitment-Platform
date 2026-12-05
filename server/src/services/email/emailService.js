import nodemailer from 'nodemailer';
import { env } from '../../config/env.js';
import { query } from '../../db/pool.js';

let smtpTransporter = null;

function getSmtpTransporter() {
  if (smtpTransporter) return smtpTransporter;
  smtpTransporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    ...(env.SMTP_SERVERNAME ? { tls: { servername: env.SMTP_SERVERNAME } } : {}),
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
  });
  return smtpTransporter;
}

function escapeHtml(value = '') {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const STATUS_LABELS_ID = {
  Applied: 'Lamaran Diterima',
  'CV Screening': 'Seleksi Dokumen CV',
  'Interview Pending': 'Menunggu Wawancara',
  'Interview Completed': 'Wawancara Selesai',
  'HR Review': 'Dalam Tinjauan Tim HR',
  Shortlisted: 'Masuk Daftar Pendek (Shortlist)',
  Accepted: 'Diterima',
  Rejected: 'Belum Dapat Dilanjutkan',
};

async function recordEmailLog({
  companyId = null,
  applicationId = null,
  scheduleId = null,
  recipientEmail,
  eventType,
  subject,
  provider,
  deliveryStatus,
  errorMessage = '',
}) {
  try {
    await query(
      `INSERT INTO email_delivery_logs
         (company_id, application_id, schedule_id, recipient_email, event_type, subject, provider, delivery_status, error_message)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        companyId,
        applicationId,
        scheduleId,
        recipientEmail,
        eventType,
        subject,
        provider,
        deliveryStatus,
        errorMessage.slice(0, 1000),
      ]
    );
  } catch (err) {
    console.warn('[EmailService] Failed to write email_delivery_logs:', err?.message);
  }
}

async function isCompanyEmailEnabled(companyId) {
  if (!companyId) return true;
  const { rows } = await query(
    `SELECT email_notifications FROM company_settings WHERE company_id = $1 LIMIT 1`,
    [companyId]
  );
  if (rows.length === 0) return true;
  return Boolean(rows[0].email_notifications);
}

export async function dispatchTransactionalEmail({
  companyId = null,
  applicationId = null,
  scheduleId = null,
  to,
  subject,
  text,
  html,
  eventType,
  icsAttachment = null,
}) {
  if (!to) {
    return { status: 'skipped', reason: 'NO_RECIPIENT' };
  }

  const enabled = await isCompanyEmailEnabled(companyId);
  if (!enabled) {
    await recordEmailLog({
      companyId,
      applicationId,
      scheduleId,
      recipientEmail: to,
      eventType,
      subject,
      provider: env.EMAIL_PROVIDER,
      deliveryStatus: 'skipped',
      errorMessage: 'Notifikasi email dinonaktifkan pada pengaturan perusahaan.',
    });
    return { status: 'skipped', reason: 'DISABLED_BY_COMPANY' };
  }

  if (env.EMAIL_PROVIDER === 'log' || !env.HAS_EMAIL_CONFIG) {
    await recordEmailLog({
      companyId,
      applicationId,
      scheduleId,
      recipientEmail: to,
      eventType,
      subject,
      provider: 'log',
      deliveryStatus: 'skipped',
      errorMessage: 'Provider email belum dikonfigurasi (mode log lokal aktif).',
    });
    return { status: 'skipped', reason: 'LOG_ONLY_MODE' };
  }

  try {
    if (env.EMAIL_PROVIDER === 'smtp') {
      const transporter = getSmtpTransporter();
      const attachments = icsAttachment
        ? [
            {
              filename: icsAttachment.filename || 'undangan-wawancara.ics',
              content: icsAttachment.content,
              contentType: `text/calendar; charset=utf-8; method=${icsAttachment.method || 'REQUEST'}`,
            },
          ]
        : [];
      await transporter.sendMail({
        from: `"${env.EMAIL_FROM_NAME}" <${env.EMAIL_FROM}>`,
        to,
        subject,
        text,
        html,
        attachments,
      });
    } else if (env.EMAIL_PROVIDER === 'resend') {
      const body = {
        from: `${env.EMAIL_FROM_NAME} <${env.EMAIL_FROM}>`,
        to: [to],
        subject,
        text,
        html,
        attachments: icsAttachment
          ? [
              {
                filename: icsAttachment.filename || 'undangan-wawancara.ics',
                content: Buffer.from(icsAttachment.content, 'utf8').toString('base64'),
              },
            ]
          : undefined,
      };
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const errBody = await res.text();
        throw new Error(`Resend HTTP ${res.status}: ${errBody}`);
      }
    } else if (env.EMAIL_PROVIDER === 'brevo') {
      const body = {
        sender: { name: env.EMAIL_FROM_NAME, email: env.EMAIL_FROM },
        to: [{ email: to }],
        subject,
        textContent: text,
        htmlContent: html,
        attachment: icsAttachment
          ? [
              {
                name: icsAttachment.filename || 'undangan-wawancara.ics',
                content: Buffer.from(icsAttachment.content, 'utf8').toString('base64'),
              },
            ]
          : undefined,
      };
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': env.BREVO_API_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const errBody = await res.text();
        throw new Error(`Brevo HTTP ${res.status}: ${errBody}`);
      }
    }

    await recordEmailLog({
      companyId,
      applicationId,
      scheduleId,
      recipientEmail: to,
      eventType,
      subject,
      provider: env.EMAIL_PROVIDER,
      deliveryStatus: 'sent',
    });
    return { status: 'sent', provider: env.EMAIL_PROVIDER };
  } catch (err) {
    await recordEmailLog({
      companyId,
      applicationId,
      scheduleId,
      recipientEmail: to,
      eventType,
      subject,
      provider: env.EMAIL_PROVIDER,
      deliveryStatus: 'failed',
      errorMessage: err?.message || 'Gagal mengirim email.',
    });
    return { status: 'failed', error: err?.message };
  }
}

export async function sendApplicationStatusEmail({
  companyId,
  applicationId,
  candidateName,
  candidateEmail,
  companyName,
  jobTitle,
  newStatus,
  publicMessage = '',
}) {
  const statusLabel = STATUS_LABELS_ID[newStatus] || newStatus;
  const subject = `Pembaruan Status Lamaran: ${jobTitle} di ${companyName}`;
  const portalUrl = env.CLIENT_ORIGIN;

  const textLines = [
    `Halo ${candidateName},`,
    '',
    `Status lamaran Anda untuk posisi ${jobTitle} di ${companyName} telah diperbarui menjadi: ${statusLabel}.`,
    publicMessage ? `\nPesan dari tim rekrutmen:\n${publicMessage}` : '',
    '',
    `Pantau detail lamaran Anda melalui portal kandidat: ${portalUrl}`,
    '',
    `Salam,`,
    `Tim Rekrutmen ${companyName}`,
  ].filter((l) => l !== null);

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #111827; background: #ffffff; border: 1px solid #d7dfec; border-radius: 16px;">
      <div style="font-size: 12px; font-weight: 600; color: #1a56db; margin-bottom: 6px;">${escapeHtml(companyName)}</div>
      <h2 style="margin: 0 0 14px; font-size: 20px; color: #111827;">Pembaruan Status Lamaran</h2>
      <p style="margin: 0 0 12px; font-size: 14px; line-height: 1.6;">Halo <strong>${escapeHtml(candidateName)}</strong>,</p>
      <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.6;">
        Status lamaran Anda untuk posisi <strong>${escapeHtml(jobTitle)}</strong> kini telah diperbarui menjadi:
      </p>
      <div style="display: inline-block; padding: 8px 16px; border-radius: 999px; background: #dbe6fe; color: #001849; font-size: 13px; font-weight: 600; margin-bottom: 16px;">
        ${escapeHtml(statusLabel)}
      </div>
      ${
        publicMessage
          ? `<div style="padding: 14px 16px; border-radius: 12px; background: #f1f4f9; font-size: 13px; line-height: 1.6; margin-bottom: 16px;"><strong>Catatan untuk kandidat:</strong><br/>${escapeHtml(publicMessage)}</div>`
          : ''
      }
      <p style="margin: 0 0 18px; font-size: 13px; color: #374151; line-height: 1.6;">
        Silakan masuk ke dashboard kandidat untuk meninjau perkembangan tahapan seleksi Anda.
      </p>
      <a href="${escapeHtml(portalUrl)}" style="display: inline-block; padding: 10px 20px; border-radius: 999px; background: #1a56db; color: #ffffff; text-decoration: none; font-size: 13px; font-weight: 600;">Buka Portal Kandidat</a>
    </div>
  `;

  return dispatchTransactionalEmail({
    companyId,
    applicationId,
    to: candidateEmail,
    subject,
    text: textLines.join('\n'),
    html,
    eventType: `STATUS_${newStatus.toUpperCase().replace(/\s+/g, '_')}`,
  });
}

export async function sendInterviewScheduleEmail({
  companyId,
  applicationId,
  scheduleId,
  eventKind = 'INTERVIEW_SCHEDULED',
  candidateName,
  candidateEmail,
  companyName,
  jobTitle,
  stageTitle,
  interviewMode,
  scheduledStart,
  scheduledEnd,
  timezone = 'Asia/Jakarta',
  locationOrUrl = '',
  interviewerName = '',
  candidateInstructions = '',
  googleCalendarUrl = '',
  icsContent = '',
}) {
  const isCancelled = eventKind === 'INTERVIEW_CANCELLED';
  const isRescheduled = eventKind === 'INTERVIEW_RESCHEDULED';
  const heading = isCancelled
    ? 'Pembatalan Jadwal Wawancara'
    : isRescheduled
      ? 'Perubahan Jadwal Wawancara'
      : 'Undangan Wawancara Lanjutan';
  const subject = `${heading}: ${stageTitle} (${jobTitle} - ${companyName})`;

  const formatter = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: timezone || 'Asia/Jakarta',
  });
  const startLabel = formatter.format(new Date(scheduledStart));
  const endTimeLabel = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: timezone || 'Asia/Jakarta',
  }).format(new Date(scheduledEnd));
  const modeLabel = interviewMode === 'onsite' ? 'Tatap Muka di Lokasi' : 'Video Conference Daring';

  const textLines = [
    `Halo ${candidateName},`,
    '',
    isCancelled
      ? `Jadwal wawancara "${stageTitle}" untuk posisi ${jobTitle} di ${companyName} telah dibatalkan.`
      : `${isRescheduled ? 'Jadwal wawancara Anda telah diperbarui' : 'Anda diundang mengikuti sesi wawancara lanjutan'} untuk posisi ${jobTitle} di ${companyName}.`,
    '',
    `Tahap: ${stageTitle}`,
    `Waktu: ${startLabel} s.d. ${endTimeLabel} (${timezone})`,
    `Metode: ${modeLabel}`,
    locationOrUrl ? `Lokasi / Tautan: ${locationOrUrl}` : '',
    interviewerName ? `Pewawancara: ${interviewerName}` : '',
    candidateInstructions ? `\nInstruksi Persiapan:\n${candidateInstructions}` : '',
    !isCancelled && googleCalendarUrl ? `\nTambahkan ke Google Calendar: ${googleCalendarUrl}` : '',
  ].filter(Boolean);

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #111827; background: #ffffff; border: 1px solid #d7dfec; border-radius: 16px;">
      <div style="font-size: 12px; font-weight: 600; color: #1a56db; margin-bottom: 6px;">${escapeHtml(companyName)}</div>
      <h2 style="margin: 0 0 14px; font-size: 20px; color: #111827;">${escapeHtml(heading)}</h2>
      <p style="margin: 0 0 14px; font-size: 14px; line-height: 1.6;">Halo <strong>${escapeHtml(candidateName)}</strong>,</p>
      <div style="padding: 16px; border-radius: 14px; background: #f1f4f9; font-size: 13px; line-height: 1.7; margin-bottom: 16px;">
        <div><strong>Posisi:</strong> ${escapeHtml(jobTitle)}</div>
        <div><strong>Tahap:</strong> ${escapeHtml(stageTitle)}</div>
        <div><strong>Waktu:</strong> ${escapeHtml(startLabel)} - ${escapeHtml(endTimeLabel)} (${escapeHtml(timezone)})</div>
        <div><strong>Metode:</strong> ${escapeHtml(modeLabel)}</div>
        ${locationOrUrl ? `<div><strong>Lokasi / Tautan:</strong> ${escapeHtml(locationOrUrl)}</div>` : ''}
        ${interviewerName ? `<div><strong>Pewawancara:</strong> ${escapeHtml(interviewerName)}</div>` : ''}
      </div>
      ${
        candidateInstructions
          ? `<p style="margin: 0 0 16px; font-size: 13px; color: #374151; line-height: 1.6;"><strong>Catatan persiapan:</strong><br/>${escapeHtml(candidateInstructions)}</p>`
          : ''
      }
      ${
        !isCancelled && googleCalendarUrl
          ? `<a href="${escapeHtml(googleCalendarUrl)}" style="display: inline-block; padding: 10px 20px; border-radius: 999px; background: #1a56db; color: #ffffff; text-decoration: none; font-size: 13px; font-weight: 600;">Simpan ke Google Calendar</a>`
          : ''
      }
    </div>
  `;

  return dispatchTransactionalEmail({
    companyId,
    applicationId,
    scheduleId,
    to: candidateEmail,
    subject,
    text: textLines.join('\n'),
    html,
    eventType: eventKind,
    icsAttachment: icsContent
      ? {
          filename: isCancelled ? 'pembatalan-wawancara.ics' : 'undangan-wawancara.ics',
          content: icsContent,
          method: isCancelled ? 'CANCEL' : 'REQUEST',
        }
      : null,
  });
}
