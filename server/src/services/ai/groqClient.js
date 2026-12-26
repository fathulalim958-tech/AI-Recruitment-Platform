import { env } from '../../config/env.js';
import { groqKeyPool } from './groqKeyPool.js';

function stripReasoningAndFences(rawText) {
  if (!rawText) return '';
  return String(rawText)
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/```json\s*/gi, '')
    .replace(/```\s*/g, '')
    .trim();
}

function extractJsonObject(text) {
  const cleaned = stripReasoningAndFences(text);
  try {
    return JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    }
    throw new Error('Response did not contain a valid JSON object.');
  }
}

async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Request structured JSON from Groq API and validate strictly with Zod.
 * Implements Round-Robin Multi-API Key Rotation with automatic failover,
 * limited schema retries, model fallback, and request timeout.
 */
export async function requestStructuredJSON({
  systemPrompt,
  userPrompt,
  schema,
  temperature = 0.4,
  maxTokens = 1800,
  maxRetries = 2,
  timeoutMs = env.AI_REQUEST_TIMEOUT_MS,
  keyPool = groqKeyPool,
}) {
  if (!keyPool.hasKeys()) {
    return {
      ok: false,
      reason: 'NO_API_KEY',
      error: 'GROQ_API_KEYS / GROQ_API_KEY is not configured on the server.',
    };
  }

  let lastError = 'Unknown AI error';

  for (const model of env.GROQ_MODELS) {
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const messages = [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content:
              attempt === 0
                ? userPrompt
                : `${userPrompt}\n\nIMPORTANT: Your previous output failed schema validation (${lastError}). Return ONLY a valid JSON object matching the exact requested keys and types.`,
          },
        ];

        const serializedBody = JSON.stringify({
          model,
          messages,
          temperature,
          max_tokens: maxTokens,
          response_format: { type: 'json_object' },
        });

        const rotResult = await keyPool.fetchWithRotation({
          context: `chat:${model}`,
          requestFn: (apiKey) =>
            fetchWithTimeout(
              env.GROQ_CHAT_ENDPOINT,
              {
                method: 'POST',
                headers: {
                  Authorization: `Bearer ${apiKey}`,
                  'Content-Type': 'application/json',
                },
                body: serializedBody,
              },
              timeoutMs
            ),
        });

        if (!rotResult.ok) {
          if (rotResult.reason === 'NO_API_KEY') {
            return { ok: false, reason: 'NO_API_KEY', error: rotResult.error };
          }

          const errMsg = rotResult.errMsg || 'Groq API error';
          lastError = `${model} (${rotResult.status}): ${errMsg}`;

          // Stop trying fallback models if every configured API key failed authentication
          if (rotResult.lastFailureReason === 'AUTH_ERROR') {
            return { ok: false, reason: 'AI_FAILED', error: lastError };
          }

          // Switch immediately to next fallback model if model is missing/decommissioned or all keys hit rate-limit on this model
          if (
            rotResult.status === 404 ||
            rotResult.status === 429 ||
            rotResult.status === 402 ||
            rotResult.status === 400 ||
            /does not exist|decommissioned|not found|rate limit|quota/i.test(errMsg)
          ) {
            break;
          }
          continue;
        }

        const data = await rotResult.response.json();
        const content = data?.choices?.[0]?.message?.content;
        if (!content) {
          lastError = 'Empty completion content from Groq.';
          continue;
        }

        const parsed = extractJsonObject(content);
        const validated = schema.safeParse(parsed);

        if (validated.success) {
          return { ok: true, data: validated.data, model };
        }

        lastError = validated.error.issues
          .map((i) => `${i.path.join('.')}: ${i.message}`)
          .join('; ');
      } catch (err) {
        lastError = err?.name === 'AbortError' ? 'AI request timed out.' : err?.message || String(err);
      }
    }
  }

  return { ok: false, reason: 'AI_FAILED', error: lastError };
}

/**
 * Transcribe audio buffer via Groq Whisper with Multi-API Key Rotation & Auto-Fallback.
 */
export async function transcribeAudioBuffer({
  buffer,
  filename = 'answer.webm',
  mimeType = 'audio/webm',
  language = 'id',
  keyPool = groqKeyPool,
}) {
  if (!keyPool.hasKeys()) {
    return {
      ok: false,
      reason: 'NO_API_KEY',
      error: 'GROQ_API_KEYS / GROQ_API_KEY is not configured on the server.',
    };
  }

  try {
    const normalizedLang = language === 'en' ? 'en' : 'id';

    const rotResult = await keyPool.fetchWithRotation({
      context: `whisper:${env.GROQ_TRANSCRIPTION_MODEL}`,
      requestFn: (apiKey) => {
        const formData = new FormData();
        const blob = new Blob([buffer], { type: mimeType });
        const promptHint =
          normalizedLang === 'en'
            ? 'Job interview in English. Common terms: software engineer, computer science, experience, project, frontend, backend, database, React, Node.js, Python, SQL, API.'
            : 'Wawancara kerja dalam Bahasa Indonesia. Istilah umum: mahasiswa, teknik informatika, pengalaman, proyek, frontend, backend, full stack, database, JavaScript, React, Node.js, Python, SQL, API.';
        formData.append('file', blob, filename);
        formData.append('model', env.GROQ_TRANSCRIPTION_MODEL);
        formData.append('language', normalizedLang);
        formData.append('temperature', '0');
        formData.append('prompt', promptHint);

        return fetchWithTimeout(
          env.GROQ_TRANSCRIPTION_ENDPOINT,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${apiKey}`,
            },
            body: formData,
          },
          env.AI_REQUEST_TIMEOUT_MS
        );
      },
    });

    if (!rotResult.ok) {
      if (rotResult.reason === 'NO_API_KEY') {
        return { ok: false, reason: 'NO_API_KEY', error: rotResult.error };
      }
      return {
        ok: false,
        reason: 'WHISPER_ERROR',
        error: rotResult.errMsg || `Whisper API error (${rotResult.status})`,
      };
    }

    const data = await rotResult.response.json();
    return { ok: true, text: (data?.text || '').trim() };
  } catch (err) {
    return {
      ok: false,
      reason: err?.name === 'AbortError' ? 'TIMEOUT' : 'NETWORK_ERROR',
      error: err?.message || 'Audio transcription failed.',
    };
  }
}
