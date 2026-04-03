# Midyear Detail Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a native “大会详情” page for the Liu Run midyear course, wire it into `midyear-hub`, and keep the first release fully local/static but ready for future backend integration.

**Architecture:** Follow the existing conference page pattern: keep raw content in `miniprogram/data/conference`, transform it through a focused view helper in `miniprogram/utils`, and let the page file own share hooks, analytics hooks, and CTA navigation only. Extend `midyear-hub` with one new entry instead of changing the timeline home page or overloading the guide page.

**Tech Stack:** Native WeChat Mini Program (`app.json`, page JS/WXML/WXSS), Node built-in test runner, existing share helper, existing analytics helper.

---

### Task 1: Build and lock the detail data/view-model layer

**Files:**
- Create: `miniprogram/data/conference/detail-content.js`
- Create: `miniprogram/utils/detail-view.js`
- Create: `miniprogram/tests/midyear-detail-view.test.cjs`

- [ ] **Step 1: Write the failing view-model test**

Create `miniprogram/tests/midyear-detail-view.test.cjs` with assertions that lock the transformed structure before any production code exists:

```js
const test = require('node:test');
const assert = require('node:assert/strict');

const { buildMidyearDetailViewModel } = require('../utils/detail-view');
const detailContent = require('../data/conference/detail-content');

test('buildMidyearDetailViewModel returns the six required modules and stable CTA targets', () => {
  const model = buildMidyearDetailViewModel(detailContent);

  assert.equal(model.title, '刘润年中大课');
  assert.equal(model.sections.length, 6);
  assert.deepEqual(
    model.sections.map((section) => section.sectionKey),
    ['hero', 'speaker', 'value_cards', 'info_cards', 'agenda', 'actions']
  );
  assert.equal(model.hero.primaryAction.url, '/pages/admission/admission');
  assert.equal(model.actions.items.length, 3);
  assert.deepEqual(
    model.actions.items.map((item) => item.url),
    ['/pages/admission/admission', '/pages/guide/guide', '/pages/welfare/welfare']
  );
});
```

- [ ] **Step 2: Run the test to verify RED**

Run:

```bash
node --test miniprogram/tests/midyear-detail-view.test.cjs
```

Expected: FAIL because `detail-view.js` and `detail-content.js` do not exist yet.

- [ ] **Step 3: Add minimal raw content and view-model implementation**

Create `miniprogram/data/conference/detail-content.js` with stable local content buckets:

```js
module.exports = {
  hero: {
    title: '刘润年中大课',
    subtitle: '进化的力量',
    dateText: '2026年6月6日',
    venueText: '上海影城·杜比剧场',
    primaryAction: {
      label: '查看我的入场',
      url: '/pages/admission/admission'
    }
  },
  speaker: {
    name: '刘润',
    role: '润米咨询创始人',
    summary: '用一整天时间拆解年度关键变量与个人、组织的进化路径。',
    bullets: ['商业趋势观察', '组织增长方法', '个人决策框架'],
    imageUrl: '/assets/avatars/liurun.jpg'
  },
  valueCards: [
    {
      key: 'trend',
      title: '看清变化',
      description: '从年度变量里识别真正重要的趋势。'
    }
  ],
  infoCards: [
    {
      key: 'venue',
      title: '大会地点',
      description: '上海影城·杜比剧场'
    }
  ],
  agenda: {
    mode: 'modules',
    items: [
      {
        key: 'module-1',
        title: '趋势判断',
        description: '理解变化从哪里来。'
      }
    ]
  },
  actions: [
    {
      key: 'admission',
      label: '查看我的入场',
      url: '/pages/admission/admission'
    },
    {
      key: 'guide',
      label: '查看大会指南',
      url: '/pages/guide/guide'
    },
    {
      key: 'welfare',
      label: '查看福利领取',
      url: '/pages/welfare/welfare'
    }
  ]
};
```

Create `miniprogram/utils/detail-view.js` with one focused transformer:

```js
function buildMidyearDetailViewModel(content = {}) {
  const hero = content.hero || {};
  const speaker = content.speaker || {};
  const valueCards = Array.isArray(content.valueCards) ? content.valueCards : [];
  const infoCards = Array.isArray(content.infoCards) ? content.infoCards : [];
  const agenda = content.agenda && typeof content.agenda === 'object' ? content.agenda : { mode: 'modules', items: [] };
  const actions = Array.isArray(content.actions) ? content.actions : [];

  return {
    title: hero.title || '刘润年中大课',
    hero: {
      title: hero.title || '刘润年中大课',
      subtitle: hero.subtitle || '',
      dateText: hero.dateText || '',
      venueText: hero.venueText || '',
      primaryAction: hero.primaryAction || { label: '', url: '' }
    },
    speaker: {
      name: speaker.name || '',
      role: speaker.role || '',
      summary: speaker.summary || '',
      bullets: Array.isArray(speaker.bullets) ? speaker.bullets : [],
      imageUrl: speaker.imageUrl || ''
    },
    valueCards,
    infoCards,
    agenda: {
      mode: agenda.mode === 'timeline' ? 'timeline' : 'modules',
      items: Array.isArray(agenda.items) ? agenda.items : []
    },
    actions: {
      items: actions
    },
    sections: [
      { sectionKey: 'hero' },
      { sectionKey: 'speaker' },
      { sectionKey: 'value_cards' },
      { sectionKey: 'info_cards' },
      { sectionKey: 'agenda' },
      { sectionKey: 'actions' }
    ]
  };
}

module.exports = {
  buildMidyearDetailViewModel
};
```

- [ ] **Step 4: Run the test to verify GREEN**

Run:

```bash
node --test miniprogram/tests/midyear-detail-view.test.cjs
```

Expected: PASS.

- [ ] **Step 5: Commit**

Run:

```bash
git add miniprogram/data/conference/detail-content.js miniprogram/utils/detail-view.js miniprogram/tests/midyear-detail-view.test.cjs
git commit -m "feat: add midyear detail content model"
```

### Task 2: Add the detail page route, share handlers, analytics, and rendering

**Files:**
- Modify: `miniprogram/app.json`
- Modify: `miniprogram/utils/analytics.js`
- Create: `miniprogram/pages/midyear-detail/midyear-detail.js`
- Create: `miniprogram/pages/midyear-detail/midyear-detail.json`
- Create: `miniprogram/pages/midyear-detail/midyear-detail.wxml`
- Create: `miniprogram/pages/midyear-detail/midyear-detail.wxss`
- Create: `miniprogram/tests/midyear-detail-page.test.cjs`
- Modify: `miniprogram/tests/page-share-pages.test.cjs`

- [ ] **Step 1: Write the failing route/page/share test**

Create `miniprogram/tests/midyear-detail-page.test.cjs` with route registration, page data load, CTA navigation, and failure toast expectations:

```js
test('app registers the midyear detail route', () => {
  const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
  assert.ok(appJson.pages.includes('pages/midyear-detail/midyear-detail'));
});

test('midyear detail page loads a stable view model and navigates CTA targets', async () => {
  const page = createPageInstance(t, midyearDetailPageModulePath, '../pages/midyear-detail/midyear-detail');
  await page.onLoad();
  assert.equal(page.data.viewModel.hero.primaryAction.url, '/pages/admission/admission');
  assert.equal(page.data.viewModel.actions.items[1].url, '/pages/guide/guide');
});
```

Also extend `miniprogram/tests/page-share-pages.test.cjs` to assert:

```js
assert.deepEqual(midyearDetailPage.onShareAppMessage(), {
  title: '刘润年中大课｜大会详情',
  path: '/pages/midyear-detail/midyear-detail'
});
```

- [ ] **Step 2: Run the page/share tests to verify RED**

Run:

```bash
node --test miniprogram/tests/midyear-detail-page.test.cjs miniprogram/tests/page-share-pages.test.cjs
```

Expected: FAIL because the page route, page module, and share payload do not exist yet.

- [ ] **Step 3: Add the page and minimal analytics constants**

Update `miniprogram/utils/analytics.js` to add:

```js
CONFERENCE_MIDYEAR_DETAIL_PAGE_SHOW: 'conference_midyear_detail_page_show',
CONFERENCE_MIDYEAR_DETAIL_CTA_CLICK: 'conference_midyear_detail_cta_click'
```

Create `miniprogram/pages/midyear-detail/midyear-detail.js` to:

```js
const analytics = require('../../utils/analytics');
const { createShareHandlers, enablePageShareMenu } = require('../../utils/page-share');
const detailContent = require('../../data/conference/detail-content');
const { buildMidyearDetailViewModel } = require('../../utils/detail-view');

const OPEN_PAGE_FAIL_MESSAGE = '页面打开失败，请稍后重试';

Page({
  onShareAppMessage: createShareHandlers({
    title: '刘润年中大课｜大会详情',
    path: '/pages/midyear-detail/midyear-detail',
    favoritesTitle: '大会详情',
    favoritesDescription: '查看大会介绍、课程亮点与参会入口'
  }).onShareAppMessage,
  onShareTimeline: createShareHandlers({
    title: '刘润年中大课｜大会详情',
    path: '/pages/midyear-detail/midyear-detail',
    favoritesTitle: '大会详情',
    favoritesDescription: '查看大会介绍、课程亮点与参会入口'
  }).onShareTimeline,
  onAddToFavorites: createShareHandlers({
    title: '刘润年中大课｜大会详情',
    path: '/pages/midyear-detail/midyear-detail',
    favoritesTitle: '大会详情',
    favoritesDescription: '查看大会介绍、课程亮点与参会入口'
  }).onAddToFavorites,
  data: {
    viewModel: buildMidyearDetailViewModel(detailContent)
  },
  onLoad() {
    enablePageShareMenu();
    this.setData({
      viewModel: buildMidyearDetailViewModel(detailContent)
    });
  },
  onShow() {
    analytics.trackPageShow(analytics.EVENT_KEYS.CONFERENCE_MIDYEAR_DETAIL_PAGE_SHOW, {
      scope: 'conference',
      pageKey: 'midyear_detail'
    });
  },
  onTapAction(event) {
    const url = event && event.currentTarget && event.currentTarget.dataset
      ? event.currentTarget.dataset.url
      : '';
    if (!url) {
      this.showOpenPageFailure();
      return;
    }
    analytics.trackEvent(analytics.EVENT_KEYS.CONFERENCE_MIDYEAR_DETAIL_CTA_CLICK, {
      scope: 'conference',
      pageKey: 'midyear_detail',
      source: 'click',
      ext: { targetUrl: url }
    });
    wx.navigateTo({
      url,
      fail: () => this.showOpenPageFailure()
    });
  },
  showOpenPageFailure() {
    wx.showToast({
      title: OPEN_PAGE_FAIL_MESSAGE,
      icon: 'none'
    });
  }
});
```

Create `midyear-detail.wxml` with six native sections and action buttons. Create `midyear-detail.wxss` with a dark bronze / gold visual system matching the approved direction. Create `midyear-detail.json` with a clear navigation title.

Update `miniprogram/app.json` to register `pages/midyear-detail/midyear-detail`.

- [ ] **Step 4: Run the page/share tests to verify GREEN**

Run:

```bash
node --test miniprogram/tests/midyear-detail-page.test.cjs miniprogram/tests/page-share-pages.test.cjs
```

Expected: PASS.

- [ ] **Step 5: Commit**

Run:

```bash
git add miniprogram/app.json miniprogram/utils/analytics.js miniprogram/pages/midyear-detail miniprogram/tests/midyear-detail-page.test.cjs miniprogram/tests/page-share-pages.test.cjs
git commit -m "feat: add native midyear detail page"
```

### Task 3: Extend midyear-hub with the new entry and lock the integration

**Files:**
- Modify: `miniprogram/pages/midyear-hub/midyear-hub.js`
- Modify: `miniprogram/pages/midyear-hub/midyear-hub.wxml`
- Modify: `miniprogram/pages/midyear-hub/midyear-hub.wxss`
- Modify: `miniprogram/tests/midyear-hub-page.test.cjs`

- [ ] **Step 1: Write the failing hub-entry test**

Update `miniprogram/tests/midyear-hub-page.test.cjs` so the expected secondary entries include the new detail card:

```js
{
  title: '大会详情',
  description: '查看课程定位、讲师介绍、亮点与大会安排',
  ctaText: '查看详情',
  url: '/pages/midyear-detail/midyear-detail'
}
```

Also assert the navigation target:

```js
page.onTapSecondaryEntry({
  currentTarget: { dataset: { url: '/pages/midyear-detail/midyear-detail' } }
});
assert.equal(navigateArgs.url, '/pages/midyear-detail/midyear-detail');
```

- [ ] **Step 2: Run the hub test to verify RED**

Run:

```bash
node --test miniprogram/tests/midyear-hub-page.test.cjs
```

Expected: FAIL because the current hub still exposes only guide and welfare as secondary entries.

- [ ] **Step 3: Update hub data and layout minimally**

Modify `miniprogram/pages/midyear-hub/midyear-hub.js` to append a new secondary entry:

```js
{
  key: 'detail',
  title: '大会详情',
  description: '查看课程定位、讲师介绍、亮点与大会安排',
  ctaText: '查看详情',
  url: '/pages/midyear-detail/midyear-detail'
}
```

Adjust `midyear-hub.wxml` and `midyear-hub.wxss` only as needed so the new card fits cleanly in the existing grid without changing the page hierarchy.

- [ ] **Step 4: Run the hub test to verify GREEN**

Run:

```bash
node --test miniprogram/tests/midyear-hub-page.test.cjs
```

Expected: PASS.

- [ ] **Step 5: Commit**

Run:

```bash
git add miniprogram/pages/midyear-hub/midyear-hub.js miniprogram/pages/midyear-hub/midyear-hub.wxml miniprogram/pages/midyear-hub/midyear-hub.wxss miniprogram/tests/midyear-hub-page.test.cjs
git commit -m "feat: add midyear detail hub entry"
```

### Task 4: Run focused regression and syntax verification

**Files:**
- Modify: `miniprogram/data/conference/detail-content.js`
- Modify: `miniprogram/utils/detail-view.js`
- Modify: `miniprogram/pages/midyear-detail/midyear-detail.js`
- Modify: `miniprogram/pages/midyear-detail/midyear-detail.wxml`
- Modify: `miniprogram/pages/midyear-detail/midyear-detail.wxss`
- Modify: `miniprogram/pages/midyear-hub/midyear-hub.js`
- Modify: `miniprogram/tests/midyear-detail-view.test.cjs`
- Modify: `miniprogram/tests/midyear-detail-page.test.cjs`
- Modify: `miniprogram/tests/midyear-hub-page.test.cjs`
- Modify: `miniprogram/tests/page-share-pages.test.cjs`
- Modify: `miniprogram/utils/analytics.js`

- [ ] **Step 1: Run the focused regression suite**

Run:

```bash
node --test miniprogram/tests/midyear-detail-view.test.cjs miniprogram/tests/midyear-detail-page.test.cjs miniprogram/tests/midyear-hub-page.test.cjs miniprogram/tests/page-share-pages.test.cjs miniprogram/tests/app-analytics.test.cjs
```

Expected: PASS.

- [ ] **Step 2: Run page script syntax checks**

Run:

```bash
node --check miniprogram/pages/midyear-detail/midyear-detail.js
node --check miniprogram/pages/midyear-hub/midyear-hub.js
```

Expected: PASS.

- [ ] **Step 3: Commit the final polish if needed**

Run:

```bash
git add miniprogram docs/superpowers/plans/2026-04-03-midyear-detail-page-implementation.md
git commit -m "test: verify midyear detail page integration"
```
