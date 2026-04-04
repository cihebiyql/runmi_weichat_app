const DEFAULT_CONFERENCE_ERROR_MESSAGE = '\u5927\u4f1a\u670d\u52a1\u6682\u4e0d\u53ef\u7528';
const localConference = require('./local-conference');
const {
  buildGuideViewModel
} = require('./guide-view');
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

function hasGuideViewContent(viewModel) {
  if (!viewModel || typeof viewModel !== 'object') {
    return false;
  }

  return Boolean(
    viewModel.mapCard
    || (Array.isArray(viewModel.noticeCards) && viewModel.noticeCards.length > 0)
    || (Array.isArray(viewModel.faqCards) && viewModel.faqCards.length > 0)
    || (Array.isArray(viewModel.serviceCards) && viewModel.serviceCards.length > 0)
  );
}

function lookupAdmission(payload = {}) {
  if (shouldUseLocalAdmissionLookup(payload)) {
    return localConference.lookupAdmission(payload);
  }

  return callConference('lookupAdmission', payload);
}

async function getGuideData() {
  const buildLocalGuide = () => localConference.getGuideData().then((data) => buildGuideViewModel(data));

  if (!canUseCloudCallFunction()) {
    return buildLocalGuide();
  }

  try {
    const remoteGuide = await callConference('getGuideData');
    const remoteGuideViewModel = buildGuideViewModel(remoteGuide);
    if (hasGuideViewContent(remoteGuideViewModel)) {
      return remoteGuideViewModel;
    }
  } catch (error) {
    // Fall back to local conference content below.
  }

  return buildLocalGuide();
}

function getWelfareData() {
  return localConference.getWelfareData();
}

function claimWelfare(payload) {
  return localConference.claimWelfare(payload);
}

async function getHomeData() {
  if (!canUseCloudCallFunction()) {
    return localConference.getHomeData();
  }

  try {
    return await callConference('getHomeData');
  } catch (error) {
    return localConference.getHomeData();
  }
}

module.exports = {
  getAdmissionSnapshot,
  lookupAdmission,
  getGuideData,
  getWelfareData,
  claimWelfare,
  getHomeData
};
