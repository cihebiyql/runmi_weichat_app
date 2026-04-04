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
  const getFailures = new Map();

  const ensureCollection = (name) => {
    if (!collections.has(name)) {
      collections.set(name, []);
    }
    return collections.get(name);
  };

  const clone = (value) => structuredClone(value);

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
    if (expected && typeof expected === 'object' && Object.prototype.hasOwnProperty.call(expected, '$gt')) {
      return actual > expected.$gt;
    }
    return actual === expected;
  };

  const matchesQuery = (doc, query) => Object.keys(query || {}).every((key) => {
    return matchValue(doc[key], query[key]);
  });

  const maybeThrowGet = (name) => {
    if (getFailures.has(name)) {
      throw new Error(getFailures.get(name));
    }
  };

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
        const createQueryApi = (query = {}) => {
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
              maybeThrowGet(name);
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
        };
        return {
          where(query) {
            return createQueryApi(query);
          },
          orderBy(field, order) {
            return createQueryApi({}).orderBy(field, order);
          },
          limit(value) {
            return createQueryApi({}).limit(value);
          },
          doc(id) {
            return {
              async get() {
                maybeThrowGet(name);
                const doc = ensureCollection(name).find((item) => item._id === id);
                if (!doc) {
                  throw new Error('document not found');
                }
                return { data: clone(doc) };
              },
              async set({ data }) {
                if (data && Object.prototype.hasOwnProperty.call(data, '_id')) {
                  throw new Error('document.set:fail -501007 invalid parameters. 不能更新_id的值');
                }
                const docs = ensureCollection(name);
                const index = docs.findIndex((item) => item._id === id);
                const nextDoc = {
                  _id: id,
                  ...clone(data || {})
                };
                if (index >= 0) {
                  docs[index] = nextDoc;
                } else {
                  docs.push(nextDoc);
                }
                return {};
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
    },
    failCollectionReads(name, message) {
      getFailures.set(name, message || 'simulated get failure');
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
  const sevenDay = buildDashboardRange({ rangeType: '7d' }, new Date('2026-04-02T11:58:21.788Z'));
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
      { eventDate: '2026-04-01', eventKey: 'app_visit', scope: 'global', openid: 'o-1' },
      { eventDate: '2026-04-01', eventKey: 'app_visit', scope: 'global', openid: 'o-2' },
      { eventDate: '2026-04-02', eventKey: 'app_visit', scope: 'global', openid: 'o-2' },
      { eventDate: '2026-04-02', eventKey: 'auth_profile_completed', scope: 'global', openid: 'o-1' },
      { eventDate: '2026-04-02', eventKey: 'conference_entry_click', scope: 'conference', openid: 'o-1' },
      { eventDate: '2026-04-02', eventKey: 'conference_entry_click', scope: 'conference', openid: 'o-1' },
      { eventDate: '2026-04-02', eventKey: 'conference_trial_click', scope: 'conference', openid: 'o-1' },
      { eventDate: '2026-04-02', eventKey: 'conference_trial_click', scope: 'conference', openid: 'o-1' }
    ],
    identityRows: [
      {
        createdAt: new Date('2026-04-01T08:00:00.000Z'),
        phone: '13800138000',
        ticketCount: 2,
        matchSource: 'ticket,whitelist'
      },
      {
        createdAt: new Date('2026-04-02T08:00:00.000Z'),
        phone: '13800138001',
        ticketCount: 1,
        matchSource: 'ticket'
      }
    ],
    claimRows: [
      { claimedAt: new Date('2026-04-02T09:00:00.000Z'), openid: 'o-1', claimStatus: 'claimed' }
    ]
  });

  assert.equal(dashboard.global.summary.app_visit_uv.value, 2);
  assert.equal(dashboard.global.summary.app_visit_uv.count, 4);
  assert.equal(dashboard.global.summary.auth_profile_completed_uv.value, 1);
  assert.equal(dashboard.global.summary.auth_profile_completed_uv.count, 1);
  assert.equal(dashboard.conference.summary.conference_matched_user_uv.value, 2);
  assert.equal(dashboard.conference.summary.conference_multi_ticket_user_uv.value, 1);
  assert.equal(dashboard.conference.summary.conference_whitelist_user_uv.value, 1);
  assert.equal(dashboard.conference.summary.conference_trial_click_uv.count, 2);
  assert.equal(dashboard.conference.summary.conference_claim_success_uv.value, 1);
  assert.equal(dashboard.conference.funnel.conference_entry_click_uv.value, 1);
  assert.equal(dashboard.conference.funnel.conference_entry_click_uv.count, 2);
  assert.equal(dashboard.conference.trend.length, 2);
  assert.equal(dashboard.conference.trend[0].conference_trial_click_uv, 0);
  assert.equal(dashboard.global.trend[0].app_visit_count, 3);
  assert.equal(dashboard.global.trend[1].auth_profile_completed_count, 1);
  assert.equal(dashboard.conference.trend[1].conference_entry_click_count, 2);
  assert.equal(dashboard.conference.trend[1].conference_trial_click_count, 2);
});

test('getOperationDashboardData returns the merged dashboard payload from the admin cloud function', async () => {
  const fixture = createFakeAdminDb({ pageSize: 10 });
  fixture.seed('admin_sessions', [
    { _id: 'session-1', token: 'admin-token', username: 'admin', expiresAt: Date.now() + 60_000 }
  ]);
  fixture.seed('operation_analytics_events', [
    { _id: 'e1', eventDate: '2026-04-01', eventKey: 'app_visit', scope: 'global', openid: 'o-1' },
    { _id: 'e2', eventDate: '2026-04-02', eventKey: 'conference_entry_click', scope: 'conference', openid: 'o-1' },
    { _id: 'e3', eventDate: '2026-04-02', eventKey: 'conference_entry_click', scope: 'conference', openid: 'o-1' }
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
    {
      _id: 'i1',
      createdAt: new Date('2026-04-02T08:00:00.000Z'),
      phone: '13800138000',
      ticketCount: 1,
      matchSource: 'ticket'
    }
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

    assert.equal(result.code, 0, JSON.stringify(result));
    assert.equal(result.data.global.summary.app_visit_uv.value, 1);
    assert.equal(result.data.global.summary.app_visit_uv.count, 1);
    assert.equal(result.data.conference.summary.conference_matched_user_uv.value, 1);
    assert.equal(result.data.conference.funnel.conference_entry_click_uv.value, 1);
    assert.equal(result.data.conference.funnel.conference_entry_click_uv.count, 2);
    const latestConferenceTrend = result.data.conference.trend.find((row) => row.date === '2026-04-02');
    assert.ok(latestConferenceTrend);
    assert.equal(latestConferenceTrend.conference_entry_click_count, 2);
    assert.equal(result.data.range.rangeType, '7d');
  } finally {
    admin.restore();
  }
});

test('getConferenceConsoleData falls back when home config main doc uses cloudbase missing-doc wording', async () => {
  const fixture = createFakeAdminDb();
  fixture.seed('admin_sessions', [
    { _id: 'session-1', token: 'admin-token', username: 'admin', expiresAt: Date.now() + 60_000 }
  ]);
  fixture.failCollectionReads('conference_home_config', 'document with _id main does not exist');

  const admin = loadAdminMain(fixture.db);

  try {
    const result = await admin.main({
      action: 'getConferenceConsoleData',
      adminToken: 'admin-token'
    });

    assert.equal(result.code, 0, JSON.stringify(result));
    assert.ok(result.data.homeConfig);
  } finally {
    admin.restore();
  }
});

test('saveConferenceHomeConfig omits _id from cloudbase set payload and persists successfully', async () => {
  const fixture = createFakeAdminDb();
  fixture.seed('admin_sessions', [
    { _id: 'session-1', token: 'admin-token', username: 'admin', expiresAt: Date.now() + 60_000 }
  ]);

  const admin = loadAdminMain(fixture.db);

  try {
    const result = await admin.main({
      action: 'saveConferenceHomeConfig',
      adminToken: 'admin-token',
      payload: {
        homeConfig: {
          headline: '年中大课',
          noticeSummary: '首页切到大会模式',
          entryConfig: {
            guide: {
              enabled: true,
              badge: 'NEW'
            }
          }
        }
      }
    });

    assert.equal(result.code, 0, JSON.stringify(result));
    assert.equal(result.data._id, 'main');
    assert.equal(result.data.headline, '年中大课');
    assert.equal(result.data.noticeSummary, '首页切到大会模式');
    assert.equal(result.data.entryConfig.guide.badge, 'NEW');

    const saved = await fixture.db.collection('conference_home_config').doc('main').get();
    assert.equal(saved.data._id, 'main');
    assert.equal(saved.data.headline, '年中大课');
    assert.equal(saved.data.noticeSummary, '首页切到大会模式');
    assert.equal(saved.data.entryConfig.guide.badge, 'NEW');
  } finally {
    admin.restore();
  }
});
