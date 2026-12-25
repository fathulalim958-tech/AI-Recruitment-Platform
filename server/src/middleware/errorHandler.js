import { ZodError } from 'zod';

export function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request payload.',
        details: err.issues.map((i) => ({
          path: i.path.join('.'),
          message: i.message,
        })),
      },
    });
  }

  if (err?.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({
      success: false,
      error: {
        code: 'FILE_TOO_LARGE',
        message: 'Uploaded file exceeds the maximum allowed size.',
      },
    });
  }

  if (err?.code === '22P02') {
    return res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_ID',
        message: 'Format ID atau parameter tidak valid.',
      },
    });
  }

  const status = err?.statusCode || err?.status || 500;
  const code = err?.code || 'INTERNAL_SERVER_ERROR';
  const message =
    status >= 500
      ? 'An unexpected server error occurred. Please try again.'
      : err?.message || 'Request failed.';

  if (status >= 500) {
    console.error(`[ServerError] ${code}:`, err?.message || err);
  }

  return res.status(status).json({
    success: false,
    error: { code, message },
  });
}
