import { transcribeAudioBuffer } from '../services/ai/groqClient.js';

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
