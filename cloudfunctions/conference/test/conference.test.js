const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const path = require('node:path');

const {
  mergeAdmissionMatches,
  buildAdmissionResponse
} = require('../lib/admission');
const {
  buildHomeResponse,
  buildWelfareResponse
} = require('../lib/content');

test('mergeAdmissionMatches keeps ticket and whitelist results in one list', () => {
  const matches = mergeAdmissionMatches({
    tickets: [
      {
        name: 'Alice',
        ticketType: 'VIP',
        ticketNo: 'T-001',
        seatNo: 'A01',
        remark: 'ticket'
      }
    ],
    whitelist: [
      {
        name: 'Bob',
        identityType: 'Guest',
        ticketNo: 'W-001',
        seatNo: 'B02',
        remark: 'whitelist'
      }
    ]
  });

  assert.equal(matches.length, 2);
  assert.equal(matches[0].source, 'ticket');
  assert.equal(matches[1].source, 'whitelist');
});

test('buildAdmissionResponse returns empty fallback when no records exist', () => {
  const response = buildAdmissionResponse({
    phone: '13800138000',
    matches: []
  });

  assert.equal(response.matchResult, 'none');
  assert.equal(response.fallback.type, 'contact');
});

test('buildHomeResponse always returns three entry keys', () => {
  const home = buildHomeResponse({
    entryConfig: {
      guide: {
        enabled: false
      }
    }
  });

  assert.deepEqual(
    Object.keys(home.entryConfig),
    ['admission', 'guide', 'welfare']
  );
});

test('buildWelfareResponse marks closed cards as pending', () => {
  const response = buildWelfareResponse({
    items: [
      {
        welfareKey: 'gift',
        isOpen: false
      }
    ]
  });

  assert.equal(response.items[0].buttonState, 'pending');
});

function createFakeConferenceDb({ pageSize = 2 } = {}) {
  const collections = new Map();
  const getFailures = new Map();
  const delayedAddCollections = new Set();
  let nextId = 1;

  const ensureCollection = (name) => {
    if (!collections.has(name)) {
      collections.set(name, []);
    }
    return collections.get(name);
  };

  const clone = (value) => JSON.parse(JSON.stringify(value));

  const matchesQuery = (doc, query) => Object.keys(query || {}).every((key) => doc[key] === query[key]);

  const sortDocs = (docs, sortField, sortDirection) => {
    if (!sortField) {
      return docs;
    }

    const direction = sortDirection === 'desc' ? -1 : 1;
    return [...docs].sort((left, right) => {
      if (left[sortField] === right[sortField]) {
        return 0;
      }
      return left[sortField] > right[sortField] ? direction : -direction;
    });
  };

  const maybeThrowGet = (name) => {
    if (getFailures.has(name)) {
      throw new Error(getFailures.get(name));
    }
  };

  const collectionApi = (name) => ({
    where(query) {
      const state = {
        limit: null,
        skip: 0,
        sortField: null,
        sortDirection: 'asc'
      };
      const queryApi = {
        limit(value) {
          state.limit = Number(value);
          return queryApi;
        },
        skip(value) {
          state.skip = Number(value);
          return queryApi;
        },
        orderBy(field, direction) {
          state.sortField = field;
          state.sortDirection = direction || 'asc';
          return queryApi;
        },
        async get() {
          maybeThrowGet(name);
          const docs = sortDocs(
            ensureCollection(name).filter((doc) => matchesQuery(doc, query)),
            state.sortField,
            state.sortDirection
          );
          const requestedLimit = Number.isFinite(state.limit) && state.limit > 0 ? state.limit : pageSize;
          const start = Number.isFinite(state.skip) && state.skip > 0 ? state.skip : 0;
          const effectiveLimit = Math.max(0, Math.min(requestedLimit, pageSize));
          return {
            data: docs.slice(start, start + effectiveLimit).map(clone)
          };
        }
      };
      return queryApi;
    },
    orderBy(field, direction) {
      return collectionApi(name).where({}).orderBy(field, direction);
    },
    async add({ data }) {
      const docs = ensureCollection(name);
      if (delayedAddCollections.has(name)) {
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      const doc = {
        _id: `doc-${nextId++}`,
        ...clone(data)
      };
      docs.push(doc);
      return { _id: doc._id };
    },
    doc(id) {
      return {
        async get() {
          maybeThrowGet(name);
          const docs = ensureCollection(name);
          const doc = docs.find((item) => item._id === id);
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
        },
        async update({ data }) {
          const docs = ensureCollection(name);
          const index = docs.findIndex((item) => item._id === id);
          if (index < 0) {
            throw new Error('document not found');
          }
          docs[index] = {
            ...docs[index],
            ...clone(data)
          };
          return { updated: 1 };
        }
      };
    }
  });

  const db = {
    async createCollection(name) {
      ensureCollection(name);
      return {};
    },
    collection(name) {
      ensureCollection(name);
      return collectionApi(name);
    },
    serverDate() {
      return new Date('2026-03-31T00:00:00.000Z');
    }
  };

  return {
    db,
    seed(name, docs) {
      collections.set(name, docs.map((doc, index) => ({
        _id: doc._id || `${name}-${index + 1}`,
        ...clone(doc)
      })));
    },
    getCollection(name) {
      return ensureCollection(name);
    },
    failCollectionReads(name, message) {
      getFailures.set(name, message || 'simulated get failure');
    },
    delayAdds(name) {
      delayedAddCollections.add(name);
    }
  };
}

function loadConferenceMain(fakeDb, context = { OPENID: 'openid-1' }) {
  const indexPath = path.resolve(__dirname, '../index.js');
  const storePath = path.resolve(__dirname, '../lib/store.js');
  const originalLoad = Module._load;

  delete require.cache[indexPath];
  delete require.cache[storePath];

  Module._load = function patchedLoad(request, parent, isMain) {
    if (request === 'wx-server-sdk') {
      return {
        init() {},
        database() {
          return fakeDb;
        },
        getWXContext() {
          return context;
        },
        openapi: {
          phonenumber: {
            async getPhoneNumber() {
              return {
                phoneInfo: {
                  phoneNumber: '13800138000'
                }
              };
            }
          }
        }
      };
    }
    return originalLoad.call(this, request, parent, isMain);
  };

  try {
    const conference = require(indexPath);
    return {
      main: conference.main,
      restore() {
        Module._load = originalLoad;
        delete require.cache[indexPath];
        delete require.cache[storePath];
      }
    };
  } catch (error) {
    Module._load = originalLoad;
    throw error;
  }
}

test('getGuideData returns all paginated guide records and separates service links', async () => {
  const fixture = createFakeConferenceDb({ pageSize: 2 });
  fixture.seed('conference_guides', [
    { _id: 'g1', moduleKey: 'agenda', sort: 1, title: 'Agenda' },
    { _id: 'g2', moduleKey: 'service_helpdesk', sort: 2, title: 'Helpdesk' },
    { _id: 'g3', moduleKey: 'traffic', sort: 3, title: 'Traffic' },
    { _id: 'g4', moduleKey: 'service_map', sort: 4, title: 'Map' }
  ]);
  fixture.seed('conference_announcements', [
    { _id: 'a1', sort: 1, title: 'Notice 1' },
    { _id: 'a2', sort: 2, title: 'Notice 2' },
    { _id: 'a3', sort: 3, title: 'Notice 3' }
  ]);
  const conference = loadConferenceMain(fixture.db);

  try {
    const result = await conference.main({ action: 'getGuideData' });

    assert.equal(result.code, 0);
    assert.deepEqual(
      result.data.sections.map((item) => item.moduleKey),
      ['agenda', 'traffic']
    );
    assert.deepEqual(
      result.data.serviceLinks.map((item) => item.moduleKey),
      ['service_helpdesk', 'service_map']
    );
    assert.equal(result.data.announcements.length, 3);
  } finally {
    conference.restore();
  }
});

test('claimWelfare is idempotent under concurrent requests', async () => {
  const fixture = createFakeConferenceDb();
  fixture.seed('conference_user_bindings', [
    { _id: 'bind-1', openid: 'openid-1', phone: '13800138000', phoneSource: 'manual' }
  ]);
  fixture.seed('conference_welfare_items', [
    { _id: 'w1', welfareKey: 'gift', sort: 1, isOpen: true, status: 'published' }
  ]);
  fixture.delayAdds('conference_welfare_claims');
  const conference = loadConferenceMain(fixture.db);

  try {
    const [first, second] = await Promise.all([
      conference.main({ action: 'claimWelfare', welfareKey: 'gift' }),
      conference.main({ action: 'claimWelfare', welfareKey: 'gift' })
    ]);

    assert.equal(first.code, 0);
    assert.equal(second.code, 0);
    assert.equal(fixture.getCollection('conference_welfare_claims').length, 1);
  } finally {
    conference.restore();
  }
});

test('getGuideData returns non-zero when guide query fails', async () => {
  const fixture = createFakeConferenceDb();
  fixture.failCollectionReads('conference_guides', 'guide query failed');
  const conference = loadConferenceMain(fixture.db);

  try {
    const result = await conference.main({ action: 'getGuideData' });

    assert.notEqual(result.code, 0);
  } finally {
    conference.restore();
  }
});

test('getWelfareData only marks claimed records with claimStatus claimed', async () => {
  const fixture = createFakeConferenceDb();
  fixture.seed('conference_welfare_items', [
    { _id: 'w1', welfareKey: 'gift-a', sort: 1, isOpen: true },
    { _id: 'w2', welfareKey: 'gift-b', sort: 2, isOpen: true }
  ]);
  fixture.seed('conference_welfare_claims', [
    { _id: 'c1', openid: 'openid-1', welfareKey: 'gift-a', claimStatus: 'pending' },
    { _id: 'c2', openid: 'openid-1', welfareKey: 'gift-b', claimStatus: 'claimed' }
  ]);
  const conference = loadConferenceMain(fixture.db);

  try {
    const result = await conference.main({ action: 'getWelfareData' });

    assert.equal(result.code, 0);
    assert.equal(result.data.items[0].claimed, false);
    assert.equal(result.data.items[1].claimed, true);
  } finally {
    conference.restore();
  }
});

test('getWelfareData hides draft welfare items', async () => {
  const fixture = createFakeConferenceDb();
  fixture.seed('conference_welfare_items', [
    { _id: 'w1', welfareKey: 'gift-a', sort: 1, isOpen: true, status: 'published' },
    { _id: 'w2', welfareKey: 'gift-b', sort: 2, isOpen: true, status: 'draft' }
  ]);
  const conference = loadConferenceMain(fixture.db);

  try {
    const result = await conference.main({ action: 'getWelfareData' });

    assert.equal(result.code, 0);
    assert.deepEqual(result.data.items.map((item) => item.welfareKey), ['gift-a']);
  } finally {
    conference.restore();
  }
});

test('claimWelfare rejects draft welfare items', async () => {
  const fixture = createFakeConferenceDb();
  fixture.seed('conference_welfare_items', [
    { _id: 'w1', welfareKey: 'gift-a', sort: 1, isOpen: true, status: 'draft' }
  ]);
  const conference = loadConferenceMain(fixture.db);

  try {
    const result = await conference.main({ action: 'claimWelfare', welfareKey: 'gift-a' });

    assert.equal(result.code, 400);
    assert.equal(fixture.getCollection('conference_welfare_claims').length, 0);
  } finally {
    conference.restore();
  }
});

test('claimWelfare rejects closed welfare items', async () => {
  const fixture = createFakeConferenceDb();
  fixture.seed('conference_welfare_items', [
    { _id: 'w1', welfareKey: 'gift-a', sort: 1, isOpen: false, status: 'published' }
  ]);
  const conference = loadConferenceMain(fixture.db);

  try {
    const result = await conference.main({ action: 'claimWelfare', welfareKey: 'gift-a' });

    assert.equal(result.code, 400);
    assert.equal(fixture.getCollection('conference_welfare_claims').length, 0);
  } finally {
    conference.restore();
  }
});
