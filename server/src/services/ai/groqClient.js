import { env } from '../../config/env.js';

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
 * Implements limited retries, model fallback, and request timeout.
 */
export async function requestStructuredJSON({
  systemPrompt,
  userPrompt,
  schema,
  temperature = 0.4,
  maxTokens = 1800,
  maxRetries = 2,
}) {
  if (!env.HAS_GROQ_KEY) {
    return { ok: false, reason: 'NO_API_KEY', error: 'GROQ_API_KEY is not configured on the server.' };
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

        const body = {
          model,
          messages,
          temperature,
          max_tokens: maxTokens,
          response_format: { type: 'json_object' },
        };

        const response = await fetchWithTimeout(
          env.GROQ_CHAT_ENDPOINT,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${env.GROQ_API_KEY}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(body),
          },
          env.AI_REQUEST_TIMEOUT_MS
        );

        if (!response.ok) {
          const errPayload = await response.json().catch(() => ({}));
          const errMsg = errPayload?.error?.message || response.statusText;
          lastError = `${model} (${response.status}): ${errMsg}`;

          // Switch immediately to next fallback model if model is missing/decommissioned/rate-limited
          if (
            response.status === 404 ||
            response.status === 429 ||
            response.status === 400 ||
            /does not exist|decommissioned|not found|rate limit/i.test(errMsg)
          ) {
            break;
          }
          continue;
        }

        const data = await response.json();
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
 * Transcribe audio buffer via Groq Whisper.
 */
export async function transcribeAudioBuffer({ buffer, filename = 'answer.webm', mimeType = 'audio/webm', language = 'id' }) {
  if (!env.HAS_GROQ_KEY) {
    return { ok: false, reason: 'NO_API_KEY', error: 'GROQ_API_KEY is not configured on the server.' };
  }

  try {
    const formData = new FormData();
    const blob = new Blob([buffer], { type: mimeType });
    formData.append('file', blob, filename);
    formData.append('model', env.GROQ_TRANSCRIPTION_MODEL);
    formData.append('language', language === 'en' ? 'en' : 'id');

    const response = await fetchWithTimeout(
      env.GROQ_TRANSCRIPTION_ENDPOINT,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.GROQ_API_KEY}`,
        },
        body: formData,
      },
      env.AI_REQUEST_TIMEOUT_MS
    );

    if (!response.ok) {
      const errPayload = await response.json().catch(() => ({}));
      return {
        ok: false,
        reason: 'WHISPER_ERROR',
        error: errPayload?.error?.message || `Whisper API error (${response.status})`,
      };
    }

    const data = await response.json();
    return { ok: true, text: (data?.text || '').trim() };
  } catch (err) {
    return {
      ok: false,
      reason: err?.name === 'AbortError' ? 'TIMEOUT' : 'NETWORK_ERROR',
      error: err?.message || 'Audio transcription failed.',
    };
  }
}
