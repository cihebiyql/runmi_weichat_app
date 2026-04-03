const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const path = require('node:path');

const {
  normalizePhone,
  validateTicketRow,
  validateWhitelistRow,
  summarizeImportResults
} = require('../lib/conference/importers');

test('normalizePhone strips country code and punctuation', () => {
  assert.equal(normalizePhone('+86 138-0013-8000'), '13800138000');
  assert.equal(normalizePhone('8613800138000'), '13800138000');
  assert.equal(normalizePhone('13800138000'), '13800138000');
  assert.equal(normalizePhone(''), '');
});

test('validateTicketRow maps aliases and normalizes required fields', () => {
  const result = validateTicketRow({
    手机号: ' +86 138 0013 8000 ',
    姓名: '刘润',
    票种: 'VIP票',
    票号: 'T-001',
    座位号: 'A-01',
    订单来源: '人工导入',
    分组标识: 'A组',
    状态: '有效',
    备注: '首批'
  });

  assert.equal(result.ok, true);
  assert.equal(result.valid, true);
  assert.deepEqual(result.row, {
    phone: '13800138000',
    name: '刘润',
    ticketType: 'VIP票',
    ticketNo: 'T-001',
    seatNo: 'A-01',
    orderSource: '人工导入',
    groupKey: 'A组',
    status: '有效',
    remark: '首批'
  });
  assert.deepEqual(result.data, result.row);
  assert.deepEqual(result.errors, []);
});

test('validateWhitelistRow reports required field errors', () => {
  const result = validateWhitelistRow({
    姓名: '  ',
    手机号: 'not-a-phone',
    身份类型: '嘉宾'
  });

  assert.equal(result.ok, false);
  assert.equal(result.valid, false);
  assert.deepEqual(result.row, null);
  assert.deepEqual(result.data, null);
  assert.deepEqual(result.errors, ['phone required', 'name required']);
});

test('summarizeImportResults aggregates row outcomes', () => {
  const summary = summarizeImportResults({
    kind: 'ticket',
    batchId: 'batch-001',
    totalRows: 4,
    validRows: 3,
    invalidRows: 1,
    storedRows: 3,
    failedRows: 0,
    errors: [
      {
        rowIndex: 4,
        errors: ['phone required']
      }
    ]
  });

  assert.deepEqual(summary, {
    kind: 'ticket',
    batchId: 'batch-001',
    totalRows: 4,
    validRows: 3,
    invalidRows: 1,
    storedRows: 3,
    failedRows: 0,
    successRows: 3,
    failureRows: 1,
    successRate: 0.75,
    errors: [
      {
        rowIndex: 4,
        errors: ['phone required']
      }
    ]
  });
});

function createFakeConferenceDb({ pageSize = 3 } = {}) {
  const collections = new Map();
  let nextId = 1;
  let failOnAdd = null;
  let failOnRemove = null;
  let removeCallCount = 0;

  const ensureCollection = (name) => {
    if (!collections.has(name)) {
      collections.set(name, []);
    }
    return collections.get(name);
  };

  const cloneDoc = (doc) => JSON.parse(JSON.stringify(doc));

  const matchesQuery = (doc, query) => Object.keys(query || {}).every((key) => {
    const expected = query[key];
    const actual = doc[key];
    if (expected && typeof expected === 'object' && !Array.isArray(expected)) {
      if (Object.prototype.hasOwnProperty.call(expected, '$gt')) {
        return actual > expected.$gt;
      }
      if (Object.prototype.hasOwnProperty.call(expected, '$in')) {
        return Array.isArray(expected.$in) && expected.$in.includes(actual);
      }
      return actual === expected;
    }
    return actual === expected;
  });

  const upsertDoc = (name, id, data) => {
    const docs = ensureCollection(name);
    const index = docs.findIndex((doc) => doc._id === id);
    const nextDoc = { _id: id, ...data };
    if (index >= 0) {
      docs[index] = nextDoc;
    } else {
      docs.push(nextDoc);
    }
    return nextDoc;
  };

  const collectionApi = (name) => ({
    where(query) {
      const state = {
        limit: null,
        skip: 0
      };
      const queryApi = {
        limit(value) {
          state.limit = Number(value);
          return queryApi;
        },
        orderBy() {
          return queryApi;
        },
        skip(value) {
          state.skip = Number(value);
          return queryApi;
        },
        get() {
          const docs = ensureCollection(name).filter((doc) => matchesQuery(doc, query));
          const requestedLimit = Number.isFinite(state.limit) && state.limit > 0 ? state.limit : pageSize;
          const effectiveLimit = Math.max(0, Math.min(requestedLimit, pageSize));
          const start = Number.isFinite(state.skip) && state.skip > 0 ? state.skip : 0;
          return Promise.resolve({ data: docs.slice(start, start + effectiveLimit).map(cloneDoc) });
        },
        remove() {
          const docs = ensureCollection(name);
          const callIndex = removeCallCount;
          removeCallCount += 1;
          if (typeof failOnRemove === 'function' && failOnRemove({ collectionName: name, query, callIndex })) {
            return Promise.reject(new Error('simulated remove failure'));
          }
          let removed = 0;
          for (let index = docs.length - 1; index >= 0; index -= 1) {
            if (matchesQuery(docs[index], query)) {
              docs.splice(index, 1);
              removed += 1;
            }
          }
          return Promise.resolve({ removed });
        }
      };
      return queryApi;
    },
    add({ data }) {
      if (typeof failOnAdd === 'function' && failOnAdd(data)) {
        return Promise.reject(new Error('simulated write failure'));
      }
      const docs = ensureCollection(name);
      const doc = { _id: `doc-${nextId++}`, ...cloneDoc(data) };
      docs.push(doc);
      return Promise.resolve({ _id: doc._id });
    },
    doc(id) {
      return {
        get() {
          const docs = ensureCollection(name);
          const doc = docs.find((item) => item._id === id);
          return Promise.resolve({ data: doc ? cloneDoc(doc) : null });
        },
        set({ data }) {
          upsertDoc(name, id, cloneDoc(data));
          return Promise.resolve();
        },
        update({ data }) {
          const docs = ensureCollection(name);
          const index = docs.findIndex((item) => item._id === id);
          if (index < 0) {
            return Promise.reject(new Error('document not found'));
          }
          docs[index] = { ...docs[index], ...cloneDoc(data) };
          return Promise.resolve();
        },
        remove() {
          const callIndex = removeCallCount;
          removeCallCount += 1;
          if (typeof failOnRemove === 'function') {
            const currentDoc = ensureCollection(name).find((item) => item._id === id) || null;
            if (failOnRemove({ collectionName: name, docId: id, doc: currentDoc, callIndex })) {
              return Promise.reject(new Error('simulated remove failure'));
            }
          }
          const docs = ensureCollection(name);
          const index = docs.findIndex((item) => item._id === id);
          if (index >= 0) {
            docs.splice(index, 1);
          }
          return Promise.resolve();
        }
      };
    }
  });

  const db = {
    command: {
      gt(value) {
        return { $gt: value };
      },
      inc(value) {
        return { $inc: value };
      }
    },
    createCollection(name) {
      ensureCollection(name);
      return Promise.resolve();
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
    collections,
    setFailOnAdd(fn) {
      failOnAdd = fn;
    },
    setFailOnRemove(fn) {
      failOnRemove = fn;
    },
    seedSession(token, expiresAt = Date.now() + 60_000) {
      ensureCollection('admin_sessions').push({
        _id: 'session-1',
        token,
        expiresAt,
        username: 'admin'
      });
    },
    getCollection(name) {
      return ensureCollection(name);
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

test('importConferenceTickets replaces the whole previous batch', async () => {
  const fixture = createFakeConferenceDb();
  fixture.seedSession('admin-token');
  const admin = loadAdminMain(fixture.db);

  try {
    const first = await admin.main({
      action: 'importConferenceTickets',
      adminToken: 'admin-token',
      payload: {
        rows: [
          {
            phone: '13800138000',
            name: 'Alice',
            ticketType: 'VIP',
            ticketNo: 'T-001'
          },
          {
            phone: '13800138001',
            name: 'Bob',
            ticketType: 'VIP',
            ticketNo: 'T-002'
          }
        ]
      }
    });

    const second = await admin.main({
      action: 'importConferenceTickets',
      adminToken: 'admin-token',
      payload: {
        rows: [
          {
            phone: '13800138000',
            name: 'Alice',
            ticketType: 'VIP',
            ticketNo: 'T-003'
          }
        ]
      }
    });

    assert.equal(first.code, 0);
    assert.equal(second.code, 0);
    assert.equal(fixture.getCollection('conference_tickets').length, 1);
    assert.equal(fixture.getCollection('conference_tickets')[0].ticketNo, 'T-003');
    assert.equal(fixture.getCollection('conference_tickets')[0].phone, '13800138000');
  } finally {
    admin.restore();
  }
});

test('importConferenceTickets removes stale rows beyond the first page', async () => {
  const fixture = createFakeConferenceDb({ pageSize: 3 });
  fixture.seedSession('admin-token');
  const admin = loadAdminMain(fixture.db);

  try {
    const first = await admin.main({
      action: 'importConferenceTickets',
      adminToken: 'admin-token',
      payload: {
        rows: [
          { phone: '13800138000', name: 'Alice', ticketType: 'VIP', ticketNo: 'T-001' },
          { phone: '13800138001', name: 'Bob', ticketType: 'VIP', ticketNo: 'T-002' },
          { phone: '13800138002', name: 'Carol', ticketType: 'VIP', ticketNo: 'T-003' },
          { phone: '13800138003', name: 'David', ticketType: 'VIP', ticketNo: 'T-004' },
          { phone: '13800138004', name: 'Eve', ticketType: 'VIP', ticketNo: 'T-005' }
        ]
      }
    });

    const second = await admin.main({
      action: 'importConferenceTickets',
      adminToken: 'admin-token',
      payload: {
        rows: [
          { phone: '13800138000', name: 'Alice', ticketType: 'VIP', ticketNo: 'T-999' }
        ]
      }
    });

    assert.equal(first.code, 0);
    assert.equal(second.code, 0);
    const docs = fixture.getCollection('conference_tickets');
    assert.equal(docs.length, 1);
    assert.deepEqual(
      docs.map((doc) => doc.ticketNo),
      ['T-999']
    );
  } finally {
    admin.restore();
  }
});

test('importConferenceTickets keeps same-phone multi-ticket rows', async () => {
  const fixture = createFakeConferenceDb();
  fixture.seedSession('admin-token');
  const admin = loadAdminMain(fixture.db);

  try {
    const result = await admin.main({
      action: 'importConferenceTickets',
      adminToken: 'admin-token',
      payload: {
        rows: [
          {
            phone: '13800138000',
            name: 'Alice',
            ticketType: 'VIP',
            ticketNo: 'T-001'
          },
          {
            phone: '13800138000',
            name: 'Bob',
            ticketType: 'VIP',
            ticketNo: 'T-002'
          }
        ]
      }
    });

    assert.equal(result.code, 0);
    const docs = fixture.getCollection('conference_tickets');
    assert.equal(docs.length, 2);
    assert.deepEqual(
      docs.map((doc) => doc.ticketNo).sort(),
      ['T-001', 'T-002']
    );
  } finally {
    admin.restore();
  }
});

test('importConferenceTickets rolls back staged writes when a write fails', async () => {
  const fixture = createFakeConferenceDb();
  fixture.seedSession('admin-token');
  fixture.setFailOnAdd((row) => row.ticketNo === 'T-002');
  const admin = loadAdminMain(fixture.db);

  try {
    const result = await admin.main({
      action: 'importConferenceTickets',
      adminToken: 'admin-token',
      payload: {
        rows: [
          {
            phone: '13800138000',
            name: 'Alice',
            ticketType: 'VIP',
            ticketNo: 'T-001'
          },
          {
            phone: '13800138001',
            name: 'Bob',
            ticketType: 'VIP',
            ticketNo: 'T-002'
          }
        ]
      }
    });

    assert.notEqual(result.code, 0);
    assert.equal(fixture.getCollection('conference_tickets').length, 0);
  } finally {
    admin.restore();
  }
});

test('importConferenceTickets errors when cleanup fails and leaves no staged rows', async () => {
  const fixture = createFakeConferenceDb();
  fixture.seedSession('admin-token');
  const admin = loadAdminMain(fixture.db);

  try {
    const first = await admin.main({
      action: 'importConferenceTickets',
      adminToken: 'admin-token',
      payload: {
        rows: [
          {
            phone: '13800138000',
            name: 'Alice',
            ticketType: 'VIP',
            ticketNo: 'T-001'
          },
          {
            phone: '13800138001',
            name: 'Bob',
            ticketType: 'VIP',
            ticketNo: 'T-002'
          }
        ]
      }
    });

    assert.equal(first.code, 0);

    fixture.setFailOnRemove(({ collectionName, callIndex }) => collectionName === 'conference_tickets' && callIndex === 0);

    const second = await admin.main({
      action: 'importConferenceTickets',
      adminToken: 'admin-token',
      payload: {
        batchId: 'batch-2',
        rows: [
          {
            phone: '13800138000',
            name: 'Alice',
            ticketType: 'VIP',
            ticketNo: 'T-003'
          }
        ]
      }
    });

    assert.notEqual(second.code, 0);
    const docs = fixture.getCollection('conference_tickets');
    assert.equal(docs.length, 2);
    assert.deepEqual(
      docs.map((doc) => doc.ticketNo).sort(),
      ['T-001', 'T-002']
    );
  } finally {
    admin.restore();
  }
});

test('importConferenceTickets preserves original rowIndex and error rowIndex', async () => {
  const fixture = createFakeConferenceDb();
  fixture.seedSession('admin-token');
  const admin = loadAdminMain(fixture.db);

  try {
    const result = await admin.main({
      action: 'importConferenceTickets',
      adminToken: 'admin-token',
      payload: {
        rows: [
          {
            rowIndex: 7,
            phone: '13800138002',
            name: 'Carol',
            ticketType: 'VIP',
            ticketNo: 'T-003'
          },
          {
            rowIndex: 8,
            phone: '',
            name: '',
            ticketType: 'VIP'
          }
        ]
      }
    });

    assert.equal(result.code, 0);
    assert.equal(fixture.getCollection('conference_tickets').length, 1);
    assert.equal(fixture.getCollection('conference_tickets')[0].rowIndex, 7);
    assert.equal(result.data.errors[0].rowIndex, 8);
    assert.equal(result.data.batchDoc.errors[0].rowIndex, 8);
  } finally {
    admin.restore();
  }
});
