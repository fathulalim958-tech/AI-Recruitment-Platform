import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { transcribeAudioBuffer } from '../services/ai/groqClient.js';

const DEFAULT_ID_VOICE = process.env.EDGE_TTS_VOICE_ID || 'id-ID-ArdiNeural';
const DEFAULT_EN_VOICE = process.env.EDGE_TTS_VOICE_EN || 'en-US-AndrewNeural';

export async function synthesizeSpeech(req, res, next) {
  try {
    const rawText = String(req.body?.text || '').trim();
    if (!rawText) {
      return res.status(400).json({
        success: false,
        error: { code: 'EMPTY_TEXT', message: 'Teks untuk suara tidak boleh kosong.' },
      });
    }

    const text = rawText.slice(0, 1500);
    const language = req.body?.language === 'en' ? 'en' : 'id';
    const voice = language === 'en' ? DEFAULT_EN_VOICE : DEFAULT_ID_VOICE;

    const synthesizeOnce = async () => {
      const tts = new MsEdgeTTS();
      try {
        await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
        const { audioStream } = tts.toStream(text);
        const chunks = [];

        await new Promise((resolve, reject) => {
          let settled = false;
          const timer = setTimeout(() => {
            if (chunks.length > 4) finish();
            else finish(new Error('Edge TTS timeout'));
          }, 3500);
          const finish = (err) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            if (err) reject(err);
            else resolve();
          };
          audioStream.on('data', (chunk) => chunks.push(chunk));
          audioStream.on('end', () => finish());
          audioStream.on('close', () => {
            if (chunks.length > 0) finish();
          });
          audioStream.on('error', (err) => {
            if (chunks.length > 4) finish();
            else finish(err);
          });
        });

        return Buffer.concat(chunks);
      } finally {
        try {
          tts.close();
        } catch {
          // Ignore close errors
        }
      }
    };

    let audioBuffer = null;
    let lastErr = null;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        audioBuffer = await synthesizeOnce();
        if (audioBuffer && audioBuffer.length > 0) break;
      } catch (err) {
        lastErr = err;
      }
    }

    if (!audioBuffer || !audioBuffer.length) {
      return res.status(502).json({
        success: false,
        error: {
          code: 'TTS_EMPTY',
          message: lastErr?.message || 'Audio suara kosong dari Edge TTS.',
        },
      });
    }

    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Length', audioBuffer.length);
    return res.end(audioBuffer);
  } catch (err) {
    return res.status(502).json({
      success: false,
      error: { code: 'TTS_FAILED', message: err?.message || 'Gagal menghasilkan suara TTS.' },
    });
  }
}

export async function transcribeAudio(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: { code: 'NO_AUDIO_FILE', message: 'Audio file is required for transcription.' },
      });
    }

    const language = req.body?.language === 'en' ? 'en' : 'id';
    const result = await transcribeAudioBuffer({
      buffer: req.file.buffer,
      filename: req.file.originalname || 'answer.webm',
      mimeType: req.file.mimetype || 'audio/webm',
      language,
    });

    if (!result.ok) {
      const status = result.reason === 'NO_API_KEY' ? 503 : 502;
      return res.status(status).json({
        success: false,
        error: {
          code: result.reason,
          message:
            result.reason === 'NO_API_KEY'
              ? 'Server Groq API key (GROQ_API_KEYS / GROQ_API_KEY) is not configured. Please use text input or configure server/.env.'
              : result.error,
        },
      });
    }

    return res.json({
      success: true,
      data: { text: result.text, language },
    });
  } catch (err) {
    next(err);
  }
}
