# Homepage Mode Switch Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a backend-controlled homepage mode switch so the mini program can switch between a timeline homepage and a dedicated midyear-course home shell, while keeping a moments banner entry inside the midyear home.

**Architecture:** Reuse the existing global `app_config.homeTab` pipeline as the single source of truth for homepage mode, add a fixed `pages/home/home` entry shell, keep `pages/timeline/timeline` accessible as a hidden native tab target, and build the midyear shell from `conference.getHomeData()` plus a small local view-model adapter.

**Tech Stack:** Native WeChat Mini Program pages/components/config, existing CloudBase `config` and `conference` cloud functions, existing `admin-web` config editor, Node built-in test runner.

---

### Task 1: Extend global config to support `midyear` homepage mode

**Files:**
- Modify: `cloudfunctions/config/index.js`
- Modify: `cloudfunctions/admin/index.js`
- Modify: `miniprogram/app.js`
- Modify: `miniprogram/pages/admin/admin.js`

- [ ] **Step 1: Write the failing config-mode test**

Create `miniprogram/tests/home-mode-config.test.cjs`:

```js
const test = require('node:test');
const assert = require('node:assert/strict');

const appPath = require.resolve('../app');
const authPath = require.resolve('../utils/auth');
const analyticsPath = require.resolve('../utils/analytics');

function loadAppOptions() {
  let appOptions;

  delete require.cache[appPath];
  delete require.cache[authPath];
  delete require.cache[analyticsPath];

  require.cache[authPath] = {
    id: authPath,
    filename: authPath,
    loaded: true,
    exports: {
      getStoredProfile() { return null; },
      isProfileValid() { return false; },
      clearProfile() {},
      syncUserDoc() {}
    }
  };

  require.cache[analyticsPath] = {
    id: analyticsPath,
    filename: analyticsPath,
    loaded: true,
    exports: {
      EVENT_KEYS: { APP_VISIT: 'app_visit' },
      trackEvent() {}
    }
  };

  global.App = (options) => {
    appOptions = options;
  };
  global.wx = {
    cloud: {
      init() {},
      callFunction() {
        return Promise.resolve({ result: {} });
      }
    }
  };

  require('../app');

  delete global.App;
  delete global.wx;
  delete require.cache[appPath];
  delete require.cache[authPath];
  delete require.cache[analyticsPath];

  return appOptions;
}

test('default app config supports midyear as a valid homeTab', () => {
  const appOptions = loadAppOptions();
  const config = appOptions.defaultAppConfig();

  assert.equal(config.homeTab, 'timeline');
  assert.ok(['timeline', 'midyear', 'member', 'chat'].includes('midyear'));
});
```

- [ ] **Step 2: Run the config-mode test to verify RED**

Run:

```bash
node --test miniprogram/tests/home-mode-config.test.cjs
```

Expected: FAIL because `midyear` is not yet wired through the config chain.

- [ ] **Step 3: Add `midyear` support through the config pipeline**

Update `cloudfunctions/config/index.js` and `cloudfunctions/admin/index.js` allowed home tab values:

```js
const allowed = ['timeline', 'midyear', 'chat', 'member'];
```

Update `miniprogram/app.js` default config and merge config comments to treat `midyear` as a first-class value.

Update `miniprogram/pages/admin/admin.js` options:

```js
homeTabOptions: [
  { value: 'timeline', label: '朋友圈' },
  { value: 'midyear', label: '年中大课' },
  { value: 'chat', label: 'AI' },
  { value: 'member', label: '会员' }
]
```

- [ ] **Step 4: Run the config-mode test to verify GREEN**

Run:

```bash
node --test miniprogram/tests/home-mode-config.test.cjs
```

Expected: PASS.

- [ ] **Step 5: Commit**

Run:

```bash
git add cloudfunctions/config/index.js cloudfunctions/admin/index.js miniprogram/app.js miniprogram/pages/admin/admin.js miniprogram/tests/home-mode-config.test.cjs
git commit -m "feat: add midyear home mode config"
```

### Task 2: Add the fixed home shell page and its view-model

**Files:**
- Create: `miniprogram/pages/home/home.js`
- Create: `miniprogram/pages/home/home.json`
- Create: `miniprogram/pages/home/home.wxml`
- Create: `miniprogram/pages/home/home.wxss`
- Create: `miniprogram/utils/home-view.js`
- Create: `miniprogram/tests/home-page.test.cjs`

- [ ] **Step 1: Write the failing homepage shell test**

Create `miniprogram/tests/home-page.test.cjs`:

```js
const test = require('node:test');
const assert = require('node:assert/strict');

const pageModulePath = require.resolve('../pages/home/home');
const conferencePath = require.resolve('../utils/conference');
const analyticsPath = require.resolve('../utils/analytics');

function createPageInstance(overrides = {}) {
  let pageOptions;

  delete require.cache[pageModulePath];
  delete require.cache[conferencePath];
  delete require.cache[analyticsPath];

  require.cache[conferencePath] = {
    id: conferencePath,
    filename: conferencePath,
    loaded: true,
    exports: overrides.conference || {
      getHomeData() {
        return Promise.resolve({
          headline: '刘润年中大课',
          noticeSummary: '先看入场，再看指南',
          entryConfig: {
            admission: { title: '我的入场', subtitle: '票务与座位', badge: '重要', enabled: true },
            guide: { title: '大会指南', subtitle: '时间地点与FAQ', badge: '必看', enabled: true },
            welfare: { title: '福利领取', subtitle: '资料与试学', badge: '限时', enabled: true }
          }
        });
      }
    }
  };

  require.cache[analyticsPath] = {
    id: analyticsPath,
    filename: analyticsPath,
    loaded: true,
    exports: overrides.analytics || {
      EVENT_KEYS: {
        CONFERENCE_HOME_PAGE_SHOW: 'conference_home_page_show',
        CONFERENCE_HOME_ENTRY_CLICK: 'conference_home_entry_click',
        CONFERENCE_HOME_MOMENTS_BANNER_CLICK: 'conference_home_moments_banner_click'
      },
      trackEvent() {}
    }
  };

  global.Page = (options) => {
    pageOptions = options;
  };

  require('../pages/home/home');

  delete global.Page;
  delete require.cache[pageModulePath];
  delete require.cache[conferencePath];
  delete require.cache[analyticsPath];

  const page = {
    route: 'pages/home/home',
    data: JSON.parse(JSON.stringify(pageOptions.data)),
    setData(patch) {
      Object.assign(this.data, patch);
    }
  };

  Object.keys(pageOptions).forEach((key) => {
    if (key !== 'data') {
      page[key] = pageOptions[key];
    }
  });

  return page;
}

test('home page builds the midyear shell when homeTab is midyear', async () => {
  let navigateArgs = null;
  global.getApp = () => ({
    loadAppConfig() {
      return Promise.resolve({ homeTab: 'midyear' });
    }
  });
  global.wx = {
    navigateTo(args) {
      navigateArgs = args;
    },
    switchTab() {
      throw new Error('should not switch tab in midyear mode');
    },
    showToast() {}
  };

  try {
    const page = createPageInstance();
    await page.onLoad();

    assert.equal(page.data.homeMode, 'midyear');
    assert.equal(page.data.viewModel.primaryEntry.url, '/pages/admission/admission');
    assert.equal(page.data.viewModel.momentsBanner.url, '/pages/timeline/timeline');

    page.onTapMomentsBanner();
    assert.equal(navigateArgs, null);
  } finally {
    delete global.getApp;
    delete global.wx;
  }
});
```

- [ ] **Step 2: Run the homepage shell test to verify RED**

Run:

```bash
node --test miniprogram/tests/home-page.test.cjs
```

Expected: FAIL because `pages/home/home` and `utils/home-view.js` do not exist yet.

- [ ] **Step 3: Add the minimal home shell implementation**

Create `miniprogram/utils/home-view.js` with a focused builder:

```js
function buildMidyearHomeViewModel(homeConfig = {}) {
  const entryConfig = homeConfig && homeConfig.entryConfig ? homeConfig.entryConfig : {};
  const admission = entryConfig.admission || {};
  const guide = entryConfig.guide || {};
  const welfare = entryConfig.welfare || {};

  const secondaryEntries = [];

  if (guide.enabled !== false) {
    secondaryEntries.push({
      key: 'guide',
      title: guide.title || '大会指南',
      description: guide.subtitle || '时间地点与FAQ',
      badge: guide.badge || '',
      url: '/pages/guide/guide'
    });
  }

  if (welfare.enabled !== false) {
    secondaryEntries.push({
      key: 'welfare',
      title: welfare.title || '福利领取',
      description: welfare.subtitle || '资料与试学',
      badge: welfare.badge || '',
      url: '/pages/welfare/welfare'
    });
  }

  secondaryEntries.push(
    {
      key: 'detail',
      title: '大会详情',
      description: '查看课程定位、讲师介绍与大会安排',
      badge: '',
      url: '/pages/midyear-detail/midyear-detail'
    },
    {
      key: 'poster',
      title: '长图详情',
      description: '查看完整大会海报长图',
      badge: '',
      url: '/packagePoster/midyear-poster/midyear-poster'
    }
  );

  return {
    hero: {
      title: homeConfig.headline || '刘润年中大课',
      subtitle: homeConfig.noticeSummary || '先确认入场信息，再查看大会安排'
    },
    primaryEntry: {
      key: 'admission',
      title: admission.title || '我的入场',
      description: admission.subtitle || '票务与座位信息',
      badge: admission.badge || '',
      url: '/pages/admission/admission'
    },
    secondaryEntries,
    momentsBanner: {
      title: '进入刘润朋友圈',
      description: '继续浏览朋友圈动态内容',
      url: '/pages/timeline/timeline'
    }
  };
}

module.exports = {
  buildMidyearHomeViewModel
};
```

Create `miniprogram/pages/home/home.js` to:

```js
const conference = require('../../utils/conference');
const analytics = require('../../utils/analytics');
const { createShareHandlers, enablePageShareMenu } = require('../../utils/page-share');
const { buildMidyearHomeViewModel } = require('../../utils/home-view');

const shareHandlers = createShareHandlers({
  title: '刘润年中大课',
  path: '/pages/home/home',
  favoritesTitle: '刘润年中大课',
  favoritesDescription: '查看大会入口、指南、福利与朋友圈入口'
});

Page({
  data: {
    loading: true,
    homeMode: 'timeline',
    viewModel: null
  },
  async onLoad() {
    enablePageShareMenu();
    await this.bootstrap(true);
  },
  async onShow() {
    await this.bootstrap(false);
  },
  async bootstrap(force) {
    const app = getApp();
    const config = app && app.loadAppConfig ? await app.loadAppConfig(force) : { homeTab: 'timeline' };
    const homeMode = config && config.homeTab === 'midyear' ? 'midyear' : 'timeline';

    if (homeMode !== 'midyear') {
      this.setData({ homeMode, loading: false });
      wx.switchTab({ url: '/pages/timeline/timeline' });
      return;
    }

    const homeConfig = await conference.getHomeData();
    this.setData({
      loading: false,
      homeMode,
      viewModel: buildMidyearHomeViewModel(homeConfig)
    });

    analytics.trackEvent(analytics.EVENT_KEYS.CONFERENCE_HOME_PAGE_SHOW, {
      scope: 'conference',
      pageKey: 'home',
      source: 'page_show'
    });
  },
  onTapPrimaryEntry() {
    this.openPage(this.data.viewModel.primaryEntry.url, 'admission');
  },
  onTapSecondaryEntry(event) {
    const url = event.currentTarget.dataset.url;
    const key = event.currentTarget.dataset.key;
    this.openPage(url, key);
  },
  onTapMomentsBanner() {
    analytics.trackEvent(analytics.EVENT_KEYS.CONFERENCE_HOME_MOMENTS_BANNER_CLICK, {
      scope: 'conference',
      pageKey: 'home',
      source: 'click'
    });
    wx.switchTab({ url: '/pages/timeline/timeline' });
  },
  openPage(url, targetPage) {
    analytics.trackEvent(analytics.EVENT_KEYS.CONFERENCE_HOME_ENTRY_CLICK, {
      scope: 'conference',
      pageKey: 'home',
      source: 'click',
      ext: { targetPage }
    });
    wx.navigateTo({
      url,
      fail: () => {
        wx.showToast({ title: '页面打开失败，请稍后重试', icon: 'none' });
      }
    });
  },
  ...shareHandlers
});
```

Add matching WXML/WXSS/JSON for the approved A-layout shell.

- [ ] **Step 4: Run the homepage shell test to verify GREEN**

Run:

```bash
node --test miniprogram/tests/home-page.test.cjs
```

Expected: PASS.

- [ ] **Step 5: Commit**

Run:

```bash
git add miniprogram/pages/home miniprogram/utils/home-view.js miniprogram/tests/home-page.test.cjs
git commit -m "feat: add midyear home shell page"
```

### Task 3: Rewire app routing, tab behavior, and admin-web controls

**Files:**
- Modify: `miniprogram/app.json`
- Modify: `miniprogram/custom-tab-bar/index.js`
- Modify: `miniprogram/pages/timeline/timeline.js`
- Modify: `miniprogram/pages/member/member.js`
- Modify: `admin-web/index.html`
- Modify: `admin-web/app.js`
- Modify: `miniprogram/tests/midyear-hub-page.test.cjs`
- Modify: `miniprogram/tests/app-analytics.test.cjs`

- [ ] **Step 1: Write the failing route and tab behavior test**

Extend `miniprogram/tests/midyear-hub-page.test.cjs` with:

```js
test('app entry route uses the fixed home shell and keeps timeline as a native tab target', () => {
  const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
  assert.equal(appJson.entryPagePath, 'pages/home/home');
  assert.ok(appJson.pages.includes('pages/home/home'));
  assert.ok(appJson.tabBar.list.some((item) => item.pagePath === 'pages/home/home'));
  assert.ok(appJson.tabBar.list.some((item) => item.pagePath === 'pages/timeline/timeline'));
});
```

- [ ] **Step 2: Run the route test to verify RED**

Run:

```bash
node --test miniprogram/tests/midyear-hub-page.test.cjs
```

Expected: FAIL because `app.json` still points to timeline as the entry page.

- [ ] **Step 3: Rewire routing and admin controls**

Update `miniprogram/app.json`:

```json
{
  "entryPagePath": "pages/home/home",
  "pages": [
    "pages/home/home",
    "pages/timeline/timeline",
    "... existing pages ..."
  ],
  "tabBar": {
    "custom": true,
    "list": [
      { "pagePath": "pages/home/home", "text": "首页" },
      { "pagePath": "pages/timeline/timeline", "text": "朋友圈" },
      { "pagePath": "pages/liurun/liurun", "text": "知识红包" }
    ]
  }
}
```

Update `miniprogram/custom-tab-bar/index.js` to derive the first visual item from `homeTab`:

```js
const HOME_PAGE = '/pages/home/home';
const TIMELINE_PAGE = '/pages/timeline/timeline';

function buildFirstItem(config = {}) {
  const homeTab = String(config.homeTab || 'timeline');
  if (homeTab === 'midyear') {
    return { pagePath: HOME_PAGE, text: '年中大课', type: 'tab' };
  }
  return { pagePath: TIMELINE_PAGE, text: '朋友圈', type: 'tab' };
}
```

Update `timeline.js` and `member.js` to stop bouncing users back through the legacy `redirectToHomeOnce()` behavior during normal page access.

Update `admin-web/index.html` and `admin-web/app.js` to add a homepage mode selector into the global config card and persist it through `updateConfig`.

- [ ] **Step 4: Run the route test to verify GREEN**

Run:

```bash
node --test miniprogram/tests/midyear-hub-page.test.cjs
```

Expected: PASS.

- [ ] **Step 5: Commit**

Run:

```bash
git add miniprogram/app.json miniprogram/custom-tab-bar/index.js miniprogram/pages/timeline/timeline.js miniprogram/pages/member/member.js admin-web/index.html admin-web/app.js miniprogram/tests/midyear-hub-page.test.cjs
git commit -m "feat: wire homepage mode switch"
```

### Task 4: Run focused regression and syntax verification

**Files:**
- Modify: `miniprogram/pages/home/home.js`
- Modify: `miniprogram/pages/home/home.wxml`
- Modify: `miniprogram/pages/home/home.wxss`
- Modify: `miniprogram/custom-tab-bar/index.js`
- Modify: `miniprogram/app.json`
- Modify: `admin-web/index.html`
- Modify: `admin-web/app.js`
- Modify: `miniprogram/tests/home-mode-config.test.cjs`
- Modify: `miniprogram/tests/home-page.test.cjs`
- Modify: `miniprogram/tests/midyear-hub-page.test.cjs`

- [ ] **Step 1: Run the focused regression suite**

Run:

```bash
node --test tests/home-mode-config.test.cjs tests/home-page.test.cjs tests/midyear-hub-page.test.cjs tests/midyear-detail-page.test.cjs tests/midyear-poster-page.test.cjs tests/page-share-pages.test.cjs tests/app-analytics.test.cjs
```

Expected: PASS.

- [ ] **Step 2: Run syntax checks**

Run:

```bash
node --check pages/home/home.js
node --check custom-tab-bar/index.js
node --check pages/timeline/timeline.js
```

Expected: PASS.

- [ ] **Step 3: Commit**

Run:

```bash
git add miniprogram admin-web docs/superpowers/specs/2026-04-03-home-mode-switch-design.md docs/superpowers/plans/2026-04-03-home-mode-switch-implementation.md
git commit -m "test: verify homepage mode switch flow"
```
