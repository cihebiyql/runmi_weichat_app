const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const view = require('../operation-dashboard-view');

test('renderMetricCards renders cards with optional count meta and empty states', () => {
  const html = view.renderMetricCards({
    app_visit_uv: { label: 'Visits UV', value: 12, count: 18 },
    auth_profile_completed_uv: { label: 'Login UV', value: 5 }
  });
  const empty = view.renderMetricCards({});

  assert.ok(html.includes('Visits UV'));
  assert.ok(html.includes('12'));
  assert.ok(html.includes('dashboard-card__meta'));
  assert.ok(html.includes('18'));
  assert.ok(html.includes('Login UV'));
  assert.ok(empty.includes('dashboard-empty'));
});

test('renderTrendTable renders a header row and both uv and count columns', () => {
  const html = view.renderTrendTable(
    [
      { date: '2026-04-01', app_visit_uv: 3, app_visit_count: 4, auth_profile_completed_uv: 1 },
      { date: '2026-04-02', app_visit_uv: 5, app_visit_count: 8, auth_profile_completed_uv: 2 }
    ],
    [
      ['app_visit_uv', 'Visits UV'],
      ['app_visit_count', 'Visits Count'],
      ['auth_profile_completed_uv', 'Login UV']
    ]
  );

  assert.ok(html.includes('2026-04-01'));
  assert.ok(html.includes('2026-04-02'));
  assert.ok(html.includes('Visits UV'));
  assert.ok(html.includes('Visits Count'));
  assert.ok(html.includes('8'));
  assert.ok(html.includes('Login UV'));
});

test('index.html exposes the dashboard container and range controls', () => {
  const html = fs.readFileSync(
    path.join(__dirname, '../index.html'),
    'utf8'
  );

  assert.ok(html.includes('id="adminViewTabs"'));
  assert.ok(html.includes('data-view="moments"'));
  assert.ok(html.includes('data-view="conference"'));
  assert.ok(html.includes('id="momentsView"'));
  assert.ok(html.includes('id="conferenceView"'));
  assert.ok(html.includes('id="operationDashboardPanel"'));
  assert.ok(html.includes('id="operationDashboardPreset7d"'));
  assert.ok(html.includes('id="operationDashboardPreset30d"'));
  assert.ok(html.includes('id="operationDashboardStartDate"'));
  assert.ok(html.includes('id="operationDashboardEndDate"'));
  assert.ok(html.includes('id="operationDashboardGlobalCards"'));
  assert.ok(html.includes('id="operationDashboardConferenceTrend"'));
});

test('conference-admin wires uv and count trend columns together', () => {
  const source = fs.readFileSync(
    path.join(__dirname, '../conference-admin.js'),
    'utf8'
  );

  assert.ok(source.includes('app_visit_count'));
  assert.ok(source.includes('conference_entry_click_count'));
  assert.ok(source.includes('conference_trial_click_count'));
});
