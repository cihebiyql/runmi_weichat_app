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
const SHANGHAI_TIME_ZONE = 'Asia/Shanghai';
const SHANGHAI_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: SHANGHAI_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
});

cloud.init({ env: ENV_ID });

const db = cloud.database({ env: ENV_ID });

function trim(value) {
  return String(value || '').trim();
}

function toDateKey(input = new Date()) {
  const date = input instanceof Date ? input : new Date(input);
  const parts = SHANGHAI_DATE_FORMATTER.formatToParts(date).reduce((acc, part) => {
    if (part.type !== 'literal') {
      acc[part.type] = part.value;
    }
    return acc;
  }, {});
  return `${parts.year}-${parts.month}-${parts.day}`;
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
