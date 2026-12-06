import { ZodError } from 'zod';

export function errorHandler(err, req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Validation failed',
      details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
  }

  if (err?.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: 'File exceeds the 5 MB upload limit.' });
  }

  const statusCode = err?.statusCode || err?.status || 500;
  const safeMessage =
    statusCode >= 500 && !err?.expose
      ? err?.message && !err.message.includes('API_KEY')
        ? err.message
        : 'An unexpected server error occurred. Please try again.'
      : err?.message || 'Request failed.';

  if (statusCode >= 500) {
    console.error(`[API Error ${statusCode}] ${req.method} ${req.originalUrl}:`, err?.message || err);
  }

  return res.status(statusCode).json({ error: safeMessage });
}
