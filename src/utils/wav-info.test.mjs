import test from 'node:test';
import assert from 'node:assert/strict';
import { parseWav } from './wav-info.mjs';

function wav(seconds, sampleRate = 24000) {
  const data = Buffer.alloc(sampleRate * 2 * seconds);
  const header = Buffer.alloc(44);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

test('measures duration of a 24 kHz mono 16-bit WAV', () => {
  const info = parseWav(wav(3));
  assert.equal(info.durationMs, 3000);
  assert.equal(info.sampleRate, 24000);
  assert.equal(info.channels, 1);
  assert.equal(info.bitsPerSample, 16);
});

test('rejects non-WAV input', () => {
  assert.throws(() => parseWav(Buffer.from('not a wav file'.repeat(10))), /valid WAV/);
});

test('rejects a WAV without a data chunk', () => {
  assert.throws(() => parseWav(wav(1).subarray(0, 36).fill(0, 36)), /missing audio data|valid WAV/);
});
