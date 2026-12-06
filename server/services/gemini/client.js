import { GoogleGenAI } from '@google/genai';
import { isGeminiEnvConfigured, getConfiguredGeminiModel } from '../../config/runtimeMode.js';

let cachedClient = null;

export function getGeminiModel() {
  return getConfiguredGeminiModel(process.env);
}

export function isGeminiConfigured() {
  return isGeminiEnvConfigured(process.env);
}

export function getGeminiClient() {
  if (!isGeminiConfigured()) {
    return null;
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedClient;
}

/**
 * Invokes Google Gemini with strict JSON schema output, timeout control,
 * rate-limit handling, and JSON parsing validation.
 * Never silently falls back to mock feedback in Live Mode.
 */
export async function generateStructuredJson({
  prompt,
  systemInstruction,
  responseSchema,
  timeoutMs = 60000,
}) {
  const ai = getGeminiClient();
  if (!ai) {
    const err = new Error(
      'Live Gemini AI is not configured on the server. Set GEMINI_API_KEY (and optional GEMINI_MODEL) in server/.env, or click "Try Demo" to explore sample evaluations.'
    );
    err.statusCode = 503;
    err.code = 'GEMINI_NOT_CONFIGURED';
    throw err;
  }

  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const timeoutErr = new Error(
        'Gemini AI request timed out. Your submitted work was preserved—please retry.'
      );
      timeoutErr.statusCode = 504;
      timeoutErr.code = 'GEMINI_TIMEOUT';
      reject(timeoutErr);
    }, timeoutMs);
  });

  try {
    const response = await Promise.race([
      ai.models.generateContent({
        model: getGeminiModel(),
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema,
        },
      }),
      timeoutPromise,
    ]);

    const rawText = (response?.text ?? '').trim();
    if (!rawText) {
      const emptyErr = new Error('Gemini returned an empty structured response. Please retry.');
      emptyErr.statusCode = 502;
      emptyErr.code = 'GEMINI_EMPTY_RESPONSE';
      throw emptyErr;
    }

    try {
      return JSON.parse(rawText);
    } catch {
      // Defensive strip if model wrapped JSON in markdown fences
      const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
      try {
        return JSON.parse(cleaned);
      } catch {
        const parseErr = new Error('Gemini returned malformed JSON. Please retry your submission.');
        parseErr.statusCode = 502;
        parseErr.code = 'GEMINI_INVALID_JSON';
        throw parseErr;
      }
    }
  } catch (err) {
    if (err?.status === 429 || err?.statusCode === 429 || /rate limit|quota/i.test(err?.message || '')) {
      const rateErr = new Error('Gemini API rate limit reached. Please wait a moment and try again.');
      rateErr.statusCode = 429;
      rateErr.code = 'GEMINI_RATE_LIMITED';
      throw rateErr;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
