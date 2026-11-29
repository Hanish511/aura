import test from 'node:test';
import assert from 'node:assert/strict';
import { selectBestSpeechAlternative } from './speechHelpers.ts';

test('selectBestSpeechAlternative picks higher-signal Tenglish/Telugu alternative within top 3', () => {
  const best = selectBestSpeechAlternative([
    { transcript: 'in the key for', confidence: 0.62 },
    { transcript: 'intiki 4 ki dsa study', confidence: 0.55 },
    { transcript: 'in tiki', confidence: 0.4 },
  ]);
  assert.equal(best, 'intiki 4 ki dsa study');
});

test('selectBestSpeechAlternative preserves Telugu Unicode script alternative over vague filler', () => {
  const best = selectBestSpeechAlternative([
    { transcript: 'hello', confidence: 0.6 },
    { transcript: 'రేపు 9కి DSA assignment', confidence: 0.52 },
  ]);
  assert.equal(best, 'రేపు 9కి DSA assignment');
});

test('selectBestSpeechAlternative returns empty string when all alternatives are blank', () => {
  assert.equal(selectBestSpeechAlternative([{ transcript: '   ', confidence: 0.1 }]), '');
});
