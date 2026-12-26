import test from 'node:test';
import assert from 'node:assert/strict';
import { normaliseCues } from './cues.mjs';

test('sorts cues by start time and fills defaults', () => {
  const cues = normaliseCues([{ startMs: 5000, endMs: 9000 }, { startMs: 0, endMs: 3000, label: 'Intro' }]);
  assert.equal(cues[0].label, 'Intro');
  assert.equal(cues[0].volumeDb, -18);
  assert.equal(cues[0].fadeInMs, 1000);
  assert.equal(cues[1].startMs, 5000);
});

test('clamps volume and fades', () => {
  const [cue] = normaliseCues([{ startMs: 0, endMs: 1000, volumeDb: 12, fadeInMs: 999999 }]);
  assert.equal(cue.volumeDb, 0);
  assert.equal(cue.fadeInMs, 60000);
});

test('rejects a cue that ends before it starts', () => {
  assert.throws(() => normaliseCues([{ startMs: 4000, endMs: 4000 }]), /end must be after/);
});

test('rejects a non-list', () => {
  assert.throws(() => normaliseCues({}), /must be a list/);
});
