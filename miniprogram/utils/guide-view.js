function sortBySort(list = []) {
  return list
    .filter((item) => item && item.status !== 'draft')
    .slice()
    .sort((left, right) => Number(left.sort || 0) - Number(right.sort || 0));
}

function buildEntryKey(item = {}, fallbackKey) {
  return (
    item.entryKey ||
    item.itemKey ||
    item.linkKey ||
    fallbackKey
  );
}

function normalizeStructuredItems(section = {}) {
  const sectionBaseKey = section.sectionKey || section.title || 'section';

  return sortBySort(section.items || []).map((item, index) => ({
    ...item,
    entryKey: buildEntryKey(
      item,
      `${sectionBaseKey}-item-${Number(item.sort || 0)}-${index}`
    )
  }));
}

function createSummaryFallbackItem(section = {}) {
  if (!section.content) {
    return [];
  }

  return [
    {
      content: section.content,
      entryKey: `${section.sectionKey || section.title || 'section'}-summary`,
      sort: Number(section.sort || 0),
      status: 'published'
    }
  ];
}

function normalizeSection(section = {}) {
  const structuredItems = normalizeStructuredItems(section);
  const hasStructuredItems = structuredItems.length > 0;

  return {
    ...section,
    summary: section.content || '',
    hasStructuredItems,
    items: hasStructuredItems
      ? structuredItems
      : createSummaryFallbackItem(section)
  };
}

function buildGuideViewModel(payload = {}) {
  return {
    title: payload.title || '大会指南',
    sections: sortBySort(payload.sections || []).map(normalizeSection),
    announcements: sortBySort(payload.announcements || []),
    serviceLinks: sortBySort(payload.serviceLinks || [])
  };
}

module.exports = {
  buildGuideViewModel
};
