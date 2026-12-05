import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const PLACEHOLDER_PATTERNS = [
  /^your_.*_here$/i,
  /^gsk_key_(pertama|kedua|ketiga|\d+)$/i,
  /^gsk_your_/i,
  /^placeholder/i,
];

export function isValidGroqApiKey(key) {
  if (typeof key !== 'string') return false;
  const trimmed = key.trim();
  if (trimmed.length < 10) return false;
  return !PLACEHOLDER_PATTERNS.some((pattern) => pattern.test(trimmed));
}

export function parseGroqApiKeys(rawMultiKeys = '', rawSingleKey = '') {
  const multiList = String(rawMultiKeys || '')
    .split(',')
    .map((k) => k.trim())
    .filter(isValidGroqApiKey);

  if (multiList.length > 0) {
    return [...new Set(multiList)];
  }

  const single = String(rawSingleKey || '').trim();
  if (isValidGroqApiKey(single)) {
    return [single];
  }

  return [];
}

const groqApiKeys = parseGroqApiKeys(process.env.GROQ_API_KEYS, process.env.GROQ_API_KEY);

const primaryModel = (process.env.GROQ_CHAT_MODEL || 'llama-3.3-70b-versatile').trim();
const fallbackList = (
  process.env.GROQ_FALLBACK_MODELS ||
  'openai/gpt-oss-120b,openai/gpt-oss-20b,llama-3.1-8b-instant'
)
  .split(',')
  .map((m) => m.trim())
  .filter(Boolean);

const rawEmailProvider = (process.env.EMAIL_PROVIDER || '').trim().toLowerCase();
const smtpHost = (process.env.SMTP_HOST || '').trim();
const resendApiKey = (process.env.RESEND_API_KEY || '').trim();
const brevoApiKey = (process.env.BREVO_API_KEY || '').trim();

function resolveEmailProvider() {
  if (['smtp', 'resend', 'brevo', 'log'].includes(rawEmailProvider)) {
    return rawEmailProvider;
  }
  if (resendApiKey) return 'resend';
  if (brevoApiKey) return 'brevo';
  if (smtpHost) return 'smtp';
  return 'log';
}

const resolvedEmailProvider = resolveEmailProvider();
const hasEmailCredentials =
  (resolvedEmailProvider === 'smtp' && Boolean(smtpHost)) ||
  (resolvedEmailProvider === 'resend' && Boolean(resendApiKey)) ||
  (resolvedEmailProvider === 'brevo' && Boolean(brevoApiKey));

export const env = {
  PORT: Number(process.env.PORT) || 3001,
  CLIENT_ORIGIN: process.env.CLIENT_ORIGIN || 'http://localhost:5174',
  DATABASE_URL: (process.env.DATABASE_URL || '').trim(),
  GROQ_API_KEYS: groqApiKeys,
  GROQ_API_KEY: groqApiKeys[0] || '',
  HAS_GROQ_KEY: groqApiKeys.length > 0,
  GROQ_KEY_COOLDOWN_MS: Number(process.env.GROQ_KEY_COOLDOWN_MS) || 60000,
  GROQ_CHAT_ENDPOINT: 'https://api.groq.com/openai/v1/chat/completions',
  GROQ_TRANSCRIPTION_ENDPOINT: 'https://api.groq.com/openai/v1/audio/transcriptions',
  GROQ_MODELS: [...new Set([primaryModel, ...fallbackList])],
  GROQ_TRANSCRIPTION_MODEL: (process.env.GROQ_TRANSCRIPTION_MODEL || 'whisper-large-v3-turbo').trim(),
  AI_REQUEST_TIMEOUT_MS: Number(process.env.AI_REQUEST_TIMEOUT_MS) || 25000,
  EMAIL_PROVIDER: hasEmailCredentials ? resolvedEmailProvider : 'log',
  HAS_EMAIL_CONFIG: hasEmailCredentials,
  EMAIL_FROM: (process.env.EMAIL_FROM || 'no-reply@ai-recruitment.local').trim(),
  EMAIL_FROM_NAME: (process.env.EMAIL_FROM_NAME || 'AI Recruitment Platform').trim(),
  SMTP_HOST: smtpHost,
  SMTP_SERVERNAME: (process.env.SMTP_SERVERNAME || "").trim(),
  SMTP_PORT: Number(process.env.SMTP_PORT) || 587,
  SMTP_SECURE: String(process.env.SMTP_SECURE || 'false').toLowerCase() === 'true',
  SMTP_USER: (process.env.SMTP_USER || '').trim(),
  SMTP_PASS: process.env.SMTP_PASS || '',
  RESEND_API_KEY: resendApiKey,
  BREVO_API_KEY: brevoApiKey,
};
