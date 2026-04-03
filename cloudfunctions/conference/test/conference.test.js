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

  const buildPredicate = (type, value) => ({
    __type: type,
    value,
    and(nextPredicate) {
      return {
        __type: 'and',
        predicates: [this, nextPredicate]
      };
    }
  });

  const matchesCondition = (actualValue, expectedValue) => {
    if (!expectedValue || typeof expectedValue !== 'object' || !expectedValue.__type) {
      return actualValue === expectedValue;
    }

    if (expectedValue.__type === 'gt') {
      return actualValue > expectedValue.value;
    }
    if (expectedValue.__type === 'gte') {
      return actualValue >= expectedValue.value;
    }
    if (expectedValue.__type === 'lte') {
      return actualValue <= expectedValue.value;
    }
    if (expectedValue.__type === 'and') {
      return expectedValue.predicates.every((predicate) => matchesCondition(actualValue, predicate));
    }

    return actualValue === expectedValue;
  };

  const matchesQuery = (doc, query) => Object.keys(query || {}).every((key) => matchesCondition(doc[key], query[key]));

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
    },
    command: {
      gt(value) {
        return buildPredicate('gt', value);
      },
      gte(value) {
        return buildPredicate('gte', value);
      },
      lte(value) {
        return buildPredicate('lte', value);
      }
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

function loadAdminMain(fakeDb, context = {}) {
  const indexPath = path.resolve(__dirname, '../../admin/index.js');
  const storePath = path.resolve(__dirname, '../../admin/lib/conference/store.js');
  const contentPath = path.resolve(__dirname, '../../admin/lib/conference/content.js');
  const originalLoad = Module._load;

  delete require.cache[indexPath];
  delete require.cache[storePath];
  delete require.cache[contentPath];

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
    const admin = require(indexPath);
    return {
      main: admin.main,
      restore() {
        Module._load = originalLoad;
        delete require.cache[indexPath];
        delete require.cache[storePath];
        delete require.cache[contentPath];
      }
    };
  } catch (error) {
    Module._load = originalLoad;
    throw error;
  }
}

test('getGuideData returns paginated published guide cards with legacy moduleKey fallback and ignores announcements', async () => {
  const fixture = createFakeConferenceDb({ pageSize: 2 });
  fixture.seed('conference_guides', [
    {
      _id: 'g1',
      moduleKey: 'service_helpdesk',
      cardKey: 'entry-qr',
      sort: 1,
      status: 'published',
      title: 'Entry QR',
      badgeText: '必看',
      isPinned: true
    },
    {
      _id: 'g2',
      moduleKey: 'guide_faq',
      sort: 3,
      status: 'published',
      title: 'FAQ'
    },
    {
      _id: 'g3',
      moduleKey: 'venue_map',
      sort: 4,
      status: 'published',
      title: 'Venue Map'
    },
    {
      _id: 'g4',
      moduleKey: 'draft_notice',
      sort: 2,
      status: 'draft',
      title: 'Draft Only'
    }
  ]);
  fixture.failCollectionReads('conference_announcements', 'announcements should not be queried');
  const conference = loadConferenceMain(fixture.db);

  try {
    const result = await conference.main({ action: 'getGuideData' });

    assert.equal(result.code, 0);
    assert.deepEqual(Object.keys(result.data).sort(), ['cards', 'subtitle', 'title']);
    assert.equal(Array.isArray(result.data.cards), true);
    assert.deepEqual(
      result.data.cards.map((item) => ({
        moduleKey: item.moduleKey,
        cardKey: item.cardKey,
        cardType: item.cardType,
        sort: item.sort
      })),
      [
        {
          moduleKey: 'service_helpdesk',
          cardKey: 'entry-qr',
          cardType: 'service_qr',
          sort: 1
        },
        {
          moduleKey: 'guide_faq',
          cardKey: 'guide_faq',
          cardType: 'faq',
          sort: 3
        },
        {
          moduleKey: 'venue_map',
          cardKey: 'venue_map',
          cardType: 'map',
          sort: 4
        }
      ]
    );
    assert.equal(result.data.sections, undefined);
    assert.equal(result.data.serviceLinks, undefined);
    assert.equal(result.data.announcements, undefined);
  } finally {
    conference.restore();
  }
});

test('saveConferenceGuide accepts new card fields and keeps legacy moduleKey compatibility', async () => {
  const fixture = createFakeConferenceDb();
  fixture.seed('admin_sessions', [
    {
      _id: 'session-1',
      token: 'admin-token',
      username: 'admin',
      expiresAt: Date.now() + 60_000
    }
  ]);
  const admin = loadAdminMain(fixture.db);

  try {
    const saveNewCardResult = await admin.main({
      action: 'saveConferenceGuide',
      adminToken: 'admin-token',
      payload: {
        guide: {
          moduleKey: 'service_helpdesk',
          cardKey: 'entry-qr',
          title: 'Entry QR',
          summary: 'scan here',
          content: 'Use this code at check-in',
          imageUrl: 'https://example.com/entry.png',
          sort: '2',
          status: 'published',
          badgeText: '必看',
          isPinned: true,
          isDefaultExpanded: true,
          contactName: 'Conference Desk',
          contactRole: 'Support',
          actionLabel: 'Open QR'
        }
      }
    });

    assert.equal(saveNewCardResult.code, 0);
    assert.equal(saveNewCardResult.data.cardKey, 'entry-qr');
    assert.equal(saveNewCardResult.data.cardType, 'service_qr');
    assert.equal(saveNewCardResult.data.moduleKey, 'service_helpdesk');
    assert.equal(saveNewCardResult.data.isPinned, true);
    assert.equal(saveNewCardResult.data.groupKey, 'service_qr');

    const saveLegacyResult = await admin.main({
      action: 'saveConferenceGuide',
      adminToken: 'admin-token',
      payload: {
        guide: {
          moduleKey: 'guide_faq',
          title: 'FAQ',
          status: 'published',
          sort: 5
        }
      }
    });

    assert.equal(saveLegacyResult.code, 0);
    assert.equal(saveLegacyResult.data.moduleKey, 'guide_faq');
    assert.equal(saveLegacyResult.data.cardKey, 'guide_faq');
    assert.equal(saveLegacyResult.data.cardType, 'faq');
    assert.equal(saveLegacyResult.data.groupKey, 'faq');

    const saveCardOnlyResult = await admin.main({
      action: 'saveConferenceGuide',
      adminToken: 'admin-token',
      payload: {
        guide: {
          cardKey: 'service-helpdesk',
          cardType: 'service_qr',
          title: 'Helpdesk',
          status: 'published',
          sort: 8
        }
      }
    });

    assert.equal(saveCardOnlyResult.code, 0);
    assert.equal(saveCardOnlyResult.data.cardKey, 'service-helpdesk');
    assert.equal(saveCardOnlyResult.data.moduleKey, '');
    assert.equal(saveCardOnlyResult.data.cardType, 'service_qr');
  } finally {
    admin.restore();
  }
});

test('getHomeData falls back to default config when main config doc is missing with cloudbase wording', async () => {
  const fixture = createFakeConferenceDb();
  fixture.failCollectionReads('conference_home_config', 'document with _id main does not exist');
  const conference = loadConferenceMain(fixture.db);

  try {
    const result = await conference.main({ action: 'getHomeData' });

    assert.equal(result.code, 0);
    assert.equal(result.data._id, 'main');
    assert.ok(result.data.entryConfig);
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
