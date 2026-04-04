const test = require('node:test');
const assert = require('node:assert/strict');

const {
  normalizeAdminViewHash,
  toAdminViewHash
} = require('../admin-view-routing');

test('normalizeAdminViewHash falls back to control and accepts all supported views', () => {
  assert.equal(normalizeAdminViewHash(''), 'control');
  assert.equal(normalizeAdminViewHash('#/control'), 'control');
  assert.equal(normalizeAdminViewHash('#/moments'), 'moments');
  assert.equal(normalizeAdminViewHash('#/conference'), 'conference');
  assert.equal(normalizeAdminViewHash('#/unknown'), 'control');
  assert.equal(normalizeAdminViewHash('#'), 'control');
});

test('toAdminViewHash always returns a supported route', () => {
  assert.equal(toAdminViewHash('control'), '#/control');
  assert.equal(toAdminViewHash('moments'), '#/moments');
  assert.equal(toAdminViewHash('conference'), '#/conference');
  assert.equal(toAdminViewHash('random'), '#/control');
});
