const test = require('node:test');
const assert = require('node:assert/strict');

const {
  normalizeConferenceHomeConfig,
  normalizeConferenceGuideItem,
  normalizeConferenceWelfareItem
} = require('../lib/conference/content');

test('normalizeConferenceHomeConfig merges default entry config', () => {
  const result = normalizeConferenceHomeConfig({
    headline: '  2026 刘润年中大课  ',
    entryConfig: {
      guide: {
        title: '查看攻略',
        badge: 'NEW',
        enabled: false
      }
    }
  });

  assert.equal(result._id, 'main');
  assert.equal(result.headline, '2026 刘润年中大课');
  assert.deepEqual(result.entryConfig, {
    admission: {
      title: '我的入场',
      subtitle: '票务与白名单查询',
      badge: '重要',
      enabled: true
    },
    guide: {
      title: '查看攻略',
      subtitle: '日程、会场与公告',
      badge: 'NEW',
      enabled: false
    },
    welfare: {
      title: '进化岛福利',
      subtitle: '试学、资料与企微承接',
      badge: '限时',
      enabled: true
    }
  });
});

test('normalizeConferenceGuideItem trims empty draft fields', () => {
  const result = normalizeConferenceGuideItem({
    moduleKey: '  arrival  ',
    title: '  ',
    content: '  带好门票  ',
    sort: '9'
  });

  assert.deepEqual(result, {
    moduleKey: 'arrival',
    cardKey: 'arrival',
    cardType: 'faq',
    title: '',
    summary: '',
    content: '带好门票',
    imageUrl: '',
    sort: 9,
    status: 'draft',
    badgeText: '',
    isPinned: false,
    isDefaultExpanded: false,
    groupKey: 'faq',
    contactName: '',
    contactRole: '',
    actionLabel: '',
    address: '',
    latitude: null,
    longitude: null
  });
});

test('normalizeConferenceWelfareItem keeps action fields and open state', () => {
  const result = normalizeConferenceWelfareItem({
    welfareKey: '  bonus  ',
    title: '  福利领取  ',
    description: '  限时开放  ',
    actionType: '  claim  ',
    actionValue: '  https://example.com/form  ',
    isOpen: false,
    sort: '4'
  });

  assert.deepEqual(result, {
    welfareKey: 'bonus',
    title: '福利领取',
    description: '限时开放',
    actionType: 'claim',
    actionValue: 'https://example.com/form',
    isOpen: false,
    sort: 4,
    status: 'published'
  });
});
