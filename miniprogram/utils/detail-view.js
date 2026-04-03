const DEFAULT_SECTION_KEYS = [
  'hero',
  'speaker',
  'value_cards',
  'info_cards',
  'agenda',
  'actions'
];

const DEFAULT_ACTIONS = [
  {
    actionKey: 'admission',
    label: '立即报名',
    url: '/pages/admission/admission'
  },
  {
    actionKey: 'guide',
    label: '查看入场指南',
    url: '/pages/guide/guide'
  },
  {
    actionKey: 'welfare',
    label: '查看福利说明',
    url: '/pages/welfare/welfare'
  }
];

function normalizeText(value) {
  return value == null ? '' : String(value).trim();
}

function cloneList(value) {
  return Array.isArray(value) ? value.map((item) => (item && typeof item === 'object'
    ? JSON.parse(JSON.stringify(item))
    : item)) : [];
}

function normalizeAction(item = {}, index = 0) {
  return {
    actionKey: normalizeText(item.actionKey) || `action-${index + 1}`,
    label: normalizeText(item.label),
    url: normalizeText(item.url)
  };
}

function normalizeListItem(item = {}, index = 0, keyPrefix) {
  return {
    ...item,
    [keyPrefix]: normalizeText(item[keyPrefix]) || `${keyPrefix}-${index + 1}`
  };
}

function normalizeHero(hero = {}, actions = []) {
  const normalizedHero = hero && typeof hero === 'object' ? hero : {};
  const normalizedActions = actions.length > 0 ? actions : DEFAULT_ACTIONS;

  return {
    eyebrow: normalizeText(normalizedHero.eyebrow),
    title: normalizeText(normalizedHero.title),
    quote: normalizeText(normalizedHero.quote),
    lead: normalizeText(normalizedHero.lead),
    metadata: Array.isArray(normalizedHero.metadata)
      ? normalizedHero.metadata.map((item, index) => ({
        label: normalizeText(item && item.label),
        value: normalizeText(item && item.value),
        metaKey: normalizeText(item && item.metaKey) || `meta-${index + 1}`
      }))
      : [],
    primaryAction: normalizedActions[0] || null,
    secondaryAction: normalizedActions[1] || null
  };
}

function normalizeSpeaker(speaker = {}) {
  const normalizedSpeaker = speaker && typeof speaker === 'object' ? speaker : {};

  return {
    name: normalizeText(normalizedSpeaker.name),
    role: normalizeText(normalizedSpeaker.role)
  };
}

function normalizeCards(cards = [], keyPrefix) {
  return cloneList(cards).map((item, index) => {
    const normalizedItem = item && typeof item === 'object' ? item : {};
    const keyField = `${keyPrefix}Key`;

    return {
      ...normalizedItem,
      [keyField]: normalizeText(normalizedItem[keyField]) || `${keyPrefix}-${index + 1}`,
      title: normalizeText(normalizedItem.title),
      description: normalizeText(normalizedItem.description)
    };
  });
}

function normalizeInfoCards(cards = []) {
  return cloneList(cards).map((item, index) => {
    const normalizedItem = item && typeof item === 'object' ? item : {};

    return {
      ...normalizedItem,
      infoKey: normalizeText(normalizedItem.infoKey) || `info-${index + 1}`,
      title: normalizeText(normalizedItem.title),
      summary: normalizeText(normalizedItem.summary),
      items: Array.isArray(normalizedItem.items)
        ? normalizedItem.items.map((entry) => (
          entry && typeof entry === 'object'
            ? {
                label: normalizeText(entry.label),
                value: normalizeText(entry.value)
              }
            : normalizeText(entry)
        ))
        : []
    };
  });
}

function normalizeAgenda(items = []) {
  return cloneList(items).map((item, index) => {
    const normalizedItem = item && typeof item === 'object' ? item : {};

    return {
      ...normalizedItem,
      agendaKey: normalizeText(normalizedItem.agendaKey) || `agenda-${index + 1}`,
      time: normalizeText(normalizedItem.time),
      title: normalizeText(normalizedItem.title),
      note: normalizeText(normalizedItem.note)
    };
  });
}

function buildMidyearDetailViewModel(payload = {}) {
  const content = payload && typeof payload === 'object' ? payload : {};
  const actions = cloneList(content.actions && content.actions.length > 0 ? content.actions : DEFAULT_ACTIONS)
    .map((item, index) => normalizeAction(item, index));

  const hero = normalizeHero(content.hero, actions);
  const speaker = normalizeSpeaker(content.speaker);
  const valueCards = normalizeCards(content.valueCards, 'valueKey');
  const infoCards = normalizeInfoCards(content.infoCards);
  const agenda = normalizeAgenda(content.agenda);
  const sectionData = {
    hero,
    speaker,
    value_cards: valueCards,
    info_cards: infoCards,
    agenda,
    actions
  };

  return {
    title: normalizeText(content.title) || '进化的力量',
    sectionKeys: DEFAULT_SECTION_KEYS.slice(),
    hero,
    speaker,
    valueCards,
    infoCards,
    agenda,
    actions,
    sections: DEFAULT_SECTION_KEYS.map((sectionKey) => ({
      sectionKey,
      data: sectionData[sectionKey]
    }))
  };
}

module.exports = {
  buildMidyearDetailViewModel
};
