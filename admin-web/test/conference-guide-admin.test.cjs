const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  serializeGuideFormPayload,
  buildGuideFormState,
  getGuideTypeFieldVisibility,
  buildGuideListMeta,
  validateGuidePayload
} = require('../conference-admin');

test('serializeGuideFormPayload normalizes service qr guide fields and preserves legacy moduleKey', () => {
  const payload = serializeGuideFormPayload({
    guideId: 'guide-1',
    legacyModuleKey: 'service_consult',
    cardKey: 'service-consult',
    cardType: 'service_qr',
    title: '报名咨询',
    summary: '添加课程顾问',
    content: '扫码联系课程顾问',
    imageUrl: 'https://example.com/qr.png',
    sort: '20',
    status: 'published',
    badgeText: '必看',
    isPinned: true,
    isDefaultExpanded: false,
    contactName: '小岛同学',
    contactRole: '课程顾问',
    actionLabel: '复制微信号',
    address: '',
    latitude: '',
    longitude: ''
  });

  assert.deepEqual(payload, {
    _id: 'guide-1',
    moduleKey: 'service_consult',
    cardKey: 'service-consult',
    cardType: 'service_qr',
    title: '报名咨询',
    summary: '添加课程顾问',
    content: '扫码联系课程顾问',
    imageUrl: 'https://example.com/qr.png',
    sort: '20',
    status: 'published',
    contactName: '小岛同学',
    contactRole: '课程顾问',
    actionLabel: '复制微信号'
  });
});

test('buildGuideFormState maps legacy guide records into editable card fields', () => {
  const formState = buildGuideFormState({
    _id: 'legacy-guide',
    moduleKey: 'service_consult',
    title: '报名咨询',
    content: '扫码联系',
    sort: 40,
    status: 'published'
  });

  assert.equal(formState.guideId, 'legacy-guide');
  assert.equal(formState.legacyModuleKey, 'service_consult');
  assert.equal(formState.cardKey, 'service_consult');
  assert.equal(formState.cardType, 'service_qr');
  assert.equal(formState.title, '报名咨询');
  assert.equal(formState.content, '扫码联系');
  assert.equal(formState.sort, '40');
  assert.equal(formState.status, 'published');
});

test('serializeGuideFormPayload does not backfill moduleKey for brand-new card records', () => {
  const payload = serializeGuideFormPayload({
    guideId: '',
    legacyModuleKey: '',
    cardKey: 'notice-checkin',
    cardType: 'notice',
    title: '签到提醒',
    summary: '开场前 30 分钟开放签到',
    content: '请提前准备购票二维码。',
    sort: '10',
    status: 'published'
  });

  assert.equal(payload.cardKey, 'notice-checkin');
  assert.equal(payload.cardType, 'notice');
  assert.equal(Object.prototype.hasOwnProperty.call(payload, 'moduleKey'), false);
});

test('serializeGuideFormPayload does not fall back to legacyModuleKey when the visible cardKey is cleared', () => {
  const payload = serializeGuideFormPayload({
    guideId: 'guide-legacy',
    legacyModuleKey: 'service_consult',
    cardKey: '',
    cardType: 'service_qr',
    title: '报名咨询',
    summary: '添加课程顾问',
    content: '扫码联系课程顾问',
    sort: '20',
    status: 'published'
  });

  assert.equal(payload.moduleKey, 'service_consult');
  assert.equal(payload.cardKey, '');
  assert.equal(validateGuidePayload(payload), 'cardKey required');
});

test('serializeGuideFormPayload drops hidden type-specific fields when switching card types', () => {
  const payload = serializeGuideFormPayload({
    guideId: 'guide-map',
    legacyModuleKey: '',
    cardKey: 'venue-map',
    cardType: 'map',
    title: '会场地图',
    summary: '查看会场位置',
    content: '支持打开地图与复制地址',
    imageUrl: 'https://example.com/qr.png',
    badgeText: '必看',
    isPinned: true,
    isDefaultExpanded: true,
    contactName: '小助手',
    contactRole: '会务支持',
    actionLabel: '复制微信号',
    address: '上海市长宁区新华路160号',
    latitude: '31.227646',
    longitude: '121.453743',
    sort: '10',
    status: 'published'
  });

  assert.equal(payload.cardType, 'map');
  assert.equal(payload.address, '上海市长宁区新华路160号');
  assert.equal(payload.latitude, '31.227646');
  assert.equal(payload.longitude, '121.453743');
  assert.equal(Object.prototype.hasOwnProperty.call(payload, 'imageUrl'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(payload, 'badgeText'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(payload, 'contactName'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(payload, 'contactRole'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(payload, 'actionLabel'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(payload, 'isPinned'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(payload, 'isDefaultExpanded'), false);
});

test('validateGuidePayload requires cardKey before save', () => {
  assert.equal(
    validateGuidePayload({
      cardKey: '',
      cardType: 'faq'
    }),
    'cardKey required'
  );

  assert.equal(
    validateGuidePayload({
      cardKey: 'faq-arrival',
      cardType: 'faq'
    }),
    ''
  );
});

test('getGuideTypeFieldVisibility exposes only the relevant field groups for each card type', () => {
  assert.deepEqual(
    getGuideTypeFieldVisibility('faq'),
    {
      badge: true,
      media: true,
      faq: true,
      service: false,
      map: false
    }
  );

  assert.deepEqual(
    getGuideTypeFieldVisibility('service_qr'),
    {
      badge: false,
      media: true,
      faq: false,
      service: true,
      map: false
    }
  );

  assert.deepEqual(
    getGuideTypeFieldVisibility('map'),
    {
      badge: false,
      media: false,
      faq: false,
      service: false,
      map: true
    }
  );
});

test('buildGuideListMeta includes card identity and expansion flags for the guide list', () => {
  const meta = buildGuideListMeta({
    cardType: 'faq',
    cardKey: 'faq-a',
    sort: 10,
    status: 'published',
    isPinned: true,
    isDefaultExpanded: true
  });

  assert.deepEqual(meta, [
    'cardType: faq',
    'cardKey: faq-a',
    'sort: 10',
    'status: published',
    'isPinned: true',
    'isDefaultExpanded: true'
  ]);
});

test('index.html exposes the guide card editor fields and type groups', () => {
  const html = fs.readFileSync(
    path.join(__dirname, '..', 'index.html'),
    'utf8'
  );

  assert.match(html, /id="conferenceGuideLegacyModuleKey"/);
  assert.match(html, /id="conferenceGuideCardKey"/);
  assert.match(html, /id="conferenceGuideCardType"/);
  assert.match(html, /id="conferenceGuideSummary"/);
  assert.match(html, /id="conferenceGuideImageUrl"/);
  assert.match(html, /id="conferenceGuideBadgeText"/);
  assert.match(html, /id="conferenceGuideContactName"/);
  assert.match(html, /id="conferenceGuideAddress"/);
  assert.match(html, /data-guide-field-group="faq"/);
  assert.match(html, /data-guide-field-group="service"/);
  assert.match(html, /data-guide-field-group="map"/);
});
