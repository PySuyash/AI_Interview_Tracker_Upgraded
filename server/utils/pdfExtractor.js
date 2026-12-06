import { extractText } from 'unpdf';
import { isPdfBuffer } from './security.js';

/**
 * Extracts text from an uploaded PDF buffer safely on the server.
 * Gracefully detects scanned/image-only PDFs with an OCR-unavailable status.
 */
export async function extractPdfResumeText(buffer) {
  if (!isPdfBuffer(buffer)) {
    throw new Error('Uploaded file does not have a valid PDF signature (%PDF-).');
  }

  let extracted = '';
  try {
    const uint8 = new Uint8Array(buffer);
    const result = await extractText(uint8, { mergePages: true });
    if (typeof result?.text === 'string') {
      extracted = result.text;
    } else if (Array.isArray(result?.text)) {
      extracted = result.text.join('\n');
    }
  } catch {
    // Fallback heuristic for simple ASCII-encoded PDFs
    const raw = buffer.toString('latin1');
    const matches = raw.match(/\(([^()]{3,200})\)/g) || [];
    extracted = matches
      .map((m) => m.slice(1, -1).replace(/\\\(/g, '(').replace(/\\\)/g, ')'))
      .join(' ');
  }

  const normalized = extracted.replace(/\s+/g, ' ').trim();
  if (normalized.length < 30) {
    return {
      status: 'ocr_unavailable',
      text: '',
      message:
        'This PDF appears to be scanned or image-based with minimal selectable text. OCR is currently unavailable—please upload a text-selectable PDF or paste your resume text below.',
    };
  }

  return {
    status: 'extracted',
    text: normalized.slice(0, 20000),
    message: 'PDF text extracted successfully.',
  };
}
