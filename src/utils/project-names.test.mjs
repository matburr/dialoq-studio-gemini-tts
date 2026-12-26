import test from 'node:test';
import assert from 'node:assert/strict';
import { parseProjectName, slugify } from './project-names.mjs';

test('a plain name is a project with a default episode', () => {
  assert.deepEqual(parseProjectName('MyTest'), { projectTitle: 'MyTest', episodeTitle: 'Episode 1', versionId: null });
});

test('show / episode splits into project and episode', () => {
  assert.deepEqual(parseProjectName('MyTest / The First Step'), { projectTitle: 'MyTest', episodeTitle: 'The First Step', versionId: null });
});

test('a trailing vN becomes a zero-padded version id', () => {
  assert.equal(parseProjectName('Show / Pilot / v2').versionId, 'v002');
  assert.equal(parseProjectName('Show / Pilot / v2').episodeTitle, 'Pilot');
});

test('a two-part name ending in vN keeps vN as the episode', () => {
  assert.deepEqual(parseProjectName('Show / v2'), { projectTitle: 'Show', episodeTitle: 'v2', versionId: null });
});

test('slugify produces safe folder ids', () => {
  assert.equal(slugify('The First Step!', 'x'), 'the-first-step');
  assert.equal(slugify('Caf\u00e9 Noir', 'x'), 'cafe-noir');
  assert.match(slugify('\u65e5\u672c\u8a9e', 'project'), /^project-[a-z0-9]+$/);
  assert.match(slugify('A'.repeat(200), 'x'), /^[a-z0-9][a-z0-9-]{0,62}$/);
});
