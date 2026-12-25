import { isCustomVoiceId } from '../../src/utils/customVoices';
import {
  base64ToUint8Array,
  ensureWavBytes,
  getRequestLimitError,
  isCrossOriginRequest,
  mapUpstreamError,
  mergeConsecutiveSameSpeakerTurns,
  REQUEST_MAX_BODY_BYTES,
  requestLocale,
  uint8ArrayToBase64,
} from './generate';
import type { PagesFunction, SanitizedTurn } from './generate';

/**
 * Render satu speaker dengan voice kustom tersimpan (voice_...). Mode
 * multi-speaker Google hanya mendukung voice bawaan, jadi dialog campuran
 * dirender per turn oleh client (Mode Konsisten) dan disambung di sana.
 * Catatan deploy: _worker.js di luar repo harus ikut menerima route ini.
 */

const TTS_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-tts:generateContent';

type SpeakerId = 'Speaker 1' | 'Speaker 2' | 'Speaker 3';

const MESSAGES = {
  id: {
    crossOrigin: 'Permintaan lintas-origin ditolak.',
    unsupportedMediaType: 'Content-Type harus application/json.',
    bodyTooLarge: 'Body permintaan terlalu besar. Pecah naskah menjadi bagian yang lebih kecil.',
    invalidJson: 'Format body JSON tidak valid.',
    missingApiKey:
      'Unauthorized: Gemini API key wajib diisi. Masukkan API key Anda di bilah atas terlebih dahulu.',
    noValidTurns: 'Tidak ada turn valid setelah validasi teks dan metadata speaker.',
    oneSpeaker: 'Voice kustom hanya bisa dirender satu speaker per request. Gunakan Mode Konsisten.',
    badVoice: 'ID voice kustom tidak valid.',
    noAudio: 'Model tidak mengembalikan data audio. Periksa format transcript atau coba ulang.',
  },
  en: {
    crossOrigin: 'Cross-origin requests are rejected.',
    unsupportedMediaType: 'Content-Type must be application/json.',
    bodyTooLarge: 'Request body is too large. Split the script into smaller parts.',
    invalidJson: 'The JSON body is not valid.',
    missingApiKey:
      'Unauthorized: a Gemini API key is required. Enter your API key in the top bar first.',
    noValidTurns: 'No valid turns remained after validating the text and speaker metadata.',
    oneSpeaker: 'Custom voices render one speaker per request. Use Consistent mode.',
    badVoice: 'The custom voice ID is not valid.',
    noAudio: 'The model returned no audio data. Check the transcript format or try again.',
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

function isSpeakerId(value: unknown): value is SpeakerId {
  return value === 'Speaker 1' || value === 'Speaker 2' || value === 'Speaker 3';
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
    const declared = Number(context.request.headers.get('content-length'));
    if (Number.isFinite(declared) && declared > REQUEST_MAX_BODY_BYTES) {
      return jsonResponse({ error: messages.bodyTooLarge }, 413);
    }
    const raw = await context.request.text();
    if (raw.length > REQUEST_MAX_BODY_BYTES) {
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

    const rawTurns: unknown[] = Array.isArray(body.turns) ? body.turns : [];
    const rawSpeakers: unknown[] = Array.isArray(body.speakers) ? body.speakers : [];

    const turns: SanitizedTurn[] = [];
    for (const entry of rawTurns) {
      if (!isRecord(entry) || typeof entry.text !== 'string' || !entry.text.trim()) continue;
      const meta = isRecord(entry.speechMetadata) ? entry.speechMetadata : null;
      if (!meta || !isSpeakerId(meta.speaker)) continue;
      const style = typeof meta.style === 'string' ? meta.style.trim() : '';
      turns.push({
        text: entry.text.trim(),
        speechMetadata: { speaker: meta.speaker, ...(style ? { style } : {}) },
      });
    }
    if (turns.length === 0) return jsonResponse({ error: messages.noValidTurns }, 400);

    const merged = mergeConsecutiveSameSpeakerTurns(turns);
    const used = Array.from(new Set(merged.map((turn) => turn.speechMetadata.speaker)));
    if (used.length !== 1) return jsonResponse({ error: messages.oneSpeaker }, 400);

    const limitError = getRequestLimitError(merged, locale);
    if (limitError) return jsonResponse({ error: limitError }, 400);

    let voiceId = '';
    for (const entry of rawSpeakers) {
      if (isRecord(entry) && entry.speaker === used[0] && typeof entry.voiceName === 'string') {
        voiceId = entry.voiceName.trim();
      }
    }
    if (!isCustomVoiceId(voiceId)) return jsonResponse({ error: messages.badVoice }, 400);

    const style = merged.find((turn) => turn.speechMetadata.style)?.speechMetadata.style;
    const text = merged.map((turn) => turn.text).join(' ');

    const response = await fetch(TTS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text, ...(style ? { speechMetadata: { style } } : {}) }],
          },
        ],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: { voiceConfig: { voice: voiceId } },
        },
      }),
    });
    const responseText = await response.text();
    if (!response.ok) throw new UpstreamHttpError(response.status, responseText.slice(0, 20000));

    let data: unknown;
    try {
      data = JSON.parse(responseText);
    } catch {
      return jsonResponse({ error: messages.noAudio }, 502);
    }
    const candidates = isRecord(data) && Array.isArray(data.candidates) ? data.candidates : [];
    const content = isRecord(candidates[0]) && isRecord(candidates[0].content) ? candidates[0].content : null;
    const parts: unknown[] = content && Array.isArray(content.parts) ? content.parts : [];
    let base64Raw = '';
    let mimeType: string | undefined;
    for (const part of parts) {
      if (!isRecord(part)) continue;
      const inline = isRecord(part.inlineData) ? part.inlineData : isRecord(part.inline_data) ? part.inline_data : null;
      if (inline && typeof inline.data === 'string' && inline.data) {
        base64Raw = inline.data;
        const mime = inline.mimeType ?? inline.mime_type;
        mimeType = typeof mime === 'string' ? mime : undefined;
        break;
      }
    }
    if (!base64Raw) return jsonResponse({ error: messages.noAudio }, 502);

    const { bytes, mimeType: outMime } = ensureWavBytes(base64ToUint8Array(base64Raw), mimeType);
    return jsonResponse({
      audioBase64: uint8ArrayToBase64(bytes),
      mimeType: outMime,
      turnCount: merged.length,
      byteLength: bytes.length,
    });
  } catch (error: unknown) {
    const { status, message, rateLimit } = mapUpstreamError(error, locale);
    return jsonResponse(
      { error: message, ...(status === 429 && rateLimit ? { rateLimit } : {}) },
      status,
      status === 429 && rateLimit?.retryAfterSeconds !== undefined
        ? { 'Retry-After': String(rateLimit.retryAfterSeconds) }
        : {}
    );
  }
};
