# Midyear Bottom Tab And Share Cover Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Update the mini program so the bottom tab bar only shows `年中大课` and `刘润朋友圈`, reorder the midyear home cards, rename the poster entry to `领取大会资料`, and attach a dedicated share cover image to the main midyear pages.

**Architecture:** Keep the existing `pages/home/home` shell and `custom-tab-bar` architecture. Change tab composition inside the custom tab bar, update the midyear home view model in `utils/home-view.js`, and reuse the existing `createShareHandlers` helper by passing a new static `imageUrl` on the relevant pages.

**Tech Stack:** Native WeChat Mini Program, CommonJS helpers, Node built-in test runner, static asset sharing via local mini program files.

---

### Task 1: Lock The Desired Home View Model In Tests

**Files:**
- Modify: `miniprogram/tests/home-page.test.cjs`
- Test: `miniprogram/tests/home-page.test.cjs`

- [ ] **Step 1: Write the failing test**

```js
assert.deepEqual(
  page.data.viewModel.secondaryEntries.map((item) => ({
    key: item.key,
    title: item.title,
    url: item.url,
    ctaText: item.ctaText
  })),
  [
    {
      key: 'guide',
      title: '大会指南',
      url: '/pages/guide/guide',
      ctaText: '查看指南'
    },
    {
      key: 'detail',
      title: '大会详情',
      url: '/pages/midyear-detail/midyear-detail',
      ctaText: '查看详情'
    },
    {
      key: 'welfare',
      title: '福利领取',
      url: '/pages/welfare/welfare',
      ctaText: '查看福利'
    },
    {
      key: 'poster',
      title: '领取大会资料',
      url: '/packagePoster/midyear-poster/midyear-poster',
      ctaText: '领取资料'
    }
  ]
);
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test miniprogram/tests/home-page.test.cjs`

Expected: FAIL because the current secondary entry order is `guide -> welfare -> detail -> poster`, and the poster entry still uses the old `长图详情` copy.

- [ ] **Step 3: Write minimal implementation**

```js
// miniprogram/utils/home-view.js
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
    title: '领取大会资料',
    description: '查看大会完整长图与资料领取说明',
    badge: '资料',
    ctaText: '领取资料',
    url: '/packagePoster/midyear-poster/midyear-poster',
    enabled: true
  }
};

// miniprogram/utils/home-view.js
secondaryEntries: [
  buildDynamicEntry('guide', entryConfig.guide),
  STATIC_ENTRY_MAP.detail,
  buildDynamicEntry('welfare', entryConfig.welfare),
  STATIC_ENTRY_MAP.poster
].filter(Boolean)
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test miniprogram/tests/home-page.test.cjs`

Expected: PASS with all assertions green.

- [ ] **Step 5: Commit**

```bash
git add miniprogram/tests/home-page.test.cjs miniprogram/utils/home-view.js
git commit -m "test: lock midyear home entry order"
```

### Task 2: Lock The Bottom Tab Order In Tests

**Files:**
- Modify: `miniprogram/tests/home-page.test.cjs`
- Create: `miniprogram/tests/custom-tab-bar.test.cjs`
- Test: `miniprogram/tests/custom-tab-bar.test.cjs`

- [ ] **Step 1: Write the failing test**

```js
test('custom tab bar shows midyear first when homeTab is midyear', async () => {
  const component = createTabBarInstance();
  component.refreshFromConfig = component.methods.refreshFromConfig.bind(component);

  global.getApp = () => ({
    loadAppConfig() {
      return Promise.resolve({ homeTab: 'midyear' });
    }
  });

  await component.refreshFromConfig();

  assert.deepEqual(component.data.list, [
    {
      pagePath: '/pages/home/home',
      text: '年中大课',
      type: 'tab'
    },
    {
      pagePath: '/pages/timeline/timeline',
      text: '刘润朋友圈',
      type: 'tab'
    }
  ]);
});

test('custom tab bar shows timeline first when homeTab is timeline', async () => {
  const component = createTabBarInstance();
  component.refreshFromConfig = component.methods.refreshFromConfig.bind(component);

  global.getApp = () => ({
    loadAppConfig() {
      return Promise.resolve({ homeTab: 'timeline' });
    }
  });

  await component.refreshFromConfig();

  assert.deepEqual(component.data.list, [
    {
      pagePath: '/pages/timeline/timeline',
      text: '刘润朋友圈',
      type: 'tab'
    },
    {
      pagePath: '/pages/home/home',
      text: '年中大课',
      type: 'tab'
    }
  ]);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test miniprogram/tests/custom-tab-bar.test.cjs`

Expected: FAIL because the current tab bar builds `首页 + 第二业务入口`, not two fixed top-level tabs.

- [ ] **Step 3: Write minimal implementation**

```js
// miniprogram/custom-tab-bar/index.js
function buildTabList(config = {}) {
  const homeMode = normalizeHomeMode(config.homeTab);
  const midyearTab = {
    pagePath: '/pages/home/home',
    text: '年中大课',
    type: 'tab'
  };
  const timelineTab = {
    pagePath: '/pages/timeline/timeline',
    text: '刘润朋友圈',
    type: 'tab'
  };

  return homeMode === HOME_MODE_MIDYEAR
    ? [midyearTab, timelineTab]
    : [timelineTab, midyearTab];
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test miniprogram/tests/custom-tab-bar.test.cjs`

Expected: PASS for both order assertions.

- [ ] **Step 5: Commit**

```bash
git add miniprogram/tests/custom-tab-bar.test.cjs miniprogram/custom-tab-bar/index.js
git commit -m "feat: simplify home tabs to two entries"
```

### Task 3: Attach The Share Cover In Tests First

**Files:**
- Modify: `miniprogram/tests/page-share-pages.test.cjs`
- Modify: `miniprogram/tests/midyear-hub-page.test.cjs`
- Test: `miniprogram/tests/page-share-pages.test.cjs`

- [ ] **Step 1: Write the failing test**

```js
assert.deepEqual(midyearHubPage.onShareAppMessage(), {
  title: '刘润年中大课',
  path: '/pages/midyear-hub/midyear-hub',
  imageUrl: '/assets/share/midyear-share-cover.jpg'
});

assert.deepEqual(homePage.onShareAppMessage(), {
  title: '刘润年中大课',
  path: '/pages/home/home',
  imageUrl: '/assets/share/midyear-share-cover.jpg'
});

assert.deepEqual(midyearPosterPage.onShareAppMessage(), {
  title: '刘润年中大课｜领取大会资料',
  path: '/packagePoster/midyear-poster/midyear-poster',
  imageUrl: '/assets/share/midyear-share-cover.jpg'
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test miniprogram/tests/page-share-pages.test.cjs`

Expected: FAIL because the current share payloads omit `imageUrl`, and the poster page currently has no share handlers.

- [ ] **Step 3: Write minimal implementation**

```js
// miniprogram/pages/home/home.js
const shareHandlers = createShareHandlers({
  title: '刘润年中大课',
  path: '/pages/home/home',
  imageUrl: '/assets/share/midyear-share-cover.jpg',
  favoritesTitle: '刘润年中大课',
  favoritesDescription: '查看大会首页、入场信息、指南与福利入口'
});

// miniprogram/pages/midyear-hub/midyear-hub.js
const shareHandlers = createShareHandlers({
  title: '刘润年中大课',
  path: '/pages/midyear-hub/midyear-hub',
  imageUrl: '/assets/share/midyear-share-cover.jpg',
  favoritesTitle: '刘润年中大课',
  favoritesDescription: '查看大会入口、入场信息、指南与福利'
});

// miniprogram/packagePoster/midyear-poster/midyear-poster.js
const { createShareHandlers, enablePageShareMenu } = require('../../utils/page-share');

const shareHandlers = createShareHandlers({
  title: '刘润年中大课｜领取大会资料',
  path: '/packagePoster/midyear-poster/midyear-poster',
  imageUrl: '/assets/share/midyear-share-cover.jpg',
  favoritesTitle: '领取大会资料',
  favoritesDescription: '查看大会长图详情与资料领取说明'
});
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test miniprogram/tests/page-share-pages.test.cjs`

Expected: PASS with share payloads including the new `imageUrl`.

- [ ] **Step 5: Commit**

```bash
git add miniprogram/tests/page-share-pages.test.cjs miniprogram/tests/midyear-hub-page.test.cjs miniprogram/pages/home/home.js miniprogram/pages/midyear-hub/midyear-hub.js miniprogram/packagePoster/midyear-poster/midyear-poster.js
git commit -m "feat: add midyear share cover"
```

### Task 4: Add The Share Asset And Wire The Poster Page

**Files:**
- Create: `miniprogram/assets/share/midyear-share-cover.jpg`
- Modify: `miniprogram/packagePoster/midyear-poster/midyear-poster.js`
- Test: `miniprogram/tests/midyear-poster-page.test.cjs`

- [ ] **Step 1: Write the failing test**

```js
assert.equal(page.data.shareImageUrl, '/assets/share/midyear-share-cover.jpg');
assert.equal(typeof page.onShareAppMessage, 'function');
assert.equal(typeof page.onShareTimeline, 'function');
assert.equal(typeof page.onAddToFavorites, 'function');
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test miniprogram/tests/midyear-poster-page.test.cjs`

Expected: FAIL because the poster page currently only exposes `posterUrl`.

- [ ] **Step 3: Write minimal implementation**

```js
Page({
  data: {
    posterUrl: '/packagePoster/assets/posters/midyear-poster.jpg',
    shareImageUrl: '/assets/share/midyear-share-cover.jpg'
  },

  onLoad() {
    enablePageShareMenu();
  },

  ...shareHandlers
});
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test miniprogram/tests/midyear-poster-page.test.cjs`

Expected: PASS with the new share metadata in place.

- [ ] **Step 5: Commit**

```bash
git add miniprogram/assets/share/midyear-share-cover.jpg miniprogram/packagePoster/midyear-poster/midyear-poster.js miniprogram/tests/midyear-poster-page.test.cjs
git commit -m "feat: wire share metadata for poster page"
```

### Task 5: Run The Focused Regression Suite

**Files:**
- Test: `miniprogram/tests/home-page.test.cjs`
- Test: `miniprogram/tests/custom-tab-bar.test.cjs`
- Test: `miniprogram/tests/page-share-pages.test.cjs`
- Test: `miniprogram/tests/midyear-hub-page.test.cjs`
- Test: `miniprogram/tests/midyear-poster-page.test.cjs`

- [ ] **Step 1: Run the focused suite**

Run: `node --test miniprogram/tests/home-page.test.cjs miniprogram/tests/custom-tab-bar.test.cjs miniprogram/tests/page-share-pages.test.cjs miniprogram/tests/midyear-hub-page.test.cjs miniprogram/tests/midyear-poster-page.test.cjs`

Expected: PASS with zero failures.

- [ ] **Step 2: Run a broader regression on related pages**

Run: `node --test miniprogram/tests/home-mode-config.test.cjs miniprogram/tests/analytics-page-triggers.test.cjs`

Expected: PASS with zero failures.

- [ ] **Step 3: Review changed files**

```bash
git diff --stat
git diff -- miniprogram/custom-tab-bar/index.js miniprogram/utils/home-view.js miniprogram/pages/home/home.js miniprogram/pages/midyear-hub/midyear-hub.js miniprogram/packagePoster/midyear-poster/midyear-poster.js
```

Expected: Only the planned tab, home view, share handler, tests, and static asset changes appear.

- [ ] **Step 4: Commit**

```bash
git add miniprogram/custom-tab-bar/index.js miniprogram/custom-tab-bar/index.wxml miniprogram/custom-tab-bar/index.wxss miniprogram/utils/home-view.js miniprogram/pages/home/home.js miniprogram/pages/midyear-hub/midyear-hub.js miniprogram/packagePoster/midyear-poster/midyear-poster.js miniprogram/tests/home-page.test.cjs miniprogram/tests/custom-tab-bar.test.cjs miniprogram/tests/page-share-pages.test.cjs miniprogram/tests/midyear-hub-page.test.cjs miniprogram/tests/midyear-poster-page.test.cjs miniprogram/assets/share/midyear-share-cover.jpg docs/superpowers/plans/2026-04-08-midyear-bottom-tab-and-share-cover.md
git commit -m "feat: refresh midyear home tabs and share cover"
```
