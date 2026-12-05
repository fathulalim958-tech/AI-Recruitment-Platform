import { z } from 'zod';

export const INTERVIEW_STAGES = [
  'INTRODUCTION',
  'BACKGROUND_EXPERIENCE',
  'FUNDAMENTAL_KNOWLEDGE',
  'TECHNICAL_KNOWLEDGE',
  'PROBLEM_SOLVING',
  'BEHAVIORAL',
  'CLOSING',
];

export const DIFFICULTY_LEVELS = ['EASY', 'MEDIUM', 'HARD'];

export const DECISION_TYPES = [
  'INCREASE_DIFFICULTY',
  'FOLLOW_UP',
  'CLARIFY',
  'SIMPLIFY',
  'REDIRECT',
  'ADVANCE_STAGE',
  'COMPLETE_INTERVIEW',
];

export const DEFAULT_RUBRIC = {
  technical_accuracy: 30,
  conceptual_understanding: 25,
  answer_relevance: 20,
  problem_solving: 15,
  communication: 10,
};

export const rubricSchema = z
  .object({
    technical_accuracy: z.number().min(0).max(100),
    conceptual_understanding: z.number().min(0).max(100),
    answer_relevance: z.number().min(0).max(100),
    problem_solving: z.number().min(0).max(100),
    communication: z.number().min(0).max(100),
  })
  .refine(
    (r) =>
      r.technical_accuracy +
        r.conceptual_understanding +
        r.answer_relevance +
        r.problem_solving +
        r.communication ===
      100,
    { message: 'Rubric weights must sum to 100.' }
  );

export const startInterviewSchema = z.object({
  candidateName: z.string().trim().min(1).max(100),
  position: z.string().trim().min(2).max(120),
  experience: z.string().trim().min(1).max(1200),
  language: z.enum(['id', 'en']).default('id'),
  cvId: z.string().trim().max(80).optional().nullable(),
  maxQuestions: z.number().int().min(4).max(12).default(7),
  rubric: rubricSchema.optional(),
});

export const submitAnswerSchema = z.object({
  interviewId: z.string().trim().min(1),
  answer: z.string().max(6000).default(''),
  action: z.enum(['answer', 'skip', 'retry']).default('answer'),
  elapsedSeconds: z.number().int().min(0).max(14400).optional(),
});

export const finishInterviewSchema = z.object({
  interviewId: z.string().trim().min(1),
  elapsedSeconds: z.number().int().min(0).max(14400).optional(),
  earlyTermination: z.boolean().default(false),
});

export const analyzeCvSchema = z.object({
  cvId: z.string().trim().min(1),
  targetPosition: z.string().trim().min(2).max(120),
  language: z.enum(['id', 'en']).default('id'),
});

export const updateCvReviewSchema = z.object({
  extractedFacts: z.object({
    name: z.string().max(120).optional(),
    summary: z.string().max(1500).optional(),
    education: z.array(z.string().max(300)).max(20).optional(),
    experience: z.array(z.string().max(500)).max(25).optional(),
    technicalSkills: z.array(z.string().max(100)).max(60).optional(),
    softSkills: z.array(z.string().max(100)).max(40).optional(),
    projects: z.array(z.string().max(500)).max(20).optional(),
    certifications: z.array(z.string().max(300)).max(20).optional(),
  }),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  title: z.string().trim().max(120).optional(),
  email: z.string().trim().email().or(z.literal('')).optional(),
  bio: z.string().trim().max(800).optional(),
  targetPosition: z.string().trim().max(120).optional(),
  preferredLanguage: z.enum(['id', 'en']).optional(),
});

// === AI STRUCTURED OUTPUT SCHEMAS ===

export const englishMetricsSchema = z.object({
  grammar: z.number().min(0).max(100),
  vocabulary: z.number().min(0).max(100),
  fluency: z.number().min(0).max(100),
  comprehension: z.number().min(0).max(100),
  suggestions: z.array(z.string()).max(5).default([]),
});

export const answerEvaluationSchema = z.object({
  technical_accuracy: z.number().min(0).max(100),
  conceptual_understanding: z.number().min(0).max(100),
  answer_relevance: z.number().min(0).max(100),
  problem_solving: z.number().min(0).max(100),
  communication: z.number().min(0).max(100),
  answer_quality: z.enum(['STRONG', 'CORRECT_SHALLOW', 'PARTIAL', 'INCORRECT', 'IRRELEVANT', 'NO_ANSWER']),
  answer_summary: z.string().min(1),
  identified_strengths: z.array(z.string()).default([]),
  identified_gaps: z.array(z.string()).default([]),
  english_metrics: englishMetricsSchema.optional().nullable(),
});

export const decisionEngineSchema = z.object({
  decision: z.enum(DECISION_TYPES),
  difficulty: z.enum(DIFFICULTY_LEVELS),
  topic: z.string().min(1),
  reason: z.string().min(1),
  stage: z.enum(INTERVIEW_STAGES),
  interviewer_reaction: z.string().default(''),
  next_question: z.string().min(1),
});

export const finalReportSchema = z.object({
  overallSummary: z.string().min(1),
  verdict: z.string().min(1),
  strengths: z.array(z.string()).min(1),
  weaknesses: z.array(z.string()).min(1),
  recommendations: z.array(z.string()).min(1),
  strongestAnswers: z
    .array(
      z.object({
        question: z.string(),
        highlight: z.string(),
      })
    )
    .default([]),
  learningRoadmap: z
    .array(
      z.object({
        priority: z.enum(['HIGH', 'MEDIUM', 'LOW']),
        topic: z.string(),
        action: z.string(),
        timeframe: z.string(),
      })
    )
    .default([]),
  englishFeedback: z
    .object({
      grammar: z.number().min(0).max(100),
      vocabulary: z.number().min(0).max(100),
      fluency: z.number().min(0).max(100),
      comprehension: z.number().min(0).max(100),
      communicationSuggestions: z.array(z.string()).default([]),
    })
    .optional()
    .nullable(),
});

export const cvAnalysisSchema = z.object({
  extractedFacts: z.object({
    name: z.string().default(''),
    summary: z.string().default(''),
    education: z.array(z.string()).default([]),
    experience: z.array(z.string()).default([]),
    technicalSkills: z.array(z.string()).default([]),
    softSkills: z.array(z.string()).default([]),
    projects: z.array(z.string()).default([]),
    certifications: z.array(z.string()).default([]),
  }),
  aiInterpretation: z.object({
    matchScore: z.number().min(0).max(100),
    matchSummary: z.string().min(1),
    strengths: z.array(z.string()).default([]),
    improvementAreas: z.array(z.string()).default([]),
    missingInformation: z.array(z.string()).default([]),
    matchedSkills: z.array(z.string()).default([]),
    missingSkillsForRole: z.array(z.string()).default([]),
    tailoredQuestions: z.array(z.string()).min(1).max(10),
  }),
});
