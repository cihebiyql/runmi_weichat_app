const HOME_MODE_TIMELINE = 'timeline';
const HOME_MODE_MIDYEAR = 'midyear';
const HOME_SHELL_URL = '/pages/home/home';
const TIMELINE_HOME_URL = '/pages/timeline/timeline';

const STATIC_ENTRY_MAP = {
  detail: {
    key: 'detail',
    title: '大会详情',
    description: '查看课程定位、讲师介绍、亮点与大会安排',
    badge: '详情',
    ctaText: '查看详情',
    url: '/pages/midyear-detail/midyear-detail',
    enabled: true
  },
  poster: {
    key: 'poster',
    title: '长图详情',
    description: '查看完整大会长图与活动总览',
    badge: '长图',
    ctaText: '查看长图',
    url: '/packagePoster/midyear-poster/midyear-poster',
    enabled: true
  }
};

const ENTRY_DEFAULTS = {
  admission: {
    key: 'admission',
    title: '我的入场',
    description: '票务、座位与入场信息',
    badge: '重要',
    ctaText: '立即查看',
    url: '/pages/admission/admission',
    enabled: true
  },
  guide: {
    key: 'guide',
    title: '大会指南',
    description: '时间地点、地图导航与参会须知',
    badge: '必看',
    ctaText: '查看指南',
    url: '/pages/guide/guide',
    enabled: true
  },
  welfare: {
    key: 'welfare',
    title: '福利领取',
    description: '资料、试学与会后承接入口',
    badge: '限时',
    ctaText: '查看福利',
    url: '/pages/welfare/welfare',
    enabled: true
  }
};

const DEFAULT_MOMENTS_BANNER = {
  title: '进入朋友圈',
  subtitle: '首页切到大会后，朋友圈仍然保留独立入口',
  ctaText: '打开朋友圈',
  url: TIMELINE_HOME_URL
};

const DEFAULT_MIDYEAR_HOME_DATA = {
  headline: '刘润年中大课',
  noticeSummary: '先确认入场信息，再查看大会指南、福利领取与大会详情',
  serviceContactName: '会务工作人员',
  serviceContactHint: '如遇入场问题，请联系现场服务台或企微会务同学',
  entryConfig: {
    admission: {
      title: ENTRY_DEFAULTS.admission.title,
      subtitle: ENTRY_DEFAULTS.admission.description,
      badge: ENTRY_DEFAULTS.admission.badge,
      enabled: true
    },
    guide: {
      title: ENTRY_DEFAULTS.guide.title,
      subtitle: ENTRY_DEFAULTS.guide.description,
      badge: ENTRY_DEFAULTS.guide.badge,
      enabled: true
    },
    welfare: {
      title: ENTRY_DEFAULTS.welfare.title,
      subtitle: ENTRY_DEFAULTS.welfare.description,
      badge: ENTRY_DEFAULTS.welfare.badge,
      enabled: true
    }
  }
};

function trimText(value) {
  return String(value || '').trim();
}

function normalizeHomeMode(value) {
  return value === HOME_MODE_MIDYEAR ? HOME_MODE_MIDYEAR : HOME_MODE_TIMELINE;
}

function resolveTimelineTabText(tabBar = {}) {
  const customText = trimText(tabBar.firstText);
  return customText || '朋友圈';
}

function getPrimaryHomeTab(config = {}) {
  const homeMode = normalizeHomeMode(config.homeTab);
  if (homeMode === HOME_MODE_MIDYEAR) {
    return {
      pagePath: HOME_SHELL_URL,
      text: '年中大课'
    };
  }

  return {
    pagePath: TIMELINE_HOME_URL,
    text: resolveTimelineTabText(config.tabBar || {})
  };
}

function getHomeLaunchUrl(config = {}) {
  return getPrimaryHomeTab(config).pagePath;
}

function buildDynamicEntry(key, source = {}) {
  const fallback = ENTRY_DEFAULTS[key];
  if (!fallback) return null;

  const title = trimText(source.title || source.label) || fallback.title;
  const description = trimText(source.subtitle || source.description) || fallback.description;
  const badge = trimText(source.badge) || fallback.badge;

  return {
    ...fallback,
    title,
    description,
    badge,
    enabled: source.enabled !== false
  };
}

function buildMidyearHomeViewModel(homeData = {}) {
  const merged = {
    ...DEFAULT_MIDYEAR_HOME_DATA,
    ...(homeData || {}),
    entryConfig: {
      ...(DEFAULT_MIDYEAR_HOME_DATA.entryConfig || {}),
      ...((homeData && homeData.entryConfig) || {})
    }
  };

  const entryConfig = merged.entryConfig || {};

  return {
    eyebrow: 'MIDYEAR COURSE 2026',
    title: trimText(merged.headline) || DEFAULT_MIDYEAR_HOME_DATA.headline,
    subtitle: trimText(merged.noticeSummary) || DEFAULT_MIDYEAR_HOME_DATA.noticeSummary,
    primaryEntry: buildDynamicEntry('admission', entryConfig.admission),
    secondaryEntries: [
      buildDynamicEntry('guide', entryConfig.guide),
      buildDynamicEntry('welfare', entryConfig.welfare),
      STATIC_ENTRY_MAP.detail,
      STATIC_ENTRY_MAP.poster
    ].filter(Boolean),
    momentsBanner: { ...DEFAULT_MOMENTS_BANNER },
    serviceContact: {
      label: trimText(merged.serviceContactName) || DEFAULT_MIDYEAR_HOME_DATA.serviceContactName,
      hint: trimText(merged.serviceContactHint) || DEFAULT_MIDYEAR_HOME_DATA.serviceContactHint
    }
  };
}

module.exports = {
  HOME_MODE_TIMELINE,
  HOME_MODE_MIDYEAR,
  HOME_SHELL_URL,
  TIMELINE_HOME_URL,
  DEFAULT_MIDYEAR_HOME_DATA,
  normalizeHomeMode,
  getPrimaryHomeTab,
  getHomeLaunchUrl,
  buildMidyearHomeViewModel
};
