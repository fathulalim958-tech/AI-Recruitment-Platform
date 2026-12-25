import { z } from 'zod';
import { requestStructuredJSON } from './groqClient.js';

const ComparisonInsightsSchema = z.object({
  executive_summary: z.string().min(10),
  candidate_highlights: z
    .array(
      z.object({
        application_id: z.number(),
        candidate_name: z.string(),
        standout_aspect: z.string(),
        strengths: z.array(z.string()).min(1).max(4),
        improvements: z.array(z.string()).min(1).max(4),
      })
    )
    .min(2),
  key_differences: z
    .array(
      z.object({
        aspect: z.string(),
        summary: z.string(),
      })
    )
    .min(1)
    .max(6),
  evidence_references: z
    .array(
      z.object({
        application_id: z.number(),
        candidate_name: z.string(),
        turn_number: z.number(),
        aspect: z.string(),
        quote: z.string(),
        analysis: z.string(),
      })
    )
    .min(1)
    .max(8),
});

export async function generateComparativeInsights({
  jobTitle,
  department,
  rubricWeights,
  candidates,
}) {
  const systemPrompt = `Anda adalah asisten analis rekrutmen HRD senior untuk platform AI Recruitment.
Tugas Anda adalah menyusun analisis komparatif objektif terhadap 2 sampai 5 kandidat untuk posisi yang sama, STRICTLY berdasarkan data skor wawancara aktual dan kutipan jawaban wawancara yang diberikan.

ATURAN WAJIB:
1. DILARANG mengarang fakta, pengalaman, atau kutipan yang tidak ada pada data input.
2. DILARANG menyebutkan atau mencampurkan skor CV/ATS. Fokus 100% pada hasil wawancara dan transkrip Q&A.
3. Setiap evidence_references WAJIB menggunakan application_id, candidate_name, dan turn_number yang benar-benar ada di data input, dengan quote singkat (maksimal 220 karakter) yang diambil langsung dari jawaban kandidat.
4. Gunakan Bahasa Indonesia yang profesional, netral, ringkas, dan objektif.
5. Jangan memberikan keputusan mutlak "terima/tolak"; sajikan perbandingan bukti agar HRD dapat mengambil keputusan sendiri.
6. Kembalikan HANYA objek JSON valid sesuai skema berikut:
{
  "executive_summary": "Ringkasan perbandingan objektif 2-3 kalimat.",
  "candidate_highlights": [
    {
      "application_id": 123,
      "candidate_name": "Nama Kandidat",
      "standout_aspect": "Aspek kompetensi paling menonjol",
      "strengths": ["Kelebihan berbasis bukti wawancara 1", "Kelebihan 2"],
      "improvements": ["Area peningkatan berbasis bukti 1", "Area 2"]
    }
  ],
  "key_differences": [
    {
      "aspect": "Nama aspek kompetensi (mis. Keahlian Teknis)",
      "summary": "Perbandingan konkret antar kandidat pada aspek ini."
    }
  ],
  "evidence_references": [
    {
      "application_id": 123,
      "candidate_name": "Nama Kandidat",
      "turn_number": 1,
      "aspect": "Keahlian Teknis",
      "quote": "Kutipan singkat langsung dari jawaban kandidat",
      "analysis": "Mengapa kutipan ini menunjukkan keunggulan atau celah kompetensi."
    }
  ]
}`;

  const compactCandidates = candidates.map((c) => ({
    application_id: Number(c.application_id),
    candidate_name: c.candidate_name,
    overall_score: Number(c.overall_score || 0),
    scores: {
      technical_score: Number(c.technical_score || 0),
      conceptual_score: Number(c.conceptual_score || 0),
      relevance_score: Number(c.relevance_score || 0),
      problem_solving_score: Number(c.problem_solving_score || 0),
      communication_score: Number(c.communication_score || 0),
      integrity_score: Number(c.integrity_score ?? 100),
    },
    verdict: c.verdict || '',
    overall_summary: c.overall_summary || '',
    strengths: Array.isArray(c.strengths) ? c.strengths.slice(0, 4) : [],
    improvement_areas: Array.isArray(c.improvement_areas) ? c.improvement_areas.slice(0, 4) : [],
    qa_transcript: (c.questions_and_answers || []).slice(0, 7).map((qa) => ({
      turn_number: Number(qa.turn_number),
      question: String(qa.question_text || '').slice(0, 220),
      answer: String(qa.answer_text || '[Dilewati]').slice(0, 360),
      scores: {
        technical: Number(qa.technical_accuracy || 0),
        conceptual: Number(qa.conceptual_understanding || 0),
        relevance: Number(qa.answer_relevance || 0),
        problem_solving: Number(qa.problem_solving || 0),
        communication: Number(qa.communication || 0),
      },
      summary: String(qa.answer_summary || '').slice(0, 200),
    })),
  }));

  const userPrompt = JSON.stringify(
    {
      position: jobTitle,
      department: department || '',
      rubric_weights: rubricWeights || {},
      candidates: compactCandidates,
    },
    null,
    2
  );

  const result = await requestStructuredJSON({
    systemPrompt,
    userPrompt,
    schema: ComparisonInsightsSchema,
    temperature: 0.3,
    maxTokens: 2200,
    maxRetries: 2,
  });

  if (!result.ok) {
    return result;
  }

  return {
    ok: true,
    model: result.model,
    data: {
      ...result.data,
      generated_at: new Date().toISOString(),
      disclaimer:
        'Analisis AI ini hanya berfungsi sebagai alat bantu keputusan HRD berdasarkan data wawancara aktual, bukan pengambil keputusan otomatis.',
    },
  };
}
