import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CUSTOM_VOICES_STORAGE_KEY,
  isCustomVoiceId,
  loadCustomVoices,
  mergeCustomVoices,
  sanitizeCustomVoices,
  saveCustomVoices,
} from './customVoices';

function fakeStorage(initial?: string) {
  const data = new Map<string, string>();
  if (initial !== undefined) data.set(CUSTOM_VOICES_STORAGE_KEY, initial);
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

test('isCustomVoiceId accepts voice_ IDs and rejects everything else', () => {
  assert.equal(isCustomVoiceId('voice_abc123DEF'), true);
  assert.equal(isCustomVoiceId('Puck'), false);
  assert.equal(isCustomVoiceId('voice_'), false);
  assert.equal(isCustomVoiceId('voice_a b'), false);
  assert.equal(isCustomVoiceId('xvoice_abc'), false);
  assert.equal(isCustomVoiceId(42), false);
});

test('sanitizeCustomVoices drops bad entries and duplicates', () => {
  const result = sanitizeCustomVoices([
    { id: 'voice_one', name: '  Gunter  ' },
    { id: 'voice_one', name: 'Dup' },
    { id: 'Puck', name: 'Nope' },
    { id: 'voice_two' },
    null,
  ]);
  assert.deepEqual(result, [
    { id: 'voice_one', name: 'Gunter' },
    { id: 'voice_two', name: 'voice_two' },
  ]);
  assert.deepEqual(sanitizeCustomVoices('nope'), []);
});

test('mergeCustomVoices lets incoming names win', () => {
  const merged = mergeCustomVoices(
    [{ id: 'voice_a', name: 'Old' }],
    [{ id: 'voice_a', name: 'New' }, { id: 'voice_b', name: 'B' }]
  );
  assert.deepEqual(merged, [
    { id: 'voice_a', name: 'New' },
    { id: 'voice_b', name: 'B' },
  ]);
});

test('save and load round-trip; corrupt storage yields an empty list', () => {
  const storage = fakeStorage();
  saveCustomVoices([{ id: 'voice_a', name: 'Gunter' }], storage);
  assert.deepEqual(loadCustomVoices(storage), [{ id: 'voice_a', name: 'Gunter' }]);
  assert.deepEqual(loadCustomVoices(fakeStorage('{not json')), []);
});
