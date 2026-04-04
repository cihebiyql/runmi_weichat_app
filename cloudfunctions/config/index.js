const cloud = require('wx-server-sdk');

const ENV_ID = 'cloud1-2g03b7kc5ac8bbb8';

cloud.init({ env: ENV_ID });

const db = cloud.database({ env: ENV_ID });
const _ = db.command;

const CONFIG_DOC_ID = 'main';
const ADMIN_SESSION_COLLECTION = 'admin_sessions';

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

const verifyAdminToken = async (token) => {
  if (!token) return false;
  await ensureCollection(ADMIN_SESSION_COLLECTION);
  const res = await db.collection(ADMIN_SESSION_COLLECTION)
    .where({ token: String(token), expiresAt: _.gt(Date.now()) })
    .limit(1)
    .get()
    .catch(() => ({ data: [] }));
  return res.data && res.data.length > 0;
};

const mergeConfig = (base, patch) => {
  return {
    ...base,
    ...patch,
    modules: {
      ...base.modules,
      ...(patch && patch.modules ? patch.modules : {})
    },
    ai: {
      ...base.ai,
      ...(patch && patch.ai ? patch.ai : {})
    },
    member: {
      ...base.member,
      ...(patch && patch.member ? patch.member : {})
    },
    tabBar: {
      ...base.tabBar,
      ...(patch && patch.tabBar ? patch.tabBar : {})
    },
    cover: {
      ...base.cover,
      ...(patch && patch.cover ? patch.cover : {})
    },
    redPacket: {
      ...base.redPacket,
      ...(patch && patch.redPacket ? patch.redPacket : {})
    }
  };
};

const ensureConfig = async () => {
  if (db.createCollection) {
    try {
      await db.createCollection('app_config');
    } catch (error) {
      // ignore if exists
    }
  }

  const collection = db.collection('app_config');
  let doc = null;
  try {
    const res = await collection.doc(CONFIG_DOC_ID).get();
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
    await collection.doc(CONFIG_DOC_ID).set({ data: payload });
    return payload;
  }

  return mergeConfig(DEFAULT_CONFIG, doc);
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

  if (Array.isArray(payload.adminOpenids)) {
    update.adminOpenids = payload.adminOpenids.map(item => String(item)).filter(Boolean);
  }

  return update;
};

const canUpdate = (config, openid, tokenValid) => {
  if (tokenValid) return true;
  const list = Array.isArray(config && config.adminOpenids) ? config.adminOpenids : [];
  if (list.length === 0) return false;
  return list.includes(openid);
};

exports.main = async (event, context) => {
  try {
    const { action = 'get', payload = {} } = event || {};
    const { OPENID } = cloud.getWXContext();
    const collection = db.collection('app_config');

    const config = await ensureConfig();

    if (action === 'get') {
      return { code: 0, message: 'ok', data: mergeConfig(DEFAULT_CONFIG, config) };
    }

    if (action === 'update') {
      const adminToken = String(event && event.adminToken ? event.adminToken : '');
      const tokenValid = await verifyAdminToken(adminToken);
      if (!canUpdate(config, OPENID, tokenValid)) {
        return { code: 403, message: 'not allowed' };
      }

      const update = sanitizeUpdate(payload, config);
      if (Object.keys(update).length === 0) {
        return { code: 400, message: 'no update data' };
      }

      update.updatedAt = db.serverDate();
      await collection.doc(CONFIG_DOC_ID).update({ data: update });

      const latest = await collection.doc(CONFIG_DOC_ID).get().catch(() => ({ data: {} }));
      return { code: 0, message: 'ok', data: mergeConfig(DEFAULT_CONFIG, latest.data || {}) };
    }

    return { code: 400, message: 'unknown action' };
  } catch (error) {
    return { code: 500, message: error.message || 'unknown error' };
  }
};
