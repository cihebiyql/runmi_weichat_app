const DEFAULT_HOME_CONFIG = {
  _id: 'main',
  headline: '进化岛大会服务',
  noticeSummary: '查看入场信息、现场指南与进化岛福利',
  serviceContactName: '会务工作人员',
  serviceContactHint: '请联系现场企微或服务台协助核验',
  entryConfig: {
    admission: {
      label: '我的入场',
      enabled: true
    },
    guide: {
      label: '大会指南',
      enabled: true
    },
    welfare: {
      label: '进化岛福利',
      enabled: true
    }
  }
};

function buildHomeResponse(doc = {}) {
  const baseEntry = DEFAULT_HOME_CONFIG.entryConfig;
  const patchEntry = doc && doc.entryConfig ? doc.entryConfig : {};

  return {
    ...DEFAULT_HOME_CONFIG,
    ...doc,
    entryConfig: {
      admission: {
        ...baseEntry.admission,
        ...(patchEntry.admission || {})
      },
      guide: {
        ...baseEntry.guide,
        ...(patchEntry.guide || {})
      },
      welfare: {
        ...baseEntry.welfare,
        ...(patchEntry.welfare || {})
      }
    }
  };
}

function toButtonState(item = {}) {
  if (item.claimed) {
    return 'claimed';
  }
  if (item.isOpen === false) {
    return 'pending';
  }
  return 'claim';
}

function buildWelfareResponse(doc = {}) {
  const items = Array.isArray(doc.items) ? doc.items : [];

  return {
    title: doc.title || '进化岛福利',
    items: items.map((item) => ({
      ...item,
      buttonState: toButtonState(item)
    }))
  };
}

module.exports = {
  DEFAULT_HOME_CONFIG,
  buildHomeResponse,
  buildWelfareResponse
};
