import { isCustomVoiceId } from '../../src/utils/customVoices';
import { isCrossOriginRequest, mapUpstreamError, requestLocale } from './generate';
import type { PagesFunction } from './generate';

/**
 * Voice Design (Gemini Voices API) lewat key BYOK pengguna. Key hanya lewat
 * header, tidak disimpan, tidak di-log. Catatan deploy: _worker.js di luar
 * repo harus ikut menerima route ini.
 */

const GOOGLE_VOICES_URL = 'https://generativelanguage.googleapis.com/v1beta/voices';
const VOICE_MODEL = 'gemini-3.8-flash-tts';
const MAX_BODY_CHARS = 16 * 1024;
const MAX_LIST_PAGES = 5;
const NAME_MAX = 80;
const DESCRIPTION_MAX = 1000;

const MESSAGES = {
  id: {
    crossOrigin: 'Permintaan lintas-origin ditolak.',
    unsupportedMediaType: 'Content-Type harus application/json.',
    bodyTooLarge: 'Body permintaan terlalu besar.',
    invalidJson: 'Format body JSON tidak valid.',
    missingApiKey:
      'Unauthorized: Gemini API key wajib diisi. Masukkan API key Anda di bilah atas terlebih dahulu.',
    invalidName: 'Nama voice wajib diisi (maksimal 80 karakter).',
    invalidDescription: 'Deskripsi voice wajib diisi (maksimal 1.000 karakter).',
    noVoiceId: 'Google tidak mengembalikan ID voice. Coba lagi.',
  },
  en: {
    crossOrigin: 'Cross-origin requests are rejected.',
    unsupportedMediaType: 'Content-Type must be application/json.',
    bodyTooLarge: 'Request body is too large.',
    invalidJson: 'The JSON body is not valid.',
    missingApiKey:
      'Unauthorized: a Gemini API key is required. Enter your API key in the top bar first.',
    invalidName: 'A voice name is required (80 characters at most).',
    invalidDescription: 'A voice description is required (1,000 characters at most).',
    noVoiceId: 'Google did not return a voice ID. Please try again.',
  },
} as const;

class UpstreamHttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function jsonResponse(data: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...extra },
  });
}

function errorResponse(error: unknown, locale: 'id' | 'en'): Response {
  const { status, message, rateLimit } = mapUpstreamError(error, locale);
  return jsonResponse(
    { error: message, ...(status === 429 && rateLimit ? { rateLimit } : {}) },
    status,
    status === 429 && rateLimit?.retryAfterSeconds !== undefined
      ? { 'Retry-After': String(rateLimit.retryAfterSeconds) }
      : {}
  );
}

async function callGoogle(url: string, apiKey: string, init: RequestInit = {}): Promise<Record<string, unknown>> {
  const response = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
  });
  const text = await response.text();
  if (!response.ok) throw new UpstreamHttpError(response.status, text.slice(0, 20000));
  try {
    const parsed: unknown = JSON.parse(text);
    if (isRecord(parsed)) return parsed;
  } catch {
    // jatuh ke error di bawah
  }
  throw new UpstreamHttpError(502, 'Invalid upstream response');
}

function pickString(record: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' && value) return value;
  }
  return '';
}

export const onRequestPost: PagesFunction = async (context) => {
  const locale = requestLocale(context.request);
  const messages = MESSAGES[locale];
  try {
    if (isCrossOriginRequest(context.request)) {
      return jsonResponse({ error: messages.crossOrigin }, 403);
    }
    const contentType = (context.request.headers.get('content-type') ?? '').toLowerCase();
    if (!contentType.includes('application/json')) {
      return jsonResponse({ error: messages.unsupportedMediaType }, 415);
    }
    const raw = await context.request.text();
    if (raw.length > MAX_BODY_CHARS) {
      return jsonResponse({ error: messages.bodyTooLarge }, 413);
    }
    let body: Record<string, unknown>;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!isRecord(parsed)) return jsonResponse({ error: messages.invalidJson }, 400);
      body = parsed;
    } catch {
      return jsonResponse({ error: messages.invalidJson }, 400);
    }
    const apiKey = context.request.headers.get('x-gemini-api-key')?.trim();
    if (!apiKey) return jsonResponse({ error: messages.missingApiKey }, 401);

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    if (!name || name.length > NAME_MAX) {
      return jsonResponse({ error: messages.invalidName }, 400);
    }
    if (!description || description.length > DESCRIPTION_MAX) {
      return jsonResponse({ error: messages.invalidDescription }, 400);
    }

    const created = await callGoogle(GOOGLE_VOICES_URL, apiKey, {
      method: 'POST',
      body: JSON.stringify({
        store: true,
        voice: {
          model: VOICE_MODEL,
          type: 'prompted',
          display_name: name,
          prompted: { input: description },
        },
      }),
    });

    const id = created.id;
    if (!isCustomVoiceId(id)) return jsonResponse({ error: messages.noVoiceId }, 502);
    const sampleRaw = created.sample_audio ?? created.sampleAudio;
    const sample = isRecord(sampleRaw) ? sampleRaw : {};
    return jsonResponse({
      id,
      name: pickString(created, 'display_name', 'displayName') || name,
      audioBase64: pickString(sample, 'data'),
      mimeType: pickString(sample, 'mime_type', 'mimeType') || 'audio/wav',
    });
  } catch (error: unknown) {
    return errorResponse(error, locale);
  }
};

export const onRequestGet: PagesFunction = async (context) => {
  const locale = requestLocale(context.request);
  const messages = MESSAGES[locale];
  try {
    if (isCrossOriginRequest(context.request)) {
      return jsonResponse({ error: messages.crossOrigin }, 403);
    }
    const apiKey = context.request.headers.get('x-gemini-api-key')?.trim();
    if (!apiKey) return jsonResponse({ error: messages.missingApiKey }, 401);

    const voices: Array<{ id: string; name: string }> = [];
    let pageToken = '';
    for (let page = 0; page < MAX_LIST_PAGES; page++) {
      const query = new URLSearchParams({ type: 'prompted' });
      if (pageToken) query.set('pageToken', pageToken);
      const result = await callGoogle(`${GOOGLE_VOICES_URL}?${query.toString()}`, apiKey);
      if (Array.isArray(result.voices)) {
        for (const entry of result.voices) {
          if (!isRecord(entry) || !isCustomVoiceId(entry.id)) continue;
          voices.push({
            id: entry.id,
            name: pickString(entry, 'display_name', 'displayName') || entry.id,
          });
        }
      }
      pageToken = pickString(result, 'next_page_token', 'nextPageToken');
      if (!pageToken) break;
    }
    return jsonResponse({ voices });
  } catch (error: unknown) {
    return errorResponse(error, locale);
  }
};
