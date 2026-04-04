const cloud = require('wx-server-sdk');
const crypto = require('crypto');
const https = require('https');
const conferenceImporters = require('./lib/conference/importers');
const conferenceStore = require('./lib/conference/store');
const {
  normalizeConferenceHomeConfig,
  normalizeConferenceGuideItem,
  normalizeConferenceWelfareItem
} = require('./lib/conference/content');
const {
  buildDashboardRange,
  buildOperationDashboardData
} = require('./lib/operation-dashboard');

const ENV_ID = 'cloud1-2g03b7kc5ac8bbb8';

cloud.init({ env: ENV_ID });

const db = cloud.database({ env: ENV_ID });
const _ = db.command;

const ADMIN_USERNAME = 'admin';
const DEFAULT_PASSWORD = 'admin123';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const SHANGHAI_OFFSET_MS = 8 * 60 * 60 * 1000;
const TOUTIAO_POST_RE = /(\u5934\u6761\u6587\u7ae0|\u4eca\u65e5\u5934\u6761|weibo\.com\/ttarticle|\/ttarticle\/)/i;
const LINK_LABEL_RE = /(\u5fae\u535a\u539f\u6587|\u67e5\u770b\u8be6\u60c5)/g;
const TRAILING_ORIGINAL_RE = /(\s|\u3000)*\u539f\u56fe\s*$/;
const WEIBO_MEDIA_SUFFIX_RE = /(\s|\u3000)*[\u4e00-\u9fa5A-Za-z0-9_]{1,30}\u7684\u5fae\u535a(?:\u89c6\u9891|\u76f4\u64ad)(\s|\u3000)*/g;
const GROUP_IMAGES_HINT_RE = /(?:\s|\u3000)*\[\u7ec4\u56fe\u5171\d+\u5f20\](?:\s|\u3000)*/g;

const formatShanghaiDateTime = (input = new Date()) => {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return '';
  const utcMs = date.getTime() + (date.getTimezoneOffset() * 60 * 1000);
  const shanghaiDate = new Date(utcMs + SHANGHAI_OFFSET_MS);
  const year = shanghaiDate.getUTCFullYear();
  const month = String(shanghaiDate.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shanghaiDate.getUTCDate()).padStart(2, '0');
  const hour = String(shanghaiDate.getUTCHours()).padStart(2, '0');
  const minute = String(shanghaiDate.getUTCMinutes()).padStart(2, '0');
  return `${year}-${month}-${day} ${hour}:${minute}`;
};

const parseShanghaiDateTime = (text) => {
  const raw = String(text || '').trim();
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})$/);
  if (!match) return null;
  const iso = `${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:00+08:00`;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
};

const normalizeLinkObjects = (links = []) => {
  if (!Array.isArray(links)) return [];
  const seen = new Set();
  return links.map((item) => {
    if (!item) return null;
    if (typeof item === 'string') {
      const url = item.trim();
      if (!url || seen.has(url)) return null;
      seen.add(url);
      return { url, text: '' };
    }
    if (typeof item === 'object') {
      const url = String(item.url || item.href || '').trim();
      if (!url || seen.has(url)) return null;
      seen.add(url);
      const text = String(item.text || item.label || item.title || '').trim();
      return { url, text };
    }
    return null;
  }).filter(Boolean);
};

const sanitizePostContent = (rawContent) => {
  return String(rawContent || '')
    .replace(TRAILING_ORIGINAL_RE, '')
    .replace(WEIBO_MEDIA_SUFFIX_RE, '')
    .replace(GROUP_IMAGES_HINT_RE, '')
    .replace(/\[([^\]\n]{1,80})\]\((https?:\/\/[^\s)]+)\)/ig, '$1')
    .replace(/https?:\/\/[^\s]+/ig, '')
    .replace(LINK_LABEL_RE, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
};

const shouldHideImportedPost = (item = {}) => {
  const fragments = [
    item && item.content,
    item && item.link,
    item && item.linkText,
    item && item.article_url,
    item && item.articleUrl,
    item && item.weibo_url,
    item && item.weiboUrl
  ];

  if (Array.isArray(item && item.links)) {
    item.links.forEach((linkItem) => {
      if (!linkItem) return;
      if (typeof linkItem === 'string') {
        fragments.push(linkItem);
        return;
      }
      if (typeof linkItem === 'object') {
        fragments.push(linkItem.url || '', linkItem.href || '', linkItem.text || '', linkItem.label || '');
      }
    });
  }

  const joined = fragments.filter(Boolean).join(' ');
  return TOUTIAO_POST_RE.test(joined);
};

const downloadJsonByUrl = (url) => new Promise((resolve, reject) => {
  https.get(url, (res) => {
    const { statusCode = 0 } = res;
    if (statusCode >= 300 && statusCode < 400 && res.headers.location) {
      return resolve(downloadJsonByUrl(res.headers.location));
    }
    if (statusCode < 200 || statusCode >= 300) {
      res.resume();
      return reject(new Error(`http status ${statusCode}`));
    }
    const chunks = [];
    res.on('data', chunk => chunks.push(chunk));
    res.on('end', () => {
      try {
        const content = Buffer.concat(chunks).toString('utf8');
        resolve(JSON.parse(content));
      } catch (error) {
        reject(error);
      }
    });
  }).on('error', reject);
});

const DEFAULT_CONFIG = {
  homeTab: 'timeline',
  modules: {
    timeline: true,
    chat: false,
    member: false
  },
  adminEntry: false,
  ai: {
    enabled: false,
    systemPrompt: '',
    apiBase: '',
    model: '',
    temperature: 0.7
  },
  member: {
    enabled: true
  },
  tabBar: {
    firstText: '朋友圈',
    secondText: '知识红包',
    secondType: 'page',
    secondUrl: '',
    secondAppId: '',
    secondPath: '',
    secondPagePath: '/pages/liurun/liurun'
  },
  cover: {
    imageFileId: '',
    imageUrl: ''
  },
  redPacket: {
    imageFileId: '',
    imageUrl: ''
  }
};

const ensureCollection = async (name) => {
  if (!db.createCollection) return;
  try {
    await db.createCollection(name);
  } catch (error) {
    // ignore if exists
  }
};

const hashPassword = (password, salt) => {
  return crypto.pbkdf2Sync(password, salt, 120000, 32, 'sha256').toString('hex');
};

const safeEqual = (a, b) => {
  if (!a || !b) return false;
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

const ensureAdminUser = async () => {
  await ensureCollection('admin_users');
  const users = db.collection('admin_users');
  const res = await users.where({ username: ADMIN_USERNAME }).limit(1).get().catch(() => ({ data: [] }));
  if (res.data && res.data.length > 0) {
    return res.data[0];
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = hashPassword(DEFAULT_PASSWORD, salt);
  const doc = {
    username: ADMIN_USERNAME,
    salt,
    hash,
    isDefault: true,
    createdAt: db.serverDate(),
    updatedAt: db.serverDate()
  };
  await users.add({ data: doc });
  return doc;
};

const createSession = async (username) => {
  await ensureCollection('admin_sessions');
  const sessions = db.collection('admin_sessions');
  const token = crypto.randomBytes(24).toString('hex');
  const expiresAt = Date.now() + SESSION_TTL_MS;
  await sessions.add({
    data: {
      token,
      username,
      expiresAt,
      createdAt: db.serverDate()
    }
  });
  return { token, expiresAt };
};

const getSession = async (token) => {
  if (!token) return null;
  await ensureCollection('admin_sessions');
  const sessions = db.collection('admin_sessions');
  const res = await sessions
    .where({ token: String(token), expiresAt: _.gt(Date.now()) })
    .limit(1)
    .get()
    .catch(() => ({ data: [] }));
  return res.data && res.data.length > 0 ? res.data[0] : null;
};

const requireAdmin = async (token) => {
  const session = await getSession(token);
  if (!session) {
    const err = new Error('unauthorized');
    err.code = 403;
    throw err;
  }
  return session;
};

const ensureConfig = async () => {
  await ensureCollection('app_config');
  const collection = db.collection('app_config');
  let doc = null;
  try {
    const res = await collection.doc('main').get();
    doc = res && res.data ? res.data : null;
  } catch (error) {
    doc = null;
  }

  if (!doc) {
    const payload = {
      ...DEFAULT_CONFIG,
      createdAt: db.serverDate(),
      updatedAt: db.serverDate()
    };
    await collection.doc('main').set({ data: payload });
    return payload;
  }

  return {
    ...DEFAULT_CONFIG,
    ...doc,
    modules: { ...DEFAULT_CONFIG.modules, ...(doc.modules || {}) },
    ai: { ...DEFAULT_CONFIG.ai, ...(doc.ai || {}) },
    member: { ...DEFAULT_CONFIG.member, ...(doc.member || {}) },
    tabBar: { ...DEFAULT_CONFIG.tabBar, ...(doc.tabBar || {}) },
    cover: { ...DEFAULT_CONFIG.cover, ...(doc.cover || {}) },
    redPacket: { ...DEFAULT_CONFIG.redPacket, ...(doc.redPacket || {}) }
  };
};

const sanitizeUpdate = (payload, currentConfig) => {
  const update = {};
  if (!payload || typeof payload !== 'object') return update;

  if (typeof payload.homeTab === 'string') {
    const allowed = ['timeline', 'chat', 'member', 'midyear'];
    if (allowed.includes(payload.homeTab)) {
      update.homeTab = payload.homeTab;
    }
  }

  if (payload.modules && typeof payload.modules === 'object') {
    const base = (currentConfig && currentConfig.modules) ? currentConfig.modules : DEFAULT_CONFIG.modules;
    update.modules = {
      ...base,
      ...payload.modules
    };
    Object.keys(update.modules).forEach((key) => {
      update.modules[key] = Boolean(update.modules[key]);
    });
  }

  if (typeof payload.adminEntry === 'boolean') {
    update.adminEntry = payload.adminEntry;
  }

  if (payload.ai && typeof payload.ai === 'object') {
    update.ai = {
      ...(currentConfig && currentConfig.ai ? currentConfig.ai : DEFAULT_CONFIG.ai),
      ...payload.ai
    };
  }

  if (payload.member && typeof payload.member === 'object') {
    update.member = {
      ...(currentConfig && currentConfig.member ? currentConfig.member : DEFAULT_CONFIG.member),
      ...payload.member
    };
  }

  if (payload.tabBar && typeof payload.tabBar === 'object') {
    const current = (currentConfig && currentConfig.tabBar) ? currentConfig.tabBar : DEFAULT_CONFIG.tabBar;
    const next = {
      ...current,
      ...payload.tabBar
    };

    if (typeof next.firstText !== 'string' || !next.firstText.trim()) {
      next.firstText = current.firstText;
    }
    if (typeof next.secondText !== 'string' || !next.secondText.trim()) {
      next.secondText = current.secondText;
    }
    if (!['webview', 'miniprogram', 'page'].includes(String(next.secondType || ''))) {
      next.secondType = current.secondType;
    }

    next.firstText = String(next.firstText || current.firstText).trim().slice(0, 12);
    next.secondText = String(next.secondText || current.secondText).trim().slice(0, 12);
    next.secondUrl = String(next.secondUrl || '').trim();
    next.secondAppId = String(next.secondAppId || '').trim();
    next.secondPath = String(next.secondPath || '').trim();
    next.secondPagePath = String(next.secondPagePath || '').trim();

    update.tabBar = next;
  }

  if (payload.redPacket && typeof payload.redPacket === 'object') {
    const current = (currentConfig && currentConfig.redPacket) ? currentConfig.redPacket : DEFAULT_CONFIG.redPacket;
    const next = {
      ...current,
      ...payload.redPacket
    };

    next.imageFileId = String(next.imageFileId || '').trim();
    next.imageUrl = String(next.imageUrl || '').trim();
    update.redPacket = next;
  }

  if (payload.cover && typeof payload.cover === 'object') {
    const current = (currentConfig && currentConfig.cover) ? currentConfig.cover : DEFAULT_CONFIG.cover;
    const next = {
      ...current,
      ...payload.cover
    };

    next.imageFileId = String(next.imageFileId || '').trim();
    next.imageUrl = String(next.imageUrl || '').trim();
    update.cover = next;
  }

  return update;
};

const normalizeImageSource = (item) => {
  if (!item) return '';
  if (typeof item === 'string') return item.trim();
  if (typeof item === 'object') {
    return String(
      item.value ||
      item.fileId ||
      item.fileID ||
      item.cloudId ||
      item.url ||
      item.src ||
      item.path ||
      ''
    ).trim();
  }
  return '';
};

const uniqueImageSources = (list = []) => {
  const seen = new Set();
  const result = [];
  list.forEach((item) => {
    const value = normalizeImageSource(item);
    if (!value || seen.has(value)) return;
    seen.add(value);
    result.push(value);
  });
  return result;
};

const buildImageSources = (post) => {
  if (!post) return [];
  const entries = Array.isArray(post.imageEntries) ? post.imageEntries : [];
  const images = Array.isArray(post.images) ? post.images : [];
  const fileIds = Array.isArray(post.imageFileIds) ? post.imageFileIds : [];

  const merged = [];
  if (entries.length > 0) merged.push(...entries);
  if (images.length > 0) merged.push(...images);
  if (fileIds.length > 0) merged.push(...fileIds);

  return uniqueImageSources(merged);
};

const STORAGE_BASE_URL = 'https://636c-cloud1-2g03b7kc5ac8bbb8-1402150671.tcb.qcloud.la';
const fileIdToPublicUrl = (fileId) => {
  if (!fileId || typeof fileId !== 'string') return '';
  if (!fileId.startsWith('cloud://')) return fileId;
  const path = fileId.replace(/^cloud:\/\/[^/]+\//, '');
  if (!path) return '';
  return `${STORAGE_BASE_URL}/${path}`;
};

const normalizeLikes = (likes = []) => {
  if (!Array.isArray(likes)) return [];
  return likes.map((item) => {
    if (typeof item === 'string') {
      return {
        openid: '',
        nickname: item,
        avatarUrl: '',
        avatarFileId: '',
        isPublic: false
      };
    }
    if (item && typeof item === 'object') {
      return {
        openid: String(item.openid || ''),
        nickname: String(item.nickname || item.name || item.user || ''),
        avatarUrl: String(item.avatarUrl || item.avatar || ''),
        avatarFileId: String(item.avatarFileId || ''),
        isPublic: Boolean(item.isPublic)
      };
    }
    return null;
  }).filter(Boolean);
};

const readConferenceImportRows = (payload = {}) => {
  if (Array.isArray(payload.rows)) return payload.rows;
  if (Array.isArray(payload.items)) return payload.items;
  if (Array.isArray(payload.data)) return payload.data;
  return [];
};

const runConferenceImport = async ({ kind, payload }) => {
  const rows = readConferenceImportRows(payload);
  if (rows.length === 0) {
    const err = new Error('rows required');
    err.code = 400;
    throw err;
  }

  const batchId = String(payload.batchId || payload.importBatchId || '').trim() || crypto.randomBytes(8).toString('hex');
  const validator = kind === 'whitelist'
    ? conferenceImporters.validateWhitelistRow
    : conferenceImporters.validateTicketRow;

  const validatedRows = rows.map((row, index) => {
    const result = validator(row);
    return {
      ...result,
      rowIndex: Object.prototype.hasOwnProperty.call(row || {}, 'rowIndex')
        ? Number(row.rowIndex)
        : index + 1
    };
  });

  const validRows = validatedRows.filter((item) => item.valid);
  const invalidRows = validatedRows.filter((item) => !item.valid);
  const summaryInput = {
    kind,
    batchId,
    totalRows: rows.length,
    validRows: validRows.length,
    invalidRows: invalidRows.length,
    storedRows: validRows.length,
    failedRows: 0,
    errors: invalidRows.map((item) => ({
      rowIndex: item.rowIndex,
      errors: item.errors
    }))
  };

  const writeResult = await conferenceStore.replaceImportBatch(db, {
    kind,
    batchId,
    rows: validRows.map((item) => ({
      ...item.row,
      rowIndex: item.rowIndex
    })),
    summary: summaryInput
  });

  const summary = conferenceImporters.summarizeImportResults({
    ...summaryInput,
    storedRows: writeResult.storedRows,
    failedRows: writeResult.failedRows
  });

  return {
    code: 0,
    message: 'ok',
    data: {
      ...summary,
      targetCollection: writeResult.targetCollectionName,
      batchDoc: writeResult.batchDoc
    }
  };
};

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

const CONFERENCE_EXTRA_COLLECTIONS = [
  CONFERENCE_ADMIN_COLLECTIONS.homeConfig,
  CONFERENCE_ADMIN_COLLECTIONS.guides,
  CONFERENCE_ADMIN_COLLECTIONS.announcements,
  CONFERENCE_ADMIN_COLLECTIONS.welfareItems,
  CONFERENCE_ADMIN_COLLECTIONS.claims,
  CONFERENCE_ADMIN_COLLECTIONS.identityLogs,
  CONFERENCE_ADMIN_COLLECTIONS.analyticsEvents,
  CONFERENCE_ADMIN_COLLECTIONS.analyticsDaily
];

const trimConferenceString = (value) => String(value || '').trim();
const normalizeConferenceSort = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const normalizeConferenceAnnouncementItem = (payload = {}) => ({
  title: trimConferenceString(payload.title),
  content: trimConferenceString(payload.content),
  sort: normalizeConferenceSort(payload.sort),
  status: trimConferenceString(payload.status) || 'published'
});

const isDocumentNotFound = (error) => {
  const message = error && typeof error.message === 'string'
    ? error.message
    : '';
  return Boolean(
    /document not found/i.test(message)
    || /document with _id .* does not exist/i.test(message)
  );
};

const ensureConferenceConsoleCollections = async () => {
  await conferenceStore.ensureConferenceCollections(db);
  await Promise.all(CONFERENCE_EXTRA_COLLECTIONS.map((name) => ensureCollection(name)));
};

const applyConferenceListQuery = (collectionName, query, options = {}) => {
  const {
    sortField = '',
    sortOrder = 'asc',
    limit = 100,
    skip = 0
  } = options;

  let chain = db.collection(collectionName);

  if (query && Object.keys(query).length > 0) {
    chain = chain.where(query);
  }

  if (sortField) {
    chain = chain.orderBy(sortField, sortOrder);
  }

  if (skip > 0) {
    chain = chain.skip(skip);
  }

  return chain.limit(limit);
};

const readConferenceDoc = async (collectionName, docId) => {
  try {
    const result = await db.collection(collectionName).doc(docId).get();
    return result && result.data ? result.data : null;
  } catch (error) {
    if (isDocumentNotFound(error)) {
      return null;
    }
    throw error;
  }
};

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

const buildConferenceDocId = ({ explicitId, key, prefix }) => {
  const directId = trimConferenceString(explicitId);
  if (directId) return directId;
  const directKey = trimConferenceString(key);
  if (directKey) return directKey;
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
};

const saveConferenceDoc = async ({ collectionName, docId, data, current }) => {
  const timestamp = db.serverDate();
  const nextData = {
    ...data,
    createdAt: current && current.createdAt ? current.createdAt : timestamp,
    updatedAt: timestamp
  };
  await db.collection(collectionName).doc(docId).set({ data: nextData });
  const latest = await readConferenceDoc(collectionName, docId);
  return latest || { _id: docId, ...nextData };
};

const deleteConferenceDoc = async ({ collectionName, docId }) => {
  await db.collection(collectionName).doc(docId).remove();
};

const getConferenceConsoleData = async () => {
  await ensureConferenceConsoleCollections();

  const [homeDoc, guides, announcements, welfareItems, importBatches] = await Promise.all([
    readConferenceDoc(CONFERENCE_ADMIN_COLLECTIONS.homeConfig, 'main'),
    listConferenceDocs(CONFERENCE_ADMIN_COLLECTIONS.guides, null, { sortField: 'sort', sortOrder: 'asc', limit: 100 }),
    listConferenceDocs(CONFERENCE_ADMIN_COLLECTIONS.announcements, null, { sortField: 'sort', sortOrder: 'asc', limit: 100 }),
    listConferenceDocs(CONFERENCE_ADMIN_COLLECTIONS.welfareItems, null, { sortField: 'sort', sortOrder: 'asc', limit: 100 }),
    listConferenceDocs(conferenceStore.CONFERENCE_COLLECTIONS.importBatches, null, { sortField: 'updatedAt', sortOrder: 'desc', limit: 20 })
  ]);

  return {
    homeConfig: normalizeConferenceHomeConfig(homeDoc || {}),
    guides,
    announcements,
    welfareItems,
    importBatches
  };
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

const saveConferenceHomeConfigAction = async (payload = {}) => {
  await ensureConferenceConsoleCollections();
  const nextHomeConfig = normalizeConferenceHomeConfig(payload.homeConfig || payload);
  const {
    _id: ignoredId,
    ...homeConfigData
  } = nextHomeConfig;
  const current = await readConferenceDoc(CONFERENCE_ADMIN_COLLECTIONS.homeConfig, 'main');
  const saved = await saveConferenceDoc({
    collectionName: CONFERENCE_ADMIN_COLLECTIONS.homeConfig,
    docId: 'main',
    data: homeConfigData,
    current
  });
  return normalizeConferenceHomeConfig(saved);
};

const saveConferenceGuideAction = async (payload = {}) => {
  await ensureConferenceConsoleCollections();
  const guidePayload = payload.guide || payload;
  const guide = normalizeConferenceGuideItem(guidePayload);
  if (!guide.cardKey && !guide.moduleKey) {
    const err = new Error('cardKey required');
    err.code = 400;
    throw err;
  }

  const docId = buildConferenceDocId({
    explicitId: guidePayload._id || payload.guideId || payload.id,
    key: guide.cardKey || guide.moduleKey,
    prefix: 'guide'
  });
  const current = await readConferenceDoc(CONFERENCE_ADMIN_COLLECTIONS.guides, docId);
  return saveConferenceDoc({
    collectionName: CONFERENCE_ADMIN_COLLECTIONS.guides,
    docId,
    data: guide,
    current
  });
};

const saveConferenceAnnouncementAction = async (payload = {}) => {
  await ensureConferenceConsoleCollections();
  const announcementPayload = payload.announcement || payload;
  const announcement = normalizeConferenceAnnouncementItem(announcementPayload);
  const docId = buildConferenceDocId({
    explicitId: announcementPayload._id || payload.announcementId || payload.id,
    prefix: 'announcement'
  });
  const current = await readConferenceDoc(CONFERENCE_ADMIN_COLLECTIONS.announcements, docId);
  return saveConferenceDoc({
    collectionName: CONFERENCE_ADMIN_COLLECTIONS.announcements,
    docId,
    data: announcement,
    current
  });
};

const saveConferenceWelfareAction = async (payload = {}) => {
  await ensureConferenceConsoleCollections();
  const welfarePayload = payload.welfare || payload;
  const welfare = normalizeConferenceWelfareItem(welfarePayload);
  if (!welfare.welfareKey) {
    const err = new Error('welfareKey required');
    err.code = 400;
    throw err;
  }

  const docId = buildConferenceDocId({
    explicitId: welfarePayload._id || payload.welfareId || payload.id,
    key: welfare.welfareKey,
    prefix: 'welfare'
  });
  const current = await readConferenceDoc(CONFERENCE_ADMIN_COLLECTIONS.welfareItems, docId);
  return saveConferenceDoc({
    collectionName: CONFERENCE_ADMIN_COLLECTIONS.welfareItems,
    docId,
    data: welfare,
    current
  });
};

const deleteConferenceGuideAction = async (payload = {}) => {
  await ensureConferenceConsoleCollections();
  const docId = trimConferenceString(payload._id || payload.guideId || payload.id || payload.moduleKey);
  if (!docId) {
    const err = new Error('guideId required');
    err.code = 400;
    throw err;
  }
  await deleteConferenceDoc({ collectionName: CONFERENCE_ADMIN_COLLECTIONS.guides, docId });
};

const deleteConferenceAnnouncementAction = async (payload = {}) => {
  await ensureConferenceConsoleCollections();
  const docId = trimConferenceString(payload._id || payload.announcementId || payload.id);
  if (!docId) {
    const err = new Error('announcementId required');
    err.code = 400;
    throw err;
  }
  await deleteConferenceDoc({ collectionName: CONFERENCE_ADMIN_COLLECTIONS.announcements, docId });
};

const deleteConferenceWelfareAction = async (payload = {}) => {
  await ensureConferenceConsoleCollections();
  const docId = trimConferenceString(payload._id || payload.welfareId || payload.id || payload.welfareKey);
  if (!docId) {
    const err = new Error('welfareId required');
    err.code = 400;
    throw err;
  }
  await deleteConferenceDoc({ collectionName: CONFERENCE_ADMIN_COLLECTIONS.welfareItems, docId });
};

const normalizeSearchPhone = (payload = {}) => {
  const phone = conferenceImporters.normalizePhone(payload.phone || payload.keyword || '');
  return phone || '';
};

const searchConferenceClaimsAction = async (payload = {}) => {
  await ensureConferenceConsoleCollections();
  const phone = normalizeSearchPhone(payload);
  if (!phone) {
    const err = new Error('valid phone required');
    err.code = 400;
    throw err;
  }
  const welfareKey = trimConferenceString(payload.welfareKey);
  const query = {};
  query.phone = phone;
  if (welfareKey) query.welfareKey = welfareKey;
  const rows = await listConferenceDocs(CONFERENCE_ADMIN_COLLECTIONS.claims, query, {
    sortField: 'claimedAt',
    sortOrder: 'desc',
    limit: 50
  });
  return { phone, rows };
};

const searchConferenceIdentityLogsAction = async (payload = {}) => {
  await ensureConferenceConsoleCollections();
  const phone = normalizeSearchPhone(payload);
  if (!phone) {
    const err = new Error('valid phone required');
    err.code = 400;
    throw err;
  }
  const query = { phone };
  const rows = await listConferenceDocs(CONFERENCE_ADMIN_COLLECTIONS.identityLogs, query, {
    sortField: 'createdAt',
    sortOrder: 'desc',
    limit: 50
  });
  return { phone, rows };
};

exports.main = async (event, context) => {
  try {
    const { action = 'login', payload = {}, adminToken = '' } = event || {};

    if (action === 'login') {
      await ensureAdminUser();
      const username = String(payload.username || '').trim();
      const password = String(payload.password || '').trim();
      if (!username || !password) {
        return { code: 400, message: 'username and password required' };
      }

      const users = db.collection('admin_users');
      const res = await users.where({ username }).limit(1).get().catch(() => ({ data: [] }));
      const user = res.data && res.data.length > 0 ? res.data[0] : null;
      if (!user) {
        return { code: 401, message: 'invalid credentials' };
      }

      const hash = hashPassword(password, user.salt || '');
      if (!safeEqual(hash, user.hash)) {
        return { code: 401, message: 'invalid credentials' };
      }

      const session = await createSession(username);
      return { code: 0, message: 'ok', data: { token: session.token, expiresAt: session.expiresAt, isDefault: Boolean(user.isDefault) } };
    }

    const session = await requireAdmin(adminToken);

    if (action === 'changePassword') {
      const oldPassword = String(payload.oldPassword || '').trim();
      const newPassword = String(payload.newPassword || '').trim();
      if (!oldPassword || !newPassword || newPassword.length < 6) {
        return { code: 400, message: 'invalid password' };
      }
      const users = db.collection('admin_users');
      const res = await users.where({ username: session.username }).limit(1).get().catch(() => ({ data: [] }));
      const user = res.data && res.data.length > 0 ? res.data[0] : null;
      if (!user) {
        return { code: 404, message: 'user not found' };
      }
      const oldHash = hashPassword(oldPassword, user.salt || '');
      if (!safeEqual(oldHash, user.hash)) {
        return { code: 401, message: 'invalid credentials' };
      }
      const salt = crypto.randomBytes(16).toString('hex');
      const hash = hashPassword(newPassword, salt);
      await users.doc(String(user._id)).update({
        data: {
          salt,
          hash,
          isDefault: false,
          updatedAt: db.serverDate()
        }
      });
      return { code: 0, message: 'ok' };
    }

    if (action === 'getConfig') {
      const config = await ensureConfig();
      return { code: 0, message: 'ok', data: config };
    }

    if (action === 'updateConfig') {
      const config = await ensureConfig();
      const update = sanitizeUpdate(payload, config);
      if (Object.keys(update).length === 0) {
        return { code: 400, message: 'no update data' };
      }
      update.updatedAt = db.serverDate();
      await db.collection('app_config').doc('main').update({ data: update });
      const latest = await db.collection('app_config').doc('main').get().catch(() => ({ data: {} }));
      const data = latest && latest.data ? latest.data : {};
      return {
        code: 0,
        message: 'ok',
        data: {
          ...DEFAULT_CONFIG,
          ...data,
          modules: { ...DEFAULT_CONFIG.modules, ...(data.modules || {}) },
          ai: { ...DEFAULT_CONFIG.ai, ...(data.ai || {}) },
          member: { ...DEFAULT_CONFIG.member, ...(data.member || {}) },
          tabBar: { ...DEFAULT_CONFIG.tabBar, ...(data.tabBar || {}) },
          cover: { ...DEFAULT_CONFIG.cover, ...(data.cover || {}) },
          redPacket: { ...DEFAULT_CONFIG.redPacket, ...(data.redPacket || {}) }
        }
      };
    }

    if (action === 'importConferenceTickets') {
      return await runConferenceImport({ kind: 'ticket', payload });
    }

    if (action === 'importConferenceWhitelist') {
      return await runConferenceImport({ kind: 'whitelist', payload });
    }

    if (action === 'getConferenceConsoleData') {
      return { code: 0, message: 'ok', data: await getConferenceConsoleData() };
    }

    if (action === 'getOperationDashboardData') {
      return { code: 0, message: 'ok', data: await getOperationDashboardDataAction(payload) };
    }

    if (action === 'saveConferenceHomeConfig') {
      return { code: 0, message: 'ok', data: await saveConferenceHomeConfigAction(payload) };
    }

    if (action === 'saveConferenceGuide') {
      return { code: 0, message: 'ok', data: await saveConferenceGuideAction(payload) };
    }

    if (action === 'deleteConferenceGuide') {
      await deleteConferenceGuideAction(payload);
      return { code: 0, message: 'ok' };
    }

    if (action === 'saveConferenceAnnouncement') {
      return { code: 0, message: 'ok', data: await saveConferenceAnnouncementAction(payload) };
    }

    if (action === 'deleteConferenceAnnouncement') {
      await deleteConferenceAnnouncementAction(payload);
      return { code: 0, message: 'ok' };
    }

    if (action === 'saveConferenceWelfare') {
      return { code: 0, message: 'ok', data: await saveConferenceWelfareAction(payload) };
    }

    if (action === 'deleteConferenceWelfare') {
      await deleteConferenceWelfareAction(payload);
      return { code: 0, message: 'ok' };
    }

    if (action === 'searchConferenceClaims') {
      return { code: 0, message: 'ok', data: await searchConferenceClaimsAction(payload) };
    }

    if (action === 'searchConferenceIdentityLogs') {
      return { code: 0, message: 'ok', data: await searchConferenceIdentityLogsAction(payload) };
    }

    if (action === 'listPosts') {
      const limit = Math.min(Number(payload.limit) || 50, 100);
      const res = await db.collection('posts').orderBy('createdAt', 'desc').limit(limit).get();
      const list = (res.data || [])
        .filter(post => !shouldHideImportedPost(post))
        .map((post) => {
          const imageUrls = buildImageSources(post).map(item => fileIdToPublicUrl(item) || item).filter(Boolean);
          const videoSource = String(post.videoFileId || post.videoUrl || post.video || '').trim();
          const likeCount = Array.isArray(post.likes) ? post.likes.length : 0;
          const commentCount = Number(post.commentCount) || 0;
          const viewCount = Number(post.viewCount) || 0;
          return {
            ...post,
            content: sanitizePostContent(post.content),
            links: [],
            link: '',
            linkText: '',
            articleUrl: '',
            weiboUrl: '',
            videoUrl: fileIdToPublicUrl(videoSource) || videoSource,
            likeCount,
            commentCount,
            viewCount,
            imageUrls
          };
        });
      return { code: 0, message: 'ok', data: list };
    }

    if (action === 'clearWeiboPosts') {
      const BATCH = 50;
      let removed = 0;

      while (true) {
        const res = await db.collection('posts')
          .where({ source: 'weibo' })
          .limit(BATCH)
          .get()
          .catch(() => ({ data: [] }));
        const list = res.data || [];
        if (list.length === 0) break;

        await Promise.all(list.map((doc) => db.collection('posts').doc(String(doc._id)).remove()));
        await Promise.all(list.map((doc) => (
          db.collection('comments').where({ postId: String(doc._id) }).remove().catch(() => null)
        )));

        removed += list.length;
        if (list.length < BATCH) break;
      }

      return { code: 0, message: 'ok', data: { removed } };
    }

    if (action === 'sanitizeWeiboContent') {
      const BATCH = 100;
      const postsCollection = db.collection('posts');
      const snapshot = [];
      let offset = 0;

      while (true) {
        const res = await postsCollection
          .where({ source: 'weibo' })
          .orderBy('createdAt', 'desc')
          .skip(offset)
          .limit(BATCH)
          .get()
          .catch(() => ({ data: [] }));
        const list = res.data || [];
        if (list.length === 0) break;
        snapshot.push(...list);
        if (list.length < BATCH) break;
        offset += list.length;
      }

      let updated = 0;
      for (const doc of snapshot) {
        const rawContent = String(doc && doc.content ? doc.content : '');
        const sanitizedContent = sanitizePostContent(rawContent);
        if (sanitizedContent === rawContent) continue;

        await postsCollection.doc(String(doc._id)).update({
          data: {
            content: sanitizedContent,
            updatedAt: db.serverDate()
          }
        });
        updated += 1;
      }

      return {
        code: 0,
        message: 'ok',
        data: {
          scanned: snapshot.length,
          updated,
          unchanged: snapshot.length - updated
        }
      };
    }

    if (action === 'importWeiboManifest') {
      const manifestFileId = String(payload.manifestFileId || '').trim();
      const manifestUrl = String(payload.manifestUrl || '').trim();
      if (!manifestFileId && !manifestUrl) {
        return { code: 400, message: 'manifestFileId or manifestUrl required' };
      }

      const start = Math.max(Number(payload.start) || 0, 0);
      const limit = Math.min(Math.max(Number(payload.limit) || 100, 1), 200);
      const defaultVisibility = String(payload.visibility || 'public') || 'public';
      const defaultLocation = String(payload.location || '') || '';
      const defaultAuthorName = String(payload.authorName || '鍒樻鼎') || '鍒樻鼎';
      const defaultAuthorAvatar = String(payload.authorAvatar || '/assets/avatars/liurun.jpg') || '/assets/avatars/liurun.jpg';

      let manifest = null;
      try {
        if (manifestUrl) {
          manifest = await downloadJsonByUrl(manifestUrl);
        } else {
          const fileRes = await cloud.downloadFile({ fileID: manifestFileId });
          const buffer = fileRes && fileRes.fileContent ? fileRes.fileContent : null;
          if (!buffer) return { code: 500, message: 'download manifest failed' };
          manifest = JSON.parse(buffer.toString());
        }
      } catch (error) {
        return { code: 500, message: `parse manifest failed: ${error.message || error}` };
      }

      const posts = Array.isArray(manifest && manifest.posts) ? manifest.posts : [];
      if (posts.length === 0) return { code: 400, message: 'manifest posts empty' };

      const slice = posts.slice(start, start + limit);
      if (slice.length === 0) {
        return {
          code: 0,
          message: 'ok',
          data: {
            inserted: 0,
            updated: 0,
            failed: 0,
            skippedToutiao: 0,
            skippedMissingSourceId: 0,
            skippedDuplicateSourceId: 0,
            start,
            limit,
            total: posts.length,
            hasMore: false,
            nextStart: start
          }
        };
      }

      await ensureCollection('posts');
      const collection = db.collection('posts');
      const seenSourceIds = new Set();
      let inserted = 0;
      let updated = 0;
      let failed = 0;
      let skippedToutiao = 0;
      let skippedMissingSourceId = 0;
      let skippedDuplicateSourceId = 0;

      for (const item of slice) {
        if (shouldHideImportedPost(item)) {
          skippedToutiao += 1;
          continue;
        }
        const sourceId = String(item && (item.sourceId || item.id) || '').trim();
        if (!sourceId) {
          skippedMissingSourceId += 1;
          continue;
        }
        if (seenSourceIds.has(sourceId)) {
          skippedDuplicateSourceId += 1;
          continue;
        }
        seenSourceIds.add(sourceId);

        const publishTime = String(item && (item.publish_time || item.publishTime || item.date) || '').trim();
        const createdAt = parseShanghaiDateTime(publishTime) || new Date();
        const dateText = publishTime || formatShanghaiDateTime(createdAt);
        const yearText = String(item && item.year || dateText.slice(0, 4) || createdAt.getUTCFullYear()).slice(0, 4);

        const imageCloudPaths = Array.isArray(item && item.imageCloudPaths) ? item.imageCloudPaths : [];
        const videoCloudPath = String(item && item.videoCloudPath || '').trim();
        const imageFileIds = imageCloudPaths
          .map(p => String(p || '').trim())
          .filter(Boolean)
          .map(p => `cloud://${ENV_ID}/${p}`);
        const videoFileId = videoCloudPath ? `cloud://${ENV_ID}/${videoCloudPath}` : '';

        const doc = {
          source: 'weibo',
          sourceId,
          content: sanitizePostContent(item && item.content ? String(item.content) : ''),
          links: [],
          weiboUrl: '',
          articleUrl: '',
          original: Boolean(item && item.original),
          imageFileIds,
          images: [],
          videoFileId,
          visibility: String(item && item.visibility || defaultVisibility) || defaultVisibility,
          location: String(item && item.location || defaultLocation) || defaultLocation,
          year: String(item && item.year || yearText) || yearText,
          date: String(item && item.date || dateText) || dateText,
          authorName: String(item && item.authorName || defaultAuthorName) || defaultAuthorName,
          authorAvatar: String(item && item.authorAvatar || defaultAuthorAvatar) || defaultAuthorAvatar,
          likes: [],
          viewCount: 0,
          commentCount: 0,
          createdAt,
          importedAt: db.serverDate()
        };

        try {
          const existingRes = await collection
            .where({ source: 'weibo', sourceId })
            .limit(1)
            .get()
            .catch(() => ({ data: [] }));
          const existingDoc = existingRes && Array.isArray(existingRes.data) ? existingRes.data[0] : null;

          if (existingDoc && existingDoc._id) {
            await collection.doc(String(existingDoc._id)).update({
              data: {
                content: doc.content,
                links: doc.links,
                weiboUrl: doc.weiboUrl,
                articleUrl: doc.articleUrl,
                original: doc.original,
                imageFileIds: doc.imageFileIds,
                images: doc.images,
                videoFileId: doc.videoFileId,
                visibility: doc.visibility,
                location: doc.location,
                year: doc.year,
                date: doc.date,
                authorName: doc.authorName,
                authorAvatar: doc.authorAvatar,
                createdAt,
                importedAt: db.serverDate(),
                updatedAt: db.serverDate()
              }
            });
            updated += 1;
          } else {
            await collection.add({ data: doc });
            inserted += 1;
          }
        } catch (error) {
          failed += 1;
        }
      }

      const nextStart = start + slice.length;
      return {
        code: 0,
        message: 'ok',
        data: {
          inserted,
          updated,
          failed,
          skippedToutiao,
          skippedMissingSourceId,
          skippedDuplicateSourceId,
          start,
          limit,
          total: posts.length,
          hasMore: nextStart < posts.length,
          nextStart
        }
      };
    }
    if (action === 'createPost') {
      const content = sanitizePostContent(payload.content);
      const imageFileIds = uniqueImageSources(Array.isArray(payload.imageFileIds) ? payload.imageFileIds : []);
      const images = uniqueImageSources(Array.isArray(payload.images) ? payload.images : []);
      const imageEntries = uniqueImageSources(Array.isArray(payload.imageEntries) ? payload.imageEntries : [])
        .map((value, index) => ({ value, order: index }));
      const videoFileId = String(payload.videoFileId || '').trim();
      const videoUrl = String(payload.videoUrl || '').trim();
      if (
        !content &&
        imageEntries.length === 0 &&
        imageFileIds.length === 0 &&
        images.length === 0 &&
        !videoFileId &&
        !videoUrl
      ) {
        return { code: 400, message: 'content or images required' };
      }
      const parsedDate = parseShanghaiDateTime(payload.date);
      const now = parsedDate || new Date();
      const dateText = payload.date ? String(payload.date).trim() : formatShanghaiDateTime(now);
      const postDoc = {
        content,
        imageEntries,
        imageFileIds,
        images,
        videoFileId,
        videoUrl,
        links: [],
        link: '',
        linkText: '',
        articleUrl: '',
        weiboUrl: '',
        location: payload.location || '进化岛商业社群',
        visibility: payload.visibility || 'public',
        year: payload.year || String(dateText.slice(0, 4) || now.getFullYear()),
        date: payload.date || dateText,
        authorName: payload.authorName || '刘润',
        authorAvatar: payload.authorAvatar || '/assets/avatars/liurun.jpg',
        likes: [],
        viewCount: 0,
        commentCount: 0,
        createdAt: parsedDate || db.serverDate()
      };
      const addRes = await db.collection('posts').add({ data: postDoc });
      return { code: 0, message: 'ok', data: { id: addRes._id } };
    }

    if (action === 'updatePost') {
      const postId = String(payload.postId || '').trim();
      if (!postId) return { code: 400, message: 'postId required' };

      const postRes = await db.collection('posts').doc(postId).get().catch(() => null);
      const currentPost = postRes && postRes.data ? postRes.data : null;
      if (!currentPost) return { code: 404, message: 'post not found' };

      const updateData = {};
      let nextContent = String(currentPost.content || '');
      let nextImageFileIds = Array.isArray(currentPost.imageFileIds)
        ? currentPost.imageFileIds.map(item => String(item || '').trim()).filter(Boolean)
        : [];
      let nextImages = Array.isArray(currentPost.images)
        ? currentPost.images.map(item => String(item || '').trim()).filter(Boolean)
        : [];

      if (Object.prototype.hasOwnProperty.call(payload, 'content')) {
        nextContent = sanitizePostContent(payload.content);
        updateData.content = nextContent;
      }
      if (Array.isArray(payload.imageFileIds)) {
        nextImageFileIds = uniqueImageSources(payload.imageFileIds);
        updateData.imageFileIds = nextImageFileIds;
      }
      if (Array.isArray(payload.images)) {
        nextImages = uniqueImageSources(payload.images);
        updateData.images = nextImages;
      }
      if (Array.isArray(payload.imageEntries)) {
        updateData.imageEntries = uniqueImageSources(payload.imageEntries).map((value, index) => ({ value, order: index }));
      }

      const hasVideo = Boolean(currentPost.videoFileId || currentPost.videoUrl || currentPost.video);
      if (!String(nextContent || '').trim() && nextImageFileIds.length === 0 && nextImages.length === 0 && !hasVideo) {
        return { code: 400, message: 'content or images required' };
      }
      if (Object.keys(updateData).length === 0) {
        return { code: 400, message: 'no update data' };
      }

      updateData.updatedAt = db.serverDate();
      await db.collection('posts').doc(postId).update({ data: updateData });
      return { code: 0, message: 'ok' };
    }

    if (action === 'deletePost') {
      const postId = String(payload.postId || '');
      if (!postId) return { code: 400, message: 'postId required' };
      await db.collection('posts').doc(postId).remove();
      await db.collection('comments').where({ postId }).remove().catch(() => null);
      return { code: 0, message: 'ok' };
    }

    if (action === 'setPin') {
      const postId = String(payload.postId || '');
      const pinned = Boolean(payload.pinned);
      if (!postId) return { code: 400, message: 'postId required' };
      await db.collection('posts').doc(postId).update({ data: { isPinned: pinned, pinnedAt: pinned ? db.serverDate() : null } });
      return { code: 0, message: 'ok' };
    }

    if (action === 'clearLikes') {
      const postId = String(payload.postId || '');
      if (!postId) return { code: 400, message: 'postId required' };
      await db.collection('posts').doc(postId).update({ data: { likes: [] } });
      return { code: 0, message: 'ok' };
    }

    if (action === 'listComments') {
      const postId = String(payload.postId || '');
      if (!postId) return { code: 400, message: 'postId required' };
      const res = await db.collection('comments').where({ postId }).orderBy('createdAt', 'asc').limit(100).get();
      return { code: 0, message: 'ok', data: res.data || [] };
    }

    if (action === 'setCommentPublic') {
      const commentId = String(payload.commentId || '');
      const isPublic = Boolean(payload.isPublic);
      if (!commentId) return { code: 400, message: 'commentId required' };
      await db.collection('comments').doc(commentId).update({
        data: {
          isPublic,
          updatedAt: db.serverDate()
        }
      });
      return { code: 0, message: 'ok' };
    }

    if (action === 'listLikes') {
      const postId = String(payload.postId || '');
      if (!postId) return { code: 400, message: 'postId required' };
      const res = await db.collection('posts').doc(postId).get().catch(() => null);
      const post = res && res.data ? res.data : null;
      if (!post) return { code: 404, message: 'post not found' };
      return { code: 0, message: 'ok', data: normalizeLikes(post.likes || []) };
    }

    if (action === 'setLikePublic') {
      const postId = String(payload.postId || '');
      const openid = String(payload.openid || '');
      const nickname = String(payload.nickname || '');
      const isPublic = Boolean(payload.isPublic);
      if (!postId) return { code: 400, message: 'postId required' };
      const res = await db.collection('posts').doc(postId).get().catch(() => null);
      const post = res && res.data ? res.data : null;
      if (!post) return { code: 404, message: 'post not found' };

      const likes = normalizeLikes(post.likes || []);
      const index = likes.findIndex((item) => (
        (openid && item.openid === openid) ||
        (!openid && nickname && item.nickname === nickname)
      ));
      if (index < 0) {
        return { code: 404, message: 'like not found' };
      }
      likes[index].isPublic = isPublic;
      await db.collection('posts').doc(postId).update({
        data: { likes }
      });
      return { code: 0, message: 'ok' };
    }

    if (action === 'deleteComment') {
      const commentId = String(payload.commentId || '');
      if (!commentId) return { code: 400, message: 'commentId required' };
      const commentRes = await db.collection('comments').doc(commentId).get().catch(() => null);
      const commentData = commentRes && commentRes.data ? commentRes.data : null;
      if (!commentData) return { code: 404, message: 'comment not found' };
      await db.collection('comments').doc(commentId).remove();
      const targetPostId = String(commentData.postId || '');
      if (targetPostId) {
        await db.collection('posts').doc(targetPostId).update({ data: { commentCount: _.inc(-1) } }).catch(() => null);
      }
      return { code: 0, message: 'ok' };
    }

    return { code: 400, message: 'unknown action' };
  } catch (error) {
    const code = error.code || 500;
    return { code, message: error.message || 'unknown error' };
  }
};

