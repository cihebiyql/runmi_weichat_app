const { CONFERENCE_COLLECTIONS } = require('./constants');

const ensureCollection = async (db, name) => {
  if (!db || typeof db.createCollection !== 'function') return;
  try {
    await db.createCollection(name);
  } catch (error) {
    return;
  }
};

const ensureConferenceCollections = async (db) => {
  await Promise.all(
    Object.values(CONFERENCE_COLLECTIONS).map((name) => ensureCollection(db, name))
  );
};

const getTargetCollectionName = (kind) => {
  if (kind === 'whitelist') return CONFERENCE_COLLECTIONS.whitelist;
  return CONFERENCE_COLLECTIONS.tickets;
};

const getTimestamp = (db) => {
  if (db && typeof db.serverDate === 'function') {
    return db.serverDate();
  }
  return new Date();
};

const listDocsByKind = async (collection, kind) => {
  const pageSize = 1000;
  const docs = [];
  let skip = 0;

  while (true) {
    const query = collection
      .where({ kind })
      .orderBy('updatedAt', 'asc')
      .limit(pageSize)
      .skip(skip);
    const res = await query.get();
    const page = Array.isArray(res && res.data) ? res.data : [];
    if (page.length === 0) {
      break;
    }
    docs.push(...page);
    skip += page.length;
  }

  return docs;
};

const removeDocsById = async (collection, docs) => {
  for (const doc of docs) {
    await collection.doc(String(doc._id)).remove();
  }
};

const restoreDocs = async (collection, docs) => {
  for (const doc of docs) {
    const { _id, ...data } = doc;
    await collection.doc(String(_id)).set({ data });
  }
};

const replaceImportBatch = async (db, options = {}) => {
  const kind = String(options.kind || '').trim();
  const batchId = String(options.batchId || '').trim();
  const rows = Array.isArray(options.rows) ? options.rows : [];
  const summary = options.summary && typeof options.summary === 'object' ? options.summary : {};

  if (!kind) {
    throw new Error('kind required');
  }
  if (!batchId) {
    throw new Error('batchId required');
  }

  await ensureConferenceCollections(db);

  const targetCollectionName = getTargetCollectionName(kind);
  const targetCollection = db.collection(targetCollectionName);
  const batchCollection = db.collection(CONFERENCE_COLLECTIONS.importBatches);
  const timestamp = getTimestamp(db);

  const stagedIds = [];
  const removedOldDocs = [];
  const batchDocId = `${kind}:${batchId}`;

  try {
    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index] || {};
      const payload = {
        ...row,
        kind,
        importBatchId: batchId,
        rowIndex: Number(Object.prototype.hasOwnProperty.call(row, 'rowIndex') ? row.rowIndex : index + 1),
        updatedAt: timestamp
      };

      const addRes = await targetCollection.add({ data: payload });
      stagedIds.push(String(addRes && addRes._id ? addRes._id : ''));
    }

    const currentDocs = await listDocsByKind(targetCollection, kind);
    const oldDocs = currentDocs.filter((doc) => !stagedIds.includes(String(doc._id)));

    for (const doc of oldDocs) {
      await targetCollection.doc(String(doc._id)).remove();
      removedOldDocs.push(doc);
    }

    const batchDoc = {
      batchId,
      kind,
      targetCollection: targetCollectionName,
      totalRows: Number(summary.totalRows || rows.length || 0),
      validRows: Number(summary.validRows || rows.length || 0),
      invalidRows: Number(summary.invalidRows || 0),
      storedRows: rows.length,
      failedRows: 0,
      errors: Array.isArray(summary.errors) ? summary.errors : [],
      createdAt: timestamp,
      updatedAt: timestamp
    };

    await batchCollection.doc(batchDocId).set({ data: batchDoc });

    return {
      batchId,
      kind,
      targetCollectionName,
      batchCollectionName: CONFERENCE_COLLECTIONS.importBatches,
      storedRows: rows.length,
      failedRows: 0,
      batchDoc
    };
  } catch (error) {
    const stagedDocs = stagedIds.filter(Boolean).map((id) => ({ _id: id }));
    try {
      await removeDocsById(targetCollection, stagedDocs);
    } catch (rollbackError) {
      // best-effort rollback only
    }

    try {
      await restoreDocs(targetCollection, removedOldDocs);
    } catch (restoreError) {
      // best-effort restore only
    }

    try {
      await batchCollection.doc(batchDocId).remove();
    } catch (cleanupError) {
      // best-effort batch metadata cleanup only
    }

    throw error;
  }
};

module.exports = {
  CONFERENCE_COLLECTIONS,
  ensureConferenceCollections,
  replaceImportBatch
};
