const HOME_MODE_TIMELINE = 'timeline';
const HOME_MODE_MIDYEAR = 'midyear';
const HOME_SHELL_URL = '/pages/home/home';
const TIMELINE_HOME_URL = '/pages/timeline/timeline';

const STATIC_ENTRY_MAP = {
  detail: {
    key: 'detail',
    title: '\u5927\u4f1a\u8be6\u60c5',
    description: '\u67e5\u770b\u8bfe\u7a0b\u5b9a\u4f4d\u3001\u8bb2\u5e08\u4ecb\u7ecd\u3001\u4eae\u70b9\u4e0e\u5927\u4f1a\u5b89\u6392',
    badge: '\u8be6\u60c5',
    ctaText: '\u67e5\u770b\u8be6\u60c5',
    url: '/pages/midyear-detail/midyear-detail',
    enabled: true
  },
  poster: {
    key: 'poster',
    title: '\u9886\u53d6\u5927\u4f1a\u8d44\u6599',
    description: '\u67e5\u770b\u5927\u4f1a\u5b8c\u6574\u957f\u56fe\u4e0e\u8d44\u6599\u9886\u53d6\u8bf4\u660e',
    badge: '\u8d44\u6599',
    ctaText: '\u9886\u53d6\u8d44\u6599',
    url: '/packagePoster/midyear-poster/midyear-poster',
    enabled: true
  }
};

const ENTRY_DEFAULTS = {
  admission: {
    key: 'admission',
    title: '\u6211\u7684\u4eba\u573a',
    description: '\u7968\u52a1\u3001\u5ea7\u4f4d\u4e0e\u5165\u573a\u4fe1\u606f',
    badge: '\u91cd\u8981',
    ctaText: '\u7acb\u5373\u67e5\u770b',
    url: '/pages/admission/admission',
    enabled: true
  },
  guide: {
    key: 'guide',
    title: '\u5927\u4f1a\u6307\u5357',
    description: '\u65f6\u95f4\u5730\u70b9\u3001\u5730\u56fe\u5bfc\u822a\u4e0e\u53c2\u4f1a\u987b\u77e5',
    badge: '\u5fc5\u770b',
    ctaText: '\u67e5\u770b\u6307\u5357',
    url: '/pages/guide/guide',
    enabled: true
  },
  welfare: {
    key: 'welfare',
    title: '\u798f\u5229\u9886\u53d6',
    description: '\u8d44\u6599\u3001\u8bd5\u5b66\u4e0e\u4f1a\u540e\u627f\u63a5\u5165\u53e3',
    badge: '\u9650\u65f6',
    ctaText: '\u67e5\u770b\u798f\u5229',
    url: '/pages/welfare/welfare',
    enabled: true
  }
};

const DEFAULT_MOMENTS_BANNER = {
  title: '\u8fdb\u5165\u5218\u6da6\u670b\u53cb\u5708',
  subtitle: '\u9996\u9875\u5207\u5230\u5e74\u4e2d\u5927\u8bfe\u540e\uff0c\u670b\u53cb\u5708\u4ecd\u7136\u4fdd\u7559\u72ec\u7acb\u5165\u53e3',
  ctaText: '\u6253\u5f00\u670b\u53cb\u5708',
  url: TIMELINE_HOME_URL
};

const DEFAULT_MIDYEAR_HOME_DATA = {
  headline: '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe',
  noticeSummary: '\u5148\u786e\u8ba4\u5165\u573a\u4fe1\u606f\uff0c\u518d\u67e5\u770b\u5927\u4f1a\u6307\u5357\u3001\u5927\u4f1a\u8be6\u60c5\u4e0e\u798f\u5229\u9886\u53d6',
  serviceContactName: '\u4f1a\u52a1\u5de5\u4f5c\u4eba\u5458',
  serviceContactHint: '\u5982\u9047\u5165\u573a\u95ee\u9898\uff0c\u8bf7\u8054\u7cfb\u73b0\u573a\u670d\u52a1\u53f0\u6216\u4f01\u5fae\u4f1a\u52a1\u540c\u5b66',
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

function resolveTimelineTabText() {
  return '\u5218\u6da6\u670b\u53cb\u5708';
}

function getPrimaryHomeTab(config = {}) {
  const homeMode = normalizeHomeMode(config.homeTab);
  if (homeMode === HOME_MODE_MIDYEAR) {
    return {
      pagePath: HOME_SHELL_URL,
      text: '\u5e74\u4e2d\u5927\u8bfe'
    };
  }

  return {
    pagePath: TIMELINE_HOME_URL,
    text: resolveTimelineTabText()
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
      STATIC_ENTRY_MAP.detail,
      buildDynamicEntry('welfare', entryConfig.welfare),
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
