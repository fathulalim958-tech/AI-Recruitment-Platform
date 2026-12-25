import { jsPDF } from 'jspdf';

function hexToRgb(hex) {
  const clean = String(hex || '#2563EB').replace('#', '');
  const num = parseInt(clean, 16);
  if (Number.isNaN(num)) return [37, 99, 235];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function generateComparisonReportPdf({
  jobTitle,
  department,
  companyName,
  dimensions = [],
  candidates = [],
  insights = null,
}) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageW = 210;
  const pageH = 297;
  const margin = 15;
  const contentW = pageW - margin * 2;

  const drawFrame = () => {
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
      drawFrame();
      return 18;
    }
    return currentY;
  };

  drawFrame();

  // Header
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
  doc.setFontSize(13.5);
  doc.setTextColor(15, 23, 42);
  doc.text('LAPORAN PERBANDINGAN', pageW - margin, y + 2, { align: 'right' });
  doc.text('KANDIDAT WAWANCARA', pageW - margin, y + 8.2, { align: 'right' });

  y += 14;
  doc.setDrawColor(37, 99, 235);
  doc.setLineWidth(0.75);
  doc.line(margin, y, pageW - margin, y);

  y += 5.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Posisi: ${jobTitle || '-'}${department ? ` (${department})` : ''}  |  Perusahaan: ${companyName || '-'}`,
    margin,
    y
  );
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Tanggal: ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}`,
    pageW - margin,
    y,
    { align: 'right' }
  );

  // 1. Ringkasan Kandidat yang Dibandingkan
  y += 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(`1. RINGKASAN KANDIDAT (${candidates.length} KANDIDAT)`, margin, y);
  y += 4;

  const cardGap = 3;
  const cols = Math.min(candidates.length, 3);
  const cardW = (contentW - cardGap * (cols - 1)) / cols;
  const cardH = 22;

  candidates.forEach((c, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    if (col === 0 && row > 0) {
      y += cardH + 3;
      y = ensureSpace(cardH + 4, y);
    }
    const cx = margin + col * (cardW + cardGap);
    const rgb = hexToRgb(c.color);

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.35);
    doc.roundedRect(cx, y, cardW, cardH, 2.5, 2.5, 'FD');

    // Top color bar
    doc.setFillColor(...rgb);
    doc.rect(cx, y, cardW, 2, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    const shortName = String(c.name || '-').slice(0, 22);
    doc.text(shortName, cx + 3.5, y + 7.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(...rgb);
    doc.text(`${c.overallScore}/100`, cx + 3.5, y + 14.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`Terkuat: ${c.strongestLabel || '-'}`, cx + 3.5, y + 19.2);
  });

  y += cardH + 8;

  // 2. Matriks Perbandingan Skor
  y = ensureSpace(55, y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('2. MATRIKS PERBANDINGAN SKOR WAWANCARA', margin, y);
  y += 4;

  const aspectColW = 54;
  const candColW = (contentW - aspectColW) / Math.max(1, candidates.length);
  const rowH = 8.2;

  // Header row
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(203, 213, 225);
  doc.rect(margin, y, contentW, rowH, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  doc.text('Aspek Kompetensi', margin + 3, y + 5.4);
  candidates.forEach((c, idx) => {
    const colX = margin + aspectColW + idx * candColW;
    const rgb = hexToRgb(c.color);
    doc.setFillColor(...rgb);
    doc.circle(colX + 3.5, y + 4.2, 1.3, 'F');
    doc.setTextColor(15, 23, 42);
    doc.text(String(c.name || '-').slice(0, 14), colX + 6.5, y + 5.4);
  });
  y += rowH;

  const matrixRows = [
    ...dimensions.map((d) => ({
      label: d.weight ? `${d.label} (${d.weight}%)` : d.label,
      values: candidates.map((c) => Number(c.scores[d.key] ?? 0)),
      isFinal: false,
    })),
    {
      label: 'Skor Akhir Berbobot',
      values: candidates.map((c) => Number(c.overallScore ?? 0)),
      isFinal: true,
    },
  ];

  matrixRows.forEach((row) => {
    y = ensureSpace(rowH + 2, y);
    const maxVal = Math.max(...row.values);
    doc.setFillColor(row.isFinal ? 239 : 255, row.isFinal ? 246 : 255, row.isFinal ? 255 : 255);
    doc.setDrawColor(226, 232, 240);
    doc.rect(margin, y, contentW, rowH, 'FD');

    doc.setFont('helvetica', row.isFinal ? 'bold' : 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(15, 23, 42);
    doc.text(row.label, margin + 3, y + 5.4);

    row.values.forEach((val, idx) => {
      const colX = margin + aspectColW + idx * candColW;
      const isTop = val === maxVal && val > 0;
      if (isTop) {
        doc.setFillColor(220, 252, 231);
        doc.rect(colX + 0.5, y + 0.6, candColW - 1, rowH - 1.2, 'F');
      }
      doc.setFont('helvetica', isTop || row.isFinal ? 'bold' : 'normal');
      doc.setTextColor(isTop ? 22 : 51, isTop ? 101 : 65, isTop ? 52 : 85);
      doc.text(`${val}${row.isFinal ? '/100' : ''}`, colX + candColW / 2, y + 5.4, {
        align: 'center',
      });
    });

    y += rowH;
  });

  y += 7;

  // 3. Visualisasi Perbandingan Per Aspek (Horizontal Bars)
  y = ensureSpace(36, y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('3. RINGKASAN VISUALISASI PER ASPEK', margin, y);
  y += 5;

  dimensions.forEach((dim) => {
    const blockH = 5 + candidates.length * 4.5 + 3;
    y = ensureSpace(blockH, y);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(dim.label, margin, y);
    y += 3.5;

    candidates.forEach((c) => {
      const val = Math.max(0, Math.min(100, Number(c.scores[dim.key] ?? 0)));
      const rgb = hexToRgb(c.color);
      const barAreaX = margin + 40;
      const barMaxW = contentW - 54;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(71, 85, 105);
      doc.text(String(c.name || '-').slice(0, 20), margin + 2, y + 2.4);

      doc.setFillColor(226, 232, 240);
      doc.roundedRect(barAreaX, y, barMaxW, 2.8, 1, 1, 'F');
      doc.setFillColor(...rgb);
      doc.roundedRect(barAreaX, y, Math.max(2, (val / 100) * barMaxW), 2.8, 1, 1, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(`${val}`, barAreaX + barMaxW + 3, y + 2.4);
      y += 4.4;
    });
    y += 2.5;
  });

  // 4. AI Comparative Insights
  y = ensureSpace(28, y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('4. AI COMPARATIVE INSIGHTS', margin, y);
  y += 4.5;

  if (!insights) {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(margin, y, contentW, 13, 2, 2, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'AI Comparative Insights belum digenerate saat laporan ini diunduh.',
      margin + 4,
      y + 8
    );
    y += 17;
  } else {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    const execLines = doc.splitTextToSize(insights.executive_summary || '', contentW - 8);
    const execBoxH = Math.max(12, execLines.length * 4.1 + 6);
    y = ensureSpace(execBoxH + 4, y);
    doc.setFillColor(239, 246, 255);
    doc.setDrawColor(191, 219, 254);
    doc.roundedRect(margin, y, contentW, execBoxH, 2, 2, 'FD');
    doc.setTextColor(30, 58, 138);
    doc.text(execLines, margin + 4, y + 5.5);
    y += execBoxH + 4;

    if (Array.isArray(insights.key_differences) && insights.key_differences.length > 0) {
      y = ensureSpace(12, y);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.8);
      doc.setTextColor(15, 23, 42);
      doc.text('Perbedaan Kompetensi Utama:', margin, y);
      y += 4.2;
      insights.key_differences.forEach((diff) => {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.2);
        const lines = doc.splitTextToSize(`• ${diff.aspect}: ${diff.summary}`, contentW - 4);
        y = ensureSpace(lines.length * 4 + 2, y);
        doc.setTextColor(51, 65, 85);
        doc.text(lines, margin + 2, y);
        y += lines.length * 4 + 1.2;
      });
      y += 3;
    }

    if (Array.isArray(insights.candidate_highlights) && insights.candidate_highlights.length > 0) {
      insights.candidate_highlights.forEach((hl) => {
        const sText = `Kelebihan: ${(hl.strengths || []).join('; ')}`;
        const iText = `Area Peningkatan: ${(hl.improvements || []).join('; ')}`;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.2);
        const sLines = doc.splitTextToSize(sText, contentW - 8);
        const iLines = doc.splitTextToSize(iText, contentW - 8);
        const hBox = 9 + (sLines.length + iLines.length) * 4 + 3;
        y = ensureSpace(hBox + 3, y);
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(margin, y, contentW, hBox, 2, 2, 'FD');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.6);
        doc.setTextColor(15, 23, 42);
        doc.text(`${hl.candidate_name} — Menonjol: ${hl.standout_aspect}`, margin + 4, y + 5.5);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.2);
        doc.setTextColor(51, 65, 85);
        doc.text(sLines, margin + 4, y + 10.2);
        doc.text(iLines, margin + 4, y + 10.2 + sLines.length * 4 + 1);
        y += hBox + 3;
      });
    }
  }

  // Disclaimer Box
  const discText =
    'Catatan Penting: Analisis AI dan perbandingan skor ini hanya berfungsi sebagai alat bantu keputusan HRD berdasarkan data wawancara aktual, bukan pengambil keputusan otomatis.';
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.8);
  const discLines = doc.splitTextToSize(discText, contentW - 8);
  const discH = discLines.length * 3.8 + 5;
  y = ensureSpace(discH + 4, y);
  doc.setFillColor(255, 251, 235);
  doc.setDrawColor(252, 211, 77);
  doc.roundedRect(margin, y, contentW, discH, 2, 2, 'FD');
  doc.setTextColor(146, 64, 14);
  doc.text(discLines, margin + 4, y + 4.8);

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

  const safeJob = String(jobTitle || 'Kandidat').replace(/\s+/g, '-');
  doc.save(`Perbandingan-Kandidat-${safeJob}.pdf`);
}
