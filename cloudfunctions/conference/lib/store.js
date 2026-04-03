const cloud = require('wx-server-sdk');

const db = cloud.database();

const CONFERENCE_COLLECTIONS = [
  'conference_tickets',
  'conference_whitelist',
  'conference_home_config',
  'conference_guides',
  'conference_announcements',
  'conference_welfare_items',
  'conference_welfare_claims',
  'conference_user_bindings',
  'conference_identity_logs'
];

async function ensureConferenceCollections() {
  if (!db.createCollection) {
    return CONFERENCE_COLLECTIONS;
  }

  await Promise.all(
    CONFERENCE_COLLECTIONS.map(async (name) => {
      try {
        await db.createCollection(name);
      } catch (error) {
        // ignore if collection already exists
      }
    })
  );

  return CONFERENCE_COLLECTIONS;
}

async function upsertBinding({ openid, phone, source }) {
  const collection = db.collection('conference_user_bindings');
  const result = await collection.where({ openid }).limit(1).get();
  const current = result && Array.isArray(result.data) ? result.data[0] : null;
  const updatedAt = db.serverDate();

  if (current && current._id) {
    await collection.doc(current._id).update({
      data: {
        phone,
        phoneSource: source,
        updatedAt
      }
    });

    return {
      ...current,
      phone,
      phoneSource: source,
      updatedAt
    };
  }

  const payload = {
    openid,
    phone,
    phoneSource: source,
    createdAt: updatedAt,
    updatedAt
  };
  const addResult = await collection.add({ data: payload });

  return {
    _id: addResult && addResult._id ? addResult._id : undefined,
    ...payload
  };
}

module.exports = {
  db,
  ensureConferenceCollections,
  upsertBinding
};
