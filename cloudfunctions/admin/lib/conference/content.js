const DEFAULT_ENTRY_CONFIG = {
  admission: {
    title: '我的入场',
    subtitle: '票务与白名单查询',
    badge: '重要',
    enabled: true
  },
  guide: {
    title: '大会指南',
    subtitle: '日程、会场与公告',
    badge: '必看',
    enabled: true
  },
  welfare: {
    title: '进化岛福利',
    subtitle: '试学、资料与企微承接',
    badge: '限时',
    enabled: true
  }
};

function trimString(value) {
  return String(value || '').trim();
}

function normalizeBoolean(value, fallback) {
  return typeof value === 'boolean' ? value : fallback;
}

function normalizeNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function normalizeEntryPatch(value = {}) {
  const patch = {};

  if (Object.prototype.hasOwnProperty.call(value, 'title')) {
    patch.title = trimString(value.title);
  }
  if (Object.prototype.hasOwnProperty.call(value, 'subtitle')) {
    patch.subtitle = trimString(value.subtitle);
  }
  if (Object.prototype.hasOwnProperty.call(value, 'badge')) {
    patch.badge = trimString(value.badge);
  }
  if (Object.prototype.hasOwnProperty.call(value, 'enabled')) {
    patch.enabled = Boolean(value.enabled);
  }

  return patch;
}

function normalizeConferenceHomeConfig(payload = {}) {
  const entryConfig = payload && typeof payload.entryConfig === 'object' ? payload.entryConfig : {};

  return {
    _id: 'main',
    headline: trimString(payload.headline),
    noticeSummary: trimString(payload.noticeSummary),
    serviceContactName: trimString(payload.serviceContactName),
    serviceContactHint: trimString(payload.serviceContactHint),
    entryConfig: {
      admission: {
        ...DEFAULT_ENTRY_CONFIG.admission,
        ...normalizeEntryPatch(entryConfig.admission)
      },
      guide: {
        ...DEFAULT_ENTRY_CONFIG.guide,
        ...normalizeEntryPatch(entryConfig.guide)
      },
      welfare: {
        ...DEFAULT_ENTRY_CONFIG.welfare,
        ...normalizeEntryPatch(entryConfig.welfare)
      }
    }
  };
}

function normalizeConferenceGuideItem(payload = {}) {
  return {
    moduleKey: trimString(payload.moduleKey),
    title: trimString(payload.title),
    content: trimString(payload.content),
    sort: normalizeNumber(payload.sort, 0),
    status: trimString(payload.status) || 'draft'
  };
}

function normalizeConferenceWelfareItem(payload = {}) {
  return {
    welfareKey: trimString(payload.welfareKey),
    title: trimString(payload.title),
    description: trimString(payload.description),
    actionType: trimString(payload.actionType),
    actionValue: trimString(payload.actionValue),
    isOpen: normalizeBoolean(payload.isOpen, true),
    sort: normalizeNumber(payload.sort, 0),
    status: trimString(payload.status) || 'published'
  };
}

module.exports = {
  DEFAULT_ENTRY_CONFIG,
  normalizeConferenceHomeConfig,
  normalizeConferenceGuideItem,
  normalizeConferenceWelfareItem
};
