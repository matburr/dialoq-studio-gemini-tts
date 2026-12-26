import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFilterGraph } from './render-graph.mjs';

const cue = (over = {}) => ({ startMs: 2000, endMs: 12000, volumeDb: -20, fadeInMs: 1000, fadeOutMs: 2000, ...over });

test('no cues passes the dialogue through', () => {
  const graph = buildFilterGraph([]);
  assert.match(graph, /^\[0:a\].*\[out\]$/);
  assert.doesNotMatch(graph, /sidechaincompress/);
});

test('one cue is delayed, faded, attenuated and ducked under the dialogue', () => {
  const graph = buildFilterGraph([cue()]);
  assert.match(graph, /\[1:a\]/);
  assert.match(graph, /volume=-20dB/);
  assert.match(graph, /afade=t=in:st=0:d=1\.000/);
  assert.match(graph, /afade=t=out:st=8\.000:d=2\.000/);
  assert.match(graph, /adelay=2000:all=1/);
  assert.match(graph, /sidechaincompress/);
  assert.match(graph, /\[out\]$/);
});

test('fades are clamped to half the cue length', () => {
  const graph = buildFilterGraph([cue({ endMs: 4000, fadeInMs: 60000, fadeOutMs: 60000 })]);
  assert.match(graph, /afade=t=in:st=0:d=1\.000/);
  assert.match(graph, /afade=t=out:st=1\.000:d=1\.000/);
});

test('several cues are mixed before ducking', () => {
  const graph = buildFilterGraph([cue(), cue({ startMs: 20000, endMs: 30000 })]);
  assert.match(graph, /\[m0\]\[m1\]amix=inputs=2/);
  assert.match(graph, /\[2:a\]/);
});
