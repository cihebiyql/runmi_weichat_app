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

test('track uses the Shanghai natural day for eventDate across midnight', async () => {
  const fixture = createFakeAnalyticsDb();
  const analytics = loadAnalyticsMain(fixture.db);

  try {
    const result = await analytics.main({
      action: 'track',
      eventKey: 'app_visit',
      scope: 'global',
      pageKey: 'app',
      source: 'app_show',
      eventAt: '2026-04-01T16:30:00.000Z'
    });

    assert.equal(result.code, 0);
    assert.equal(result.data.eventDate, '2026-04-02');
    assert.equal(fixture.getCollection('operation_analytics_events')[0].eventDate, '2026-04-02');
    assert.equal(fixture.getCollection('operation_analytics_daily')[0].date, '2026-04-02');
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
