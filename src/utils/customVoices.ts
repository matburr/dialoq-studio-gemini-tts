import type { Locale } from './i18n';

/**
 * Voice kustom Gemini (Voice Design): ID tersimpan berawalan `voice_`.
 * Dibuat dan didaftar lewat /api/voices memakai API key pengguna sendiri.
 */
export const CUSTOM_VOICE_ID_PATTERN = /^voice_[A-Za-z0-9_-]{1,120}$/;
export const CUSTOM_VOICE_NAME_MAX_CHARS = 80;
export const CUSTOM_VOICE_DESCRIPTION_MAX_CHARS = 1000;
export const CUSTOM_VOICES_STORAGE_KEY = 'dialoq_custom_voices_v1';

export interface CustomVoice {
  id: string;
  name: string;
}

export interface CreatedCustomVoice extends CustomVoice {
  audioBase64: string;
  mimeType: string;
}

export function isCustomVoiceId(value: unknown): value is string {
  return typeof value === 'string' && CUSTOM_VOICE_ID_PATTERN.test(value);
}

type VoiceStorage = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStorage(): VoiceStorage | undefined {
  return typeof window !== 'undefined' ? window.localStorage : undefined;
}

export function sanitizeCustomVoices(raw: unknown): CustomVoice[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const voices: CustomVoice[] = [];
  for (const entry of raw) {
    if (typeof entry !== 'object' || entry === null) continue;
    const item = entry as Record<string, unknown>;
    const id = item.id;
    if (!isCustomVoiceId(id) || seen.has(id)) continue;
    const name =
      typeof item.name === 'string'
        ? item.name.trim().slice(0, CUSTOM_VOICE_NAME_MAX_CHARS)
        : '';
    seen.add(id);
    voices.push({ id, name: name || id });
  }
  return voices;
}

export function mergeCustomVoices(
  existing: CustomVoice[],
  incoming: CustomVoice[]
): CustomVoice[] {
  const byId = new Map<string, CustomVoice>();
  for (const voice of existing) byId.set(voice.id, voice);
  for (const voice of incoming) byId.set(voice.id, voice);
  return Array.from(byId.values());
}

export function loadCustomVoices(
  storage: VoiceStorage | undefined = defaultStorage()
): CustomVoice[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(CUSTOM_VOICES_STORAGE_KEY);
    return raw ? sanitizeCustomVoices(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}

export function saveCustomVoices(
  voices: CustomVoice[],
  storage: VoiceStorage | undefined = defaultStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(
      CUSTOM_VOICES_STORAGE_KEY,
      JSON.stringify(sanitizeCustomVoices(voices))
    );
  } catch {
    // Ignore storage quota or privacy mode errors
  }
}

async function readJsonBody(response: Response): Promise<Record<string, unknown>> {
  try {
    const parsed: unknown = await response.json();
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch (error) {
    if ((error as { name?: string } | null)?.name === 'AbortError') throw error;
  }
  return {};
}

function requestHeaders(apiKey: string, locale: Locale): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'x-gemini-api-key': apiKey,
    'x-dialoq-locale': locale,
  };
}

function failure(data: Record<string, unknown>, status: number): Error {
  return new Error(
    typeof data.error === 'string' && data.error.trim()
      ? data.error
      : `Request failed (${status}).`
  );
}

export async function requestCreateCustomVoice(params: {
  name: string;
  description: string;
  apiKey: string;
  locale?: Locale;
  signal?: AbortSignal;
}): Promise<CreatedCustomVoice> {
  const { name, description, apiKey, locale = 'id', signal } = params;
  const response = await fetch('/api/voices', {
    method: 'POST',
    headers: requestHeaders(apiKey, locale),
    body: JSON.stringify({ name, description }),
    signal,
  });
  const data = await readJsonBody(response);
  if (
    !response.ok ||
    !isCustomVoiceId(data.id) ||
    typeof data.audioBase64 !== 'string'
  ) {
    throw failure(data, response.status);
  }
  return {
    id: data.id,
    name: typeof data.name === 'string' && data.name.trim() ? data.name : data.id,
    audioBase64: data.audioBase64,
    mimeType: typeof data.mimeType === 'string' ? data.mimeType : 'audio/wav',
  };
}

export async function requestListCustomVoices(params: {
  apiKey: string;
  locale?: Locale;
  signal?: AbortSignal;
}): Promise<CustomVoice[]> {
  const { apiKey, locale = 'id', signal } = params;
  const response = await fetch('/api/voices', {
    method: 'GET',
    headers: requestHeaders(apiKey, locale),
    signal,
  });
  const data = await readJsonBody(response);
  if (!response.ok) throw failure(data, response.status);
  return sanitizeCustomVoices(data.voices);
}
