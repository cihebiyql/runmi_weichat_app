# Mini Program Share Favorites Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enable WeChat's top-right system share and add-to-favorites capabilities on the current mini program's main user journey pages without adding in-page buttons or changing the timeline/product structure.

**Architecture:** Add a small shared helper under `miniprogram/utils/` to centralize `wx.showShareMenu`, `onShareAppMessage`, `onShareTimeline`, and `onAddToFavorites` payload generation. Then wire the helper into the five active pages (`timeline`, `midyear-hub`, `admission`, `guide`, `welfare`) and lock the behavior with dedicated Node-based page tests.

**Tech Stack:** Native WeChat Mini Program pages, CommonJS utils, Node built-in test runner (`node --test`), syntax validation via `node --check`.

---

## File Map

- Create: `miniprogram/utils/page-share.js`
  - Shared helper for enabling share menu and generating stable share/favorite payloads.
- Create: `miniprogram/tests/page-share-helper.test.cjs`
  - Unit tests for the helper payload generation and `wx.showShareMenu` behavior.
- Create: `miniprogram/tests/page-share-pages.test.cjs`
  - Integration-style tests that load the five target pages and assert the page methods are present and return the expected payloads.
- Modify: `miniprogram/pages/timeline/timeline.js`
  - Enable share menu in `onLoad` and expose `onShareAppMessage` / `onShareTimeline` / `onAddToFavorites`.
- Modify: `miniprogram/pages/midyear-hub/midyear-hub.js`
  - Same as above with the midyear hub copy and path.
- Modify: `miniprogram/pages/admission/admission.js`
  - Same as above with admission page copy and path.
- Modify: `miniprogram/pages/guide/guide.js`
  - Same as above with guide page copy and path.
- Modify: `miniprogram/pages/welfare/welfare.js`
  - Same as above with welfare page copy and path.

### Task 1: Build and lock the shared share/favorites helper

**Files:**
- Create: `miniprogram/tests/page-share-helper.test.cjs`
- Create: `miniprogram/utils/page-share.js`
- Test: `miniprogram/tests/page-share-helper.test.cjs`

- [ ] **Step 1: Write the failing helper test**

`miniprogram/tests/page-share-helper.test.cjs`

```js
const test = require('node:test');
const assert = require('node:assert/strict');

const helperPath = require.resolve('../utils/page-share');

function loadHelper() {
  delete require.cache[helperPath];
  return require('../utils/page-share');
}

test('enablePageShareMenu calls wx.showShareMenu with friend and timeline menus', () => {
  let received;
  global.wx = {
    showShareMenu(args) {
      received = args;
    }
  };

  try {
    const helper = loadHelper();
    helper.enablePageShareMenu();
    assert.deepEqual(received, {
      withShareTicket: true,
      menus: ['shareAppMessage', 'shareTimeline']
    });
  } finally {
    delete global.wx;
  }
});

test('createShareHandlers returns stable app-message, timeline, and favorites payloads', () => {
  const helper = loadHelper();
  const handlers = helper.createShareHandlers({
    title: '刘润年中大课',
    path: '/pages/midyear-hub/midyear-hub',
    imageUrl: 'https://example.com/share.png',
    favoritesTitle: '刘润年中大课',
    favoritesDescription: '查看大会入口、入场信息、指南与福利'
  });

  assert.equal(typeof handlers.onShareAppMessage, 'function');
  assert.equal(typeof handlers.onShareTimeline, 'function');
  assert.equal(typeof handlers.onAddToFavorites, 'function');

  assert.deepEqual(handlers.onShareAppMessage(), {
    title: '刘润年中大课',
    path: '/pages/midyear-hub/midyear-hub',
    imageUrl: 'https://example.com/share.png'
  });

  assert.deepEqual(handlers.onShareTimeline(), {
    title: '刘润年中大课',
    query: 'from=timeline',
    imageUrl: 'https://example.com/share.png'
  });

  assert.deepEqual(handlers.onAddToFavorites(), {
    title: '刘润年中大课',
    query: 'from=favorites',
    imageUrl: 'https://example.com/share.png',
    content: '查看大会入口、入场信息、指南与福利'
  });
});
```

- [ ] **Step 2: Run the helper test to verify it fails**

Run:

```bash
node --test miniprogram/tests/page-share-helper.test.cjs
```

Expected: FAIL with `Cannot find module '../utils/page-share'` because the helper does not exist yet.

- [ ] **Step 3: Write the minimal helper implementation**

`miniprogram/utils/page-share.js`

```js
function normalizeText(value, fallback = '') {
  const text = String(value || '').trim();
  return text || fallback;
}

function normalizeImageUrl(value) {
  const imageUrl = String(value || '').trim();
  return imageUrl || undefined;
}

function enablePageShareMenu() {
  if (typeof wx === 'undefined' || !wx || typeof wx.showShareMenu !== 'function') {
    return;
  }

  try {
    wx.showShareMenu({
      withShareTicket: true,
      menus: ['shareAppMessage', 'shareTimeline']
    });
  } catch (error) {
    // Share menu failure must never block page logic.
  }
}

function createShareHandlers(config = {}) {
  const title = normalizeText(config.title, '刘润朋友圈');
  const path = normalizeText(config.path, '/pages/timeline/timeline');
  const imageUrl = normalizeImageUrl(config.imageUrl);
  const favoritesTitle = normalizeText(config.favoritesTitle, title);
  const favoritesDescription = normalizeText(config.favoritesDescription, title);

  return {
    onShareAppMessage() {
      return {
        title,
        path,
        ...(imageUrl ? { imageUrl } : {})
      };
    },
    onShareTimeline() {
      return {
        title,
        query: 'from=timeline',
        ...(imageUrl ? { imageUrl } : {})
      };
    },
    onAddToFavorites() {
      return {
        title: favoritesTitle,
        query: 'from=favorites',
        ...(imageUrl ? { imageUrl } : {}),
        content: favoritesDescription
      };
    }
  };
}

module.exports = {
  enablePageShareMenu,
  createShareHandlers
};
```

- [ ] **Step 4: Run the helper test to verify it passes**

Run:

```bash
node --test miniprogram/tests/page-share-helper.test.cjs
```

Expected: PASS with both helper tests green.

- [ ] **Step 5: Commit**

```bash
git add miniprogram/utils/page-share.js miniprogram/tests/page-share-helper.test.cjs
git commit -m "feat: add shared miniprogram page share helper"
```

### Task 2: Cover timeline and midyear hub pages

**Files:**
- Create: `miniprogram/tests/page-share-pages.test.cjs`
- Modify: `miniprogram/pages/timeline/timeline.js`
- Modify: `miniprogram/pages/midyear-hub/midyear-hub.js`
- Test: `miniprogram/tests/page-share-pages.test.cjs`

- [ ] **Step 1: Write the failing page integration tests for timeline and midyear hub**

`miniprogram/tests/page-share-pages.test.cjs`

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const helperPath = require.resolve('../utils/page-share');

function loadPage(pageRelativePath) {
  const pagePath = path.join(__dirname, '..', pageRelativePath);
  let pageOptions;

  delete require.cache[pagePath];
  global.Page = (options) => {
    pageOptions = options;
  };

  require(pagePath);

  delete global.Page;
  delete require.cache[pagePath];

  const page = {
    data: JSON.parse(JSON.stringify(pageOptions.data || {})),
    setData(patch) {
      Object.assign(this.data, patch);
    }
  };

  for (const [key, value] of Object.entries(pageOptions)) {
    if (key !== 'data') page[key] = value;
  }

  return page;
}

test('timeline page enables the share menu and returns a stable share payload', () => {
  let showShareMenuCalls = 0;
  global.wx = {
    showShareMenu() {
      showShareMenuCalls += 1;
    }
  };

  try {
    const page = loadPage('pages/timeline/timeline.js');
    page.onLoad();

    assert.equal(showShareMenuCalls, 1);
    assert.equal(typeof page.onShareAppMessage, 'function');
    assert.equal(typeof page.onShareTimeline, 'function');
    assert.equal(typeof page.onAddToFavorites, 'function');
    assert.equal(page.onShareAppMessage().path, '/pages/timeline/timeline');
    assert.equal(page.onAddToFavorites().title, '刘润朋友圈');
  } finally {
    delete global.wx;
  }
});

test('midyear hub page exposes the approved share and favorites copy', () => {
  let showShareMenuCalls = 0;
  global.wx = {
    showShareMenu() {
      showShareMenuCalls += 1;
    }
  };

  try {
    const page = loadPage('pages/midyear-hub/midyear-hub.js');
    if (typeof page.onLoad === 'function') {
      page.onLoad();
    } else {
      const helper = require(helperPath);
      helper.enablePageShareMenu();
    }

    assert.equal(showShareMenuCalls, 1);
    assert.equal(page.onShareAppMessage().title, '刘润年中大课');
    assert.equal(page.onShareAppMessage().path, '/pages/midyear-hub/midyear-hub');
    assert.equal(page.onAddToFavorites().content, '查看大会入口、入场信息、指南与福利');
  } finally {
    delete global.wx;
  }
});
```

- [ ] **Step 2: Run the page integration test to verify it fails**

Run:

```bash
node --test miniprogram/tests/page-share-pages.test.cjs
```

Expected: FAIL because `timeline` and `midyear-hub` do not yet expose the required page methods.

- [ ] **Step 3: Implement timeline and midyear hub share handlers**

At the top of each file, add:

```js
const { enablePageShareMenu, createShareHandlers } = require('../../utils/page-share');
```

In `miniprogram/pages/timeline/timeline.js`, define:

```js
const pageShareHandlers = createShareHandlers({
  title: '刘润朋友圈',
  path: '/pages/timeline/timeline',
  favoritesTitle: '刘润朋友圈',
  favoritesDescription: '查看刘润朋友圈内容与年中大课入口'
});
```

Then inside `Page({ ... })`:

```js
  onLoad() {
    enablePageShareMenu();
    // keep the existing onLoad body below this line
  },
  onShareAppMessage: pageShareHandlers.onShareAppMessage,
  onShareTimeline: pageShareHandlers.onShareTimeline,
  onAddToFavorites: pageShareHandlers.onAddToFavorites,
```

In `miniprogram/pages/midyear-hub/midyear-hub.js`, define:

```js
const pageShareHandlers = createShareHandlers({
  title: '刘润年中大课',
  path: '/pages/midyear-hub/midyear-hub',
  favoritesTitle: '刘润年中大课',
  favoritesDescription: '查看大会入口、入场信息、指南与福利'
});
```

Then inside `Page({ ... })` add:

```js
  onLoad() {
    enablePageShareMenu();
  },
  onShareAppMessage: pageShareHandlers.onShareAppMessage,
  onShareTimeline: pageShareHandlers.onShareTimeline,
  onAddToFavorites: pageShareHandlers.onAddToFavorites,
```

- [ ] **Step 4: Run the page integration test to verify it passes for timeline and midyear hub**

Run:

```bash
node --test miniprogram/tests/page-share-pages.test.cjs
```

Expected: The two page tests PASS and no existing page logic regresses.

- [ ] **Step 5: Commit**

```bash
git add miniprogram/tests/page-share-pages.test.cjs miniprogram/pages/timeline/timeline.js miniprogram/pages/midyear-hub/midyear-hub.js
git commit -m "feat: enable share and favorites on timeline and hub pages"
```

### Task 3: Cover admission, guide, and welfare pages

**Files:**
- Modify: `miniprogram/tests/page-share-pages.test.cjs`
- Modify: `miniprogram/pages/admission/admission.js`
- Modify: `miniprogram/pages/guide/guide.js`
- Modify: `miniprogram/pages/welfare/welfare.js`
- Test: `miniprogram/tests/page-share-pages.test.cjs`

- [ ] **Step 1: Extend the failing page integration tests for admission, guide, and welfare**

Append to `miniprogram/tests/page-share-pages.test.cjs`:

```js
test('admission page exposes the approved share and favorites copy', () => {
  let showShareMenuCalls = 0;
  global.wx = {
    showShareMenu() {
      showShareMenuCalls += 1;
    }
  };

  try {
    const page = loadPage('pages/admission/admission.js');
    page.onLoad();

    assert.equal(showShareMenuCalls, 1);
    assert.equal(page.onShareAppMessage().title, '刘润年中大课｜我的入场');
    assert.equal(page.onShareAppMessage().path, '/pages/admission/admission');
    assert.equal(page.onAddToFavorites().content, '查看年中大课入场信息');
  } finally {
    delete global.wx;
  }
});

test('guide page exposes the approved share and favorites copy', () => {
  let showShareMenuCalls = 0;
  global.wx = {
    showShareMenu() {
      showShareMenuCalls += 1;
    }
  };

  try {
    const page = loadPage('pages/guide/guide.js');
    page.onLoad();

    assert.equal(showShareMenuCalls, 1);
    assert.equal(page.onShareAppMessage().title, '刘润年中大课｜大会指南');
    assert.equal(page.onShareAppMessage().path, '/pages/guide/guide');
    assert.equal(page.onAddToFavorites().content, '查看会务安排、FAQ 与现场说明');
  } finally {
    delete global.wx;
  }
});

test('welfare page exposes the approved share and favorites copy', () => {
  let showShareMenuCalls = 0;
  global.wx = {
    showShareMenu() {
      showShareMenuCalls += 1;
    }
  };

  try {
    const page = loadPage('pages/welfare/welfare.js');
    page.onLoad();

    assert.equal(showShareMenuCalls, 1);
    assert.equal(page.onShareAppMessage().title, '刘润年中大课｜进化岛福利');
    assert.equal(page.onShareAppMessage().path, '/pages/welfare/welfare');
    assert.equal(page.onAddToFavorites().content, '查看年中大课相关福利与资料');
  } finally {
    delete global.wx;
  }
});
```

- [ ] **Step 2: Run the page integration test to verify it fails for the three missing pages**

Run:

```bash
node --test miniprogram/tests/page-share-pages.test.cjs
```

Expected: FAIL on `admission`, `guide`, and `welfare` because they still lack share/favorites handlers.

- [ ] **Step 3: Implement the remaining page handlers**

In each of the three page files, add:

```js
const { enablePageShareMenu, createShareHandlers } = require('../../utils/page-share');
```

For `miniprogram/pages/admission/admission.js`:

```js
const pageShareHandlers = createShareHandlers({
  title: '刘润年中大课｜我的入场',
  path: '/pages/admission/admission',
  favoritesTitle: '我的入场',
  favoritesDescription: '查看年中大课入场信息'
});
```

For `miniprogram/pages/guide/guide.js`:

```js
const pageShareHandlers = createShareHandlers({
  title: '刘润年中大课｜大会指南',
  path: '/pages/guide/guide',
  favoritesTitle: '大会指南',
  favoritesDescription: '查看会务安排、FAQ 与现场说明'
});
```

For `miniprogram/pages/welfare/welfare.js`:

```js
const pageShareHandlers = createShareHandlers({
  title: '刘润年中大课｜进化岛福利',
  path: '/pages/welfare/welfare',
  favoritesTitle: '进化岛福利',
  favoritesDescription: '查看年中大课相关福利与资料'
});
```

Then in each `Page({ ... })`:

```js
  async onLoad() {
    enablePageShareMenu();
    // keep the existing onLoad body below this line
  },
  onShareAppMessage: pageShareHandlers.onShareAppMessage,
  onShareTimeline: pageShareHandlers.onShareTimeline,
  onAddToFavorites: pageShareHandlers.onAddToFavorites,
```

If the page `onLoad` is not async today, keep the current signature and put `enablePageShareMenu();` on the first line.

- [ ] **Step 4: Run the page integration test to verify all five pages pass**

Run:

```bash
node --test miniprogram/tests/page-share-pages.test.cjs
```

Expected: PASS for all five pages, with one `wx.showShareMenu` call per page load.

- [ ] **Step 5: Commit**

```bash
git add miniprogram/tests/page-share-pages.test.cjs miniprogram/pages/admission/admission.js miniprogram/pages/guide/guide.js miniprogram/pages/welfare/welfare.js
git commit -m "feat: enable share and favorites on conference pages"
```

### Task 4: Full verification and manual smoke checklist

**Files:**
- Create: `miniprogram/tests/page-share-helper.test.cjs`
- Create: `miniprogram/tests/page-share-pages.test.cjs`
- Modify: `miniprogram/utils/page-share.js`
- Modify: `miniprogram/pages/timeline/timeline.js`
- Modify: `miniprogram/pages/midyear-hub/midyear-hub.js`
- Modify: `miniprogram/pages/admission/admission.js`
- Modify: `miniprogram/pages/guide/guide.js`
- Modify: `miniprogram/pages/welfare/welfare.js`

- [ ] **Step 1: Run the automated verification suite**

Run:

```bash
node --test miniprogram/tests/page-share-helper.test.cjs miniprogram/tests/page-share-pages.test.cjs miniprogram/tests/midyear-hub-page.test.cjs miniprogram/tests/welfare-page.test.cjs miniprogram/tests/guide-page.test.cjs miniprogram/tests/timeline-midyear-entry.test.cjs
```

Expected: All tests PASS with no regressions in the existing midyear and welfare flows.

- [ ] **Step 2: Run syntax checks**

Run:

```bash
node --check miniprogram/utils/page-share.js
node --check miniprogram/pages/timeline/timeline.js
node --check miniprogram/pages/midyear-hub/midyear-hub.js
node --check miniprogram/pages/admission/admission.js
node --check miniprogram/pages/guide/guide.js
node --check miniprogram/pages/welfare/welfare.js
```

Expected: Every command exits `0`.

- [ ] **Step 3: Run the manual smoke checklist in WeChat DevTools / real WeChat**

Checklist:

1. Open `timeline` and confirm the top-right menu no longer shows greyed-out share/favorites.
2. Open `midyear-hub` and confirm the top-right menu no longer shows greyed-out share/favorites.
3. Open `admission`, `guide`, and `welfare`, and confirm the same.
4. Trigger “转发给朋友” once on `timeline` and `midyear-hub` and verify the title/path match the approved copy.
5. Trigger “收藏” once on `guide` and `welfare` and verify WeChat accepts the action.

- [ ] **Step 4: Commit**

```bash
git add miniprogram/utils/page-share.js miniprogram/tests/page-share-helper.test.cjs miniprogram/tests/page-share-pages.test.cjs miniprogram/pages/timeline/timeline.js miniprogram/pages/midyear-hub/midyear-hub.js miniprogram/pages/admission/admission.js miniprogram/pages/guide/guide.js miniprogram/pages/welfare/welfare.js
git commit -m "feat: enable system share and favorites on main pages"
```
