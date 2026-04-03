const test = require('node:test');
const assert = require('node:assert/strict');

const {
  normalizeAdminViewHash,
  toAdminViewHash
} = require('../admin-view-routing');

test('normalizeAdminViewHash falls back to moments and accepts conference', () => {
  assert.equal(normalizeAdminViewHash(''), 'moments');
  assert.equal(normalizeAdminViewHash('#/moments'), 'moments');
  assert.equal(normalizeAdminViewHash('#/conference'), 'conference');
  assert.equal(normalizeAdminViewHash('#/unknown'), 'moments');
  assert.equal(normalizeAdminViewHash('#'), 'moments');
});

test('toAdminViewHash always returns a supported route', () => {
  assert.equal(toAdminViewHash('moments'), '#/moments');
  assert.equal(toAdminViewHash('conference'), '#/conference');
  assert.equal(toAdminViewHash('random'), '#/moments');
});
