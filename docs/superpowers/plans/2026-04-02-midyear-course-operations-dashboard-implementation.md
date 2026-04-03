# Midyear Course Operations Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an operations-only PRD dashboard to the existing CloudBase admin console, backed by a new `analytics` cloud function, so operations can inspect cumulative totals and day-by-day trends for the mini program and the midyear-course funnel without changing the timeline homepage experience.

**Architecture:** Keep the existing admin site and `admin` cloud function in place. Add a dedicated `analytics` cloud function for raw event ingestion plus daily UV rollups, query the dashboard through a new `admin` action that merges event metrics with existing business fact tables, and render the dashboard inside the current conference admin area with a small browser-side view helper.

**Tech Stack:** CloudBase cloud functions (`wx-server-sdk`), native WeChat Mini Program pages/utilities, existing static `admin-web` console, Node.js built-in test runner (`node --test`), `node --check`.

---

## File Map

- Create: `cloudfunctions/analytics/index.js`
  - Accept front-end analytics events, persist raw rows, and maintain day-level UV counters.
- Create: `cloudfunctions/analytics/package.json`
  - Cloud function metadata and test script for the new analytics function.
- Create: `cloudfunctions/analytics/test/analytics.test.js`
  - Unit tests for event normalization, raw event writes, and daily UV deduplication.
- Create: `cloudfunctions/admin/lib/operation-dashboard.js`
  - Pure helpers for date-range normalization, metric definitions, UV deduplication, zero-filled trends, and dashboard response assembly.
- Create: `cloudfunctions/admin/test/operation-dashboard.test.js`
  - Tests for range parsing, mixed-source metric aggregation, and the new `getOperationDashboardData` action.
- Modify: `cloudfunctions/admin/index.js`
  - Wire the new dashboard helper into the existing admin cloud function and add the new action.
- Create: `miniprogram/utils/analytics.js`
  - Front-end safe analytics helper that swallows failures and standardizes event names, scopes, and welfare CTA mapping.
- Create: `miniprogram/tests/analytics-helper.test.cjs`
  - Tests for helper payload shape and failure swallowing.
- Create: `miniprogram/tests/app-analytics.test.cjs`
  - Tests that `App.onShow` emits the global visit event.
- Create: `miniprogram/tests/analytics-page-triggers.test.cjs`
  - Tests that the existing auth, timeline, hub, admission, guide, and welfare pages emit the expected events.
- Modify: `miniprogram/app.js`
  - Emit `app_visit` on foreground entry without affecting existing startup logic.
- Modify: `miniprogram/pages/auth/auth.js`
  - Emit `auth_profile_completed` after a successful profile save.
- Modify: `miniprogram/pages/timeline/timeline.js`
  - Emit `conference_entry_click` from the existing midyear entry handler.
- Modify: `miniprogram/pages/midyear-hub/midyear-hub.js`
  - Emit hub page show and hub entry click events.
- Modify: `miniprogram/pages/admission/admission.js`
  - Emit admission page view analytics.
- Modify: `miniprogram/pages/guide/guide.js`
  - Emit guide page view analytics.
- Modify: `miniprogram/pages/welfare/welfare.js`
  - Emit welfare page view analytics and map CTA taps to trial / wecom / material / xiaoe events.
- Create: `admin-web/operation-dashboard-view.js`
  - Small UMD-style render helper for cards, trend tables, and notes, shared by browser code and Node tests.
- Create: `admin-web/test/operation-dashboard-view.test.cjs`
  - Tests for dashboard HTML rendering and static admin markup wiring.
- Modify: `admin-web/index.html`
  - Add the dashboard shell, range controls, render targets, and script include.
- Modify: `admin-web/conference-admin.js`
  - Fetch dashboard data through `adminCall`, manage range state, and render dashboard sections.
- Modify: `admin-web/styles.css`
  - Add dashboard layout, cards, trend table, note, and empty-state styling.
- Create: `docs/superpowers/checklists/2026-04-02-midyear-operations-dashboard-smoke.md`
  - Persistent rollout checklist with exact automated and manual verification steps.

### Task 1: Build the `analytics` Cloud Function

**Files:**
- Create: `cloudfunctions/analytics/index.js`
- Create: `cloudfunctions/analytics/package.json`
- Test: `cloudfunctions/analytics/test/analytics.test.js`

- [ ] **Step 1: Write the failing analytics cloud function tests**

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const path = require('node:path');

function createFakeAnalyticsDb() {
  const collections = new Map();
  let nextId = 1;

  const ensureCollection = (name) => {
    if (!collections.has(name)) {
      collections.set(name, []);
    }
    return collections.get(name);
  };

  const clone = (value) => JSON.parse(JSON.stringify(value));

  const matchesQuery = (doc, query) => Object.keys(query || {}).every((key) => {
    const expected = query[key];
    return doc[key] === expected;
  });

  return {
    db: {
      async createCollection(name) {
        ensureCollection(name);
        return {};
      },
      collection(name) {
        ensureCollection(name);
        return {
          where(query) {
            return {
              limit() {
                return this;
              },
              async get() {
                return {
                  data: ensureCollection(name).filter((doc) => matchesQuery(doc, query)).map(clone)
                };
              }
            };
          },
          async add({ data }) {
            const doc = { _id: `doc-${nextId++}`, ...clone(data) };
            ensureCollection(name).push(doc);
            return { _id: doc._id };
          },
          doc(id) {
            return {
              async get() {
                const doc = ensureCollection(name).find((item) => item._id === id);
                if (!doc) {
                  throw new Error('document not found');
                }
                return { data: clone(doc) };
              },
              async set({ data }) {
                const docs = ensureCollection(name);
                const index = docs.findIndex((item) => item._id === id);
                const nextDoc = { _id: id, ...clone(data) };
                if (index >= 0) {
                  docs[index] = nextDoc;
                } else {
                  docs.push(nextDoc);
                }
                return { _id: id };
              }
            };
          }
        };
      },
      serverDate() {
        return new Date('2026-04-02T00:00:00.000Z');
      }
    },
    getCollection(name) {
      return ensureCollection(name);
    }
  };
}

function loadAnalyticsMain(fakeDb, context = { OPENID: 'openid-1' }) {
  const indexPath = path.resolve(__dirname, '../index.js');
  const originalLoad = Module._load;
  delete require.cache[indexPath];

  Module._load = function patchedLoad(request, parent, isMain) {
    if (request === 'wx-server-sdk') {
      return {
        init() {},
        database() {
          return fakeDb;
        },
        getWXContext() {
          return context;
        }
      };
    }
    return originalLoad.call(this, request, parent, isMain);
  };

  try {
    const analytics = require(indexPath);
    return {
      main: analytics.main,
      restore() {
        Module._load = originalLoad;
        delete require.cache[indexPath];
      }
    };
  } catch (error) {
    Module._load = originalLoad;
    throw error;
  }
}

test('track writes a raw event row and the first daily UV count', async () => {
  const fixture = createFakeAnalyticsDb();
  const analytics = loadAnalyticsMain(fixture.db);

  try {
    const result = await analytics.main({
      action: 'track',
      eventKey: 'app_visit',
      scope: 'global',
      pageKey: 'app',
      source: 'app_show'
    });

    assert.equal(result.code, 0);
    assert.equal(fixture.getCollection('operation_analytics_events').length, 1);
    assert.equal(fixture.getCollection('operation_analytics_daily').length, 1);
    assert.equal(
      fixture.getCollection('operation_analytics_daily')[0].metrics.app_visit_uv,
      1
    );
  } finally {
    analytics.restore();
  }
});

test('track keeps duplicate raw rows but daily UV remains deduped for the same openid and day', async () => {
  const fixture = createFakeAnalyticsDb();
  const analytics = loadAnalyticsMain(fixture.db);

  try {
    await analytics.main({
      action: 'track',
      eventKey: 'conference_trial_click',
      scope: 'conference',
      pageKey: 'welfare',
      source: 'click',
      ext: { welfareKey: 'trial-entry' }
    });
    await analytics.main({
      action: 'track',
      eventKey: 'conference_trial_click',
      scope: 'conference',
      pageKey: 'welfare',
      source: 'click',
      ext: { welfareKey: 'trial-entry' }
    });

    assert.equal(fixture.getCollection('operation_analytics_events').length, 2);
    assert.equal(
      fixture.getCollection('operation_analytics_daily')[0].metrics.conference_trial_click_uv,
      1
    );
  } finally {
    analytics.restore();
  }
});

test('track rejects unsupported event keys', async () => {
  const fixture = createFakeAnalyticsDb();
  const analytics = loadAnalyticsMain(fixture.db);

  try {
    const result = await analytics.main({
      action: 'track',
      eventKey: 'bad_event_key',
      scope: 'global',
      pageKey: 'app',
      source: 'click'
    });

    assert.equal(result.code, 400);
    assert.equal(fixture.getCollection('operation_analytics_events').length, 0);
  } finally {
    analytics.restore();
  }
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test cloudfunctions/analytics/test/analytics.test.js`

Expected: FAIL with `Cannot find module '../index.js'` because the new cloud function does not exist yet.

- [ ] **Step 3: Write the minimal analytics cloud function**

`cloudfunctions/analytics/package.json`

```json
{
  "name": "analytics",
  "version": "1.0.0",
  "main": "index.js",
  "scripts": {
    "test": "node --test ./test/*.test.js"
  },
  "dependencies": {
    "wx-server-sdk": "latest"
  }
}
```

`cloudfunctions/analytics/index.js`

```js
const cloud = require('wx-server-sdk');

const ENV_ID = 'cloud1-2g03b7kc5ac8bbb8';
const RAW_EVENT_COLLECTION = 'operation_analytics_events';
const DAILY_COLLECTION = 'operation_analytics_daily';

const DAILY_METRIC_BY_EVENT = {
  app_visit: 'app_visit_uv',
  auth_profile_completed: 'auth_profile_completed_uv',
  conference_entry_click: 'conference_entry_click_uv',
  conference_admission_page_show: 'conference_admission_page_uv',
  conference_guide_page_show: 'conference_guide_page_uv',
  conference_welfare_page_show: 'conference_welfare_page_uv',
  conference_trial_click: 'conference_trial_click_uv',
  conference_xiaoe_jump: 'conference_xiaoe_jump_uv',
  conference_wecom_click: 'conference_wecom_click_uv',
  conference_material_access: 'conference_material_access_uv'
};

const ALLOWED_EVENT_KEYS = new Set([
  ...Object.keys(DAILY_METRIC_BY_EVENT),
  'conference_midyear_hub_page_show',
  'conference_hub_entry_click'
]);

cloud.init({ env: ENV_ID });

const db = cloud.database({ env: ENV_ID });

function trim(value) {
  return String(value || '').trim();
}

function toDateKey(input = new Date()) {
  const date = input instanceof Date ? input : new Date(input);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

async function ensureCollection(name) {
  if (!db.createCollection) return;
  try {
    await db.createCollection(name);
  } catch (error) {
    // ignore if the collection already exists
  }
}

async function hasDailyVisitor({ eventKey, scope, openid, eventDate }) {
  if (!openid) return false;
  const result = await db.collection(RAW_EVENT_COLLECTION)
    .where({ eventKey, scope, openid, eventDate })
    .limit(1)
    .get()
    .catch(() => ({ data: [] }));
  return Array.isArray(result.data) && result.data.length > 0;
}

async function updateDailyMetric({ eventKey, scope, eventDate, shouldIncrement }) {
  const metricKey = DAILY_METRIC_BY_EVENT[eventKey];
  if (!metricKey) return;

  const docId = `${eventDate}:${scope}`;
  let current = null;

  try {
    const result = await db.collection(DAILY_COLLECTION).doc(docId).get();
    current = result && result.data ? result.data : null;
  } catch (error) {
    current = null;
  }

  const currentMetrics = current && current.metrics ? current.metrics : {};
  const nextMetrics = {
    ...currentMetrics,
    [metricKey]: shouldIncrement
      ? (Number(currentMetrics[metricKey]) || 0) + 1
      : (Number(currentMetrics[metricKey]) || 0)
  };

  await db.collection(DAILY_COLLECTION).doc(docId).set({
    data: {
      date: eventDate,
      scope,
      metrics: nextMetrics,
      updatedAt: db.serverDate()
    }
  });
}

function normalizePayload(event = {}, openid) {
  const eventKey = trim(event.eventKey);
  const scope = trim(event.scope) || (eventKey.startsWith('conference_') ? 'conference' : 'global');
  const pageKey = trim(event.pageKey);
  const source = trim(event.source) || 'unknown';
  const eventAt = event.eventAt ? new Date(event.eventAt) : new Date();
  const ext = event.ext && typeof event.ext === 'object' ? event.ext : {};

  return {
    eventKey,
    scope,
    pageKey,
    source,
    openid: trim(event.openid) || trim(openid),
    ext,
    eventAt,
    eventDate: toDateKey(eventAt)
  };
}

exports.main = async (event = {}) => {
  try {
    if (trim(event.action) !== 'track') {
      return { code: 400, message: 'unknown action' };
    }

    const { OPENID = '' } = cloud.getWXContext();
    const payload = normalizePayload(event, OPENID);

    if (!payload.openid) {
      return { code: 0, message: 'skipped', data: { reason: 'missing openid' } };
    }
    if (!ALLOWED_EVENT_KEYS.has(payload.eventKey)) {
      return { code: 400, message: 'unsupported eventKey' };
    }
    if (!payload.pageKey) {
      return { code: 400, message: 'pageKey required' };
    }

    await ensureCollection(RAW_EVENT_COLLECTION);
    await ensureCollection(DAILY_COLLECTION);

    const alreadyCounted = await hasDailyVisitor(payload);

    await db.collection(RAW_EVENT_COLLECTION).add({
      data: {
        eventKey: payload.eventKey,
        scope: payload.scope,
        pageKey: payload.pageKey,
        openid: payload.openid,
        source: payload.source,
        ext: payload.ext,
        eventAt: payload.eventAt,
        eventDate: payload.eventDate,
        createdAt: db.serverDate()
      }
    });

    await updateDailyMetric({
      eventKey: payload.eventKey,
      scope: payload.scope,
      eventDate: payload.eventDate,
      shouldIncrement: !alreadyCounted
    });

    return {
      code: 0,
      message: 'ok',
      data: {
        eventKey: payload.eventKey,
        scope: payload.scope,
        eventDate: payload.eventDate
      }
    };
  } catch (error) {
    return {
      code: 500,
      message: error && error.message ? error.message : 'unknown error'
    };
  }
};
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm --prefix cloudfunctions/analytics test`

Expected: PASS for all three subtests in `cloudfunctions/analytics/test/analytics.test.js`.

- [ ] **Step 5: Commit**

```bash
git add cloudfunctions/analytics/index.js cloudfunctions/analytics/package.json cloudfunctions/analytics/test/analytics.test.js
git commit -m "feat: add analytics event logging cloud function"
```

### Task 2: Add the Dashboard Aggregation Action to `admin`

**Files:**
- Create: `cloudfunctions/admin/lib/operation-dashboard.js`
- Modify: `cloudfunctions/admin/index.js`
- Test: `cloudfunctions/admin/test/operation-dashboard.test.js`

- [ ] **Step 1: Write the failing admin dashboard aggregation tests**

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const path = require('node:path');

const {
  buildDashboardRange,
  buildOperationDashboardData
} = require('../lib/operation-dashboard');

function createRangeCommand(op, value) {
  return {
    [op]: value,
    and(other) {
      return {
        $and: [this, other]
      };
    }
  };
}

function createFakeAdminDb({ pageSize = 2 } = {}) {
  const collections = new Map();

  const ensureCollection = (name) => {
    if (!collections.has(name)) {
      collections.set(name, []);
    }
    return collections.get(name);
  };

  const clone = (value) => JSON.parse(JSON.stringify(value));

  const matchValue = (actual, expected) => {
    if (expected && typeof expected === 'object' && Array.isArray(expected.$and)) {
      return expected.$and.every((item) => matchValue(actual, item));
    }
    if (expected && typeof expected === 'object' && Object.prototype.hasOwnProperty.call(expected, '$gte')) {
      return actual >= expected.$gte;
    }
    if (expected && typeof expected === 'object' && Object.prototype.hasOwnProperty.call(expected, '$lte')) {
      return actual <= expected.$lte;
    }
    return actual === expected;
  };

  const matchesQuery = (doc, query) => Object.keys(query || {}).every((key) => {
    return matchValue(doc[key], query[key]);
  });

  return {
    db: {
      command: {
        gte(value) {
          return createRangeCommand('$gte', value);
        },
        lte(value) {
          return createRangeCommand('$lte', value);
        },
        gt(value) {
          return createRangeCommand('$gt', value);
        }
      },
      async createCollection(name) {
        ensureCollection(name);
        return {};
      },
      collection(name) {
        ensureCollection(name);
        return {
          where(query) {
            const state = {
              skip: 0,
              limit: pageSize,
              sortField: '',
              sortOrder: 'asc'
            };
            return {
              limit(value) {
                state.limit = Number(value);
                return this;
              },
              skip(value) {
                state.skip = Number(value);
                return this;
              },
              orderBy(field, order) {
                state.sortField = field;
                state.sortOrder = order || 'asc';
                return this;
              },
              async get() {
                const docs = ensureCollection(name)
                  .filter((doc) => matchesQuery(doc, query))
                  .sort((left, right) => {
                    if (!state.sortField) return 0;
                    if (left[state.sortField] === right[state.sortField]) return 0;
                    const direction = state.sortOrder === 'desc' ? -1 : 1;
                    return left[state.sortField] > right[state.sortField] ? direction : -direction;
                  });
                return {
                  data: docs.slice(state.skip, state.skip + Math.min(state.limit, pageSize)).map(clone)
                };
              }
            };
          },
          doc(id) {
            return {
              async get() {
                const doc = ensureCollection(name).find((item) => item._id === id);
                if (!doc) {
                  throw new Error('document not found');
                }
                return { data: clone(doc) };
              }
            };
          }
        };
      },
      serverDate() {
        return new Date('2026-04-02T00:00:00.000Z');
      }
    },
    seed(name, docs) {
      collections.set(name, docs.map((doc, index) => ({
        _id: doc._id || `${name}-${index + 1}`,
        ...clone(doc)
      })));
    }
  };
}

function loadAdminMain(fakeDb) {
  const indexPath = path.resolve(__dirname, '../index.js');
  const originalLoad = Module._load;
  delete require.cache[indexPath];

  Module._load = function patchedLoad(request, parent, isMain) {
    if (request === 'wx-server-sdk') {
      return {
        init() {},
        database() {
          return fakeDb;
        }
      };
    }
    return originalLoad.call(this, request, parent, isMain);
  };

  try {
    const admin = require(indexPath);
    return {
      main: admin.main,
      restore() {
        Module._load = originalLoad;
        delete require.cache[indexPath];
      }
    };
  } catch (error) {
    Module._load = originalLoad;
    throw error;
  }
}

test('buildDashboardRange returns inclusive 7-day and custom ranges', () => {
  const sevenDay = buildDashboardRange({ rangeType: '7d' }, new Date('2026-04-02T08:00:00+08:00'));
  const custom = buildDashboardRange(
    { rangeType: 'custom', startDate: '2026-03-20', endDate: '2026-03-25' },
    new Date('2026-04-02T08:00:00+08:00')
  );

  assert.deepEqual(sevenDay, {
    rangeType: '7d',
    startDate: '2026-03-27',
    endDate: '2026-04-02',
    dateKeys: [
      '2026-03-27',
      '2026-03-28',
      '2026-03-29',
      '2026-03-30',
      '2026-03-31',
      '2026-04-01',
      '2026-04-02'
    ]
  });
  assert.equal(custom.startDate, '2026-03-20');
  assert.equal(custom.endDate, '2026-03-25');
});

test('buildOperationDashboardData merges event metrics and business facts into summary cards and zero-filled trends', () => {
  const range = buildDashboardRange(
    { rangeType: 'custom', startDate: '2026-04-01', endDate: '2026-04-02' },
    new Date('2026-04-02T08:00:00+08:00')
  );

  const dashboard = buildOperationDashboardData({
    range,
    dailyRows: [
      {
        date: '2026-04-01',
        scope: 'global',
        metrics: { app_visit_uv: 3, auth_profile_completed_uv: 1 },
        updatedAt: new Date('2026-04-01T12:00:00.000Z')
      },
      {
        date: '2026-04-02',
        scope: 'conference',
        metrics: {
          conference_entry_click_uv: 4,
          conference_admission_page_uv: 2,
          conference_trial_click_uv: 1
        },
        updatedAt: new Date('2026-04-02T12:00:00.000Z')
      }
    ],
    eventRows: [
      { eventDate: '2026-04-01', eventKey: 'app_visit', scope: 'global', openid: 'o-1' },
      { eventDate: '2026-04-01', eventKey: 'app_visit', scope: 'global', openid: 'o-2' },
      { eventDate: '2026-04-02', eventKey: 'app_visit', scope: 'global', openid: 'o-2' },
      { eventDate: '2026-04-02', eventKey: 'auth_profile_completed', scope: 'global', openid: 'o-1' },
      { eventDate: '2026-04-02', eventKey: 'conference_entry_click', scope: 'conference', openid: 'o-1' }
    ],
    identityRows: [
      { createdAt: new Date('2026-04-01T08:00:00.000Z'), phone: '13800138000', ticketCount: 2, matchSource: 'ticket,whitelist' },
      { createdAt: new Date('2026-04-02T08:00:00.000Z'), phone: '13800138001', ticketCount: 1, matchSource: 'ticket' }
    ],
    claimRows: [
      { claimedAt: new Date('2026-04-02T09:00:00.000Z'), openid: 'o-1', claimStatus: 'claimed' }
    ]
  });

  assert.equal(dashboard.global.summary.app_visit_uv.value, 2);
  assert.equal(dashboard.global.summary.auth_profile_completed_uv.value, 1);
  assert.equal(dashboard.conference.summary.conference_matched_user_uv.value, 2);
  assert.equal(dashboard.conference.summary.conference_multi_ticket_user_uv.value, 1);
  assert.equal(dashboard.conference.summary.conference_whitelist_user_uv.value, 1);
  assert.equal(dashboard.conference.summary.conference_claim_success_uv.value, 1);
  assert.equal(dashboard.conference.funnel.conference_entry_click_uv.value, 1);
  assert.equal(dashboard.conference.trend.length, 2);
  assert.equal(dashboard.conference.trend[0].conference_trial_click_uv, 0);
});

test('getOperationDashboardData returns the merged dashboard payload from the admin cloud function', async () => {
  const fixture = createFakeAdminDb({ pageSize: 2 });
  fixture.seed('admin_sessions', [
    { _id: 'session-1', token: 'admin-token', username: 'admin', expiresAt: Date.now() + 60_000 }
  ]);
  fixture.seed('operation_analytics_events', [
    { _id: 'e1', eventDate: '2026-04-01', eventKey: 'app_visit', scope: 'global', openid: 'o-1' },
    { _id: 'e2', eventDate: '2026-04-02', eventKey: 'conference_entry_click', scope: 'conference', openid: 'o-1' }
  ]);
  fixture.seed('operation_analytics_daily', [
    {
      _id: '2026-04-01:global',
      date: '2026-04-01',
      scope: 'global',
      metrics: { app_visit_uv: 1 },
      updatedAt: new Date('2026-04-01T12:00:00.000Z')
    },
    {
      _id: '2026-04-02:conference',
      date: '2026-04-02',
      scope: 'conference',
      metrics: { conference_entry_click_uv: 1 },
      updatedAt: new Date('2026-04-02T12:00:00.000Z')
    }
  ]);
  fixture.seed('conference_identity_logs', [
    { _id: 'i1', createdAt: new Date('2026-04-02T08:00:00.000Z'), phone: '13800138000', ticketCount: 1, matchSource: 'ticket' }
  ]);
  fixture.seed('conference_welfare_claims', [
    { _id: 'c1', claimedAt: new Date('2026-04-02T09:00:00.000Z'), openid: 'o-1', claimStatus: 'claimed' }
  ]);

  const admin = loadAdminMain(fixture.db);

  try {
    const result = await admin.main({
      action: 'getOperationDashboardData',
      adminToken: 'admin-token',
      payload: {
        rangeType: '7d'
      }
    });

    assert.equal(result.code, 0);
    assert.equal(result.data.global.summary.app_visit_uv.value, 1);
    assert.equal(result.data.conference.summary.conference_matched_user_uv.value, 1);
    assert.equal(result.data.conference.summary.conference_claim_success_uv.value, 1);
    assert.equal(result.data.conference.funnel.conference_entry_click_uv.value, 1);
  } finally {
    admin.restore();
  }
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test cloudfunctions/admin/test/operation-dashboard.test.js`

Expected: FAIL because `cloudfunctions/admin/lib/operation-dashboard.js` does not exist and `admin.main()` does not support `getOperationDashboardData` yet.

- [ ] **Step 3: Write the minimal aggregation helper and admin action**

`cloudfunctions/admin/lib/operation-dashboard.js`

```js
const SHANGHAI_OFFSET_MS = 8 * 60 * 60 * 1000;

const GLOBAL_CARD_DEFS = [
  ['app_visit_uv', '小程序访问人数', 'event'],
  ['auth_profile_completed_uv', '登录人数', 'event']
];

const CONFERENCE_CARD_DEFS = [
  ['conference_matched_user_uv', '匹配票务人数', 'business'],
  ['conference_multi_ticket_user_uv', '多票用户人数', 'business'],
  ['conference_whitelist_user_uv', '白名单用户人数', 'business'],
  ['conference_trial_click_uv', '试用领取点击人数', 'event'],
  ['conference_xiaoe_jump_uv', '小鹅通跳转人数', 'event'],
  ['conference_claim_success_uv', '领取成功人数', 'business'],
  ['conference_wecom_click_uv', '企微点击人数', 'event'],
  ['conference_material_access_uv', '资料访问人数', 'event']
];

const FUNNEL_CARD_DEFS = [
  ['conference_entry_click_uv', '年中大课入口点击人数', 'event'],
  ['conference_admission_page_uv', '我的入场访问人数', 'event'],
  ['conference_guide_page_uv', '大会指南访问人数', 'event'],
  ['conference_welfare_page_uv', '进化岛福利访问人数', 'event']
];

function toShanghaiDateKey(input) {
  if (!input) return '';
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input)) {
    return input;
  }
  if (typeof input === 'object' && typeof input.toDate === 'function') {
    return toShanghaiDateKey(input.toDate());
  }
  if (typeof input === 'object' && typeof input.$date === 'number') {
    return toShanghaiDateKey(new Date(input.$date));
  }
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return '';
  const utcMs = date.getTime() + (date.getTimezoneOffset() * 60 * 1000);
  const shanghai = new Date(utcMs + SHANGHAI_OFFSET_MS);
  const year = shanghai.getUTCFullYear();
  const month = String(shanghai.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shanghai.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function shiftDateKey(dateKey, days) {
  const date = new Date(`${dateKey}T00:00:00+08:00`);
  date.setUTCDate(date.getUTCDate() + days);
  return toShanghaiDateKey(date);
}

function buildDateKeys(startDate, endDate) {
  const dates = [];
  let cursor = startDate;
  while (cursor <= endDate) {
    dates.push(cursor);
    cursor = shiftDateKey(cursor, 1);
  }
  return dates;
}

function buildDashboardRange(payload = {}, now = new Date()) {
  const rangeType = String(payload.rangeType || '7d').trim() || '7d';
  const today = toShanghaiDateKey(now);

  if (rangeType === 'custom') {
    const startDate = String(payload.startDate || '').trim();
    const endDate = String(payload.endDate || '').trim();
    if (!startDate || !endDate || startDate > endDate) {
      const error = new Error('invalid custom range');
      error.code = 400;
      throw error;
    }
    return {
      rangeType,
      startDate,
      endDate,
      dateKeys: buildDateKeys(startDate, endDate)
    };
  }

  const days = rangeType === '30d' ? 30 : 7;
  const startDate = shiftDateKey(today, -(days - 1));

  return {
    rangeType: rangeType === '30d' ? '30d' : '7d',
    startDate,
    endDate: today,
    dateKeys: buildDateKeys(startDate, today)
  };
}

function createEmptyTrend(range) {
  return range.dateKeys.map((date) => ({ date }));
}

function distinctCount(rows, identityField, predicate) {
  const seen = new Set();
  rows.forEach((row) => {
    if (!predicate(row)) return;
    const identity = String(row && row[identityField] || '').trim();
    if (!identity) return;
    seen.add(identity);
  });
  return seen.size;
}

function mergeTrendMetrics(baseRows, dailyRows, scope, metricKeys) {
  const index = new Map(baseRows.map((row) => [row.date, { ...row }]));

  dailyRows
    .filter((row) => row && row.scope === scope)
    .forEach((row) => {
      const target = index.get(row.date);
      const metrics = row && row.metrics ? row.metrics : {};
      if (!target) return;
      metricKeys.forEach((metricKey) => {
        target[metricKey] = Number(metrics[metricKey]) || 0;
      });
    });

  return Array.from(index.values());
}

function mergeBusinessTrend(baseRows, rows, dateField, specs) {
  const nextRows = baseRows.map((row) => ({ ...row }));

  nextRows.forEach((trendRow) => {
    specs.forEach(([metricKey, identityField, predicate]) => {
      trendRow[metricKey] = distinctCount(rows, identityField, (row) => {
        return toShanghaiDateKey(row && row[dateField]) === trendRow.date && predicate(row);
      });
    });
  });

  return nextRows;
}

function buildCardMap(definitions, values) {
  return definitions.reduce((accumulator, [metricKey, label, source]) => {
    accumulator[metricKey] = {
      key: metricKey,
      label,
      source,
      value: Number(values[metricKey]) || 0
    };
    return accumulator;
  }, {});
}

function latestTimestamp(rows, fields = ['updatedAt', 'createdAt', 'claimedAt', 'eventAt']) {
  let latest = '';

  rows.forEach((row) => {
    fields.forEach((field) => {
      const dateKey = toShanghaiDateKey(row && row[field]);
      if (dateKey && dateKey > latest) {
        latest = dateKey;
      }
    });
  });

  return latest;
}

function buildOperationDashboardData({ range, eventRows = [], dailyRows = [], identityRows = [], claimRows = [] }) {
  const globalSummaryValues = {
    app_visit_uv: distinctCount(eventRows, 'openid', (row) => row.eventKey === 'app_visit' && row.scope === 'global'),
    auth_profile_completed_uv: distinctCount(eventRows, 'openid', (row) => row.eventKey === 'auth_profile_completed' && row.scope === 'global')
  };

  const conferenceSummaryValues = {
    conference_matched_user_uv: distinctCount(identityRows, 'phone', (row) => Number(row && row.ticketCount) > 0),
    conference_multi_ticket_user_uv: distinctCount(identityRows, 'phone', (row) => Number(row && row.ticketCount) > 1),
    conference_whitelist_user_uv: distinctCount(identityRows, 'phone', (row) => /whitelist/i.test(String(row && row.matchSource || ''))),
    conference_trial_click_uv: distinctCount(eventRows, 'openid', (row) => row.eventKey === 'conference_trial_click' && row.scope === 'conference'),
    conference_xiaoe_jump_uv: distinctCount(eventRows, 'openid', (row) => row.eventKey === 'conference_xiaoe_jump' && row.scope === 'conference'),
    conference_claim_success_uv: distinctCount(claimRows, 'openid', (row) => String(row && row.claimStatus || '') === 'claimed'),
    conference_wecom_click_uv: distinctCount(eventRows, 'openid', (row) => row.eventKey === 'conference_wecom_click' && row.scope === 'conference'),
    conference_material_access_uv: distinctCount(eventRows, 'openid', (row) => row.eventKey === 'conference_material_access' && row.scope === 'conference')
  };

  const funnelValues = {
    conference_entry_click_uv: distinctCount(eventRows, 'openid', (row) => row.eventKey === 'conference_entry_click' && row.scope === 'conference'),
    conference_admission_page_uv: distinctCount(eventRows, 'openid', (row) => row.eventKey === 'conference_admission_page_show' && row.scope === 'conference'),
    conference_guide_page_uv: distinctCount(eventRows, 'openid', (row) => row.eventKey === 'conference_guide_page_show' && row.scope === 'conference'),
    conference_welfare_page_uv: distinctCount(eventRows, 'openid', (row) => row.eventKey === 'conference_welfare_page_show' && row.scope === 'conference')
  };

  const globalTrend = mergeTrendMetrics(
    createEmptyTrend(range),
    dailyRows,
    'global',
    GLOBAL_CARD_DEFS.map(([metricKey]) => metricKey)
  );

  const conferenceTrendWithEvents = mergeTrendMetrics(
    createEmptyTrend(range),
    dailyRows,
    'conference',
    [
      ...CONFERENCE_CARD_DEFS.map(([metricKey]) => metricKey),
      ...FUNNEL_CARD_DEFS.map(([metricKey]) => metricKey)
    ]
  );

  const conferenceTrend = mergeBusinessTrend(
    mergeBusinessTrend(
      conferenceTrendWithEvents,
      identityRows,
      'createdAt',
      [
        ['conference_matched_user_uv', 'phone', (row) => Number(row && row.ticketCount) > 0],
        ['conference_multi_ticket_user_uv', 'phone', (row) => Number(row && row.ticketCount) > 1],
        ['conference_whitelist_user_uv', 'phone', (row) => /whitelist/i.test(String(row && row.matchSource || ''))]
      ]
    ),
    claimRows,
    'claimedAt',
    [
      ['conference_claim_success_uv', 'openid', (row) => String(row && row.claimStatus || '') === 'claimed']
    ]
  );

  return {
    range,
    updatedAt: latestTimestamp([...dailyRows, ...identityRows, ...claimRows, ...eventRows]),
    global: {
      summary: buildCardMap(GLOBAL_CARD_DEFS, globalSummaryValues),
      trend: globalTrend
    },
    conference: {
      summary: buildCardMap(CONFERENCE_CARD_DEFS, conferenceSummaryValues),
      funnel: buildCardMap(FUNNEL_CARD_DEFS, funnelValues),
      trend: conferenceTrend
    },
    notes: [
      `统计起始日：2026-04-02`,
      '行为型指标来自 operation_analytics_events / operation_analytics_daily',
      '票务匹配与领取成功直接读取 conference_identity_logs / conference_welfare_claims',
      '累计 UV 在所选时间范围内重新去重，趋势图按天补零输出',
      '小鹅通跳转、企微点击、资料访问在入口未配置前可能长期为 0'
    ]
  };
}

module.exports = {
  buildDashboardRange,
  buildOperationDashboardData
};
```

`cloudfunctions/admin/index.js`

```js
const {
  buildDashboardRange,
  buildOperationDashboardData
} = require('./lib/operation-dashboard');
```

```js
const CONFERENCE_ADMIN_COLLECTIONS = {
  homeConfig: 'conference_home_config',
  guides: 'conference_guides',
  announcements: 'conference_announcements',
  welfareItems: 'conference_welfare_items',
  claims: 'conference_welfare_claims',
  identityLogs: 'conference_identity_logs',
  analyticsEvents: 'operation_analytics_events',
  analyticsDaily: 'operation_analytics_daily'
};
```

```js
const listConferenceDocs = async (collectionName, query = null, options = {}) => {
  const totalLimit = Math.max(Number(options.limit) || 100, 1);
  const pageSize = Math.min(totalLimit, 200);
  const items = [];
  let skip = 0;

  while (items.length < totalLimit) {
    const result = await applyConferenceListQuery(collectionName, query, {
      ...options,
      limit: pageSize,
      skip
    }).get();
    const page = result && Array.isArray(result.data) ? result.data : [];
    if (page.length === 0) {
      return items;
    }
    items.push(...page);
    skip += page.length;
    if (page.length < pageSize) {
      return items.slice(0, totalLimit);
    }
  }

  return items.slice(0, totalLimit);
};

const getOperationDashboardDataAction = async (payload = {}) => {
  await ensureConferenceConsoleCollections();

  const range = buildDashboardRange(payload);
  const startAt = new Date(`${range.startDate}T00:00:00+08:00`);
  const endAt = new Date(`${range.endDate}T23:59:59.999+08:00`);

  const [eventRows, dailyRows, identityRows, claimRows] = await Promise.all([
    listConferenceDocs(CONFERENCE_ADMIN_COLLECTIONS.analyticsEvents, {
      eventDate: _.gte(range.startDate).and(_.lte(range.endDate))
    }, {
      sortField: 'eventDate',
      sortOrder: 'asc',
      limit: 2000
    }),
    listConferenceDocs(CONFERENCE_ADMIN_COLLECTIONS.analyticsDaily, {
      date: _.gte(range.startDate).and(_.lte(range.endDate))
    }, {
      sortField: 'date',
      sortOrder: 'asc',
      limit: 400
    }),
    listConferenceDocs(CONFERENCE_ADMIN_COLLECTIONS.identityLogs, {
      createdAt: _.gte(startAt).and(_.lte(endAt))
    }, {
      sortField: 'createdAt',
      sortOrder: 'asc',
      limit: 2000
    }),
    listConferenceDocs(CONFERENCE_ADMIN_COLLECTIONS.claims, {
      claimedAt: _.gte(startAt).and(_.lte(endAt))
    }, {
      sortField: 'claimedAt',
      sortOrder: 'asc',
      limit: 2000
    })
  ]);

  return buildOperationDashboardData({
    range,
    eventRows,
    dailyRows,
    identityRows,
    claimRows
  });
};
```

```js
if (action === 'getOperationDashboardData') {
  return { code: 0, message: 'ok', data: await getOperationDashboardDataAction(payload) };
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `node --test cloudfunctions/admin/test/operation-dashboard.test.js`

Expected: PASS for the range helper, mixed-source aggregation, and the new `getOperationDashboardData` action.

- [ ] **Step 5: Commit**

```bash
git add cloudfunctions/admin/lib/operation-dashboard.js cloudfunctions/admin/index.js cloudfunctions/admin/test/operation-dashboard.test.js
git commit -m "feat: add operations dashboard admin action"
```

### Task 3: Instrument the Mini Program Without Changing Existing User Flows

**Files:**
- Create: `miniprogram/utils/analytics.js`
- Create: `miniprogram/tests/analytics-helper.test.cjs`
- Create: `miniprogram/tests/app-analytics.test.cjs`
- Create: `miniprogram/tests/analytics-page-triggers.test.cjs`
- Modify: `miniprogram/app.js`
- Modify: `miniprogram/pages/auth/auth.js`
- Modify: `miniprogram/pages/timeline/timeline.js`
- Modify: `miniprogram/pages/midyear-hub/midyear-hub.js`
- Modify: `miniprogram/pages/admission/admission.js`
- Modify: `miniprogram/pages/guide/guide.js`
- Modify: `miniprogram/pages/welfare/welfare.js`

- [ ] **Step 1: Write the failing helper and page trigger tests**

`miniprogram/tests/analytics-helper.test.cjs`

```js
const test = require('node:test');
const assert = require('node:assert/strict');

const analyticsPath = require.resolve('../utils/analytics');

function loadAnalytics(wxOverrides = {}) {
  delete require.cache[analyticsPath];
  global.wx = wxOverrides;
  const analytics = require('../utils/analytics');
  return analytics;
}

test('trackEvent forwards the payload to the analytics cloud function', async (t) => {
  const calls = [];
  const analytics = loadAnalytics({
    cloud: {
      callFunction(args) {
        calls.push(args);
        return Promise.resolve({ result: { code: 0, message: 'ok' } });
      }
    }
  });

  global.getApp = () => ({ globalData: { envId: 'cloud1-2g03b7kc5ac8bbb8' } });
  t.after(() => {
    delete global.wx;
    delete global.getApp;
    delete require.cache[analyticsPath];
  });

  await analytics.trackEvent(analytics.EVENT_KEYS.APP_VISIT, {
    scope: 'global',
    pageKey: 'app',
    source: 'app_show'
  });

  assert.equal(calls.length, 1);
  assert.equal(calls[0].name, 'analytics');
  assert.equal(calls[0].data.eventKey, 'app_visit');
  assert.equal(calls[0].data.pageKey, 'app');
});

test('trackEvent swallows cloud failures and resolves cleanly', async (t) => {
  const analytics = loadAnalytics({
    cloud: {
      callFunction() {
        return Promise.reject(new Error('network down'));
      }
    }
  });

  t.after(() => {
    delete global.wx;
    delete require.cache[analyticsPath];
  });

  await assert.doesNotReject(() => analytics.trackEvent('app_visit', {
    scope: 'global',
    pageKey: 'app',
    source: 'app_show'
  }));
});
```

`miniprogram/tests/app-analytics.test.cjs`

```js
const test = require('node:test');
const assert = require('node:assert/strict');

const authPath = require.resolve('../utils/auth');
const analyticsPath = require.resolve('../utils/analytics');
const appPath = require.resolve('../app');

test('app onShow emits the global app_visit event', () => {
  let appOptions;
  const trackCalls = [];

  delete require.cache[authPath];
  delete require.cache[analyticsPath];
  delete require.cache[appPath];

  require.cache[authPath] = {
    id: authPath,
    filename: authPath,
    loaded: true,
    exports: {
      getStoredProfile() {
        return null;
      },
      isProfileValid() {
        return false;
      },
      clearProfile() {},
      syncUserDoc() {}
    }
  };

  require.cache[analyticsPath] = {
    id: analyticsPath,
    filename: analyticsPath,
    loaded: true,
    exports: {
      EVENT_KEYS: { APP_VISIT: 'app_visit' },
      trackEvent(eventKey, payload) {
        trackCalls.push({ eventKey, payload });
      }
    }
  };

  global.App = (options) => {
    appOptions = options;
  };

  global.wx = {
    cloud: {
      init() {},
      callFunction() {
        return Promise.resolve({ result: {} });
      }
    }
  };

  require('../app');
  appOptions.globalData = {
    envId: 'cloud1-2g03b7kc5ac8bbb8'
  };
  appOptions.onShow();

  delete global.App;
  delete global.wx;
  delete require.cache[authPath];
  delete require.cache[analyticsPath];
  delete require.cache[appPath];

  assert.deepEqual(trackCalls, [
    {
      eventKey: 'app_visit',
      payload: {
        scope: 'global',
        pageKey: 'app',
        source: 'app_show'
      }
    }
  ]);
});
```

`miniprogram/tests/analytics-page-triggers.test.cjs`

```js
const test = require('node:test');
const assert = require('node:assert/strict');

function createPage(modulePath, stubs = {}) {
  let pageOptions;
  const resolvedPagePath = require.resolve(modulePath);
  const cleanupPaths = [];

  Object.entries(stubs).forEach(([requestPath, exports]) => {
    const resolved = require.resolve(requestPath);
    cleanupPaths.push(resolved);
    delete require.cache[resolved];
    require.cache[resolved] = {
      id: resolved,
      filename: resolved,
      loaded: true,
      exports
    };
  });

  delete require.cache[resolvedPagePath];
  global.Page = (options) => {
    pageOptions = options;
  };

  require(modulePath);

  delete global.Page;
  delete require.cache[resolvedPagePath];
  cleanupPaths.forEach((resolved) => {
    delete require.cache[resolved];
  });

  const page = {
    data: JSON.parse(JSON.stringify(pageOptions.data)),
    setData(patch) {
      Object.assign(this.data, patch);
    }
  };

  Object.entries(pageOptions).forEach(([key, value]) => {
    if (key !== 'data') {
      page[key] = value;
    }
  });

  return page;
}

test('auth submit emits auth_profile_completed after a successful save', async (t) => {
  const trackCalls = [];

  global.wx = {
    showToast() {},
    switchTab() {}
  };
  global.getCurrentPages = () => [];

  const page = createPage('../pages/auth/auth', {
    [require.resolve('../utils/auth')]: {
      getStoredProfile() {
        return null;
      },
      syncUserDoc: async () => ({}),
      saveProfile() {}
    },
    [require.resolve('../utils/analytics')]: {
      EVENT_KEYS: { AUTH_PROFILE_COMPLETED: 'auth_profile_completed' },
      trackEvent(eventKey, payload) {
        trackCalls.push({ eventKey, payload });
      }
    }
  });

  page.uploadAvatarIfNeeded = async () => ({
    avatarFileId: 'cloud://avatar',
    avatarUrl: 'https://example.com/avatar.jpg'
  });
  page.setData({
    nickname: 'Tester',
    avatarPreview: 'https://example.com/avatar.jpg',
    canSave: true
  });

  await page.onSubmit();

  t.after(() => {
    delete global.wx;
    delete global.getCurrentPages;
  });

assert.equal(trackCalls.length, 1);
assert.equal(trackCalls[0].eventKey, 'auth_profile_completed');
});
```

```js
test('timeline and hub handlers emit conference entry events before navigation', () => {
  const trackCalls = [];
  const analyticsStub = {
    EVENT_KEYS: {
      CONFERENCE_ENTRY_CLICK: 'conference_entry_click',
      CONFERENCE_MIDYEAR_HUB_PAGE_SHOW: 'conference_midyear_hub_page_show',
      CONFERENCE_HUB_ENTRY_CLICK: 'conference_hub_entry_click'
    },
    trackEvent(eventKey, payload) {
      trackCalls.push({ eventKey, payload });
    }
  };

  global.wx = {
    navigateTo() {}
  };

  const timelinePage = createPage('../pages/timeline/timeline', {
    [require.resolve('../utils/analytics')]: analyticsStub
  });
  const hubPage = createPage('../pages/midyear-hub/midyear-hub', {
    [require.resolve('../utils/analytics')]: analyticsStub
  });

  timelinePage.onOpenMidyearHub();
  hubPage.onShow();
  hubPage.onTapPrimaryEntry();

  delete global.wx;

  assert.equal(trackCalls[0].eventKey, 'conference_entry_click');
  assert.equal(trackCalls[1].eventKey, 'conference_midyear_hub_page_show');
  assert.equal(trackCalls[2].eventKey, 'conference_hub_entry_click');
  assert.equal(trackCalls[2].payload.ext.targetPage, 'admission');
});

test('admission, guide, and welfare pages emit page show metrics and welfare CTA metrics', async (t) => {
  const trackCalls = [];
  const analyticsStub = {
    EVENT_KEYS: {
      CONFERENCE_ADMISSION_PAGE_SHOW: 'conference_admission_page_show',
      CONFERENCE_GUIDE_PAGE_SHOW: 'conference_guide_page_show',
      CONFERENCE_WELFARE_PAGE_SHOW: 'conference_welfare_page_show'
    },
    trackPageShow(eventKey, payload) {
      trackCalls.push({ eventKey, payload });
    },
    trackWelfareTap(item) {
      trackCalls.push({ eventKey: 'mapped_welfare', payload: { welfareKey: item.welfareKey } });
    }
  };

  global.wx = {
    showToast() {}
  };

  const admissionPage = createPage('../pages/admission/admission', {
    [require.resolve('../utils/conference')]: {
      getAdmissionSnapshot: async () => ({ matchResult: 'none', matches: [] }),
      lookupAdmission: async () => ({ matchResult: 'none', matches: [] })
    },
    [require.resolve('../utils/admission-view')]: {
      buildAdmissionViewModel(data) {
        return data;
      }
    },
    [require.resolve('../utils/analytics')]: analyticsStub
  });
  const guidePage = createPage('../pages/guide/guide', {
    [require.resolve('../utils/conference')]: {
      getGuideData: async () => ({ title: '大会指南', blocks: [], previewImages: [] })
    },
    [require.resolve('../utils/analytics')]: analyticsStub
  });
  const welfarePage = createPage('../pages/welfare/welfare', {
    [require.resolve('../utils/conference')]: {
      getWelfareData: async () => ({ title: '进化岛福利', items: [] }),
      claimWelfare: async () => ({ claimStatus: 'preview' })
    },
    [require.resolve('../utils/welfare-view')]: {
      buildWelfareViewModel(payload) {
        return payload;
      }
    },
    [require.resolve('../utils/analytics')]: analyticsStub
  });

  admissionPage.onShow();
  guidePage.onShow();
  welfarePage.onShow();
  welfarePage.setData({
    viewModel: {
      title: '进化岛福利',
      items: [
        {
          welfareKey: 'trial-entry',
          buttonDisabled: false
        }
      ]
    }
  });
  await welfarePage.onTapClaim({
    currentTarget: {
      dataset: {
        key: 'trial-entry'
      }
    }
  });

  t.after(() => {
    delete global.wx;
  });

  assert.deepEqual(trackCalls.slice(0, 3).map((item) => item.eventKey), [
    'conference_admission_page_show',
    'conference_guide_page_show',
    'conference_welfare_page_show'
  ]);
  assert.equal(trackCalls[3].eventKey, 'mapped_welfare');
  assert.equal(trackCalls[3].payload.welfareKey, 'trial-entry');
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run:

```bash
node --test miniprogram/tests/analytics-helper.test.cjs miniprogram/tests/app-analytics.test.cjs miniprogram/tests/analytics-page-triggers.test.cjs
```

Expected: FAIL because `miniprogram/utils/analytics.js` does not exist and none of the existing pages import or emit analytics yet.

- [ ] **Step 3: Write the minimal analytics helper and merge the tracking calls into the existing pages**

`miniprogram/utils/analytics.js`

```js
const EVENT_KEYS = {
  APP_VISIT: 'app_visit',
  AUTH_PROFILE_COMPLETED: 'auth_profile_completed',
  CONFERENCE_ENTRY_CLICK: 'conference_entry_click',
  CONFERENCE_MIDYEAR_HUB_PAGE_SHOW: 'conference_midyear_hub_page_show',
  CONFERENCE_HUB_ENTRY_CLICK: 'conference_hub_entry_click',
  CONFERENCE_ADMISSION_PAGE_SHOW: 'conference_admission_page_show',
  CONFERENCE_GUIDE_PAGE_SHOW: 'conference_guide_page_show',
  CONFERENCE_WELFARE_PAGE_SHOW: 'conference_welfare_page_show'
};

const WELFARE_EVENT_BY_KEY = {
  'trial-entry': 'conference_trial_click',
  'wechat-service': 'conference_wecom_click',
  'post-materials': 'conference_material_access'
};

function canUseAnalyticsCloudFunction() {
  return Boolean(
    typeof wx !== 'undefined'
    && wx
    && wx.cloud
    && typeof wx.cloud.callFunction === 'function'
  );
}

function getEnvConfig() {
  const app = typeof getApp === 'function' ? getApp() : null;
  const envId = app && app.globalData ? app.globalData.envId : '';
  return envId ? { env: envId } : undefined;
}

async function trackEvent(eventKey, payload = {}) {
  if (!canUseAnalyticsCloudFunction()) {
    return { code: 0, message: 'skipped' };
  }

  try {
    const result = await wx.cloud.callFunction({
      name: 'analytics',
      data: {
        action: 'track',
        eventKey,
        scope: payload.scope,
        pageKey: payload.pageKey,
        source: payload.source,
        ext: payload.ext || {}
      },
      config: getEnvConfig()
    });
    return result && result.result ? result.result : { code: 0, message: 'ok' };
  } catch (error) {
    return { code: 0, message: 'skipped' };
  }
}

function trackPageShow(eventKey, payload) {
  return trackEvent(eventKey, {
    ...payload,
    source: 'page_show'
  });
}

function trackWelfareTap(item = {}) {
  const welfareKey = String(item && item.welfareKey || '').trim();
  const actionValue = String(item && item.actionValue || '').trim();
  const eventKey = WELFARE_EVENT_BY_KEY[welfareKey]
    || (/xiaoe/i.test(actionValue) ? 'conference_xiaoe_jump' : '');

  if (!eventKey) {
    return Promise.resolve({ code: 0, message: 'ignored' });
  }

  return trackEvent(eventKey, {
    scope: 'conference',
    pageKey: 'welfare',
    source: 'click',
    ext: {
      welfareKey,
      actionType: String(item && item.actionType || '').trim(),
      actionValue
    }
  });
}

module.exports = {
  EVENT_KEYS,
  trackEvent,
  trackPageShow,
  trackWelfareTap
};
```

Merge these snippets into the current dirty files without overwriting unrelated local edits.

`miniprogram/app.js`

```js
const analytics = require('./utils/analytics');
```

```js
  onShow() {
    analytics.trackEvent(analytics.EVENT_KEYS.APP_VISIT, {
      scope: 'global',
      pageKey: 'app',
      source: 'app_show'
    });
  },
```

`miniprogram/pages/auth/auth.js`

```js
const analytics = require('../../utils/analytics');
```

```js
      analytics.trackEvent(analytics.EVENT_KEYS.AUTH_PROFILE_COMPLETED, {
        scope: 'global',
        pageKey: 'auth',
        source: 'submit'
      });
```

`miniprogram/pages/timeline/timeline.js`

```js
const analytics = require('../../utils/analytics');
```

```js
    analytics.trackEvent(analytics.EVENT_KEYS.CONFERENCE_ENTRY_CLICK, {
      scope: 'conference',
      pageKey: 'timeline',
      source: 'click'
    });
```

`miniprogram/pages/midyear-hub/midyear-hub.js`

```js
const analytics = require('../../utils/analytics');
```

```js
  onShow() {
    analytics.trackEvent(analytics.EVENT_KEYS.CONFERENCE_MIDYEAR_HUB_PAGE_SHOW, {
      scope: 'conference',
      pageKey: 'midyear_hub',
      source: 'page_show'
    });
  },
```

```js
  onTapPrimaryEntry() {
    analytics.trackEvent(analytics.EVENT_KEYS.CONFERENCE_HUB_ENTRY_CLICK, {
      scope: 'conference',
      pageKey: 'midyear_hub',
      source: 'click',
      ext: {
        targetPage: 'admission'
      }
    });
    this.navigateToPage(this.data.primaryEntry.url);
  },
```

```js
  onTapSecondaryEntry(event) {
    const normalizedUrl = event && event.currentTarget && event.currentTarget.dataset
      ? String(event.currentTarget.dataset.url || '').trim()
      : '';

    analytics.trackEvent(analytics.EVENT_KEYS.CONFERENCE_HUB_ENTRY_CLICK, {
      scope: 'conference',
      pageKey: 'midyear_hub',
      source: 'click',
      ext: {
        targetPage: normalizedUrl.replace('/pages/', '').replace(/\/.+$/, '')
      }
    });

    this.navigateToPage(normalizedUrl);
  },
```

`miniprogram/pages/admission/admission.js`

```js
const analytics = require('../../utils/analytics');
```

```js
  onShow() {
    analytics.trackPageShow(analytics.EVENT_KEYS.CONFERENCE_ADMISSION_PAGE_SHOW, {
      scope: 'conference',
      pageKey: 'admission'
    });
  },
```

`miniprogram/pages/guide/guide.js`

```js
const analytics = require('../../utils/analytics');
```

```js
  onShow() {
    analytics.trackPageShow(analytics.EVENT_KEYS.CONFERENCE_GUIDE_PAGE_SHOW, {
      scope: 'conference',
      pageKey: 'guide'
    });
  },
```

`miniprogram/pages/welfare/welfare.js`

```js
const analytics = require('../../utils/analytics');
```

```js
  onShow() {
    analytics.trackPageShow(analytics.EVENT_KEYS.CONFERENCE_WELFARE_PAGE_SHOW, {
      scope: 'conference',
      pageKey: 'welfare'
    });
  },
```

```js
    analytics.trackWelfareTap(currentItem || { welfareKey });
```

- [ ] **Step 4: Run the test to verify it passes**

Run:

```bash
node --test miniprogram/tests/analytics-helper.test.cjs miniprogram/tests/app-analytics.test.cjs miniprogram/tests/analytics-page-triggers.test.cjs miniprogram/tests/timeline-midyear-entry.test.cjs miniprogram/tests/midyear-hub-page.test.cjs miniprogram/tests/guide-page.test.cjs miniprogram/tests/welfare-page.test.cjs
```

Expected: PASS for the new analytics tests and the existing entry/guide/welfare page regressions.

- [ ] **Step 5: Commit**

```bash
git add miniprogram/utils/analytics.js miniprogram/app.js miniprogram/pages/auth/auth.js miniprogram/pages/timeline/timeline.js miniprogram/pages/midyear-hub/midyear-hub.js miniprogram/pages/admission/admission.js miniprogram/pages/guide/guide.js miniprogram/pages/welfare/welfare.js miniprogram/tests/analytics-helper.test.cjs miniprogram/tests/app-analytics.test.cjs miniprogram/tests/analytics-page-triggers.test.cjs
git commit -m "feat: instrument miniprogram operations analytics"
```

### Task 4: Add the Dashboard UI Inside the Existing Admin Console

**Files:**
- Create: `admin-web/operation-dashboard-view.js`
- Create: `admin-web/test/operation-dashboard-view.test.cjs`
- Modify: `admin-web/index.html`
- Modify: `admin-web/conference-admin.js`
- Modify: `admin-web/styles.css`

- [ ] **Step 1: Write the failing admin dashboard view tests**

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const view = require('../operation-dashboard-view');

test('renderMetricCards renders cards and empty states', () => {
  const html = view.renderMetricCards({
    app_visit_uv: { label: '小程序访问人数', value: 12 },
    auth_profile_completed_uv: { label: '登录人数', value: 5 }
  });
  const empty = view.renderMetricCards({});

  assert.ok(html.includes('小程序访问人数'));
  assert.ok(html.includes('12'));
  assert.ok(html.includes('登录人数'));
  assert.ok(empty.includes('暂无数据'));
});

test('renderTrendTable renders a header row and all dates', () => {
  const html = view.renderTrendTable(
    [
      { date: '2026-04-01', app_visit_uv: 3, auth_profile_completed_uv: 1 },
      { date: '2026-04-02', app_visit_uv: 5, auth_profile_completed_uv: 2 }
    ],
    [
      ['app_visit_uv', '访问'],
      ['auth_profile_completed_uv', '登录']
    ]
  );

  assert.ok(html.includes('2026-04-01'));
  assert.ok(html.includes('2026-04-02'));
  assert.ok(html.includes('访问'));
  assert.ok(html.includes('登录'));
});

test('index.html exposes the dashboard container and range controls', () => {
  const html = fs.readFileSync(
    path.join(__dirname, '../index.html'),
    'utf8'
  );

  assert.ok(html.includes('id="operationDashboardPanel"'));
  assert.ok(html.includes('id="operationDashboardPreset7d"'));
  assert.ok(html.includes('id="operationDashboardPreset30d"'));
  assert.ok(html.includes('id="operationDashboardStartDate"'));
  assert.ok(html.includes('id="operationDashboardEndDate"'));
  assert.ok(html.includes('id="operationDashboardGlobalCards"'));
  assert.ok(html.includes('id="operationDashboardConferenceTrend"'));
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test admin-web/test/operation-dashboard-view.test.cjs`

Expected: FAIL because the render helper file and dashboard HTML anchors do not exist yet.

- [ ] **Step 3: Write the minimal browser render helper, markup, styling, and admin wiring**

`admin-web/operation-dashboard-view.js`

```js
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.operationDashboardView = api;
}(typeof globalThis !== 'undefined' ? globalThis : window, function factory() {
  function escapeHtml(value) {
    return String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function renderMetricCards(summary = {}) {
    const cards = Object.values(summary || {});
    if (cards.length === 0) {
      return '<div class="dashboard-empty">暂无数据</div>';
    }
    return cards.map((card) => `
      <div class="dashboard-card">
        <div class="dashboard-card__label">${escapeHtml(card.label)}</div>
        <div class="dashboard-card__value">${escapeHtml(card.value)}</div>
      </div>
    `).join('');
  }

  function renderTrendTable(rows = [], columns = []) {
    if (!Array.isArray(rows) || rows.length === 0) {
      return '<div class="dashboard-empty">暂无趋势数据</div>';
    }

    const head = `
      <div class="dashboard-trend-row dashboard-trend-row--head">
        <div>日期</div>
        ${columns.map(([, label]) => `<div>${escapeHtml(label)}</div>`).join('')}
      </div>
    `;

    const body = rows.map((row) => `
      <div class="dashboard-trend-row">
        <div>${escapeHtml(row.date)}</div>
        ${columns.map(([key]) => `<div>${escapeHtml(row[key] || 0)}</div>`).join('')}
      </div>
    `).join('');

    return `<div class="dashboard-trend-table">${head}${body}</div>`;
  }

  function renderNotes(notes = []) {
    if (!Array.isArray(notes) || notes.length === 0) {
      return '<div class="dashboard-empty">暂无口径说明</div>';
    }
    return `<ul class="dashboard-note-list">${notes.map((note) => `<li>${escapeHtml(note)}</li>`).join('')}</ul>`;
  }

  return {
    renderMetricCards,
    renderTrendTable,
    renderNotes
  };
}));
```

`admin-web/index.html`

```html
      <div id="conferenceConsole" class="card conference-card">
        <section id="operationDashboardPanel" class="operation-dashboard-shell">
          <div class="card-header">
            <h3>PRD 数据看板</h3>
            <div class="header-actions">
              <span id="operationDashboardStatus" class="muted"></span>
              <button id="operationDashboardRefreshBtn" class="ghost" type="button">刷新</button>
            </div>
          </div>

          <div class="operation-dashboard-toolbar">
            <div class="inline-actions">
              <button id="operationDashboardPreset7d" class="ghost" type="button">最近 7 天</button>
              <button id="operationDashboardPreset30d" class="ghost" type="button">最近 30 天</button>
            </div>
            <div class="inline-actions">
              <input id="operationDashboardStartDate" type="date" />
              <input id="operationDashboardEndDate" type="date" />
            </div>
            <div id="operationDashboardLastUpdated" class="muted"></div>
          </div>

          <section class="operation-dashboard-section">
            <h4>全小程序总览</h4>
            <div id="operationDashboardGlobalCards" class="dashboard-card-grid"></div>
            <div id="operationDashboardGlobalTrend"></div>
          </section>

          <section class="operation-dashboard-section">
            <h4>年中大课专项</h4>
            <div id="operationDashboardConferenceCards" class="dashboard-card-grid"></div>
            <div id="operationDashboardConferenceFunnel" class="dashboard-card-grid dashboard-card-grid--compact"></div>
            <div id="operationDashboardConferenceTrend"></div>
          </section>

          <section class="operation-dashboard-section">
            <h4>口径说明</h4>
            <div id="operationDashboardNotes"></div>
          </section>
        </section>
```

```html
  <script src="operation-dashboard-view.js?v=1"></script>
  <script src="conference-admin.js?v=2"></script>
```

`admin-web/styles.css`

```css
.operation-dashboard-shell {
  margin-bottom: 28px;
  padding: 20px;
  border: 1px solid rgba(15, 23, 42, 0.08);
  border-radius: 18px;
  background: #f8fbff;
}

.operation-dashboard-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 20px;
}

.operation-dashboard-section + .operation-dashboard-section {
  margin-top: 20px;
}

.dashboard-card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 12px;
}

.dashboard-card-grid--compact {
  margin-top: 12px;
}

.dashboard-card {
  padding: 16px;
  border-radius: 14px;
  background: #ffffff;
  box-shadow: 0 8px 20px rgba(15, 23, 42, 0.06);
}

.dashboard-card__label {
  color: #475569;
  font-size: 13px;
}

.dashboard-card__value {
  margin-top: 8px;
  color: #0f172a;
  font-size: 28px;
  font-weight: 700;
}

.dashboard-trend-table {
  margin-top: 12px;
  border: 1px solid rgba(15, 23, 42, 0.08);
  border-radius: 14px;
  overflow: hidden;
}

.dashboard-trend-row {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 8px;
  padding: 10px 12px;
  background: #ffffff;
}

.dashboard-trend-row:nth-child(even) {
  background: #f8fafc;
}

.dashboard-trend-row--head {
  font-weight: 600;
  background: #e2e8f0;
}

.dashboard-note-list {
  margin: 0;
  padding-left: 18px;
  color: #475569;
}

.dashboard-empty {
  padding: 18px;
  border-radius: 12px;
  background: #ffffff;
  color: #64748b;
}
```

`admin-web/conference-admin.js`

```js
  const dashboardView = window.operationDashboardView || null;

  const dashboardState = {
    rangeType: '7d',
    startDate: '',
    endDate: ''
  };
```

```js
  const setDashboardStatus = (text, isError) => {
    setStatus('operationDashboardStatus', text, isError);
  };

  const readDashboardPayload = () => {
    if (dashboardState.rangeType === 'custom') {
      return {
        rangeType: 'custom',
        startDate: $('operationDashboardStartDate').value,
        endDate: $('operationDashboardEndDate').value
      };
    }

    return {
      rangeType: dashboardState.rangeType
    };
  };

  const renderOperationDashboard = (payload = {}) => {
    if (!dashboardView) return;

    $('operationDashboardLastUpdated').textContent = payload.updatedAt
      ? `最后更新：${payload.updatedAt}`
      : '最后更新：暂无数据';

    $('operationDashboardGlobalCards').innerHTML = dashboardView.renderMetricCards(
      payload.global && payload.global.summary ? payload.global.summary : {}
    );
    $('operationDashboardConferenceCards').innerHTML = dashboardView.renderMetricCards(
      payload.conference && payload.conference.summary ? payload.conference.summary : {}
    );
    $('operationDashboardConferenceFunnel').innerHTML = dashboardView.renderMetricCards(
      payload.conference && payload.conference.funnel ? payload.conference.funnel : {}
    );
    $('operationDashboardGlobalTrend').innerHTML = dashboardView.renderTrendTable(
      payload.global && Array.isArray(payload.global.trend) ? payload.global.trend : [],
      [
        ['app_visit_uv', '访问'],
        ['auth_profile_completed_uv', '登录']
      ]
    );
    $('operationDashboardConferenceTrend').innerHTML = dashboardView.renderTrendTable(
      payload.conference && Array.isArray(payload.conference.trend) ? payload.conference.trend : [],
      [
        ['conference_entry_click_uv', '入口'],
        ['conference_admission_page_uv', '入场'],
        ['conference_guide_page_uv', '指南'],
        ['conference_welfare_page_uv', '福利'],
        ['conference_trial_click_uv', '试用']
      ]
    );
    $('operationDashboardNotes').innerHTML = dashboardView.renderNotes(payload.notes || []);
  };

  async function loadOperationDashboard() {
    setDashboardStatus('加载中...', false);
    try {
      const payload = await bridge.adminCall('getOperationDashboardData', readDashboardPayload());
      renderOperationDashboard(payload || {});
      setDashboardStatus('已刷新', false);
      window.setTimeout(() => setDashboardStatus('', false), 1500);
    } catch (error) {
      setDashboardStatus(error.message || '加载失败', true);
    }
  }
```

```js
  const applyDashboardPreset = (rangeType) => {
    dashboardState.rangeType = rangeType;
    if (rangeType !== 'custom') {
      $('operationDashboardStartDate').value = '';
      $('operationDashboardEndDate').value = '';
    }
    loadOperationDashboard();
  };
```

```js
    $('conferenceRefreshBtn').addEventListener('click', async () => {
      await Promise.all([loadConferenceConsole(), loadOperationDashboard()]);
    });
    $('operationDashboardRefreshBtn').addEventListener('click', loadOperationDashboard);
    $('operationDashboardPreset7d').addEventListener('click', () => applyDashboardPreset('7d'));
    $('operationDashboardPreset30d').addEventListener('click', () => applyDashboardPreset('30d'));
    $('operationDashboardStartDate').addEventListener('change', () => {
      dashboardState.rangeType = 'custom';
    });
    $('operationDashboardEndDate').addEventListener('change', () => {
      dashboardState.rangeType = 'custom';
    });
```

```js
    window.addEventListener('admin-auth-changed', async (event) => {
      if (event && event.detail && event.detail.loggedIn) {
        await Promise.all([loadConferenceConsole(), loadOperationDashboard()]);
        return;
      }
      setStatus('conferenceConsoleStatus', '', false);
      setDashboardStatus('', false);
    });
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `node --test admin-web/test/operation-dashboard-view.test.cjs`

Expected: PASS for the render helper and the static admin markup wiring checks.

- [ ] **Step 5: Commit**

```bash
git add admin-web/operation-dashboard-view.js admin-web/test/operation-dashboard-view.test.cjs admin-web/index.html admin-web/conference-admin.js admin-web/styles.css
git commit -m "feat: add operations dashboard admin view"
```

### Task 5: Persist the Rollout Checklist and Run Final Verification

**Files:**
- Create: `docs/superpowers/checklists/2026-04-02-midyear-operations-dashboard-smoke.md`
- Test: `cloudfunctions/analytics/test/analytics.test.js`
- Test: `cloudfunctions/admin/test/operation-dashboard.test.js`
- Test: `cloudfunctions/conference/test/conference.test.js`
- Test: `cloudfunctions/admin/test/conference-importers.test.js`
- Test: `cloudfunctions/admin/test/conference-content.test.js`
- Test: `admin-web/test/operation-dashboard-view.test.cjs`
- Test: `miniprogram/tests/analytics-helper.test.cjs`
- Test: `miniprogram/tests/app-analytics.test.cjs`
- Test: `miniprogram/tests/analytics-page-triggers.test.cjs`
- Test: `miniprogram/tests/timeline-midyear-entry.test.cjs`
- Test: `miniprogram/tests/midyear-hub-page.test.cjs`
- Test: `miniprogram/tests/guide-page.test.cjs`
- Test: `miniprogram/tests/welfare-page.test.cjs`

- [ ] **Step 1: Write the persistent smoke checklist**

`docs/superpowers/checklists/2026-04-02-midyear-operations-dashboard-smoke.md`

````md
# Midyear Operations Dashboard Smoke Checklist

## Automated

```bash
npm --prefix cloudfunctions/analytics test
node --test cloudfunctions/admin/test/operation-dashboard.test.js cloudfunctions/admin/test/conference-importers.test.js cloudfunctions/admin/test/conference-content.test.js cloudfunctions/conference/test/conference.test.js
node --test admin-web/test/operation-dashboard-view.test.cjs
node --test miniprogram/tests/analytics-helper.test.cjs miniprogram/tests/app-analytics.test.cjs miniprogram/tests/analytics-page-triggers.test.cjs miniprogram/tests/timeline-midyear-entry.test.cjs miniprogram/tests/midyear-hub-page.test.cjs miniprogram/tests/guide-page.test.cjs miniprogram/tests/welfare-page.test.cjs
```

## Syntax

```bash
node --check cloudfunctions/analytics/index.js
node --check cloudfunctions/admin/index.js
node --check miniprogram/utils/analytics.js
node --check miniprogram/app.js
node --check miniprogram/pages/auth/auth.js
node --check miniprogram/pages/timeline/timeline.js
node --check miniprogram/pages/midyear-hub/midyear-hub.js
node --check miniprogram/pages/admission/admission.js
node --check miniprogram/pages/guide/guide.js
node --check miniprogram/pages/welfare/welfare.js
node --check admin-web/operation-dashboard-view.js
node --check admin-web/conference-admin.js
```

## Manual Mini Program

1. Open the worktree project in WeChat DevTools and confirm the default home page is still the timeline.
2. Tap the existing midyear entry card on the timeline and confirm the hub opens normally.
3. Open the `admission`, `guide`, and `welfare` pages once each.
4. Complete one successful auth-profile save flow.
5. Tap at least one welfare CTA that maps to a metric key.

## Manual Admin

1. Open `/admin/` and log into the current CloudBase admin console.
2. Open the conference console and confirm the new dashboard block renders above the existing content forms.
3. Switch between the `7d` preset, the `30d` preset, and one custom date range.
4. Confirm cards show cumulative totals and trend rows show one row per day in the range.
5. Confirm the global cards, business-fact cards, and funnel metrics all render without JS errors.
````

- [ ] **Step 2: Run the full automated verification suite**

Run:

```bash
npm --prefix cloudfunctions/analytics test
node --test cloudfunctions/admin/test/operation-dashboard.test.js cloudfunctions/admin/test/conference-importers.test.js cloudfunctions/admin/test/conference-content.test.js cloudfunctions/conference/test/conference.test.js
node --test admin-web/test/operation-dashboard-view.test.cjs
node --test miniprogram/tests/analytics-helper.test.cjs miniprogram/tests/app-analytics.test.cjs miniprogram/tests/analytics-page-triggers.test.cjs miniprogram/tests/timeline-midyear-entry.test.cjs miniprogram/tests/midyear-hub-page.test.cjs miniprogram/tests/guide-page.test.cjs miniprogram/tests/welfare-page.test.cjs
```

Expected: all suites PASS with no new regressions in the conference admin and mini program paths.

- [ ] **Step 3: Run syntax checks for every touched JavaScript entry point**

Run:

```bash
node --check cloudfunctions/analytics/index.js
node --check cloudfunctions/admin/index.js
node --check miniprogram/utils/analytics.js
node --check miniprogram/app.js
node --check miniprogram/pages/auth/auth.js
node --check miniprogram/pages/timeline/timeline.js
node --check miniprogram/pages/midyear-hub/midyear-hub.js
node --check miniprogram/pages/admission/admission.js
node --check miniprogram/pages/guide/guide.js
node --check miniprogram/pages/welfare/welfare.js
node --check admin-web/operation-dashboard-view.js
node --check admin-web/conference-admin.js
```

Expected: every command exits `0`.

- [ ] **Step 4: Execute the manual smoke checklist**

Checklist:

1. Compile the worktree mini program in WeChat DevTools and confirm the homepage is still the timeline.
2. Trigger at least one `app_visit`, one `auth_profile_completed`, one `conference_entry_click`, and one page-show event from admission / guide / welfare.
3. Open the existing CloudBase admin page and confirm the new dashboard block renders above the existing conference content forms.
4. Refresh the dashboard and confirm the cumulative totals update for the actions you just triggered.
5. Change the date range presets and confirm the trend rows and totals recompute without page reload.

- [ ] **Step 5: Commit**

```bash
git add docs/superpowers/checklists/2026-04-02-midyear-operations-dashboard-smoke.md
git commit -m "docs: add operations dashboard smoke checklist"
```
