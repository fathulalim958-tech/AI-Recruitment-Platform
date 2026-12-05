import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const rawApiKey = (process.env.GROQ_API_KEY || '').trim();
const isPlaceholder =
  !rawApiKey ||
  rawApiKey === 'your_groq_api_key_here' ||
  rawApiKey.length < 10;

const primaryModel = (process.env.GROQ_CHAT_MODEL || 'llama-3.3-70b-versatile').trim();
const fallbackList = (
  process.env.GROQ_FALLBACK_MODELS ||
  'openai/gpt-oss-120b,openai/gpt-oss-20b,llama-3.1-8b-instant'
)
  .split(',')
  .map((m) => m.trim())
  .filter(Boolean);

export const env = {
  PORT: Number(process.env.PORT) || 3001,
  CLIENT_ORIGIN: process.env.CLIENT_ORIGIN || 'http://localhost:5174',
  DATABASE_URL: (process.env.DATABASE_URL || '').trim(),
  GROQ_API_KEY: isPlaceholder ? '' : rawApiKey,
  HAS_GROQ_KEY: !isPlaceholder,
  GROQ_CHAT_ENDPOINT: 'https://api.groq.com/openai/v1/chat/completions',
  GROQ_TRANSCRIPTION_ENDPOINT: 'https://api.groq.com/openai/v1/audio/transcriptions',
  GROQ_MODELS: [...new Set([primaryModel, ...fallbackList])],
  GROQ_TRANSCRIPTION_MODEL: (process.env.GROQ_TRANSCRIPTION_MODEL || 'whisper-large-v3-turbo').trim(),
  AI_REQUEST_TIMEOUT_MS: Number(process.env.AI_REQUEST_TIMEOUT_MS) || 25000,
};
