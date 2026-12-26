import { requestStructuredJSON } from '../ai/groqClient.js';
import { buildAnswerEvaluatorPrompt, buildDecisionEnginePrompt } from '../ai/prompts.js';
import {
  answerEvaluationSchema,
  decisionEngineSchema,
  INTERVIEW_STAGES,
} from '../../validators/schemas.js';

export function isZeroExperience(exp) {
  if (!exp) return true;
  const n = String(exp).trim().toLowerCase();
  return (
    n === 'tidak ada' ||
    n === 'belum ada' ||
    n === 'none' ||
    n === '0' ||
    n === '0 tahun' ||
    n === '0 years' ||
    n.includes('fresh graduate') ||
    n.includes('freshgrad') ||
    n.includes('lulusan baru') ||
    n.includes('belum pernah') ||
    n.includes('no experience')
  );
}

export function cleanSpokenText(text) {
  if (!text) return '';
  return String(text)
    .replace(/[*#_~`>]/g, '')
    .replace(/^\s*(?:pertanyaan|question|soal|nomor|no)?\s*\d+[.:)-]?\s*/i, '')
    .replace(/\s*\([^)]*(?:waiting|menunggu|response|final|question|note|catatan)[^)]*\)/gi, '')
    .trim();
}

function normalizeTokens(text) {
  return new Set(
    String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2)
  );
}

function isDuplicateQuestion(candidateQ, previousQuestions) {
  const newTokens = normalizeTokens(candidateQ);
  if (newTokens.size === 0) return false;
  for (const prev of previousQuestions) {
    const prevTokens = normalizeTokens(prev);
    if (prevTokens.size === 0) continue;
    let overlap = 0;
    for (const t of newTokens) {
      if (prevTokens.has(t)) overlap++;
    }
    const similarity = overlap / Math.max(newTokens.size, prevTokens.size);
    if (similarity >= 0.72) return true;
  }
  return false;
}

/**
 * 1. CONTEXT ANALYZER & MEMORY SUMMARIZER
 */
export function buildMemorySummary(interview) {
  const recentEvaluations = interview.turns
    .filter((t) => t.evaluation)
    .slice(-3)
    .map((t) => ({
      stage: t.stage,
      difficulty: t.difficulty,
      topic: t.topic,
      quality: t.evaluation.answer_quality,
      summary: t.evaluation.answer_summary,
      gaps: t.evaluation.identified_gaps,
    }));

  return {
    candidateName: interview.candidateName,
    position: interview.position,
    experience: interview.experience,
    language: interview.language,
    currentStage: interview.memory.currentStage,
    currentDifficulty: interview.memory.currentDifficulty,
    followUpCount: interview.memory.followUpCount,
    questionsAskedCount: interview.turns.length,
    maxQuestions: interview.maxQuestions,
    cumulativeStrengths: interview.memory.strengths.slice(-6),
    cumulativeGaps: interview.memory.gaps.slice(-6),
    recentEvaluations,
  };
}

/**
 * Deterministic fallback evaluator when Groq API is unavailable or fails.
 */
function fallbackEvaluateAnswer({ answer, action, language, position }) {
  const isEn = language === 'en';
  const trimmed = String(answer || '').trim();
  const words = trimmed ? trimmed.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;

  if (action === 'skip' || wordCount === 0) {
    return {
      technical_accuracy: 0,
      conceptual_understanding: 0,
      answer_relevance: 0,
      problem_solving: 0,
      communication: 0,
      answer_quality: 'NO_ANSWER',
      answer_summary: isEn
        ? 'The candidate skipped or did not provide an answer.'
        : 'Kandidat melewatkan atau belum memberikan jawaban.',
      identified_strengths: [],
      identified_gaps: [isEn ? 'No response provided for this topic.' : 'Belum ada jawaban yang diberikan untuk topik ini.'],
      english_metrics: isEn
        ? { grammar: 0, vocabulary: 0, fluency: 0, comprehension: 0, suggestions: ['Try sharing at least a brief structured thought.'] }
        : null,
    };
  }

  const lower = trimmed.toLowerCase();
  const isDontKnow = /^(tidak tahu|ga tau|gak tau|kurang tahu|i don't know|idk|pass|skip)\.?$/i.test(lower);
  if (isDontKnow) {
    return {
      technical_accuracy: 15,
      conceptual_understanding: 20,
      answer_relevance: 40,
      problem_solving: 15,
      communication: 45,
      answer_quality: 'INCORRECT',
      answer_summary: isEn
        ? 'The candidate stated they were unsure about the topic.'
        : 'Kandidat menyatakan belum mengetahui topik yang ditanyakan.',
      identified_strengths: [isEn ? 'Honest about current knowledge boundaries.' : 'Jujur mengenai batasan pengetahuan saat ini.'],
      identified_gaps: [isEn ? `Needs foundational review for ${position}.` : `Perlu memperkuat pemahaman dasar untuk posisi ${position}.`],
      english_metrics: isEn
        ? { grammar: 65, vocabulary: 55, fluency: 60, comprehension: 55, suggestions: ['When unsure, explain how you would approach finding the answer.'] }
        : null,
    };
  }

  const hasReasoning = /(karena|sehingga|langkah|solusi|hasil|metrik|contoh|because|therefore|first|step|result|impact|trade-?off|example)/i.test(trimmed);
  let quality = 'CORRECT_SHALLOW';
  let base = 68;

  if (wordCount >= 35 && hasReasoning) {
    quality = 'STRONG';
    base = 84;
  } else if (wordCount >= 18) {
    quality = 'CORRECT_SHALLOW';
    base = 70;
  } else if (wordCount >= 7) {
    quality = 'PARTIAL';
    base = 56;
  } else {
    quality = 'IRRELEVANT';
    base = 35;
  }

  return {
    technical_accuracy: base,
    conceptual_understanding: Math.min(100, base + (hasReasoning ? 4 : -4)),
    answer_relevance: quality === 'IRRELEVANT' ? 30 : Math.min(100, base + 5),
    problem_solving: Math.min(100, base + (hasReasoning ? 3 : -6)),
    communication: Math.min(100, base + 4),
    answer_quality: quality,
    answer_summary: isEn
      ? `Candidate provided a ${wordCount}-word response addressing the prompt.`
      : `Kandidat memberikan jawaban sepanjang ${wordCount} kata yang merespons pertanyaan.`,
    identified_strengths:
      quality === 'STRONG' || quality === 'CORRECT_SHALLOW'
        ? [isEn ? 'Clear intent and relevant direction.' : 'Arah jawaban cukup relevan dan mudah dipahami.']
        : [],
    identified_gaps:
      quality === 'STRONG'
        ? [isEn ? 'Could explore edge cases or scalability further.' : 'Dapat diperdalam lagi pada skenario kasus ekstrem atau detail terukur.']
        : [isEn ? 'Needs deeper technical explanation and concrete examples.' : 'Perlu penjelasan lebih mendalam disertai contoh nyata atau metode STAR.'],
    english_metrics: isEn
      ? {
          grammar: Math.min(95, base + 2),
          vocabulary: Math.min(95, base),
          fluency: Math.min(95, base + 3),
          comprehension: Math.min(95, base + 4),
          suggestions: ['Use structured transitions (First, For example, As a result) to strengthen clarity.'],
        }
      : null,
  };
}

/**
 * 2. ANSWER EVALUATOR
 */
export async function evaluateCandidateAnswer({ interview, question, answer, action }) {
  if (action === 'skip' || !String(answer || '').trim()) {
    return {
      evaluation: fallbackEvaluateAnswer({
        answer: '',
        action: 'skip',
        language: interview.language,
        position: interview.position,
      }),
      source: 'deterministic',
    };
  }

  const { systemPrompt, userPrompt } = buildAnswerEvaluatorPrompt({
    language: interview.language,
    position: interview.position,
    experience: interview.experience,
    stage: interview.memory.currentStage,
    difficulty: interview.memory.currentDifficulty,
    question,
    answer,
    cvContext: interview.cvContextText || '',
  });

  const aiRes = await requestStructuredJSON({
    systemPrompt,
    userPrompt,
    schema: answerEvaluationSchema,
    temperature: 0.25,
    maxTokens: 550,
    maxRetries: 0,
    timeoutMs: 9000,
  });

  if (aiRes.ok) {
    return { evaluation: aiRes.data, source: 'groq', model: aiRes.model };
  }

  return {
    evaluation: fallbackEvaluateAnswer({
      answer,
      action,
      language: interview.language,
      position: interview.position,
    }),
    source: 'fallback',
    fallbackReason: aiRes.error,
  };
}

function getNextStage(currentStage) {
  const idx = INTERVIEW_STAGES.indexOf(currentStage);
  if (idx === -1 || idx >= INTERVIEW_STAGES.length - 1) return 'CLOSING';
  return INTERVIEW_STAGES[idx + 1];
}

function stepDifficulty(current, dir) {
  const levels = ['EASY', 'MEDIUM', 'HARD'];
  const idx = levels.indexOf(current);
  const nextIdx = Math.max(0, Math.min(levels.length - 1, (idx === -1 ? 1 : idx) + dir));
  return levels[nextIdx];
}

function buildFallbackQuestion({ stage, difficulty, decision, position, language, candidateName, isZeroExp, cvTailoredQuestions, previousQuestions }) {
  const isEn = language === 'en';

  if (decision === 'COMPLETE_INTERVIEW' || stage === 'CLOSING') {
    return {
      reaction: isEn
        ? `Thank you, ${candidateName}. That concludes our interview session.`
        : `Terima kasih, ${candidateName}. Sesi wawancara kita telah selesai.`,
      question: isEn
        ? `We have covered your background, core competencies, and problem-solving approach for the ${position} role. I am compiling your detailed performance report now.`
        : `Kita telah membahas latar belakang, kompetensi inti, dan cara pemecahan masalah Anda untuk posisi ${position}. Saya sedang menyusun laporan evaluasi lengkap Anda sekarang.`,
      topic: isEn ? 'Interview Closing' : 'Penutupan Wawancara',
    };
  }

  // Try unused CV-based question if available during technical/background stages
  if (
    Array.isArray(cvTailoredQuestions) &&
    cvTailoredQuestions.length > 0 &&
    ['BACKGROUND_EXPERIENCE', 'TECHNICAL_KNOWLEDGE', 'PROBLEM_SOLVING'].includes(stage)
  ) {
    const unusedCvQ = cvTailoredQuestions.find((q) => !isDuplicateQuestion(q, previousQuestions));
    if (unusedCvQ) {
      return {
        reaction: isEn ? 'Thank you for sharing that.' : 'Terima kasih atas penjelasan Anda.',
        question: unusedCvQ,
        topic: isEn ? 'CV Deep Dive' : 'Pendalaman CV',
      };
    }
  }

  const banks = isEn
    ? {
        INTRODUCTION: `Welcome ${candidateName}. Could you briefly introduce yourself and explain why you are targeting the ${position} role?`,
        BACKGROUND_EXPERIENCE: isZeroExp
          ? `As an entry-level candidate for ${position}, walk me through the most meaningful project or training you completed and what you built or achieved.`
          : `Tell me about a high-impact achievement in your previous ${position} work and the measurable outcome you delivered.`,
        FUNDAMENTAL_KNOWLEDGE: `What are the core fundamental principles every strong ${position} must master, and how do you apply them in daily work?`,
        TECHNICAL_KNOWLEDGE:
          difficulty === 'HARD'
            ? `In a high-stakes scenario for a ${position}, how do you balance quality, speed, and risk when requirements suddenly change?`
            : `Walk me through your step-by-step workflow for handling a typical core task in the ${position} role.`,
        PROBLEM_SOLVING: `Describe a difficult problem or unexpected bottleneck you faced related to ${position}. How did you diagnose the root cause and resolve it?`,
        BEHAVIORAL: `Tell me about a time you had to collaborate under pressure or handle a disagreement with a teammate or stakeholder. What was the result?`,
      }
    : {
        INTRODUCTION: `Halo ${candidateName}, selamat datang. Bisa perkenalkan diri Anda secara singkat dan jelaskan mengapa Anda tertarik pada posisi ${position}?`,
        BACKGROUND_EXPERIENCE: isZeroExp
          ? `Sebagai kandidat pemula untuk posisi ${position}, ceritakan proyek, pelatihan, atau simulasi paling bermakna yang pernah Anda kerjakan.`
          : `Ceritakan satu pencapaian kerja paling berdampak yang pernah Anda hasilkan terkait posisi ${position} beserta hasil terukurnya.`,
        FUNDAMENTAL_KNOWLEDGE: `Menurut Anda, apa prinsip dasar paling krusial yang wajib dikuasai oleh seorang ${position}, dan bagaimana penerapannya dalam pekerjaan sehari-hari?`,
        TECHNICAL_KNOWLEDGE:
          difficulty === 'HARD'
            ? `Dalam situasi berisiko tinggi sebagai ${position}, bagaimana Anda menyeimbangkan kualitas, kecepatan, dan efisiensi ketika kebutuhan berubah mendadak?`
            : `Jelaskan langkah kerja (workflow) Anda dari awal hingga akhir saat menangani tugas utama di bidang ${position}.`,
        PROBLEM_SOLVING: `Ceritakan masalah tersulit atau kendala tak terduga yang pernah Anda hadapi terkait bidang ${position}. Bagaimana Anda mencari akar masalah dan menyelesaikannya?`,
        BEHAVIORAL: `Bagaimana cara Anda bekerja sama dalam tim di bawah tekanan atau menyikapi perbedaan pendapat dengan rekan kerja maupun klien?`,
      };

  const reactionByDecision = isEn
    ? {
        INCREASE_DIFFICULTY: 'Solid explanation. Let us raise the bar a bit.',
        FOLLOW_UP: 'Good start, let us explore that a little deeper.',
        CLARIFY: 'You touched on part of it, let us clarify the missing piece.',
        SIMPLIFY: 'No worries—let us step back to a foundational angle.',
        REDIRECT: `Let us keep our focus directly on the ${position} role.`,
        ADVANCE_STAGE: 'Understood. Let us move on to the next area.',
      }
    : {
        INCREASE_DIFFICULTY: 'Penjelasan yang sangat baik. Mari kita tingkatkan kedalamannya.',
        FOLLOW_UP: 'Awal yang bagus, mari kita gali sedikit lebih dalam.',
        CLARIFY: 'Sebagian poin Anda sudah tepat, mari kita perjelas bagian yang belum tersentuh.',
        SIMPLIFY: 'Tidak masalah, mari kita tinjau dari konsep dasarnya terlebih dahulu.',
        REDIRECT: `Mari kita arahkan kembali diskusi ke konteks posisi ${position}.`,
        ADVANCE_STAGE: 'Baik, terima kasih. Mari kita lanjut ke aspek berikutnya.',
      };

  const followUpPrompts = isEn
    ? {
        FOLLOW_UP: `Can you give a concrete example or explain the specific trade-offs behind what you just described for ${position}?`,
        CLARIFY: `Could you clarify the step-by-step reasoning and key metrics you would use to verify success in that ${position} scenario?`,
        SIMPLIFY: `Breaking it down to basics: what is the very first thing you would check or do when starting that task as a ${position}?`,
        REDIRECT: `Bringing this back to ${position}: how would you handle a core daily responsibility in this role?`,
      }
    : {
        FOLLOW_UP: `Bisa berikan contoh nyata atau jelaskan pertimbangan (trade-off) utama di balik pendekatan yang baru Anda sampaikan untuk posisi ${position}?`,
        CLARIFY: `Bisa diperjelas langkah logis dan indikator keberhasilan yang Anda gunakan pada skenario ${position} tersebut?`,
        SIMPLIFY: `Jika kita mulai dari prinsip paling dasar: hal pertama apa yang akan Anda periksa atau lakukan saat memulai tugas tersebut sebagai ${position}?`,
        REDIRECT: `Kembali ke konteks posisi ${position}: bagaimana cara Anda menangani tanggung jawab inti sehari-hari pada peran ini?`,
      };

  const question =
    followUpPrompts[decision] && !isDuplicateQuestion(followUpPrompts[decision], previousQuestions)
      ? followUpPrompts[decision]
      : banks[stage] || banks.PROBLEM_SOLVING;

  return {
    reaction: reactionByDecision[decision] || reactionByDecision.ADVANCE_STAGE,
    question,
    topic: stage.replace(/_/g, ' '),
  };
}

/**
 * 3. DECISION ENGINE + 4. QUESTION GENERATOR
 */
export async function decideNextStep({ interview, latestEvaluation }) {
  const turnsCompleted = interview.turns.length;
  const shouldComplete = turnsCompleted >= interview.maxQuestions;
  const currentStage = interview.memory.currentStage;
  const currentDifficulty = interview.memory.currentDifficulty;
  const followUpCount = interview.memory.followUpCount || 0;
  const previousQuestions = interview.turns.map((t) => t.question);
  const allowedNextStage = shouldComplete ? 'CLOSING' : getNextStage(currentStage);

  const memorySummary = buildMemorySummary(interview);

  const { systemPrompt, userPrompt } = buildDecisionEnginePrompt({
    language: interview.language,
    position: interview.position,
    experience: interview.experience,
    isZeroExperience: isZeroExperience(interview.experience),
    memorySummary,
    latestEvaluation,
    allowedNextStage,
    shouldComplete,
    previousQuestions,
    cvTailoredQuestions: interview.cvTailoredQuestions || [],
  });

  const aiRes = await requestStructuredJSON({
    systemPrompt,
    userPrompt,
    schema: decisionEngineSchema,
    temperature: 0.55,
    maxTokens: 550,
    maxRetries: 0,
    timeoutMs: 9000,
  });

  if (aiRes.ok) {
    const decisionData = aiRes.data;
    // Enforce completion & anti-duplicate guardrails
    if (shouldComplete) {
      decisionData.decision = 'COMPLETE_INTERVIEW';
      decisionData.stage = 'CLOSING';
    } else if (followUpCount >= 2 && ['FOLLOW_UP', 'CLARIFY', 'REDIRECT'].includes(decisionData.decision)) {
      decisionData.decision = 'ADVANCE_STAGE';
      decisionData.stage = allowedNextStage;
    }

    decisionData.next_question = cleanSpokenText(decisionData.next_question);
    decisionData.interviewer_reaction = cleanSpokenText(decisionData.interviewer_reaction);

    if (!shouldComplete && isDuplicateQuestion(decisionData.next_question, previousQuestions)) {
      const fb = buildFallbackQuestion({
        stage: allowedNextStage,
        difficulty: decisionData.difficulty,
        decision: 'ADVANCE_STAGE',
        position: interview.position,
        language: interview.language,
        candidateName: interview.candidateName,
        isZeroExp: isZeroExperience(interview.experience),
        cvTailoredQuestions: interview.cvTailoredQuestions,
        previousQuestions,
      });
      decisionData.decision = 'ADVANCE_STAGE';
      decisionData.stage = allowedNextStage;
      decisionData.next_question = fb.question;
    }

    return { decision: decisionData, source: 'groq', model: aiRes.model };
  }

  // Deterministic adaptive decision fallback
  let decision = 'ADVANCE_STAGE';
  let difficulty = currentDifficulty;
  let nextStage = allowedNextStage;
  let reason = 'Advancing to the next interview stage.';

  if (shouldComplete) {
    decision = 'COMPLETE_INTERVIEW';
    nextStage = 'CLOSING';
    reason = 'Maximum planned questions reached.';
  } else {
    const q = latestEvaluation.answer_quality;
    if (q === 'STRONG') {
      if (currentDifficulty !== 'HARD') {
        decision = 'INCREASE_DIFFICULTY';
        difficulty = stepDifficulty(currentDifficulty, 1);
        nextStage = allowedNextStage;
        reason = 'Candidate gave a strong answer; escalating difficulty.';
      } else {
        decision = 'ADVANCE_STAGE';
        nextStage = allowedNextStage;
        reason = 'Candidate excelled at hard difficulty; advancing stage.';
      }
    } else if (q === 'CORRECT_SHALLOW' && followUpCount < 1) {
      decision = 'FOLLOW_UP';
      nextStage = currentStage;
      reason = 'Answer was directionally correct but brief; asking a follow-up.';
    } else if (q === 'PARTIAL' && followUpCount < 1) {
      decision = 'CLARIFY';
      nextStage = currentStage;
      reason = 'Answer missed key concepts; requesting clarification.';
    } else if (q === 'INCORRECT') {
      decision = 'SIMPLIFY';
      difficulty = stepDifficulty(currentDifficulty, -1);
      nextStage = followUpCount < 1 ? currentStage : allowedNextStage;
      reason = 'Answer was incorrect; stepping back to a fundamental question.';
    } else if (q === 'IRRELEVANT' && followUpCount < 1) {
      decision = 'REDIRECT';
      nextStage = currentStage;
      reason = 'Answer was off-topic; redirecting back to role context.';
    } else {
      decision = 'ADVANCE_STAGE';
      nextStage = allowedNextStage;
      reason = 'Moving forward to cover remaining interview dimensions.';
    }
  }

  const fb = buildFallbackQuestion({
    stage: nextStage,
    difficulty,
    decision,
    position: interview.position,
    language: interview.language,
    candidateName: interview.candidateName,
    isZeroExp: isZeroExperience(interview.experience),
    cvTailoredQuestions: interview.cvTailoredQuestions,
    previousQuestions,
  });

  return {
    decision: {
      decision,
      difficulty,
      topic: fb.topic,
      reason,
      stage: nextStage,
      interviewer_reaction: fb.reaction,
      next_question: fb.question,
    },
    source: 'fallback',
    fallbackReason: aiRes.error,
  };
}

/**
 * 5. INTERVIEW MEMORY MANAGER
 */
export function updateInterviewMemory(interview, evaluation, decisionObj) {
  const mem = interview.memory;

  if (Array.isArray(evaluation.identified_strengths)) {
    for (const s of evaluation.identified_strengths) {
      if (s && !mem.strengths.includes(s)) mem.strengths.push(s);
    }
  }
  if (Array.isArray(evaluation.identified_gaps)) {
    for (const g of evaluation.identified_gaps) {
      if (g && !mem.gaps.includes(g)) mem.gaps.push(g);
    }
  }

  const stayedOnStage = decisionObj.stage === mem.currentStage;
  mem.followUpCount = stayedOnStage ? (mem.followUpCount || 0) + 1 : 0;
  mem.currentStage = decisionObj.stage;
  mem.currentDifficulty = decisionObj.difficulty;
  if (decisionObj.topic && !mem.topicsCovered.includes(decisionObj.topic)) {
    mem.topicsCovered.push(decisionObj.topic);
  }
}

/**
 * Generate the opening question for Stage 1 (INTRODUCTION)
 */
export function generateOpeningQuestion({ candidateName, position, experience, language, cvFacts }) {
  const isEn = language === 'en';
  const zeroExp = isZeroExperience(experience);
  const hasCv = Boolean(cvFacts && (cvFacts.experience?.length || cvFacts.projects?.length || cvFacts.technicalSkills?.length));

  if (isEn) {
    if (hasCv) {
      return `Hello ${candidateName}, welcome to AI Recruitment. I have reviewed your CV for the ${position} role. To get started, please introduce yourself and share what motivates you most about pursuing this position.`;
    }
    if (zeroExp) {
      return `Hello ${candidateName}, welcome. Let us begin your interview for the ${position} role. As an entry-level candidate, please introduce yourself, your core skills, and the project or learning experience you are most proud of.`;
    }
    return `Hello ${candidateName}, welcome. Let us begin your interview for the ${position} position. Please introduce your professional background and highlight the most impactful challenge you have tackled so far.`;
  }

  if (hasCv) {
    return `Halo ${candidateName}, selamat datang di AI Recruitment. Saya telah meninjau CV Anda untuk posisi ${position}. Sebagai pembuka, silakan perkenalkan diri Anda dan jelaskan motivasi utama Anda melamar posisi ini.`;
  }
  if (zeroExp) {
    return `Halo ${candidateName}, selamat datang. Mari kita mulai wawancara untuk posisi ${position}. Sebagai kandidat pemula, silakan perkenalkan diri Anda, latar belakang keahlian utama, serta proyek atau pencapaian yang paling Anda banggakan.`;
  }
  return `Halo ${candidateName}, selamat datang. Mari kita mulai wawancara untuk posisi ${position}. Silakan perkenalkan latar belakang profesional Anda serta tantangan paling berdampak yang pernah Anda selesaikan.`;
}
