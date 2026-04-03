const DEFAULT_CONFERENCE_ERROR_MESSAGE = '\u5927\u4f1a\u670d\u52a1\u6682\u4e0d\u53ef\u7528';
const localConference = require('./local-conference');
const {
  isDevtools
} = require('./auth');

function canUseCloudCallFunction() {
  return Boolean(
    typeof wx !== 'undefined'
    && wx
    && wx.cloud
    && typeof wx.cloud.callFunction === 'function'
  );
}

function shouldUseLocalAdmissionLookup(payload = {}) {
  if (
    !Object.prototype.hasOwnProperty.call(payload, 'manualPhone')
    && !Object.prototype.hasOwnProperty.call(payload, 'phoneCode')
  ) {
    return false;
  }

  return !canUseCloudCallFunction() || isDevtools();
}

async function callConference(action, data = {}) {
  const app = typeof getApp === 'function' ? getApp() : null;
  const envId = app && app.globalData ? app.globalData.envId : '';
  let res;

  try {
    res = await wx.cloud.callFunction({
      name: 'conference',
      data: {
        action,
        ...data
      },
      config: envId ? { env: envId } : undefined
    });
  } catch (error) {
    throw new Error(DEFAULT_CONFERENCE_ERROR_MESSAGE);
  }

  const result = res && res.result;
  if (!result || typeof result !== 'object') {
    throw new Error(DEFAULT_CONFERENCE_ERROR_MESSAGE);
  }

  if (result.code === 0) {
    return result.data;
  }

  if (typeof result.code === 'number' && result.code > 0 && result.code < 500) {
    throw new Error(result.message || DEFAULT_CONFERENCE_ERROR_MESSAGE);
  }

  throw new Error(DEFAULT_CONFERENCE_ERROR_MESSAGE);
}

function getAdmissionSnapshot() {
  return localConference.getAdmissionSnapshot();
}

function lookupAdmission(payload = {}) {
  if (shouldUseLocalAdmissionLookup(payload)) {
    return localConference.lookupAdmission(payload);
  }

  return callConference('lookupAdmission', payload);
}

function getGuideData() {
  return localConference.getGuideData();
}

function getWelfareData() {
  return localConference.getWelfareData();
}

function claimWelfare(payload) {
  return localConference.claimWelfare(payload);
}

function getHomeData() {
  return callConference('getHomeData');
}

module.exports = {
  getAdmissionSnapshot,
  lookupAdmission,
  getGuideData,
  getWelfareData,
  claimWelfare,
  getHomeData
};
