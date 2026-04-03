# Midyear Hub Entry Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Keep the timeline page as the default homepage, add a dedicated “刘润年中大课” entry card beneath the cover, and route that card into a new lightweight `midyear-hub` page that fans out to the existing `admission` / `guide` / `welfare` pages.

**Architecture:** Add one new native mini program page under `miniprogram/pages/midyear-hub/` with static copy and three fixed navigation targets. Wire a single topic card into `pages/timeline/timeline` between the cover and the feed. Keep all ticket, guide, and welfare business logic inside the existing pages and cover the new entry flow with focused Node test-runner regression tests.

**Tech Stack:** WeChat Mini Program native pages (`.js` / `.wxml` / `.wxss` / `.json`), existing `Page`-mock test pattern in `miniprogram/tests/*.test.cjs`, Node.js built-in test runner (`node --test`), `node --check`.

---

## File Map

- Create: `miniprogram/pages/midyear-hub/midyear-hub.js`
  - Static page data and three navigation handlers.
- Create: `miniprogram/pages/midyear-hub/midyear-hub.wxml`
  - Hero block, one primary card, two secondary cards.
- Create: `miniprogram/pages/midyear-hub/midyear-hub.wxss`
  - Lightweight activity-page styling for hero, primary card, and secondary grid.
- Create: `miniprogram/pages/midyear-hub/midyear-hub.json`
  - Page title config.
- Create: `miniprogram/tests/midyear-hub-page.test.cjs`
  - Page-controller regression tests for route registration and button handlers.
- Create: `miniprogram/tests/midyear-hub-view.test.cjs`
  - Template/style regression tests for the new hub page.
- Create: `miniprogram/tests/timeline-midyear-entry.test.cjs`
  - Regression tests for timeline entry placement and click behavior.
- Modify: `miniprogram/app.json`
  - Register the new route.
- Modify: `miniprogram/pages/timeline/timeline.js`
  - Add static entry-card copy and navigation handler.
- Modify: `miniprogram/pages/timeline/timeline.wxml`
  - Insert the entry card between the cover and the feed container.
- Modify: `miniprogram/pages/timeline/timeline.wxss`
  - Add entry-card styles without disturbing the existing feed layout.

### Task 1: Register the New Hub Page

**Files:**
- Create: `miniprogram/pages/midyear-hub/midyear-hub.js`
- Create: `miniprogram/pages/midyear-hub/midyear-hub.json`
- Modify: `miniprogram/app.json`
- Test: `miniprogram/tests/midyear-hub-page.test.cjs`

- [ ] **Step 1: Write the failing route and page-controller test**

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const appJsonPath = path.join(__dirname, '../app.json');
const hubPagePath = require.resolve('../pages/midyear-hub/midyear-hub');

function createPageInstance() {
  let pageOptions;

  delete require.cache[hubPagePath];
  global.Page = (options) => {
    pageOptions = options;
  };

  require('../pages/midyear-hub/midyear-hub');

  delete global.Page;
  delete require.cache[hubPagePath];

  const page = {
    data: JSON.parse(JSON.stringify(pageOptions.data)),
    setData(patch) {
      Object.assign(this.data, patch);
    }
  };

  for (const [key, value] of Object.entries(pageOptions)) {
    if (key !== 'data') {
      page[key] = value;
    }
  }

  return page;
}

test('app registers the midyear hub route', () => {
  const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
  assert.ok(appJson.pages.includes('pages/midyear-hub/midyear-hub'));
});

test('midyear hub exposes the expected entry data', () => {
  const page = createPageInstance();

  assert.equal(page.data.title, '刘润年中大课');
  assert.equal(page.data.primaryEntry.url, '/pages/admission/admission');
  assert.deepEqual(
    page.data.secondaryEntries.map((item) => item.url),
    ['/pages/guide/guide', '/pages/welfare/welfare']
  );
});

test('midyear hub uses stable navigation targets and failure toast copy', () => {
  let navigateArgs;
  let toastArgs;

  global.wx = {
    navigateTo(args) {
      navigateArgs = args;
    },
    showToast(args) {
      toastArgs = args;
    }
  };

  const page = createPageInstance();

  page.onTapPrimaryEntry();
  assert.equal(navigateArgs.url, '/pages/admission/admission');

  page.onTapSecondaryEntry({
    currentTarget: {
      dataset: {
        url: '/pages/guide/guide'
      }
    }
  });
  assert.equal(navigateArgs.url, '/pages/guide/guide');

  navigateArgs.fail();
  assert.equal(toastArgs.title, '页面打开失败，请稍后重试');

  delete global.wx;
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test miniprogram/tests/midyear-hub-page.test.cjs`

Expected: FAIL with `Cannot find module '../pages/midyear-hub/midyear-hub'` or route assertion failure because the page is not registered yet.

- [ ] **Step 3: Write the minimal route registration and page controller**

`miniprogram/app.json`

```json
{
  "pages": [
    "pages/timeline/timeline",
    "pages/liurun/liurun",
    "pages/member/member",
    "pages/auth/auth",
    "pages/webview/webview",
    "pages/admission/admission",
    "pages/guide/guide",
    "pages/welfare/welfare",
    "pages/midyear-hub/midyear-hub"
  ]
}
```

`miniprogram/pages/midyear-hub/midyear-hub.js`

```js
const OPEN_PAGE_FAIL_MESSAGE = '页面打开失败，请稍后重试';

Page({
  data: {
    title: '刘润年中大课',
    subtitle: '先确认入场信息，再查看大会指南与福利领取',
    primaryEntry: {
      key: 'admission',
      title: '我的入场',
      description: '票务 / 座位 / 入场信息',
      ctaText: '立即查看',
      url: '/pages/admission/admission'
    },
    secondaryEntries: [
      {
        key: 'guide',
        title: '大会指南',
        description: '日程 / 会场 / 交通 / FAQ',
        ctaText: '查看指南',
        url: '/pages/guide/guide'
      },
      {
        key: 'welfare',
        title: '福利领取',
        description: '资料 / 企微 / 试学 / 后续承接',
        ctaText: '去领取',
        url: '/pages/welfare/welfare'
      }
    ]
  },

  onTapPrimaryEntry() {
    this.navigateToPage(this.data.primaryEntry.url);
  },

  onTapSecondaryEntry(event) {
    const url = event && event.currentTarget && event.currentTarget.dataset
      ? String(event.currentTarget.dataset.url || '')
      : '';

    if (!url) return;
    this.navigateToPage(url);
  },

  navigateToPage(url) {
    wx.navigateTo({
      url,
      fail: () => {
        wx.showToast({
          title: OPEN_PAGE_FAIL_MESSAGE,
          icon: 'none'
        });
      }
    });
  }
});
```

`miniprogram/pages/midyear-hub/midyear-hub.json`

```json
{
  "navigationBarTitleText": "刘润年中大课"
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `node --test miniprogram/tests/midyear-hub-page.test.cjs`

Expected: PASS for all 3 subtests.

- [ ] **Step 5: Commit**

```bash
git add miniprogram/app.json miniprogram/pages/midyear-hub/midyear-hub.js miniprogram/pages/midyear-hub/midyear-hub.json miniprogram/tests/midyear-hub-page.test.cjs
git commit -m "feat: register midyear hub page"
```

### Task 2: Build the Hub Page Template and Styling

**Files:**
- Create: `miniprogram/pages/midyear-hub/midyear-hub.wxml`
- Create: `miniprogram/pages/midyear-hub/midyear-hub.wxss`
- Test: `miniprogram/tests/midyear-hub-view.test.cjs`

- [ ] **Step 1: Write the failing view regression test**

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const template = fs.readFileSync(
  path.join(__dirname, '../pages/midyear-hub/midyear-hub.wxml'),
  'utf8'
);
const styles = fs.readFileSync(
  path.join(__dirname, '../pages/midyear-hub/midyear-hub.wxss'),
  'utf8'
);

test('midyear hub template renders hero and entry blocks', () => {
  assert.ok(template.includes('{{title}}'));
  assert.ok(template.includes('{{subtitle}}'));
  assert.ok(template.includes('bindtap="onTapPrimaryEntry"'));
  assert.ok(template.includes('wx:for="{{secondaryEntries}}"'));
  assert.ok(template.includes('bindtap="onTapSecondaryEntry"'));
});

test('midyear hub styles define hero, primary card, and secondary grid sections', () => {
  assert.ok(styles.includes('.midyear-hub-page'));
  assert.ok(styles.includes('.hub-hero'));
  assert.ok(styles.includes('.hub-primary-card'));
  assert.ok(styles.includes('.hub-secondary-grid'));
  assert.ok(styles.includes('.hub-card-hover'));
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test miniprogram/tests/midyear-hub-view.test.cjs`

Expected: FAIL with `ENOENT` because the new WXML/WXSS files do not exist yet.

- [ ] **Step 3: Write the minimal template and styles**

`miniprogram/pages/midyear-hub/midyear-hub.wxml`

```xml
<view class="midyear-hub-page">
  <view class="hub-hero">
    <text class="hub-eyebrow">LIU RUN MIDYEAR COURSE</text>
    <text class="hub-title">{{title}}</text>
    <text class="hub-subtitle">{{subtitle}}</text>
  </view>

  <view
    class="hub-primary-card"
    bindtap="onTapPrimaryEntry"
    hover-class="hub-card-hover"
    hover-stay-time="80"
  >
    <text class="hub-step">STEP 1</text>
    <text class="hub-card-title">{{primaryEntry.title}}</text>
    <text class="hub-card-desc">{{primaryEntry.description}}</text>
    <text class="hub-card-cta">{{primaryEntry.ctaText}}</text>
  </view>

  <view class="hub-secondary-grid">
    <view
      wx:for="{{secondaryEntries}}"
      wx:key="key"
      class="hub-secondary-card"
      data-url="{{item.url}}"
      bindtap="onTapSecondaryEntry"
      hover-class="hub-card-hover"
      hover-stay-time="80"
    >
      <text class="hub-card-title">{{item.title}}</text>
      <text class="hub-card-desc">{{item.description}}</text>
      <text class="hub-card-cta">{{item.ctaText}}</text>
    </view>
  </view>
</view>
```

`miniprogram/pages/midyear-hub/midyear-hub.wxss`

```css
.midyear-hub-page {
  min-height: 100vh;
  padding: 28rpx;
  box-sizing: border-box;
  background: linear-gradient(180deg, #f4f7fb 0%, #eef3f9 100%);
}

.hub-hero,
.hub-primary-card,
.hub-secondary-card {
  background: #ffffff;
  border-radius: 24rpx;
  box-shadow: 0 10rpx 28rpx rgba(27, 54, 93, 0.08);
}

.hub-hero {
  padding: 32rpx 28rpx;
  background: linear-gradient(135deg, #123f7f 0%, #2b79cf 55%, #94d8ff 100%);
}

.hub-eyebrow {
  display: block;
  font-size: 20rpx;
  letter-spacing: 4rpx;
  color: rgba(255, 255, 255, 0.72);
}

.hub-title {
  display: block;
  margin-top: 14rpx;
  font-size: 44rpx;
  font-weight: 700;
  color: #ffffff;
}

.hub-subtitle {
  display: block;
  margin-top: 12rpx;
  font-size: 26rpx;
  line-height: 1.7;
  color: rgba(255, 255, 255, 0.92);
}

.hub-primary-card {
  margin-top: 24rpx;
  padding: 28rpx;
}

.hub-secondary-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20rpx;
  margin-top: 20rpx;
}

.hub-secondary-card {
  padding: 24rpx;
}

.hub-step {
  display: block;
  font-size: 20rpx;
  letter-spacing: 2rpx;
  color: #6b7280;
}

.hub-card-title {
  display: block;
  margin-top: 10rpx;
  font-size: 34rpx;
  font-weight: 700;
  color: #101828;
}

.hub-card-desc {
  display: block;
  margin-top: 10rpx;
  font-size: 24rpx;
  line-height: 1.7;
  color: #667085;
}

.hub-card-cta {
  display: block;
  margin-top: 16rpx;
  font-size: 24rpx;
  font-weight: 600;
  color: #2f6fed;
}

.hub-card-hover {
  transform: scale(0.98);
  opacity: 0.94;
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `node --test miniprogram/tests/midyear-hub-view.test.cjs`

Expected: PASS for both subtests.

- [ ] **Step 5: Commit**

```bash
git add miniprogram/pages/midyear-hub/midyear-hub.wxml miniprogram/pages/midyear-hub/midyear-hub.wxss miniprogram/tests/midyear-hub-view.test.cjs
git commit -m "feat: build midyear hub page layout"
```

### Task 3: Insert the Timeline Entry Card

**Files:**
- Modify: `miniprogram/pages/timeline/timeline.js`
- Modify: `miniprogram/pages/timeline/timeline.wxml`
- Modify: `miniprogram/pages/timeline/timeline.wxss`
- Test: `miniprogram/tests/timeline-midyear-entry.test.cjs`

- [ ] **Step 1: Write the failing timeline entry regression test**

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const timelinePagePath = require.resolve('../pages/timeline/timeline');

function createPageInstance() {
  let pageOptions;

  delete require.cache[timelinePagePath];
  global.Page = (options) => {
    pageOptions = options;
  };

  require('../pages/timeline/timeline');

  delete global.Page;
  delete require.cache[timelinePagePath];

  const page = {
    data: JSON.parse(JSON.stringify(pageOptions.data)),
    setData(patch) {
      Object.assign(this.data, patch);
    }
  };

  for (const [key, value] of Object.entries(pageOptions)) {
    if (key !== 'data') {
      page[key] = value;
    }
  }

  return page;
}

test('timeline template places the midyear entry between cover and feed', () => {
  const template = fs.readFileSync(
    path.join(__dirname, '../pages/timeline/timeline.wxml'),
    'utf8'
  );

  const coverIndex = template.indexOf('<cover');
  const entryIndex = template.indexOf('class="midyear-entry-card"');
  const feedIndex = template.indexOf('class="posts-surface"');

  assert.ok(entryIndex > coverIndex);
  assert.ok(entryIndex < feedIndex);
  assert.ok(template.includes('{{midyearEntry.title}}'));
  assert.ok(template.includes('bindtap="onOpenMidyearHub"'));
});

test('timeline page opens the midyear hub and uses a stable failure toast', () => {
  let navigateArgs;
  let toastArgs;

  global.wx = {
    navigateTo(args) {
      navigateArgs = args;
    },
    showToast(args) {
      toastArgs = args;
    }
  };

  const page = createPageInstance();

  page.onOpenMidyearHub();
  assert.equal(navigateArgs.url, '/pages/midyear-hub/midyear-hub');

  navigateArgs.fail();
  assert.equal(toastArgs.title, '页面打开失败，请稍后重试');

  delete global.wx;
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test miniprogram/tests/timeline-midyear-entry.test.cjs`

Expected: FAIL because the entry card markup and `onOpenMidyearHub` handler do not exist yet.

- [ ] **Step 3: Write the minimal timeline entry implementation**

`miniprogram/pages/timeline/timeline.js`

```js
Page({
  data: {
    midyearEntry: {
      title: '刘润年中大课',
      subtitle: '我的入场、大会指南、福利领取',
      ctaText: '进入专区'
    }
  },

  onOpenMidyearHub() {
    wx.navigateTo({
      url: '/pages/midyear-hub/midyear-hub',
      fail: () => {
        wx.showToast({
          title: '页面打开失败，请稍后重试',
          icon: 'none'
        });
      }
    });
  }
});
```

`miniprogram/pages/timeline/timeline.wxml`

```xml
<cover
  backgroundImage="{{coverData.backgroundImage}}"
  avatar="{{coverData.avatar}}"
  nickname="{{coverData.nickname}}"
  signature="{{coverData.signature}}"
></cover>

<view
  class="midyear-entry-card"
  bindtap="onOpenMidyearHub"
  hover-class="midyear-entry-card-hover"
  hover-stay-time="80"
>
  <view class="midyear-entry-copy">
    <text class="midyear-entry-title">{{midyearEntry.title}}</text>
    <text class="midyear-entry-subtitle">{{midyearEntry.subtitle}}</text>
  </view>
  <text class="midyear-entry-cta">{{midyearEntry.ctaText}}</text>
</view>
```

`miniprogram/pages/timeline/timeline.wxss`

```css
.midyear-entry-card {
  margin: 18rpx 24rpx 12rpx;
  padding: 24rpx 26rpx;
  border-radius: 24rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24rpx;
  background: linear-gradient(135deg, #123f7f 0%, #2b79cf 52%, #94d8ff 100%);
  box-shadow: 0 12rpx 28rpx rgba(18, 63, 127, 0.16);
}

.midyear-entry-card-hover {
  transform: scale(0.98);
  opacity: 0.96;
}

.midyear-entry-copy {
  flex: 1;
}

.midyear-entry-title {
  display: block;
  font-size: 34rpx;
  font-weight: 700;
  color: #ffffff;
}

.midyear-entry-subtitle {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  line-height: 1.6;
  color: rgba(255, 255, 255, 0.9);
}

.midyear-entry-cta {
  font-size: 24rpx;
  font-weight: 600;
  color: #ffffff;
}
```

Implementation note: merge the `midyearEntry` field into the existing `data` object rather than replacing the page’s current state fields.

- [ ] **Step 4: Run the test to verify it passes**

Run: `node --test miniprogram/tests/timeline-midyear-entry.test.cjs`

Expected: PASS for both subtests.

- [ ] **Step 5: Commit**

```bash
git add miniprogram/pages/timeline/timeline.js miniprogram/pages/timeline/timeline.wxml miniprogram/pages/timeline/timeline.wxss miniprogram/tests/timeline-midyear-entry.test.cjs
git commit -m "feat: add timeline entry for midyear hub"
```

### Task 4: Run Final Verification

**Files:**
- Test: `miniprogram/tests/midyear-hub-page.test.cjs`
- Test: `miniprogram/tests/midyear-hub-view.test.cjs`
- Test: `miniprogram/tests/timeline-midyear-entry.test.cjs`
- Test: `miniprogram/tests/welfare-page.test.cjs`
- Test: `miniprogram/tests/welfare-view.test.cjs`
- Test: `miniprogram/tests/guide-view.test.cjs`
- Test: `miniprogram/tests/admission-view.test.cjs`

- [ ] **Step 1: Run the focused regression suite**

Run:

```bash
node --test miniprogram/tests/midyear-hub-page.test.cjs miniprogram/tests/midyear-hub-view.test.cjs miniprogram/tests/timeline-midyear-entry.test.cjs miniprogram/tests/welfare-page.test.cjs miniprogram/tests/welfare-view.test.cjs miniprogram/tests/guide-view.test.cjs miniprogram/tests/admission-view.test.cjs
```

Expected: all subtests PASS, including the new hub-entry tests and the existing admission / guide / welfare regressions.

- [ ] **Step 2: Run syntax checks for the touched page controllers**

Run:

```bash
node --check miniprogram/pages/midyear-hub/midyear-hub.js
node --check miniprogram/pages/timeline/timeline.js
```

Expected: both commands exit `0`.

- [ ] **Step 3: Smoke-test the flow in 微信开发者工具**

Checklist:

- Open the mini program root and compile successfully.
- Confirm the timeline homepage still loads as the default landing page.
- Confirm the new card appears between the cover and the first post.
- Tap the card and confirm it opens the `midyear-hub` page.
- Tap `我的入场` / `大会指南` / `福利领取` and confirm each route opens its existing page.

- [ ] **Step 4: Commit**

```bash
git add miniprogram/app.json miniprogram/pages/midyear-hub miniprogram/pages/timeline/timeline.js miniprogram/pages/timeline/timeline.wxml miniprogram/pages/timeline/timeline.wxss miniprogram/tests/midyear-hub-page.test.cjs miniprogram/tests/midyear-hub-view.test.cjs miniprogram/tests/timeline-midyear-entry.test.cjs
git commit -m "feat: add midyear hub entry flow"
```
