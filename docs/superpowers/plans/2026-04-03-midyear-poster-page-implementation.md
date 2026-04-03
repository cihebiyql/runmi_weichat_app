# Midyear Poster Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a standalone long-poster page for the Liu Run midyear course, keep the existing native detail page unchanged, and expose the poster page from `midyear-hub`.

**Architecture:** Put the poster page in a dedicated subpackage so the main package size stays stable. Use one compressed poster asset plus one simple page that only renders the image. Extend `midyear-hub` with one extra secondary entry and verify the route through focused tests.

**Tech Stack:** Native WeChat Mini Program (`app.json`, subpackages, page JS/WXML/WXSS), `ffmpeg` for image compression, Node built-in test runner.

---

### Task 1: Add failing tests for the poster route and hub entry

**Files:**
- Create: `miniprogram/tests/midyear-poster-page.test.cjs`
- Modify: `miniprogram/tests/midyear-hub-page.test.cjs`

- [ ] **Step 1: Write the failing poster-page test**

Create `miniprogram/tests/midyear-poster-page.test.cjs`:

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const appJsonPath = path.join(__dirname, '../app.json');
const posterPagePath = path.join(__dirname, '../packagePoster/midyear-poster/midyear-poster.js');

function createPageInstance() {
  let pageOptions;
  let loadError;

  delete require.cache[posterPagePath];
  global.Page = (options) => {
    pageOptions = options;
  };

  try {
    require('../packagePoster/midyear-poster/midyear-poster');
  } catch (error) {
    loadError = error;
  }

  delete global.Page;
  delete require.cache[posterPagePath];

  assert.ifError(loadError);
  assert.ok(pageOptions);

  const page = {
    data: JSON.parse(JSON.stringify(pageOptions.data || {})),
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

test('app registers the poster subpackage page', () => {
  const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
  const posterPackage = (appJson.subpackages || []).find((item) => item.root === 'packagePoster');

  assert.ok(posterPackage);
  assert.ok(posterPackage.pages.includes('midyear-poster/midyear-poster'));
});

test('poster page exposes a stable poster image path', () => {
  const page = createPageInstance();
  assert.equal(
    page.data.posterUrl,
    '/packagePoster/assets/posters/midyear-poster.jpg'
  );
});

test('poster template renders the long image node', () => {
  const template = fs.readFileSync(
    path.join(__dirname, '../packagePoster/midyear-poster/midyear-poster.wxml'),
    'utf8'
  );

  assert.ok(template.includes('poster-page'));
  assert.ok(template.includes('poster-image'));
  assert.ok(template.includes('mode=\"widthFix\"'));
});
```

- [ ] **Step 2: Extend the failing hub-entry test**

Update `miniprogram/tests/midyear-hub-page.test.cjs` so `secondaryEntries` includes:

```js
{
  title: '长图详情',
  description: '查看完整大会海报长图',
  ctaText: '查看长图',
  url: '/packagePoster/midyear-poster/midyear-poster'
}
```

Also add a navigation assertion:

```js
page.onTapSecondaryEntry({
  currentTarget: {
    dataset: {
      url: '/packagePoster/midyear-poster/midyear-poster'
    }
  }
});
assert.equal(navigateArgs.url, '/packagePoster/midyear-poster/midyear-poster');
```

- [ ] **Step 3: Run tests to verify RED**

Run:

```bash
node --test tests/midyear-poster-page.test.cjs tests/midyear-hub-page.test.cjs
```

Expected: FAIL because the subpackage page and new hub entry do not exist yet.

### Task 2: Generate the compressed poster asset and add the subpackage page

**Files:**
- Create: `miniprogram/packagePoster/assets/posters/midyear-poster.jpg`
- Create: `miniprogram/packagePoster/midyear-poster/midyear-poster.js`
- Create: `miniprogram/packagePoster/midyear-poster/midyear-poster.json`
- Create: `miniprogram/packagePoster/midyear-poster/midyear-poster.wxml`
- Create: `miniprogram/packagePoster/midyear-poster/midyear-poster.wxss`
- Modify: `miniprogram/app.json`

- [ ] **Step 1: Create the compressed single-image asset**

Run:

```bash
ffmpeg -y -i "C:/Users/ciheb/Desktop/runmi_work/商务/小程序年中大课/年中大课详情页.png" -q:v 3 "C:/Users/ciheb/.config/superpowers/worktrees/小程序开发/liurun-midyear-course-upgrade/miniprogram/packagePoster/assets/posters/midyear-poster.jpg"
```

Expected: a single compressed JPEG is created under the subpackage asset directory.

- [ ] **Step 2: Add the subpackage route**

Update `miniprogram/app.json` to include:

```json
"subpackages": [
  {
    "root": "packagePoster",
    "pages": [
      "midyear-poster/midyear-poster"
    ]
  }
]
```

- [ ] **Step 3: Add the minimal poster page implementation**

Create `miniprogram/packagePoster/midyear-poster/midyear-poster.js`:

```js
Page({
  data: {
    posterUrl: '/packagePoster/assets/posters/midyear-poster.jpg'
  }
});
```

Create `miniprogram/packagePoster/midyear-poster/midyear-poster.json`:

```json
{
  "navigationBarTitleText": "长图详情"
}
```

Create `miniprogram/packagePoster/midyear-poster/midyear-poster.wxml`:

```xml
<view class="poster-page">
  <image
    class="poster-image"
    src="{{posterUrl}}"
    mode="widthFix"
  />
</view>
```

Create `miniprogram/packagePoster/midyear-poster/midyear-poster.wxss`:

```css
.poster-page {
  min-height: 100vh;
  background: #000000;
}

.poster-image {
  display: block;
  width: 100%;
}
```

- [ ] **Step 4: Run tests to verify GREEN for the poster page**

Run:

```bash
node --test tests/midyear-poster-page.test.cjs
```

Expected: PASS.

### Task 3: Add the long-poster entry to midyear-hub

**Files:**
- Modify: `miniprogram/pages/midyear-hub/midyear-hub.js`
- Modify: `miniprogram/tests/midyear-hub-page.test.cjs`

- [ ] **Step 1: Add the new secondary entry**

Append this object to `secondaryEntries` in `miniprogram/pages/midyear-hub/midyear-hub.js`:

```js
{
  key: 'poster',
  title: '长图详情',
  description: '查看完整大会海报长图',
  ctaText: '查看长图',
  url: '/packagePoster/midyear-poster/midyear-poster'
}
```

- [ ] **Step 2: Run the hub test to verify GREEN**

Run:

```bash
node --test tests/midyear-hub-page.test.cjs
```

Expected: PASS.

### Task 4: Run focused regression and syntax verification

**Files:**
- Modify: `miniprogram/app.json`
- Modify: `miniprogram/pages/midyear-hub/midyear-hub.js`
- Modify: `miniprogram/tests/midyear-hub-page.test.cjs`
- Create: `miniprogram/tests/midyear-poster-page.test.cjs`
- Create: `miniprogram/packagePoster/midyear-poster/midyear-poster.js`
- Create: `miniprogram/packagePoster/midyear-poster/midyear-poster.json`
- Create: `miniprogram/packagePoster/midyear-poster/midyear-poster.wxml`
- Create: `miniprogram/packagePoster/midyear-poster/midyear-poster.wxss`
- Create: `miniprogram/packagePoster/assets/posters/midyear-poster.jpg`

- [ ] **Step 1: Run the focused regression suite**

Run:

```bash
node --test tests/midyear-poster-page.test.cjs tests/midyear-hub-page.test.cjs tests/midyear-detail-page.test.cjs tests/page-share-pages.test.cjs
```

Expected: PASS.

- [ ] **Step 2: Run syntax checks**

Run:

```bash
node --check packagePoster/midyear-poster/midyear-poster.js
node --check pages/midyear-hub/midyear-hub.js
```

Expected: PASS.

- [ ] **Step 3: Inspect the compressed asset size**

Run:

```bash
Get-Item -LiteralPath "C:/Users/ciheb/.config/superpowers/worktrees/小程序开发/liurun-midyear-course-upgrade/miniprogram/packagePoster/assets/posters/midyear-poster.jpg" | Select-Object Name,Length
```

Expected: confirms the asset exists and is materially smaller than the source PNG.
