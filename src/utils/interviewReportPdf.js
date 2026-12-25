import { jsPDF } from 'jspdf';

export function generateInterviewReportPdf({
  interview = {},
  assessment = {},
  questionsAndAnswers = [],
}) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageW = 210;
  const pageH = 297;
  const margin = 15;
  const contentW = pageW - margin * 2;

  const score = Number(assessment.hr_override_score ?? assessment.overall_score ?? 0);
  const hasAnyAnswer = questionsAndAnswers.some(
    (qa) =>
      qa.answer_text &&
      qa.answer_text.trim() &&
      qa.answer_text.trim().toLowerCase() !== '[dilewati]'
  );
  const isIncomplete = !hasAnyAnswer || interview.status === 'abandoned' || score === 0;

  // Color theme based on score/status
  const theme = isIncomplete
    ? {
        bg: [255, 247, 237],
        tileBg: [254, 235, 210],
        border: [243, 198, 150],
        accent: [194, 65, 12],
        badgeBg: [254, 226, 226],
        badgeBorder: [248, 113, 113],
        badgeText: [153, 27, 27],
        badgeLabel: 'SESI BELUM LENGKAP',
        statusLabel: 'Diakhiri Awal / Dilewati',
      }
    : score >= 85
    ? {
        bg: [240, 253, 244],
        tileBg: [220, 252, 231],
        border: [134, 239, 172],
        accent: [22, 163, 74],
        badgeBg: [220, 252, 231],
        badgeBorder: [74, 222, 128],
        badgeText: [22, 101, 52],
        badgeLabel: (assessment.verdict || 'SANGAT SIAP').toUpperCase(),
        statusLabel: 'Selesai Dievaluasi',
      }
    : score >= 70
    ? {
        bg: [239, 246, 255],
        tileBg: [219, 234, 254],
        border: [147, 197, 253],
        accent: [37, 99, 235],
        badgeBg: [219, 234, 254],
        badgeBorder: [96, 165, 250],
        badgeText: [30, 64, 175],
        badgeLabel: (assessment.verdict || 'SIAP & KOMPETEN').toUpperCase(),
        statusLabel: 'Selesai Dievaluasi',
      }
    : score >= 50
    ? {
        bg: [255, 251, 235],
        tileBg: [254, 243, 199],
        border: [252, 211, 77],
        accent: [217, 119, 6],
        badgeBg: [254, 243, 199],
        badgeBorder: [251, 191, 36],
        badgeText: [146, 64, 14],
        badgeLabel: (assessment.verdict || 'CUKUP TERARAH').toUpperCase(),
        statusLabel: 'Selesai Dievaluasi',
      }
    : {
        bg: [254, 242, 242],
        tileBg: [254, 226, 226],
        border: [252, 165, 165],
        accent: [220, 38, 38],
        badgeBg: [254, 226, 226],
        badgeBorder: [248, 113, 113],
        badgeText: [153, 27, 27],
        badgeLabel: (assessment.verdict || 'PERLU LATIHAN').toUpperCase(),
        statusLabel: 'Selesai Dievaluasi',
      };

  const drawPageBorder = () => {
    doc.setFillColor(248, 250, 252);
    doc.rect(0, 0, pageW, pageH, 'F');
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.35);
    doc.roundedRect(9, 9, pageW - 18, pageH - 18, 3, 3, 'FD');
  };

  const ensureSpace = (needed, currentY) => {
    if (currentY + needed > pageH - 22) {
      doc.addPage();
      drawPageBorder();
      return 18;
    }
    return currentY;
  };

  drawPageBorder();

  // Header brand badge + Title
  let y = 17;
  doc.setFillColor(15, 23, 42);
  doc.roundedRect(margin, y - 3, 14, 14, 2.5, 2.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(255, 255, 255);
  doc.text('AR', margin + 7, y + 5.8, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(15, 23, 42);
  doc.text('AI', margin + 17, y + 4);
  doc.setFontSize(7.5);
  doc.setTextColor(51, 65, 85);
  doc.text('RECRUITMENT', margin + 17, y + 8.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text('LAPORAN HASIL', pageW - margin, y + 2, { align: 'right' });
  doc.text('WAWANCARA', pageW - margin, y + 8.2, { align: 'right' });

  y += 14;
  doc.setDrawColor(14, 116, 144);
  doc.setLineWidth(0.75);
  doc.line(margin, y, pageW - margin, y);

  y += 5.5;
  const year = interview.created_at
    ? new Date(interview.created_at).getFullYear()
    : new Date().getFullYear();
  const shortId = String(interview.id || '0000')
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(-4)
    .toUpperCase();
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(71, 85, 105);
  doc.text('Sistem Evaluasi Wawancara Otomatis Berbasis AI', margin, y);
  doc.setTextColor(100, 116, 139);
  doc.text(`Ref: AI-REC/${year}/${shortId}`, pageW - margin, y, { align: 'right' });

  // Metadata Info Card
  y += 5;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.35);
  doc.roundedRect(margin, y, contentW, 18, 2.5, 2.5, 'FD');

  const col2X = margin + contentW / 2 + 2;
  doc.setFontSize(9);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Kandidat:', margin + 5, y + 6.8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(String(interview.candidate_name || '-'), margin + 21, y + 6.8);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Posisi:', margin + 5, y + 12.8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(String(interview.target_position || '-'), margin + 17.5, y + 12.8);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Perusahaan:', col2X, y + 6.8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(String(interview.company_name || '-'), col2X + 20, y + 6.8);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Platform:', col2X, y + 12.8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('AI Recruitment Assessment', col2X + 15.5, y + 12.8);

  y += 23;

  // Score & Summary Hero Card
  const summaryText =
    assessment.overall_summary ||
    (isIncomplete
      ? 'Wawancara diakhiri sebelum ada jawaban yang diberikan sehingga kompetensi belum dapat dinilai.'
      : 'Evaluasi sesi wawancara telah selesai diproses oleh sistem.');
  const rightColX = margin + 45;
  const rightColW = contentW - 50;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.7);
  const sumLines = doc.splitTextToSize(summaryText, rightColW - 8);
  const evalBoxH = Math.max(15, 9 + sumLines.length * 4);
  const heroH = Math.max(38, 19 + evalBoxH + 5);

  doc.setFillColor(...theme.bg);
  doc.setDrawColor(...theme.border);
  doc.setLineWidth(0.45);
  doc.roundedRect(margin, y, contentW, heroH, 3, 3, 'FD');

  // Left Score Tile
  doc.setFillColor(...theme.tileBg);
  doc.roundedRect(margin + 4, y + 4, 37, heroH - 8, 2.5, 2.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(26);
  doc.setTextColor(...theme.accent);
  const scoreStr = String(score);
  const scoreW = doc.getTextWidth(scoreStr);
  const suffix = ' / 100';
  doc.setFontSize(10.5);
  const suffixW = doc.getTextWidth(suffix);
  const totalW = scoreW + suffixW;
  const startX = margin + 4 + (37 - totalW) / 2;
  const scoreY = y + heroH / 2 + 1;
  doc.setFontSize(26);
  doc.text(scoreStr, startX, scoreY);
  doc.setFontSize(10.5);
  doc.setTextColor(71, 85, 105);
  doc.text(suffix, startX + scoreW, scoreY - 0.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Skor Akhir', margin + 22.5, scoreY + 6.5, { align: 'center' });

  // Right Status Pill
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  const badgeW = Math.min(rightColW, doc.getTextWidth(theme.badgeLabel) + 9);
  doc.setFillColor(...theme.badgeBg);
  doc.setDrawColor(...theme.badgeBorder);
  doc.setLineWidth(0.35);
  doc.roundedRect(rightColX, y + 4.5, badgeW, 6.2, 3, 3, 'FD');
  doc.setTextColor(...theme.badgeText);
  doc.text(theme.badgeLabel, rightColX + badgeW / 2, y + 8.7, { align: 'center' });

  // Status Sesi line
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(71, 85, 105);
  doc.text('Status Sesi:', rightColX, y + 15.8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(theme.statusLabel, rightColX + 19, y + 15.8);

  // Evaluasi Umum inner box
  const evalY = y + 19;
  doc.setFillColor(...theme.bg);
  doc.setDrawColor(...theme.border);
  doc.setLineWidth(0.3);
  doc.roundedRect(rightColX, evalY, rightColW, evalBoxH, 2, 2, 'FD');

  doc.setFillColor(...theme.accent);
  doc.circle(rightColX + 4.5, evalY + 4.8, 1.8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(255, 255, 255);
  doc.text('!', rightColX + 4.5, evalY + 5.7, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(15, 23, 42);
  doc.text('Evaluasi Umum', rightColX + 8, evalY + 5.6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text(sumLines, rightColX + 4, evalY + 10.5);

  y += heroH + 8;

  // Score Breakdown strip (only when not incomplete)
  if (!isIncomplete) {
    y = ensureSpace(20, y);
    const im = assessment.integrity_metrics || {};
    const dims = [
      ['Teknis', assessment.technical_score],
      ['Konsep', assessment.conceptual_score],
      ['Relevansi', assessment.relevance_score],
      ['Problem Solving', assessment.problem_solving_score],
      ['Komunikasi', assessment.communication_score],
      ['Integritas', assessment.integrity_score ?? 100],
    ];
    const gap = 2.5;
    const boxW = (contentW - gap * (dims.length - 1)) / dims.length;
    dims.forEach(([lbl, val], idx) => {
      const bx = margin + idx * (boxW + gap);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.3);
      doc.roundedRect(bx, y, boxW, 13.5, 2, 2, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text(String(val ?? 0), bx + boxW / 2, y + 6.5, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.8);
      doc.setTextColor(100, 116, 139);
      doc.text(lbl, bx + boxW / 2, y + 10.8, { align: 'center' });
    });
    y += 16.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Deteksi Wajah & Fokus: Wajah Hilang ${im.noFaceCount || 0}x  |  Kurang Fokus ${im.lookAwayCount || 0}x  |  Multi-Wajah ${im.multiFaceCount || 0}x  |  Pindah Tab ${im.tabSwitchCount || 0}x  |  Suara Latar ${im.noiseSpikeCount || 0}x`,
      margin,
      y
    );
    y += 6;
  }

  // Section: RIWAYAT PERTANYAAN
  y = ensureSpace(28, y);
  doc.setFillColor(14, 116, 144);
  doc.circle(margin + 2.5, y - 1, 2.2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(255, 255, 255);
  doc.text('Q', margin + 2.5, y - 0.1, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('RIWAYAT PERTANYAAN', margin + 7, y);
  y += 4;

  if (questionsAndAnswers.length === 0) {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(margin, y, contentW, 14, 2.5, 2.5, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(100, 116, 139);
    doc.text('Belum ada pertanyaan yang tercatat pada sesi wawancara ini.', margin + 5, y + 8.5);
    y += 19;
  } else {
    for (const qa of questionsAndAnswers) {
      const rawAnswer = (qa.answer_text || '').trim();
      const isSkipped = !rawAnswer || rawAnswer.toLowerCase() === '[dilewati]';
      const displayAnswer = isSkipped ? 'Jawaban: [Dilewati]' : rawAnswer;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.2);
      const qLines = doc.splitTextToSize(qa.question_text || '-', contentW - 18);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.6);
      const aLines = doc.splitTextToSize(displayAnswer, contentW - 24);

      const ansBoxH = 9 + aLines.length * 4;
      const cardH = 12 + qLines.length * 4.3 + ansBoxH + 5;
      y = ensureSpace(cardH + 4, y);

      // White Q&A Card
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.35);
      doc.roundedRect(margin, y, contentW, cardH, 2.5, 2.5, 'FD');

      // Question icon circle
      doc.setFillColor(204, 251, 241);
      doc.circle(margin + 6.5, y + 6.8, 2.7, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(15, 118, 110);
      doc.text('?', margin + 6.5, y + 7.9, { align: 'center' });

      // Pill: PERTANYAAN X (PX)
      const pillText = `PERTANYAAN ${qa.turn_number} (P${qa.turn_number})`;
      doc.setFontSize(7.2);
      const pillW = doc.getTextWidth(pillText) + 6;
      doc.setFillColor(226, 232, 240);
      doc.roundedRect(margin + 12, y + 4.1, pillW, 5.2, 2, 2, 'F');
      doc.setTextColor(51, 65, 85);
      doc.text(pillText, margin + 12 + pillW / 2, y + 7.6, { align: 'center' });

      // Question text
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.2);
      doc.setTextColor(15, 23, 42);
      doc.text(qLines, margin + 12, y + 13.5);

      // Answer inner box with left accent bar
      const aY = y + 12 + qLines.length * 4.3 + 2;
      const aX = margin + 12;
      const aW = contentW - 17;
      const barColor = isSkipped ? [245, 158, 11] : [14, 116, 144];
      const boxFill = isSkipped ? [255, 251, 235] : [248, 250, 252];
      const labelText = isSkipped ? 'Dilewati / Tidak Ada Jawaban' : 'Jawaban Kandidat';
      const labelTextColor = isSkipped ? [180, 83, 9] : [15, 118, 110];

      doc.setFillColor(...boxFill);
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.25);
      doc.roundedRect(aX, aY, aW, ansBoxH, 1.8, 1.8, 'FD');
      doc.setFillColor(...barColor);
      doc.rect(aX, aY + 0.5, 1.4, ansBoxH - 1, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...labelTextColor);
      doc.text(labelText, aX + 4.5, aY + 5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(51, 65, 85);
      doc.text(aLines, aX + 4.5, aY + 9.5);

      y += cardH + 4;
    }
  }

  // Section: Catatan Sistem & Rekomendasi
  y += 2;
  const noteBody = isIncomplete
    ? 'Sesi wawancara terhenti sebelum kandidat memberikan jawaban yang cukup. Sesi tidak memenuhi syarat minimum penilaian kompetensi.'
    : [
        assessment.strengths?.length
          ? `Kelebihan: ${assessment.strengths.slice(0, 2).join('; ')}.`
          : '',
        assessment.improvement_areas?.length
          ? `Kekurangan: ${assessment.improvement_areas.slice(0, 2).join('; ')}.`
          : '',
      ]
        .filter(Boolean)
        .join(' ') || 'Seluruh jawaban kandidat telah dievaluasi secara otomatis oleh sistem AI.';

  const recBody = isIncomplete
    ? 'Jadwalkan ulang sesi atau hubungi kandidat untuk konfirmasi teknis.'
    : score >= 70
    ? 'Kandidat layak dipertimbangkan untuk melanjutkan ke tahap wawancara lanjutan bersama HR/User.'
    : 'Pertimbangkan evaluasi manual tambahan atau bandingkan dengan kandidat lain untuk posisi yang sama.';

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const noteLines = doc.splitTextToSize(noteBody, contentW - 12);
  const recLines = doc.splitTextToSize(`Rekomendasi: ${recBody}`, contentW - 12);
  const footerBoxH = 12 + noteLines.length * 4.1 + recLines.length * 4.1 + 4;

  y = ensureSpace(footerBoxH + 4, y);
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.35);
  doc.roundedRect(margin, y, contentW, footerBoxH, 2.5, 2.5, 'FD');
  doc.setFillColor(14, 116, 144);
  doc.rect(margin, y + 0.8, 1.8, footerBoxH - 1.6, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Catatan Sistem & Rekomendasi', margin + 6, y + 6.8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text(noteLines, margin + 6, y + 12.2);

  const recY = y + 12.2 + noteLines.length * 4.1 + 2;
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(recLines, margin + 6, recY);

  // Page footers
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.line(margin, pageH - 14, pageW - margin, pageH - 14);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text('Dokumen ini dibuat otomatis oleh AI Recruitment', margin, pageH - 10.5);
    doc.text(`Halaman ${i} dari ${pageCount}`, pageW - margin, pageH - 10.5, { align: 'right' });
  }

  const safePos = String(interview.target_position || 'Kandidat').replace(/\s+/g, '-');
  doc.save(`Hasil-Wawancara-${safePos}.pdf`);
}
