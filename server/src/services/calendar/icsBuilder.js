import crypto from 'crypto';

export function generateIcsUid(applicationId) {
  const rand = crypto.randomBytes(8).toString('hex');
  return `schedule-app-${applicationId}-${Date.now()}-${rand}@ai-recruitment.local`;
}

export function formatIcsUtcDate(input) {
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) {
    throw new Error('Tanggal jadwal tidak valid.');
  }
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function escapeIcsText(value = '') {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function foldIcsLine(line) {
  if (line.length <= 74) return line;
  const parts = [];
  let remaining = line;
  parts.push(remaining.slice(0, 74));
  remaining = remaining.slice(74);
  while (remaining.length > 0) {
    parts.push(` ${remaining.slice(0, 73)}`);
    remaining = remaining.slice(73);
  }
  return parts.join('\r\n');
}

export function buildGoogleCalendarUrl({
  stageTitle,
  jobTitle,
  companyName,
  scheduledStart,
  scheduledEnd,
  timezone = 'Asia/Jakarta',
  locationOrUrl = '',
  interviewerName = '',
  candidateInstructions = '',
}) {
  const title = `${stageTitle} - ${jobTitle} (${companyName})`;
  const dates = `${formatIcsUtcDate(scheduledStart)}/${formatIcsUtcDate(scheduledEnd)}`;
  const detailLines = [
    `Posisi: ${jobTitle}`,
    `Perusahaan: ${companyName}`,
    interviewerName ? `Pewawancara: ${interviewerName}` : '',
    locationOrUrl ? `Lokasi / Tautan: ${locationOrUrl}` : '',
    candidateInstructions ? `\nCatatan Persiapan:\n${candidateInstructions}` : '',
  ].filter(Boolean);

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates,
    details: detailLines.join('\n'),
    location: locationOrUrl || companyName,
    ctz: timezone || 'Asia/Jakarta',
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function buildIcsInvite({
  icsUid,
  sequenceNum = 0,
  status = 'scheduled',
  stageTitle,
  jobTitle,
  companyName,
  organizerEmail = 'no-reply@ai-recruitment.local',
  candidateName = 'Kandidat',
  candidateEmail = '',
  scheduledStart,
  scheduledEnd,
  locationOrUrl = '',
  interviewerName = '',
  candidateInstructions = '',
}) {
  const isCancelled = status === 'cancelled';
  const method = isCancelled ? 'CANCEL' : 'REQUEST';
  const eventStatus = isCancelled ? 'CANCELLED' : 'CONFIRMED';
  const summary = `${stageTitle}: ${jobTitle} (${companyName})`;

  const descParts = [
    `Undangan wawancara untuk posisi ${jobTitle} di ${companyName}.`,
    interviewerName ? `Pewawancara: ${interviewerName}` : '',
    locationOrUrl ? `Lokasi atau tautan ruang rapat: ${locationOrUrl}` : '',
    candidateInstructions ? `Instruksi persiapan: ${candidateInstructions}` : '',
  ].filter(Boolean);

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//AI Recruitment Platform//Follow-up Schedule//ID',
    'CALSCALE:GREGORIAN',
    `METHOD:${method}`,
    'BEGIN:VEVENT',
    `UID:${icsUid}`,
    `SEQUENCE:${Number(sequenceNum) || 0}`,
    `DTSTAMP:${formatIcsUtcDate(new Date())}`,
    `DTSTART:${formatIcsUtcDate(scheduledStart)}`,
    `DTEND:${formatIcsUtcDate(scheduledEnd)}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`,
    `LOCATION:${escapeIcsText(locationOrUrl || companyName)}`,
    `STATUS:${eventStatus}`,
    `ORGANIZER;CN=${escapeIcsText(companyName)}:mailto:${organizerEmail}`,
  ];

  if (candidateEmail) {
    lines.push(
      `ATTENDEE;CN=${escapeIcsText(candidateName)};RSVP=TRUE;PARTSTAT=NEEDS-ACTION:mailto:${candidateEmail}`
    );
  }

  lines.push('END:VEVENT', 'END:VCALENDAR');

  return `${lines.map(foldIcsLine).join('\r\n')}\r\n`;
}
