# Guide Venue Map Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a venue map card to the current mini program `guide` page so users can inspect the event venue in-page, copy the venue address, and open the system map for detailed navigation without touching the existing timeline homepage or risky backend files.

**Architecture:** Keep the current `conference.js -> local-conference.js -> guide` local data chain and extend the returned guide view model with a new `venueMap` field sourced from a dedicated local content file. Add a small `venue-map` helper under `miniprogram/utils/` to normalize map state and encapsulate `wx.openLocation` and clipboard calls, then wire the page, WXML, and WXSS to that helper with Node-based regression tests.

**Tech Stack:** Native WeChat Mini Program page/component APIs, CommonJS modules, Node built-in test runner (`node --test`), syntax checks with `node --check`.

---

## File Map

- Create: `miniprogram/data/conference/venue-map-content.js`
  - Local venue name/address/coordinates and fallback nearby recommendation content.
- Create: `miniprogram/utils/venue-map.js`
  - Builds the guide page map view model and wraps `wx.openLocation` / `wx.setClipboardData`.
- Create: `miniprogram/tests/venue-map-helper.test.cjs`
  - Unit tests for the map helper behavior and degraded-state normalization.
- Modify: `miniprogram/utils/local-conference.js`
  - Merge `venueMap` into `getGuideData()` while keeping existing FAQ content intact.
- Modify: `miniprogram/pages/guide/guide.js`
  - Load the extended guide view model and expose map card actions.
- Modify: `miniprogram/pages/guide/guide.wxml`
  - Render the map card, action buttons, and nearby fallback sections ahead of FAQ content.
- Modify: `miniprogram/pages/guide/guide.wxss`
  - Style the map card, nearby lists, and action row to match the existing guide page.
- Modify: `miniprogram/tests/guide-page.test.cjs`
  - Page-level regression tests for venue map rendering, open-location, and copy-address actions.

### Task 1: Add failing tests for venue map data and page interactions

**Files:**
- Create: `miniprogram/tests/venue-map-helper.test.cjs`
- Modify: `miniprogram/tests/guide-page.test.cjs`
- Test: `miniprogram/tests/venue-map-helper.test.cjs`
- Test: `miniprogram/tests/guide-page.test.cjs`

- [ ] **Step 1: Write the failing helper test**

`miniprogram/tests/venue-map-helper.test.cjs`

```js
const test = require('node:test');
const assert = require('node:assert/strict');

const helperPath = require.resolve('../utils/venue-map');

function loadHelper() {
  delete require.cache[helperPath];
  return require('../utils/venue-map');
}

test('createVenueMapViewModel keeps venue identity and ready nearby sections', () => {
  const { createVenueMapViewModel } = loadHelper();
  const viewModel = createVenueMapViewModel({
    venueName: '上海影城杜比剧场',
    address: '上海市长宁区新华路160号',
    latitude: 31.227646,
    longitude: 121.453743,
    nearby: {
      status: 'ready',
      sections: [
        {
          key: 'hotel',
          title: '附近酒店',
          items: [{ name: '上生新所酒店', distanceText: '约 800 米' }]
        }
      ]
    }
  });

  assert.equal(viewModel.venueName, '上海影城杜比剧场');
  assert.equal(viewModel.latitude, 31.227646);
  assert.equal(viewModel.longitude, 121.453743);
  assert.equal(viewModel.markerTitle, '上海影城杜比剧场');
  assert.equal(viewModel.markers.length, 1);
  assert.equal(viewModel.nearby.status, 'ready');
  assert.equal(viewModel.nearby.sections[0].items[0].name, '上生新所酒店');
});

test('createVenueMapViewModel degrades invalid nearby content to a stable empty state', () => {
  const { createVenueMapViewModel } = loadHelper();
  const viewModel = createVenueMapViewModel({
    venueName: '上海影城杜比剧场',
    address: '上海市长宁区新华路160号',
    latitude: 31.227646,
    longitude: 121.453743,
    nearby: null
  });

  assert.equal(viewModel.nearby.status, 'degraded');
  assert.equal(viewModel.nearby.sections.length, 0);
  assert.ok(viewModel.nearby.hintText.includes('打开详细地图'));
});
```

- [ ] **Step 2: Write the failing guide page interaction tests**

Append the following tests to `miniprogram/tests/guide-page.test.cjs`:

```js
test('guide page loads venue map content alongside faq blocks', async () => {
  const page = createPageInstance();

  await page.onLoad();

  assert.equal(page.data.viewModel.venueMap.venueName, '上海影城杜比剧场');
  assert.equal(page.data.viewModel.venueMap.markers.length, 1);
  assert.equal(page.data.viewModel.venueMap.nearby.sections.length, 3);
});

test('guide page opens the external map with the venue coordinates', async (t) => {
  let openLocationArgs;
  global.wx = {
    openLocation(args) {
      openLocationArgs = args;
    }
  };
  t.after(() => {
    delete global.wx;
  });

  const page = createPageInstance();
  await page.onLoad();

  page.onOpenVenueMap();

  assert.equal(openLocationArgs.latitude, 31.227646);
  assert.equal(openLocationArgs.longitude, 121.453743);
  assert.equal(openLocationArgs.name, '上海影城杜比剧场');
});

test('guide page copies the venue address', async (t) => {
  let clipboardArgs;
  global.wx = {
    setClipboardData(args) {
      clipboardArgs = args;
    }
  };
  t.after(() => {
    delete global.wx;
  });

  const page = createPageInstance();
  await page.onLoad();

  page.onCopyVenueAddress();

  assert.equal(clipboardArgs.data, '上海市长宁区新华路160号（番禺路路口）');
});

test('guide template renders the venue map card and action bindings', () => {
  const template = fs.readFileSync(
    path.join(__dirname, '../pages/guide/guide.wxml'),
    'utf8'
  );

  assert.ok(template.includes('venue-map-card'));
  assert.ok(template.includes('<map'));
  assert.ok(template.includes('bindtap="onOpenVenueMap"'));
  assert.ok(template.includes('bindtap="onCopyVenueAddress"'));
  assert.ok(template.includes('wx:for="{{viewModel.venueMap.nearby.sections}}"'));
});
```

- [ ] **Step 3: Run the tests to verify they fail**

Run:

```bash
node --test miniprogram/tests/venue-map-helper.test.cjs miniprogram/tests/guide-page.test.cjs
```

Expected: FAIL because `../utils/venue-map` does not exist yet and the page does not expose `venueMap`, `onOpenVenueMap`, or `onCopyVenueAddress`.

- [ ] **Step 4: Commit the red test state only if your workflow requires checkpoint commits**

```bash
git add miniprogram/tests/venue-map-helper.test.cjs miniprogram/tests/guide-page.test.cjs
git commit -m "test: add guide venue map coverage"
```

### Task 2: Implement local venue map data and helper until the tests turn green

**Files:**
- Create: `miniprogram/data/conference/venue-map-content.js`
- Create: `miniprogram/utils/venue-map.js`
- Modify: `miniprogram/utils/local-conference.js`
- Modify: `miniprogram/pages/guide/guide.js`
- Modify: `miniprogram/pages/guide/guide.wxml`
- Modify: `miniprogram/pages/guide/guide.wxss`
- Test: `miniprogram/tests/venue-map-helper.test.cjs`
- Test: `miniprogram/tests/guide-page.test.cjs`

- [ ] **Step 1: Add the minimal local venue map content**

Create `miniprogram/data/conference/venue-map-content.js`:

```js
const venueMapContent = {
  venueName: '上海影城杜比剧场',
  address: '上海市长宁区新华路160号（番禺路路口）',
  latitude: 31.227646,
  longitude: 121.453743,
  scale: 16,
  tipText: '可拖动查看周边，详细导航请打开详细地图',
  nearby: {
    status: 'ready',
    hintText: '',
    sections: [
      {
        key: 'hotel',
        title: '附近酒店',
        items: [
          { name: '上生新所酒店', distanceText: '约 800 米', description: '适合提前到场或外地学员入住' }
        ]
      },
      {
        key: 'parking',
        title: '附近停车',
        items: [
          { name: '上海影城停车场', distanceText: '约 120 米', description: '高峰时段建议尽早入场' }
        ]
      },
      {
        key: 'transit',
        title: '附近地铁/交通点',
        items: [
          { name: '交通大学站', distanceText: '约 600 米', description: '10号线 / 11号线可达' }
        ]
      }
    ]
  }
};

module.exports = venueMapContent;
```

- [ ] **Step 2: Add the minimal `venue-map` helper**

Create `miniprogram/utils/venue-map.js`:

```js
const DEGRADED_HINT = '周边推荐暂不可用，可打开详细地图继续查看';

function normalizeNearby(nearby) {
  if (!nearby || typeof nearby !== 'object' || !Array.isArray(nearby.sections)) {
    return {
      status: 'degraded',
      hintText: DEGRADED_HINT,
      sections: []
    };
  }

  return {
    status: nearby.status || 'ready',
    hintText: nearby.hintText || '',
    sections: nearby.sections
  };
}

function createVenueMapViewModel(content = {}) {
  const venueName = String(content.venueName || '').trim();
  const address = String(content.address || '').trim();
  const latitude = Number(content.latitude || 0);
  const longitude = Number(content.longitude || 0);

  return {
    venueName,
    address,
    latitude,
    longitude,
    scale: Number(content.scale || 16),
    tipText: String(content.tipText || '').trim(),
    markerTitle: venueName,
    openLocationName: venueName,
    openLocationAddress: address,
    markers: [
      {
        id: 1,
        latitude,
        longitude,
        title: venueName,
        callout: {
          content: venueName,
          display: 'ALWAYS',
          padding: 8,
          borderRadius: 8
        }
      }
    ],
    nearby: normalizeNearby(content.nearby)
  };
}

function openVenueLocation(venueMap = {}) {
  if (typeof wx === 'undefined' || !wx || typeof wx.openLocation !== 'function') {
    return;
  }

  wx.openLocation({
    latitude: venueMap.latitude,
    longitude: venueMap.longitude,
    scale: venueMap.scale || 16,
    name: venueMap.openLocationName || venueMap.venueName,
    address: venueMap.openLocationAddress || venueMap.address
  });
}

function copyVenueAddress(venueMap = {}) {
  if (typeof wx === 'undefined' || !wx || typeof wx.setClipboardData !== 'function') {
    return;
  }

  wx.setClipboardData({
    data: venueMap.address || ''
  });
}

module.exports = {
  createVenueMapViewModel,
  openVenueLocation,
  copyVenueAddress
};
```

- [ ] **Step 3: Merge venue map data into the guide view model**

Update `miniprogram/utils/local-conference.js`:

```js
const venueMapContent = require('../data/conference/venue-map-content');
const { createVenueMapViewModel } = require('./venue-map');

async function getGuideData() {
  const guideData = cloneData(guideFaqContent);
  guideData.venueMap = createVenueMapViewModel(cloneData(venueMapContent));
  return guideData;
}
```

- [ ] **Step 4: Wire the guide page actions**

Update `miniprogram/pages/guide/guide.js`:

```js
const {
  openVenueLocation,
  copyVenueAddress
} = require('../../utils/venue-map');

data: {
  loading: true,
  errorMessage: '',
  viewModel: {
    title: '大会指南',
    subtitle: '',
    blocks: [],
    previewImages: [],
    venueMap: null
  }
},

onOpenVenueMap() {
  openVenueLocation(this.data.viewModel.venueMap);
},

onCopyVenueAddress() {
  copyVenueAddress(this.data.viewModel.venueMap);
}
```

- [ ] **Step 5: Render the map card and nearby sections**

Insert this card before the FAQ card in `miniprogram/pages/guide/guide.wxml`:

```xml
  <view wx:if="{{viewModel.venueMap}}" class="venue-map-card">
    <text class="venue-map-title">会场地图</text>
    <text class="venue-name">{{viewModel.venueMap.venueName}}</text>
    <text class="venue-address">{{viewModel.venueMap.address}}</text>
    <text class="venue-tip">{{viewModel.venueMap.tipText}}</text>

    <map
      class="venue-map"
      latitude="{{viewModel.venueMap.latitude}}"
      longitude="{{viewModel.venueMap.longitude}}"
      scale="{{viewModel.venueMap.scale}}"
      markers="{{viewModel.venueMap.markers}}"
      show-location="false"
      enable-scroll="true"
      enable-zoom="true"
    />

    <view class="venue-actions">
      <button class="venue-action venue-action-primary" bindtap="onOpenVenueMap">打开详细地图</button>
      <button class="venue-action venue-action-secondary" bindtap="onCopyVenueAddress">复制地址</button>
    </view>

    <view class="nearby-group-list">
      <view
        wx:for="{{viewModel.venueMap.nearby.sections}}"
        wx:for-item="section"
        wx:key="key"
        class="nearby-group"
      >
        <text class="nearby-group-title">{{section.title}}</text>
      </view>
    </view>
  </view>
```

- [ ] **Step 6: Add the minimal styles required for the new card**

Append these styles to `miniprogram/pages/guide/guide.wxss`:

```css
.venue-map-card {
  margin-top: 24rpx;
  background: #ffffff;
  border-radius: 20rpx;
  padding: 28rpx;
  box-shadow: 0 10rpx 32rpx rgba(37, 43, 54, 0.08);
  border: 1rpx solid rgba(31, 41, 55, 0.06);
}

.venue-map {
  width: 100%;
  height: 360rpx;
  margin-top: 20rpx;
  border-radius: 18rpx;
  overflow: hidden;
}

.venue-actions {
  display: flex;
  gap: 16rpx;
  margin-top: 20rpx;
}

.venue-action {
  flex: 1;
  border-radius: 999rpx;
  font-size: 26rpx;
}
```

- [ ] **Step 7: Run the tests to verify they pass**

Run:

```bash
node --test miniprogram/tests/venue-map-helper.test.cjs miniprogram/tests/guide-page.test.cjs
```

Expected: PASS with all venue map helper and guide page tests green.

- [ ] **Step 8: Commit**

```bash
git add miniprogram/data/conference/venue-map-content.js miniprogram/utils/venue-map.js miniprogram/utils/local-conference.js miniprogram/pages/guide/guide.js miniprogram/pages/guide/guide.wxml miniprogram/pages/guide/guide.wxss miniprogram/tests/venue-map-helper.test.cjs miniprogram/tests/guide-page.test.cjs
git commit -m "feat: add guide venue map card"
```

### Task 3: Run final verification before claiming completion

**Files:**
- Verify only: `miniprogram/data/conference/venue-map-content.js`
- Verify only: `miniprogram/utils/venue-map.js`
- Verify only: `miniprogram/utils/local-conference.js`
- Verify only: `miniprogram/pages/guide/guide.js`
- Verify only: `miniprogram/pages/guide/guide.wxml`
- Verify only: `miniprogram/pages/guide/guide.wxss`
- Verify only: `miniprogram/tests/venue-map-helper.test.cjs`
- Verify only: `miniprogram/tests/guide-page.test.cjs`

- [ ] **Step 1: Re-run the targeted automated tests**

Run:

```bash
node --test miniprogram/tests/venue-map-helper.test.cjs miniprogram/tests/guide-page.test.cjs
```

Expected: PASS with zero failures.

- [ ] **Step 2: Run syntax checks on the changed JavaScript files**

Run:

```bash
node --check miniprogram/utils/venue-map.js
node --check miniprogram/utils/local-conference.js
node --check miniprogram/pages/guide/guide.js
```

Expected: exit code `0` for each command with no syntax errors.

- [ ] **Step 3: Inspect the diff before reporting**

Run:

```bash
git diff -- miniprogram/data/conference/venue-map-content.js miniprogram/utils/venue-map.js miniprogram/utils/local-conference.js miniprogram/pages/guide/guide.js miniprogram/pages/guide/guide.wxml miniprogram/pages/guide/guide.wxss miniprogram/tests/venue-map-helper.test.cjs miniprogram/tests/guide-page.test.cjs
```

Expected: only the intended guide venue map feature files appear in the diff.

- [ ] **Step 4: Commit if not already committed**

```bash
git add miniprogram/data/conference/venue-map-content.js miniprogram/utils/venue-map.js miniprogram/utils/local-conference.js miniprogram/pages/guide/guide.js miniprogram/pages/guide/guide.wxml miniprogram/pages/guide/guide.wxss miniprogram/tests/venue-map-helper.test.cjs miniprogram/tests/guide-page.test.cjs docs/superpowers/plans/2026-04-03-guide-venue-map-implementation.md
git commit -m "feat: ship guide venue map phase 1"
```
