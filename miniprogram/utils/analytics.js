const EVENT_KEYS = {
  APP_VISIT: 'app_visit',
  AUTH_PROFILE_COMPLETED: 'auth_profile_completed',
  CONFERENCE_ENTRY_CLICK: 'conference_entry_click',
  CONFERENCE_HOME_PAGE_SHOW: 'conference_home_page_show',
  CONFERENCE_HOME_ENTRY_CLICK: 'conference_home_entry_click',
  CONFERENCE_HOME_MOMENTS_BANNER_CLICK: 'conference_home_moments_banner_click',
  CONFERENCE_MIDYEAR_HUB_PAGE_SHOW: 'conference_midyear_hub_page_show',
  CONFERENCE_HUB_ENTRY_CLICK: 'conference_hub_entry_click',
  CONFERENCE_MIDYEAR_DETAIL_PAGE_SHOW: 'conference_midyear_detail_page_show',
  CONFERENCE_MIDYEAR_DETAIL_CTA_CLICK: 'conference_midyear_detail_cta_click',
  CONFERENCE_ADMISSION_PAGE_SHOW: 'conference_admission_page_show',
  CONFERENCE_GUIDE_PAGE_SHOW: 'conference_guide_page_show',
  CONFERENCE_WELFARE_PAGE_SHOW: 'conference_welfare_page_show',
  CONFERENCE_TRIAL_CLICK: 'conference_trial_click',
  CONFERENCE_XIAOE_JUMP: 'conference_xiaoe_jump',
  CONFERENCE_WECOM_CLICK: 'conference_wecom_click',
  CONFERENCE_MATERIAL_ACCESS: 'conference_material_access'
};

const WELFARE_EVENT_BY_KEY = {
  'trial-entry': EVENT_KEYS.CONFERENCE_TRIAL_CLICK,
  'wechat-service': EVENT_KEYS.CONFERENCE_WECOM_CLICK,
  'post-materials': EVENT_KEYS.CONFERENCE_MATERIAL_ACCESS
};

function canUseAnalyticsCloudFunction() {
  return Boolean(
    typeof wx !== 'undefined'
    && wx
    && wx.cloud
    && typeof wx.cloud.callFunction === 'function'
  );
}

function getEnvConfig() {
  const app = typeof getApp === 'function' ? getApp() : null;
  const envId = app && app.globalData ? app.globalData.envId : '';
  return envId ? { env: envId } : undefined;
}

async function trackEvent(eventKey, payload = {}) {
  if (!canUseAnalyticsCloudFunction()) {
    return { code: 0, message: 'skipped' };
  }

  try {
    const result = await wx.cloud.callFunction({
      name: 'analytics',
      data: {
        action: 'track',
        eventKey,
        scope: payload.scope,
        pageKey: payload.pageKey,
        source: payload.source,
        ext: payload.ext || {}
      },
      config: getEnvConfig()
    });
    return result && result.result ? result.result : { code: 0, message: 'ok' };
  } catch (error) {
    return { code: 0, message: 'skipped' };
  }
}

function trackPageShow(eventKey, payload) {
  return trackEvent(eventKey, {
    ...payload,
    source: 'page_show'
  });
}

function trackWelfareTap(item = {}) {
  const welfareKey = String((item && item.welfareKey) || '').trim();
  const actionValue = String((item && item.actionValue) || '').trim();
  const eventKey = WELFARE_EVENT_BY_KEY[welfareKey]
    || (/xiaoe/i.test(actionValue) ? EVENT_KEYS.CONFERENCE_XIAOE_JUMP : '');

  if (!eventKey) {
    return Promise.resolve({ code: 0, message: 'ignored' });
  }

  return trackEvent(eventKey, {
    scope: 'conference',
    pageKey: 'welfare',
    source: 'click',
    ext: {
      welfareKey,
      actionType: String((item && item.actionType) || '').trim(),
      actionValue
    }
  });
}

module.exports = {
  EVENT_KEYS,
  trackEvent,
  trackPageShow,
  trackWelfareTap
};
