import { requestStructuredJSON } from '../ai/groqClient.js';
import { buildFinalReportPrompt } from '../ai/prompts.js';
import { DEFAULT_RUBRIC, finalReportSchema } from '../../validators/schemas.js';
import { buildMemorySummary } from '../interview/adaptiveEngine.js';

export function computeWeightedScores(turns, rubric = DEFAULT_RUBRIC) {
  const evaluated = turns.filter((t) => t.evaluation && t.evaluation.answer_quality !== 'NO_ANSWER');

  if (evaluated.length === 0) {
    return {
      overallScore: 0,
      dimensions: {
        technical_accuracy: 0,
        conceptual_understanding: 0,
        answer_relevance: 0,
        problem_solving: 0,
        communication: 0,
      },
      englishAverages: null,
    };
  }

  const keys = [
    'technical_accuracy',
    'conceptual_understanding',
    'answer_relevance',
    'problem_solving',
    'communication',
  ];

  const dimensions = {};
  for (const key of keys) {
    const sum = evaluated.reduce((acc, t) => acc + (Number(t.evaluation[key]) || 0), 0);
    dimensions[key] = Math.round(sum / evaluated.length);
  }

  const weighted =
    (dimensions.technical_accuracy * rubric.technical_accuracy +
      dimensions.conceptual_understanding * rubric.conceptual_understanding +
      dimensions.answer_relevance * rubric.answer_relevance +
      dimensions.problem_solving * rubric.problem_solving +
      dimensions.communication * rubric.communication) /
    100;

  // English averages if present
  const enTurns = evaluated.filter((t) => t.evaluation?.english_metrics);
  let englishAverages = null;
  if (enTurns.length > 0) {
    englishAverages = {
      grammar: Math.round(enTurns.reduce((a, t) => a + t.evaluation.english_metrics.grammar, 0) / enTurns.length),
      vocabulary: Math.round(enTurns.reduce((a, t) => a + t.evaluation.english_metrics.vocabulary, 0) / enTurns.length),
      fluency: Math.round(enTurns.reduce((a, t) => a + t.evaluation.english_metrics.fluency, 0) / enTurns.length),
      comprehension: Math.round(enTurns.reduce((a, t) => a + t.evaluation.english_metrics.comprehension, 0) / enTurns.length),
      communicationSuggestions: [
        ...new Set(enTurns.flatMap((t) => t.evaluation.english_metrics.suggestions || [])),
      ].slice(0, 5),
    };
  }

  return {
    overallScore: Math.round(weighted),
    dimensions,
    englishAverages,
  };
}

export async function generateFinalReport(interview, earlyTermination = false) {
  const isEn = interview.language === 'en';
  const rubric = interview.rubric || DEFAULT_RUBRIC;
  const { overallScore, dimensions, englishAverages } = computeWeightedScores(interview.turns, rubric);
  const answeredCount = interview.turns.filter(
    (t) => t.answer && t.answer.trim().length > 0 && t.action !== 'skip'
  ).length;

  const disclaimer = isEn
    ? 'Practice Feedback Notice: Scores and insights are AI-generated practice feedback based on the configured interview rubric, not an objectively validated hiring measurement.'
    : 'Catatan Umpan Balik Latihan: Skor dan analisis ini merupakan umpan balik latihan berbasis AI sesuai rubrik penilaian yang dipilih, bukan pengukuran rekrutmen objektif yang tervalidasi.';

  // Zero-answer case
  if (answeredCount === 0) {
    return {
      score: 0,
      rubric,
      dimensions,
      disclaimer,
      verdict: isEn ? 'Incomplete Session' : 'Sesi Belum Lengkap',
      overallSummary: isEn
        ? 'The interview ended before any answers were submitted, so competency could not be evaluated.'
        : 'Wawancara diakhiri sebelum ada jawaban yang diberikan sehingga kompetensi belum dapat dinilai.',
      strengths: [
        isEn ? 'Completed interview setup and entered the simulation room.' : 'Berhasil menyiapkan profil dan memulai sesi simulasi.',
      ],
      weaknesses: [
        isEn ? 'No candidate responses were recorded during the session.' : 'Belum ada jawaban kandidat yang tercatat selama sesi.',
      ],
      recommendations: [
        isEn ? 'Answer each question via voice or text input to receive adaptive follow-ups and a full report.' : 'Jawab setiap pertanyaan melalui suara atau teks agar sistem dapat memberikan pertanyaan adaptif dan laporan lengkap.',
      ],
      strongestAnswers: [],
      learningRoadmap: [
        {
          priority: 'HIGH',
          topic: isEn ? 'Interview Readiness' : 'Kesiapan Simulasi Wawancara',
          action: isEn
            ? `Prepare a 90-second self-introduction and 2 STAR stories for ${interview.position}.`
            : `Siapkan perkenalan diri 90 detik dan 2 studi kasus metode STAR untuk posisi ${interview.position}.`,
          timeframe: isEn ? 'Day 1-2' : 'Hari 1-2',
        },
      ],
      englishFeedback: isEn
        ? {
            grammar: 0,
            vocabulary: 0,
            fluency: 0,
            comprehension: 0,
            communicationSuggestions: ['Complete at least one full English interview session to receive communication feedback.'],
          }
        : null,
      generatedAt: new Date().toISOString(),
    };
  }

  const turnSummaries = interview.turns.map((t, idx) => ({
    turn: idx + 1,
    stage: t.stage,
    difficulty: t.difficulty,
    question: t.question,
    answerSummary: t.evaluation?.answer_summary || t.answer?.slice(0, 180) || '',
    quality: t.evaluation?.answer_quality || 'PARTIAL',
    strengths: t.evaluation?.identified_strengths || [],
    gaps: t.evaluation?.identified_gaps || [],
  }));

  const { systemPrompt, userPrompt } = buildFinalReportPrompt({
    language: interview.language,
    position: interview.position,
    experience: interview.experience,
    rubric,
    overallScore,
    dimensionAverages: dimensions,
    turnSummaries,
    memorySummary: buildMemorySummary(interview),
    earlyTermination,
  });

  const aiRes = await requestStructuredJSON({
    systemPrompt,
    userPrompt,
    schema: finalReportSchema,
    temperature: 0.35,
    maxTokens: 2000,
  });

  if (aiRes.ok) {
    return {
      score: overallScore,
      rubric,
      dimensions,
      disclaimer,
      ...aiRes.data,
      englishFeedback: isEn ? aiRes.data.englishFeedback || englishAverages : null,
      generatedAt: new Date().toISOString(),
    };
  }

  // Graceful structured fallback report
  const verdict =
    overallScore >= 80
      ? isEn
        ? 'Strongly Recommended'
        : 'Sangat Direkomendasikan'
      : overallScore >= 65
        ? isEn
          ? 'Recommended'
          : 'Direkomendasikan'
        : isEn
          ? 'Needs Practice'
          : 'Perlu Latihan Lanjutan';

  const bestTurn = [...interview.turns]
    .filter((t) => t.evaluation)
    .sort((a, b) => (b.evaluation.technical_accuracy || 0) - (a.evaluation.technical_accuracy || 0))[0];

  return {
    score: overallScore,
    rubric,
    dimensions,
    disclaimer,
    verdict,
    overallSummary: isEn
      ? `${interview.candidateName} completed ${answeredCount} answered question(s) for the ${interview.position} role with a rubric-weighted practice score of ${overallScore}/100.${earlyTermination ? ' Note: the session was ended early.' : ''}`
      : `${interview.candidateName} menyelesaikan ${answeredCount} jawaban untuk posisi ${interview.position} dengan skor latihan terbobot ${overallScore}/100.${earlyTermination ? ' Catatan: sesi diakhiri lebih awal.' : ''}`,
    strengths:
      interview.memory.strengths.length > 0
        ? interview.memory.strengths.slice(0, 4)
        : [isEn ? 'Engaged actively with the interview questions.' : 'Aktif merespons pertanyaan selama sesi berlangsung.'],
    weaknesses: [
      ...(earlyTermination
        ? [isEn ? 'Interview ended early before all stages were completed.' : 'Wawancara diakhiri lebih awal sebelum seluruh tahapan selesai.']
        : []),
      ...(interview.memory.gaps.length > 0
        ? interview.memory.gaps.slice(0, 3)
        : [isEn ? 'Add deeper concrete examples and measurable outcomes.' : 'Tambahkan contoh kasus konkret dan hasil terukur dalam jawaban.']),
    ],
    recommendations: [
      isEn
        ? `Practice answering ${interview.position} scenario questions using the STAR method (Situation, Task, Action, Result).`
        : `Latih jawaban studi kasus posisi ${interview.position} dengan metode STAR (Situation, Task, Action, Result).`,
      isEn
        ? 'Review fundamental concepts and articulate trade-offs clearly.'
        : 'Perdalam konsep fundamental dan jelaskan pertimbangan (trade-off) di balik setiap keputusan.',
    ],
    strongestAnswers: bestTurn
      ? [
          {
            question: bestTurn.question,
            highlight: bestTurn.evaluation.answer_summary,
          },
        ]
      : [],
    learningRoadmap: [
      {
        priority: 'HIGH',
        topic: isEn ? `Core ${interview.position} Fundamentals` : `Fundamental Inti ${interview.position}`,
        action: isEn
          ? 'Review core principles and prepare 3 real-world examples with measurable results.'
          : 'Pelajari kembali prinsip inti dan siapkan 3 contoh studi kasus nyata dengan hasil terukur.',
        timeframe: isEn ? 'Week 1' : 'Minggu 1',
      },
      {
        priority: 'MEDIUM',
        topic: isEn ? 'Structured Problem Solving' : 'Pemecahan Masalah Terstruktur',
        action: isEn
          ? 'Practice breaking down ambiguous scenarios step by step out loud.'
          : 'Biasakan menguraikan masalah kompleks langkah demi langkah secara lisan.',
        timeframe: isEn ? 'Week 2' : 'Minggu 2',
      },
    ],
    englishFeedback: isEn ? englishAverages : null,
    generatedAt: new Date().toISOString(),
  };
}
