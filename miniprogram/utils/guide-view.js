const {
  createVenueMapViewModel
} = require('./venue-map');

function normalizeText(value) {
  return value == null ? '' : String(value).trim();
}

function normalizeSort(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function cloneValue(value) {
  return value == null ? value : JSON.parse(JSON.stringify(value));
}

function isPublished(item) {
  return item && normalizeText(item.status).toLowerCase() !== 'draft';
}

function sortPublished(list = []) {
  return list
    .filter(isPublished)
    .slice()
    .sort((left, right) => normalizeSort(left.sort) - normalizeSort(right.sort));
}

function buildKey(item = {}, fallbackKey) {
  return (
    normalizeText(item.cardKey) ||
    normalizeText(item.moduleKey) ||
    normalizeText(item.sectionKey) ||
    normalizeText(item.itemKey) ||
    normalizeText(item.linkKey) ||
    normalizeText(item.blockKey) ||
    fallbackKey
  );
}

function inferCardType(item = {}) {
  const explicitType = normalizeText(item.cardType);
  if (explicitType) {
    return explicitType;
  }

  const moduleKey = normalizeText(item.moduleKey).toLowerCase();
  if (moduleKey.startsWith('service_') || moduleKey.includes('qr')) {
    return 'service_qr';
  }
  if (moduleKey.includes('map')) {
    return 'map';
  }
  if (moduleKey.includes('notice') || moduleKey.includes('announcement')) {
    return 'notice';
  }
  return 'faq';
}

function summarizeContent(text) {
  const normalized = normalizeText(text).replace(/\s+/g, ' ');
  if (!normalized) {
    return '';
  }
  return normalized.slice(0, 36);
}

function normalizeCard(item = {}, index = 0) {
  const cardType = inferCardType(item);
  const cardKey = buildKey(item, `guide-card-${index + 1}`);
  const content = normalizeText(item.content);
  const summary = normalizeText(item.summary) || summarizeContent(content);

  return {
    moduleKey: normalizeText(item.moduleKey),
    cardKey,
    cardType,
    title: normalizeText(item.title),
    summary,
    content,
    imageUrl: normalizeText(item.imageUrl || item.previewSrc || item.src),
    sort: normalizeSort(item.sort),
    status: normalizeText(item.status) || 'published',
    badgeText: normalizeText(item.badgeText),
    isPinned: item.isPinned === true,
    isDefaultExpanded: item.isDefaultExpanded === true,
    groupKey: normalizeText(item.groupKey) || cardType,
    contactName: normalizeText(item.contactName),
    contactRole: normalizeText(item.contactRole),
    actionLabel: normalizeText(item.actionLabel),
    address: normalizeText(item.address),
    latitude: item.latitude == null || item.latitude === '' ? null : Number(item.latitude),
    longitude: item.longitude == null || item.longitude === '' ? null : Number(item.longitude),
    scale: normalizeSort(item.scale) || undefined,
    tipText: normalizeText(item.tipText),
    openLocationName: normalizeText(item.openLocationName),
    openLocationAddress: normalizeText(item.openLocationAddress),
    nearby: cloneValue(item.nearby)
  };
}

function buildLegacyFaqCardsFromSections(sections = []) {
  return sortPublished(sections).flatMap((section, sectionIndex) => {
    const sectionKey = buildKey(section, `legacy-section-${sectionIndex + 1}`);
    const items = sortPublished(section.items || []);

    if (items.length > 0) {
      return items.map((item, itemIndex) => normalizeCard({
        cardKey: buildKey(item, `${sectionKey}-item-${itemIndex + 1}`),
        cardType: 'faq',
        title: normalizeText(item.title) || normalizeText(section.title),
        summary: normalizeText(section.title),
        content: normalizeText(item.content) || normalizeText(section.content),
        imageUrl: normalizeText(item.imageUrl),
        sort: (normalizeSort(section.sort) * 1000) + normalizeSort(item.sort),
        status: item.status || section.status
      }));
    }

    if (!normalizeText(section.content)) {
      return [];
    }

    return [
      normalizeCard({
        cardKey: `${sectionKey}-summary`,
        cardType: 'faq',
        title: normalizeText(section.title),
        summary: normalizeText(section.title),
        content: normalizeText(section.content),
        sort: normalizeSort(section.sort),
        status: section.status
      })
    ];
  });
}

function buildLegacyNoticeCards(announcements = []) {
  return sortPublished(announcements).map((item, index) => normalizeCard({
    cardKey: buildKey(item, `legacy-notice-${index + 1}`),
    cardType: 'notice',
    title: normalizeText(item.title),
    summary: normalizeText(item.summary) || summarizeContent(item.content),
    content: normalizeText(item.content),
    sort: normalizeSort(item.sort),
    status: item.status
  }));
}

function buildLegacyServiceCards(serviceLinks = []) {
  return sortPublished(serviceLinks).map((item, index) => normalizeCard({
    cardKey: buildKey(item, `legacy-service-${index + 1}`),
    cardType: 'service_qr',
    title: normalizeText(item.title),
    summary: normalizeText(item.summary) || summarizeContent(item.content),
    content: normalizeText(item.content),
    imageUrl: normalizeText(item.imageUrl),
    sort: normalizeSort(item.sort),
    status: item.status
  }));
}

function isQuestionBlock(text) {
  return /^[Qq][:：]\s*/.test(normalizeText(text));
}

function stripQaPrefix(text) {
  return normalizeText(text).replace(/^[QqAa][:：]\s*/, '').trim();
}

function buildLegacyFaqCardsFromBlocks(blocks = []) {
  const cards = [];
  let currentCard = null;

  const pushCurrentCard = () => {
    if (!currentCard) {
      return;
    }

    currentCard.summary = currentCard.summary || summarizeContent(currentCard.content);
    cards.push(normalizeCard(currentCard, cards.length));
    currentCard = null;
  };

  blocks.forEach((block, index) => {
    if (!block || typeof block !== 'object') {
      return;
    }

    if (block.type === 'text' && isQuestionBlock(block.text)) {
      pushCurrentCard();
      currentCard = {
        cardKey: buildKey(block, `legacy-block-faq-${cards.length + 1}`),
        cardType: 'faq',
        title: stripQaPrefix(block.text),
        content: '',
        summary: '',
        sort: index + 1,
        status: 'published'
      };
      return;
    }

    if (!currentCard) {
      return;
    }

    if (block.type === 'text') {
      const text = stripQaPrefix(block.text);
      currentCard.content = currentCard.content
        ? `${currentCard.content}\n\n${text}`
        : text;
      return;
    }

    if (block.type === 'image' && !currentCard.imageUrl) {
      currentCard.imageUrl = normalizeText(block.previewSrc || block.src);
    }
  });

  pushCurrentCard();

  if (cards.length > 0) {
    return cards;
  }

  const textContent = blocks
    .filter((block) => block && block.type === 'text' && normalizeText(block.text))
    .map((block) => stripQaPrefix(block.text))
    .join('\n\n');

  if (!textContent) {
    return [];
  }

  return [
    normalizeCard({
      cardKey: 'legacy-block-fallback',
      cardType: 'faq',
      title: '大会指南',
      content: textContent,
      summary: summarizeContent(textContent),
      sort: 1,
      status: 'published'
    })
  ];
}

function buildLegacyBlocksFromFaqCards(faqCards = []) {
  const previewImages = [];
  const seenPreviewImages = new Set();
  const blocks = [];

  faqCards.forEach((item, index) => {
    const textParts = [normalizeText(item.title)];
    if (item.summary && item.summary !== item.title) {
      textParts.push(item.summary);
    }
    if (item.content) {
      textParts.push(item.content);
    }

    blocks.push({
      blockKey: `${item.cardKey || `faq-${index + 1}`}-text`,
      type: 'text',
      text: textParts.filter(Boolean).join('\n\n')
    });

    if (item.imageUrl) {
      blocks.push({
        blockKey: `${item.cardKey || `faq-${index + 1}`}-image`,
        type: 'image',
        src: item.imageUrl,
        previewSrc: item.imageUrl
      });

      if (!seenPreviewImages.has(item.imageUrl)) {
        seenPreviewImages.add(item.imageUrl);
        previewImages.push(item.imageUrl);
      }
    }
  });

  return {
    blocks,
    previewImages
  };
}

function buildMapCardFromVenueMap(venueMap) {
  if (!venueMap || typeof venueMap !== 'object') {
    return null;
  }

  const viewModel = venueMap.markers && venueMap.nearby
    ? { ...venueMap }
    : createVenueMapViewModel({
        venueName: venueMap.venueName || venueMap.title,
        address: venueMap.address,
        latitude: venueMap.latitude,
        longitude: venueMap.longitude,
        scale: venueMap.scale,
        tipText: venueMap.tipText || venueMap.summary || venueMap.content,
        openLocationName: venueMap.openLocationName || venueMap.title || venueMap.venueName,
        openLocationAddress: venueMap.openLocationAddress || venueMap.address,
        nearby: venueMap.nearby
      });

  if (!normalizeText(viewModel.venueName) && !normalizeText(viewModel.address)) {
    return null;
  }

  return {
    cardKey: buildKey(venueMap, 'legacy-venue-map'),
    cardType: 'map',
    title: normalizeText(venueMap.title) || normalizeText(viewModel.venueName),
    summary: normalizeText(venueMap.summary) || normalizeText(viewModel.tipText),
    content: normalizeText(venueMap.content) || normalizeText(viewModel.tipText),
    sort: normalizeSort(venueMap.sort),
    status: normalizeText(venueMap.status) || 'published',
    badgeText: normalizeText(venueMap.badgeText),
    groupKey: 'map',
    ...viewModel
  };
}

function buildMapCardFromCards(cards = [], fallbackVenueMap) {
  const mapSource = cards.find((item) => item.cardType === 'map');
  if (mapSource) {
    return buildMapCardFromVenueMap({
      ...mapSource,
      venueName: mapSource.title,
      tipText: mapSource.summary || mapSource.content
    });
  }
  return buildMapCardFromVenueMap(fallbackVenueMap);
}

function computeExpandedFaqKeys(faqCards = []) {
  return new Set(
    faqCards
      .map((item, index) => ({
        cardKey: item.cardKey,
        priority: item.isPinned ? 0 : item.isDefaultExpanded ? 1 : 2,
        sort: normalizeSort(item.sort),
        index
      }))
      .sort((left, right) => (
        left.priority - right.priority
        || left.sort - right.sort
        || left.index - right.index
      ))
      .slice(0, 3)
      .map((item) => item.cardKey)
  );
}

function buildGuideViewModel(payload = {}) {
  const cards = sortPublished(payload.cards || []).map((item, index) => normalizeCard(item, index));

  let noticeCards = [];
  let faqCards = [];
  let serviceCards = [];

  if (cards.length > 0) {
    noticeCards = cards.filter((item) => item.cardType === 'notice');
    faqCards = cards.filter((item) => item.cardType === 'faq');
    serviceCards = cards.filter((item) => item.cardType === 'service_qr');
  } else {
    noticeCards = buildLegacyNoticeCards(payload.announcements || []);
    faqCards = Array.isArray(payload.blocks) && payload.blocks.length > 0
      ? buildLegacyFaqCardsFromBlocks(payload.blocks)
      : buildLegacyFaqCardsFromSections(payload.sections || []);
    serviceCards = buildLegacyServiceCards(payload.serviceLinks || []);
  }

  const expandedFaqKeys = computeExpandedFaqKeys(faqCards);
  const normalizedFaqCards = faqCards.map((item) => ({
    ...item,
    expanded: expandedFaqKeys.has(item.cardKey)
  }));

  const synthesizedLegacy = buildLegacyBlocksFromFaqCards(normalizedFaqCards);
  const previewImages = Array.isArray(payload.previewImages) && payload.previewImages.length > 0
    ? payload.previewImages.slice()
    : synthesizedLegacy.previewImages;

  return {
    title: normalizeText(payload.title) || '大会指南',
    subtitle: normalizeText(payload.subtitle),
    mapCard: buildMapCardFromCards(cards, payload.venueMap),
    noticeCards,
    faqCards: normalizedFaqCards,
    serviceCards,
    venueMap: buildMapCardFromCards(cards, payload.venueMap),
    blocks: Array.isArray(payload.blocks) && payload.blocks.length > 0
      ? payload.blocks.slice()
      : synthesizedLegacy.blocks,
    previewImages
  };
}

module.exports = {
  buildGuideViewModel
};
