const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  normalizeHomeModeValue,
  buildHomeModeUpdatePayload
} = require('../conference-admin');

test('conference admin normalizes homepage mode values before save', () => {
  assert.equal(normalizeHomeModeValue('midyear'), 'midyear');
  assert.equal(normalizeHomeModeValue('timeline'), 'timeline');
  assert.equal(normalizeHomeModeValue('member'), 'timeline');

  assert.deepEqual(buildHomeModeUpdatePayload('midyear'), {
    homeTab: 'midyear'
  });
});

test('admin index exposes the control home and conference homepage mode selector', () => {
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');

  assert.ok(html.includes('id="controlView"'));
  assert.ok(html.includes('data-view="control"'));
  assert.ok(html.includes('id="controlHomeMode"'));
  assert.ok(html.includes('id="controlSaveHomeModeBtn"'));
  assert.ok(html.includes('id="controlSummaryMetrics"'));
  assert.ok(html.includes('id="controlConferenceMetrics"'));
  assert.ok(html.includes('id="controlGoMoments"'));
  assert.ok(html.includes('id="controlGoConference"'));
  assert.ok(html.includes('id="conferenceHomeMode"'));
  assert.ok(html.includes('value="timeline"'));
  assert.ok(html.includes('value="midyear"'));
  assert.ok(html.includes('id="conferenceHomeModeHelp"'));
  assert.ok(html.includes('control-edition'));
  assert.ok(html.includes('control-edition__masthead'));
  assert.ok(html.includes('control-toc-card'));
  assert.ok(html.includes('control-mode-card'));
  assert.ok(html.includes('control-status-card'));
  assert.ok(html.includes('control-summary-column'));
  assert.ok(html.includes('刘润年中大课后台控制台'));
  assert.ok(html.includes('总控首页'));
  assert.ok(html.includes('首页切换说明'));
});

test('admin index uses the warm magazine layout hooks across all admin views', () => {
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');

  assert.ok(html.includes('class="control-hero"'));
  assert.ok(html.includes('class="ops-shell"'));
  assert.ok(html.includes('control-panel-card'));
  assert.ok(html.includes('class="section-shell section-shell--moments moments-edition"'));
  assert.ok(html.includes('class="section-shell section-shell--conference conference-edition"'));
  assert.ok(html.includes('control-edition__hero-grid'));
  assert.ok(html.includes('control-edition__body-grid'));
  assert.ok(html.includes('control-toc-list'));
  assert.ok(html.includes('control-overview-stat'));
  assert.ok(html.includes('moments-edition__hero'));
  assert.ok(html.includes('moments-edition__workspace'));
  assert.ok(html.includes('conference-edition__hero'));
  assert.ok(html.includes('conference-edition__workspace'));
  assert.ok(html.includes('朋友圈编辑台'));
  assert.ok(html.includes('刘润年中大课运营台'));
});

test('conference home config renders entry cards with badges and toggle rails', () => {
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');

  assert.ok(html.includes('conference-entry-card conference-entry-card--admission'));
  assert.ok(html.includes('conference-entry-card conference-entry-card--guide'));
  assert.ok(html.includes('conference-entry-card conference-entry-card--welfare'));
  assert.ok(html.includes('conference-entry-card__status'));
  assert.ok(html.includes('entry-toggle'));
  assert.ok(html.includes('entry-toggle__track'));
  assert.ok(html.includes('entry-toggle__label--on'));
  assert.ok(html.includes('entry-toggle__label--off'));
});
