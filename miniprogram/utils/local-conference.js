const {
  admissionFallback,
  admissionDemoRecords
} = require('../data/conference/admission-demo');
const guideFaqContent = require('../data/conference/guide-faq-content');
const venueMapContent = require('../data/conference/venue-map-content');
const welfareContent = require('../data/conference/welfare-content');
const {
  normalizeAdmissionPhone,
  buildAdmissionLookupResult
} = require('./local-admission');
const {
  createVenueMapViewModel
} = require('./venue-map');
const {
  DEFAULT_MIDYEAR_HOME_DATA
} = require('./home-view');
const MANUAL_PHONE_REQUIRED_MESSAGE = '\u8bf7\u8f93\u5165 11 \u4f4d\u62a5\u540d\u624b\u673a\u53f7';
const LOCAL_PHONE_CODE_LOOKUP_MESSAGE = '\u5f53\u524d\u4e3a\u672c\u5730\u6f14\u793a\u73af\u5883\uff0c\u8bf7\u6539\u7528\u624b\u52a8\u8f93\u5165\u62a5\u540d\u624b\u673a\u53f7\u67e5\u8be2';
const WELFARE_NOT_FOUND_MESSAGE = '\u798f\u5229\u4fe1\u606f\u4e0d\u5b58\u5728';
const WELFARE_PENDING_MESSAGE = '\u8be5\u798f\u5229\u6682\u672a\u5f00\u653e';
const DEFAULT_WELFARE_TOAST_MESSAGE = '\u8be5\u798f\u5229\u6682\u672a\u5f00\u653e';

function cloneData(value) {
  return JSON.parse(JSON.stringify(value));
}

function isMissingOptionalModuleError(error) {
  if (!error || typeof error !== 'object') {
    return false;
  }

  if (
    error.code === 'MODULE_NOT_FOUND'
    || error.code === 'ERR_MODULE_NOT_FOUND'
    || error.type === 'missing-module'
    || error.name === 'ModuleNotFoundError'
  ) {
    return true;
  }

  const text = `${error.message || ''} ${error.errMsg || ''}`.toLowerCase();

  return (
    text.includes('cannot find module')
    || text.includes('module not found')
    || text.includes('module is not defined')
    || text.includes('unknown module')
    || text.includes('does not exist')
  );
}

function loadPrivateAdmissionRecords() {
  let privateContent;

  try {
    privateContent = require('../data/private/conference/admission-private');
  } catch (error) {
    if (isMissingOptionalModuleError(error)) {
      return null;
    }

    throw error;
  }

  if (Array.isArray(privateContent)) {
    return privateContent;
  }

  if (privateContent && Array.isArray(privateContent.admissionPrivateRecords)) {
    return privateContent.admissionPrivateRecords;
  }

  if (privateContent && Array.isArray(privateContent.records)) {
    return privateContent.records;
  }

  return null;
}

function getAdmissionRecords() {
  return loadPrivateAdmissionRecords() || admissionDemoRecords;
}

async function getAdmissionSnapshot() {
  return buildAdmissionLookupResult('', [], cloneData(admissionFallback));
}

async function lookupAdmission(payload = {}) {
  if (
    Object.prototype.hasOwnProperty.call(payload, 'phoneCode')
    && !Object.prototype.hasOwnProperty.call(payload, 'manualPhone')
  ) {
    throw new Error(LOCAL_PHONE_CODE_LOOKUP_MESSAGE);
  }

  const phone = normalizeAdmissionPhone(payload.manualPhone);

  if (!/^\d{11}$/.test(phone)) {
    throw new Error(MANUAL_PHONE_REQUIRED_MESSAGE);
  }

  return buildAdmissionLookupResult(phone, getAdmissionRecords(), cloneData(admissionFallback));
}

async function getGuideData() {
  const guideData = cloneData(guideFaqContent);
  guideData.venueMap = createVenueMapViewModel(cloneData(venueMapContent));
  return guideData;
}

async function getHomeData() {
  return cloneData(DEFAULT_MIDYEAR_HOME_DATA);
}

async function getWelfareData() {
  return cloneData(welfareContent);
}

async function claimWelfare(payload = {}) {
  const welfareKey = String(payload.welfareKey || '').trim();
  const welfareData = await getWelfareData();
  const item = welfareData.items.find((current) => current && current.welfareKey === welfareKey);

  if (!item) {
    throw new Error(WELFARE_NOT_FOUND_MESSAGE);
  }

  if (item.isOpen === false) {
    throw new Error(item.pendingText || WELFARE_PENDING_MESSAGE);
  }

  return {
    welfareKey: item.welfareKey,
    claimStatus: 'preview',
    toastMessage: item.actionText || item.pendingText || DEFAULT_WELFARE_TOAST_MESSAGE
  };
}

module.exports = {
  getAdmissionSnapshot,
  lookupAdmission,
  getHomeData,
  getGuideData,
  getWelfareData,
  claimWelfare
};
