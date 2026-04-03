const cloud = require('wx-server-sdk');

const ENV_ID = 'cloud1-2g03b7kc5ac8bbb8';
const LIST_PAGE_SIZE = 100;

cloud.init({ env: ENV_ID });

const {
  normalizePhone,
  mergeAdmissionMatches,
  buildAdmissionResponse
} = require('./lib/admission');
const {
  DEFAULT_HOME_CONFIG,
  buildHomeResponse,
  buildWelfareResponse
} = require('./lib/content');
const {
  db,
  ensureConferenceCollections,
  upsertBinding
} = require('./lib/store');

function isDocumentNotFound(error) {
  const message = error && typeof error.message === 'string'
    ? error.message
    : '';
  return Boolean(
    /document not found/i.test(message)
    || /document with _id .* does not exist/i.test(message)
  );
}

function applyListQuery(collectionName, query, sortField, skip) {
  let chain = db.collection(collectionName);

  if (query) {
    chain = chain.where(query);
  }

  if (sortField) {
    chain = chain.orderBy(sortField, 'asc');
  }

  if (skip > 0) {
    chain = chain.skip(skip);
  }

  return chain.limit(LIST_PAGE_SIZE);
}

async function readDoc(collectionName, docId) {
  const result = await db.collection(collectionName).doc(docId).get();
  return result && result.data ? result.data : null;
}

async function readFirst(collectionName, query) {
  const result = await db.collection(collectionName).where(query).limit(1).get();
  return result && Array.isArray(result.data) ? result.data[0] || null : null;
}

async function readList(collectionName, query = null, sortField = null) {
  const items = [];
  let skip = 0;

  while (true) {
    const result = await applyListQuery(collectionName, query, sortField, skip).get();
    const page = result && Array.isArray(result.data) ? result.data : [];

    if (page.length === 0) {
      return items;
    }

    items.push(...page);
    skip += page.length;
  }
}

async function getHomeConfig() {
  try {
    const doc = await readDoc('conference_home_config', 'main');
    return buildHomeResponse(doc || DEFAULT_HOME_CONFIG);
  } catch (error) {
    if (isDocumentNotFound(error)) {
      return buildHomeResponse(DEFAULT_HOME_CONFIG);
    }
    throw error;
  }
}

async function resolvePhone({ phoneCode, manualPhone }) {
  const normalizedManualPhone = normalizePhone(manualPhone);
  if (normalizedManualPhone) {
    return normalizedManualPhone;
  }

  if (!phoneCode) {
    return '';
  }

  const result = await cloud.openapi.phonenumber.getPhoneNumber({ code: phoneCode });
  const phoneInfo = result && result.phoneInfo ? result.phoneInfo : {};
  return normalizePhone(phoneInfo.phoneNumber);
}

async function loadAdmissionByPhone(phone, homeConfig) {
  const [ticketResult, whitelistResult] = await Promise.all([
    readList('conference_tickets', { phone }),
    readList('conference_whitelist', { phone })
  ]);
  const matches = mergeAdmissionMatches({
    tickets: ticketResult,
    whitelist: whitelistResult
  });

  return buildAdmissionResponse({
    phone,
    matches,
    fallback: {
      label: homeConfig && homeConfig.serviceContactName
        ? homeConfig.serviceContactName
        : DEFAULT_HOME_CONFIG.serviceContactName,
      hint: homeConfig && homeConfig.serviceContactHint
        ? homeConfig.serviceContactHint
        : DEFAULT_HOME_CONFIG.serviceContactHint
    }
  });
}

async function getBindingByOpenid(openid) {
  if (!openid) {
    return null;
  }

  return readFirst('conference_user_bindings', { openid });
}

async function writeIdentityLog({ openid, phone, response }) {
  const matches = Array.isArray(response && response.matches) ? response.matches : [];
  await db.collection('conference_identity_logs').add({
    data: {
      openid,
      phone,
      matchResult: response && response.matchResult ? response.matchResult : 'none',
      matchSource: matches.length > 0 ? matches.map((item) => item.source).join(',') : 'none',
      ticketCount: matches.length,
      fallbackTriggered: matches.length === 0,
      createdAt: db.serverDate()
    }
  });
}

async function getAdmissionSnapshot(openid) {
  const homeConfig = await getHomeConfig();
  const binding = await getBindingByOpenid(openid);

  if (!binding || !binding.phone) {
    return buildAdmissionResponse({
      phone: '',
      matches: [],
      fallback: {
        label: homeConfig.serviceContactName,
        hint: homeConfig.serviceContactHint
      }
    });
  }

  return loadAdmissionByPhone(binding.phone, homeConfig);
}

function normalizeGuideNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function normalizeGuideOptionalNumber(value) {
  if (value === '' || value === null || value === undefined) {
    return null;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function inferGuideCardType(moduleKey) {
  const normalizedModuleKey = String(moduleKey || '').trim().toLowerCase();
  if (!normalizedModuleKey) {
    return 'faq';
  }
  if (normalizedModuleKey.startsWith('service_')) {
    return 'service_qr';
  }
  if (normalizedModuleKey.includes('qr')) {
    return 'service_qr';
  }
  if (normalizedModuleKey.includes('map')) {
    return 'map';
  }
  if (normalizedModuleKey.includes('faq') || normalizedModuleKey.includes('qa')) {
    return 'faq';
  }
  return 'faq';
}

function normalizeGuideCard(item = {}) {
  const moduleKey = String(item.moduleKey || '').trim();
  const cardKey = String(item.cardKey || '').trim() || moduleKey;
  const status = String(item.status || '').trim() || 'draft';
  const cardType = String(item.cardType || '').trim() || inferGuideCardType(moduleKey);
  const groupKey = String(item.groupKey || '').trim() || cardType;

  return {
    moduleKey,
    cardKey,
    cardType,
    title: String(item.title || '').trim(),
    summary: String(item.summary || '').trim(),
    content: String(item.content || '').trim(),
    imageUrl: String(item.imageUrl || '').trim(),
    sort: normalizeGuideNumber(item.sort),
    status,
    badgeText: String(item.badgeText || '').trim(),
    isPinned: item.isPinned === true,
    isDefaultExpanded: item.isDefaultExpanded === true,
    groupKey,
    contactName: String(item.contactName || '').trim(),
    contactRole: String(item.contactRole || '').trim(),
    actionLabel: String(item.actionLabel || '').trim(),
    address: String(item.address || '').trim(),
    latitude: normalizeGuideOptionalNumber(item.latitude),
    longitude: normalizeGuideOptionalNumber(item.longitude)
  };
}

async function getGuideData() {
  const guides = await readList('conference_guides', null, 'sort');

  return {
    title: '大会指南',
    subtitle: '先解决到场、签到、联络，再看详细 FAQ',
    cards: guides
      .map((item) => normalizeGuideCard(item))
      .filter((item) => item.cardKey && item.status.toLowerCase() !== 'draft')
  };
}

async function getWelfareData(openid) {
  const [items, claims] = await Promise.all([
    readList('conference_welfare_items', null, 'sort'),
    readList('conference_welfare_claims', { openid })
  ]);
  const visibleItems = items.filter((item) => item && item.status !== 'draft');
  const claimedKeys = new Set(
    claims
      .filter((item) => item.claimStatus === 'claimed')
      .map((item) => item.welfareKey)
  );

  return buildWelfareResponse({
    title: '进化岛福利',
    items: visibleItems.map((item) => ({
      ...item,
      claimed: claimedKeys.has(item.welfareKey)
    }))
  });
}

function buildClaimDocId(openid, welfareKey) {
  return [
    Buffer.from(String(openid || ''), 'utf8').toString('base64url'),
    Buffer.from(String(welfareKey || ''), 'utf8').toString('base64url')
  ].join(':');
}

async function claimWelfare(openid, welfareKey) {
  if (!welfareKey) {
    return { code: 400, message: 'welfareKey required' };
  }

  const welfareItem = await readFirst('conference_welfare_items', { welfareKey });
  if (!welfareItem || welfareItem.status === 'draft') {
    return { code: 400, message: 'welfare unavailable' };
  }
  if (welfareItem.isOpen === false) {
    return { code: 400, message: 'welfare not open' };
  }

  const binding = await getBindingByOpenid(openid);
  const claimId = buildClaimDocId(openid, welfareKey);
  let existing = null;

  try {
    existing = await readDoc('conference_welfare_claims', claimId);
  } catch (error) {
    if (!isDocumentNotFound(error)) {
      throw error;
    }
  }

  if (!existing || existing.claimStatus !== 'claimed') {
    await db.collection('conference_welfare_claims').doc(claimId).set({
      data: {
        openid,
        phone: binding && binding.phone ? binding.phone : '',
        welfareKey,
        claimStatus: 'claimed',
        claimedAt: existing && existing.claimedAt ? existing.claimedAt : db.serverDate()
      }
    });
  }

  return {
    code: 0,
    message: 'ok',
    data: {
      welfareKey,
      claimStatus: 'claimed'
    }
  };
}

exports.resolvePhone = resolvePhone;
exports.loadAdmissionByPhone = loadAdmissionByPhone;

exports.main = async (event = {}) => {
  try {
    const action = event.action || 'getHomeData';
    const { OPENID = '' } = cloud.getWXContext();

    await ensureConferenceCollections();

    if (action === 'getHomeData') {
      const homeConfig = await getHomeConfig();
      return {
        code: 0,
        message: 'ok',
        data: homeConfig
      };
    }

    if (action === 'getAdmissionSnapshot') {
      const response = await getAdmissionSnapshot(OPENID);
      return {
        code: 0,
        message: 'ok',
        data: response
      };
    }

    if (action === 'lookupAdmission') {
      const phone = await resolvePhone({
        phoneCode: event.phoneCode,
        manualPhone: event.manualPhone
      });

      if (!phone) {
        return { code: 400, message: 'phone required' };
      }

      await upsertBinding({
        openid: OPENID,
        phone,
        source: event.phoneCode ? 'wechat_phone' : 'manual'
      });

      const homeConfig = await getHomeConfig();
      const response = await loadAdmissionByPhone(phone, homeConfig);

      await writeIdentityLog({
        openid: OPENID,
        phone,
        response
      });

      return {
        code: 0,
        message: 'ok',
        data: response
      };
    }

    if (action === 'getGuideData') {
      return {
        code: 0,
        message: 'ok',
        data: await getGuideData()
      };
    }

    if (action === 'getWelfareData') {
      return {
        code: 0,
        message: 'ok',
        data: await getWelfareData(OPENID)
      };
    }

    if (action === 'claimWelfare') {
      return claimWelfare(OPENID, event.welfareKey);
    }

    return { code: 400, message: 'unknown action' };
  } catch (error) {
    return {
      code: 500,
      message: error && error.message ? error.message : 'unknown error'
    };
  }
};
