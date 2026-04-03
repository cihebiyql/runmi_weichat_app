# Guide Card Admin Linked Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade the existing mini program guide page into a card-based conference guide that keeps the timeline homepage untouched while letting the admin console control guide content, order, and default FAQ expansion state.

**Architecture:** Reuse `conference_guides` as the single source of truth, but normalize records into a generic guide-card model that supports `map`, `notice`, `faq`, and `service_qr`. The conference cloud function exposes that model, the mini program builds a sectioned guide view model with legacy fallback, and the admin console edits the same card records with type-aware fields.

**Tech Stack:** Native WeChat Mini Program, CloudBase cloud functions, plain admin web app, CommonJS modules, Node built-in test runner (`node --test`), syntax validation with `node --check`.

---

## File Map

- Modify: `cloudfunctions/admin/lib/conference/content.js`
  - Upgrade guide item normalization from legacy `moduleKey/title/content` to the card model while remaining backward compatible with existing records.
- Modify: `cloudfunctions/admin/index.js`
  - Save and list card-shaped guide items without changing unrelated home, announcement, or welfare logic.
- Modify: `cloudfunctions/conference/index.js`
  - Return structured guide card data from `getGuideData()` and keep draft filtering plus sort ordering server-side.
- Modify: `cloudfunctions/conference/test/conference.test.js`
  - Lock server response shape, published filtering, sorting, and legacy fallback compatibility.
- Modify: `miniprogram/utils/conference.js`
  - Prefer cloud `getGuideData`, fall back to local guide content when cloud is unavailable or empty.
- Modify: `miniprogram/utils/local-conference.js`
  - Provide legacy guide fallback data in a shape the new view-model builder can still consume.
- Modify: `miniprogram/utils/guide-view.js`
  - Replace the old section/block builder with a card-aware mapper that yields `mapCard`, `noticeCards`, `faqCards`, and `serviceCards`.
- Modify: `miniprogram/pages/guide/guide.js`
  - Load the new guide view model, preserve the existing map open/copy behavior, and manage FAQ card expand/collapse state.
- Modify: `miniprogram/pages/guide/guide.wxml`
  - Render map, notice cards, FAQ cards, and service QR cards in the confirmed order.
- Modify: `miniprogram/pages/guide/guide.wxss`
  - Restyle the guide page into the approved card-based service-oriented layout.
- Modify: `miniprogram/tests/guide-view.test.cjs`
  - Cover card grouping, default FAQ expansion priority, and legacy fallback mapping.
- Modify: `miniprogram/tests/guide-page.test.cjs`
  - Cover page-level FAQ interaction, map actions, and guide section rendering.
- Modify: `admin-web/index.html`
  - Expand the guide form into a type-aware card editor with type-specific fields.
- Modify: `admin-web/conference-admin.js`
  - Render richer guide rows, map form state to the new model, and submit type-specific payloads.
- Optional Modify: `admin-web/test/*.test.cjs`
  - Add focused regression coverage if the current admin console tests can cover guide editor serialization cleanly.

### Task 1: Upgrade guide-card normalization in the cloud functions

**Files:**
- Modify: `cloudfunctions/admin/lib/conference/content.js`
- Modify: `cloudfunctions/admin/index.js`
- Modify: `cloudfunctions/conference/index.js`
- Modify: `cloudfunctions/conference/test/conference.test.js`

- [ ] **Step 1: Write the failing conference guide tests**

Add or rewrite `cloudfunctions/conference/test/conference.test.js` to assert:

```js
test('getGuideData returns published guide cards grouped by cardType and sorted by sort', async () => {
  const guides = [
    { _id: 'faq-2', cardKey: 'faq-b', cardType: 'faq', title: 'B', sort: 30, status: 'published' },
    { _id: 'faq-1', cardKey: 'faq-a', cardType: 'faq', title: 'A', sort: 10, status: 'published', isPinned: true },
    { _id: 'notice-1', cardKey: 'notice-a', cardType: 'notice', title: 'Notice', sort: 20, status: 'published' },
    { _id: 'draft-1', cardKey: 'faq-draft', cardType: 'faq', title: 'Draft', sort: 5, status: 'draft' }
  ];

  mockReadListOnce('conference_guides', guides);

  const response = await getGuideData();

  assert.equal(response.title, '大会指南');
  assert.equal(response.cards.length, 3);
  assert.deepEqual(
    response.cards.map((item) => item.cardKey),
    ['faq-a', 'notice-a', 'faq-b']
  );
});

test('normalizeConferenceGuideItem preserves legacy moduleKey while producing a stable card model', () => {
  const result = normalizeConferenceGuideItem({
    moduleKey: 'service_consult',
    title: '报名咨询',
    content: '请扫码联系',
    status: 'published',
    sort: '40'
  });

  assert.equal(result.cardType, 'service_qr');
  assert.equal(result.cardKey, 'service_consult');
  assert.equal(result.moduleKey, 'service_consult');
  assert.equal(result.sort, 40);
});
```

- [ ] **Step 2: Run the cloud-function test to verify it fails**

Run:

```bash
node --test cloudfunctions/conference/test/conference.test.js
```

Expected: FAIL because the current response shape still returns `sections/announcements/serviceLinks`, and guide normalization does not yet emit the card model.

- [ ] **Step 3: Implement the minimal server-side card model**

In `cloudfunctions/admin/lib/conference/content.js`, upgrade `normalizeConferenceGuideItem()` to emit:

```js
{
  moduleKey,
  cardKey,
  cardType,
  title,
  summary,
  content,
  imageUrl,
  sort,
  status,
  badgeText,
  isPinned,
  isDefaultExpanded,
  groupKey,
  contactName,
  contactRole,
  actionLabel,
  address,
  latitude,
  longitude
}
```

Rules:

```js
- `cardKey` = trimmed `payload.cardKey || payload.moduleKey`
- `cardType` = explicit value when valid, otherwise infer:
  - `service_*` -> `service_qr`
  - `map*` -> `map`
  - default -> `faq`
- `groupKey` defaults to `cardType`
- `status` defaults to `draft`
- `isPinned` / `isDefaultExpanded` normalize to booleans
- keep `moduleKey` for legacy records and existing admin list usage
```

In `cloudfunctions/conference/index.js`, make `getGuideData()` return:

```js
{
  title: '大会指南',
  subtitle: '先解决到场、签到、联络，再看详细 FAQ',
  cards: publishedGuidesSorted
}
```

Do not read `conference_announcements` for the guide page anymore; notice cards now come from `conference_guides`.

- [ ] **Step 4: Run the cloud-function test to verify it passes**

Run:

```bash
node --test cloudfunctions/conference/test/conference.test.js
```

Expected: PASS, with draft guide cards filtered out and legacy records normalized into the card model.

- [ ] **Step 5: Commit**

```bash
git add cloudfunctions/admin/lib/conference/content.js cloudfunctions/admin/index.js cloudfunctions/conference/index.js cloudfunctions/conference/test/conference.test.js
git commit -m "feat: upgrade conference guide cards in cloud functions"
```

### Task 2: Build the guide view-model and cloud-first data loading

**Files:**
- Modify: `miniprogram/utils/conference.js`
- Modify: `miniprogram/utils/local-conference.js`
- Modify: `miniprogram/utils/guide-view.js`
- Modify: `miniprogram/tests/guide-view.test.cjs`

- [ ] **Step 1: Write the failing guide view-model tests**

Update `miniprogram/tests/guide-view.test.cjs` to assert:

```js
test('buildGuideViewModel groups guide cards into map, notice, faq, and service sections', () => {
  const viewModel = buildGuideViewModel({
    title: '大会指南',
    cards: [
      { cardKey: 'map-main', cardType: 'map', title: '会场地图', address: '上海市...', latitude: 31.2, longitude: 121.5, sort: 10, status: 'published' },
      { cardKey: 'notice-a', cardType: 'notice', title: '签到提醒', summary: '请提前 30 分钟到场', sort: 20, status: 'published' },
      { cardKey: 'faq-a', cardType: 'faq', title: '如何入场', summary: '凭二维码核验', content: '完整答案', sort: 30, status: 'published', isPinned: true },
      { cardKey: 'service-a', cardType: 'service_qr', title: '报名咨询', contactRole: '课程顾问', imageUrl: 'https://example.com/qr.png', sort: 40, status: 'published' }
    ]
  });

  assert.equal(viewModel.mapCard.cardKey, 'map-main');
  assert.equal(viewModel.noticeCards.length, 1);
  assert.equal(viewModel.faqCards.length, 1);
  assert.equal(viewModel.serviceCards.length, 1);
});

test('buildGuideViewModel expands at most three faq cards, prioritizing pinned cards first', () => {
  const viewModel = buildGuideViewModel({
    cards: [
      { cardKey: 'faq-1', cardType: 'faq', title: '1', sort: 10, status: 'published', isPinned: true },
      { cardKey: 'faq-2', cardType: 'faq', title: '2', sort: 20, status: 'published', isPinned: true },
      { cardKey: 'faq-3', cardType: 'faq', title: '3', sort: 30, status: 'published' },
      { cardKey: 'faq-4', cardType: 'faq', title: '4', sort: 40, status: 'published', isPinned: true }
    ]
  });

  assert.deepEqual(
    viewModel.faqCards.filter((item) => item.expanded).map((item) => item.cardKey),
    ['faq-1', 'faq-2', 'faq-4']
  );
});

test('buildGuideViewModel falls back to legacy guide FAQ blocks when cards are missing', () => {
  const viewModel = buildGuideViewModel({
    title: '大会指南',
    sections: [{ title: '常见问题', content: '旧 FAQ 文本', sort: 10, status: 'published' }]
  });

  assert.equal(viewModel.faqCards.length, 1);
  assert.equal(viewModel.faqCards[0].content, '旧 FAQ 文本');
});
```

- [ ] **Step 2: Run the guide-view test to verify it fails**

Run:

```bash
node --test miniprogram/tests/guide-view.test.cjs
```

Expected: FAIL because the current builder only returns `sections/announcements/serviceLinks`.

- [ ] **Step 3: Implement cloud-first guide loading and the new guide view-model**

In `miniprogram/utils/conference.js`:

```js
async function getGuideData() {
  try {
    const remote = await callConference('getGuideData');
    if (remote && Array.isArray(remote.cards) && remote.cards.length > 0) {
      return remote;
    }
  } catch (error) {
    // fall through to local content
  }

  return localConference.getGuideData();
}
```

In `miniprogram/utils/guide-view.js`:

```js
- normalize `cards` by filtering non-published entries and sorting by `sort`
- map the first `cardType === 'map'` item to `mapCard`
- map `notice`, `faq`, and `service_qr` into their own arrays
- compute `expanded` on faq cards so only the first 3 priority cards open:
  1. `isDefaultExpanded === true`
  2. `isPinned === true`
  3. remaining cards by `sort`
- when `cards` is empty, synthesize faq cards from legacy `sections`
```

Keep map data compatible with the existing `wx.openLocation` / copy-address logic by preserving:

```js
{
  venueName,
  address,
  latitude,
  longitude,
  scale,
  markers,
  nearby
}
```

- [ ] **Step 4: Run the guide-view test to verify it passes**

Run:

```bash
node --test miniprogram/tests/guide-view.test.cjs
```

Expected: PASS, proving the new model groups cards correctly and still supports legacy fallback.

- [ ] **Step 5: Commit**

```bash
git add miniprogram/utils/conference.js miniprogram/utils/local-conference.js miniprogram/utils/guide-view.js miniprogram/tests/guide-view.test.cjs
git commit -m "feat: add guide card view model and cloud fallback"
```

### Task 3: Rebuild the mini program guide page into the card layout

**Files:**
- Modify: `miniprogram/pages/guide/guide.js`
- Modify: `miniprogram/pages/guide/guide.wxml`
- Modify: `miniprogram/pages/guide/guide.wxss`
- Modify: `miniprogram/tests/guide-page.test.cjs`

- [ ] **Step 1: Write the failing guide page tests**

Update `miniprogram/tests/guide-page.test.cjs` to cover:

```js
test('guide page stores map, notice, faq, and service sections in page data after load', async () => {
  mockConferenceGuideResponse({
    title: '大会指南',
    cards: [
      { cardKey: 'map-main', cardType: 'map', title: '会场地图', address: '上海市...', latitude: 31.2, longitude: 121.5, sort: 10, status: 'published' },
      { cardKey: 'notice-a', cardType: 'notice', title: '签到提醒', summary: '请提前 30 分钟到场', sort: 20, status: 'published' },
      { cardKey: 'faq-a', cardType: 'faq', title: '如何入场', summary: '凭二维码核验', content: '完整答案', sort: 30, status: 'published' },
      { cardKey: 'service-a', cardType: 'service_qr', title: '报名咨询', contactRole: '课程顾问', imageUrl: 'https://example.com/qr.png', sort: 40, status: 'published' }
    ]
  });

  const page = loadGuidePage();
  await page.onLoad();

  assert.equal(page.data.viewModel.mapCard.cardKey, 'map-main');
  assert.equal(page.data.viewModel.noticeCards.length, 1);
  assert.equal(page.data.viewModel.faqCards.length, 1);
  assert.equal(page.data.viewModel.serviceCards.length, 1);
});

test('guide page toggles faq cards without affecting map actions', async () => {
  const page = loadGuidePageWithFaqs();
  await page.onLoad();

  page.onToggleFaq({ currentTarget: { dataset: { key: 'faq-a' } } });
  assert.equal(findFaq(page, 'faq-a').expanded, false);

  page.onOpenVenueMap();
  assert.equal(wx.openLocationCalls.length, 1);
});
```

- [ ] **Step 2: Run the guide page test to verify it fails**

Run:

```bash
node --test miniprogram/tests/guide-page.test.cjs
```

Expected: FAIL because the current page still renders `blocks` and does not manage FAQ card expansion.

- [ ] **Step 3: Implement the guide page card UI**

In `miniprogram/pages/guide/guide.js`:

```js
- replace `viewModel.blocks` usage with the new card-based `viewModel`
- store FAQ expansion state in page data keyed by `cardKey`
- add `onToggleFaq`
- keep `onOpenVenueMap` and `onCopyVenueAddress` behavior unchanged
- after loading, merge runtime expansion state onto `viewModel.faqCards`
```

In `miniprogram/pages/guide/guide.wxml`, render in this exact order:

```xml
1. hero
2. venue map card
3. notice cards list
4. faq cards list
5. service qr cards list
```

Key UI rules:

```xml
- FAQ card header shows title, summary, badge, and expand icon
- FAQ body only renders when `item.expanded`
- service cards render role label, qr image, helper text, and action copy
- hide empty sections entirely
```

In `miniprogram/pages/guide/guide.wxss`:

```css
- reuse the warm beige / gold / slate palette already used in the midyear pages
- give FAQ and service cards their own card shells instead of one long text block
- make the QR image a contained panel instead of a full-width giant image
```

- [ ] **Step 4: Run the guide page test to verify it passes**

Run:

```bash
node --test miniprogram/tests/guide-page.test.cjs
```

Expected: PASS, with the guide page now exposing the new card layout and FAQ toggle behavior.

- [ ] **Step 5: Commit**

```bash
git add miniprogram/pages/guide/guide.js miniprogram/pages/guide/guide.wxml miniprogram/pages/guide/guide.wxss miniprogram/tests/guide-page.test.cjs
git commit -m "feat: rebuild guide page into card layout"
```

### Task 4: Upgrade the admin console guide editor into a card editor

**Files:**
- Modify: `admin-web/index.html`
- Modify: `admin-web/conference-admin.js`
- Optional Modify: `admin-web/test/*.test.cjs`

- [ ] **Step 1: Write the failing admin serialization test or define the manual regression target**

If there is an existing admin console test harness that can load `conference-admin.js`, add a focused test such as:

```js
test('saveGuide submits card fields for a service qr card', async () => {
  fillGuideForm({
    conferenceGuideCardType: 'service_qr',
    conferenceGuideCardKey: 'service-consult',
    conferenceGuideTitle: '报名咨询',
    conferenceGuideSummary: '添加课程顾问',
    conferenceGuideImageUrl: 'https://example.com/qr.png',
    conferenceGuideContactName: '小岛同学',
    conferenceGuideContactRole: '课程顾问'
  });

  await saveGuide();

  assert.deepEqual(lastAdminCall.payload, {
    _id: '',
    cardType: 'service_qr',
    cardKey: 'service-consult',
    title: '报名咨询',
    summary: '添加课程顾问',
    imageUrl: 'https://example.com/qr.png',
    contactName: '小岛同学',
    contactRole: '课程顾问'
  });
});
```

If adding an automated test would require excessive scaffolding in this dirty admin worktree, record the exact manual regression checklist in the task notes and still implement the feature.

- [ ] **Step 2: Run the admin test to verify it fails, or confirm the manual baseline**

Run either:

```bash
node --test admin-web/test/<guide-admin-test>.test.cjs
```

or document that the guide editor currently only handles `moduleKey/title/content/sort/status` and therefore cannot edit card-specific fields.

- [ ] **Step 3: Implement the admin card editor**

In `admin-web/index.html`, replace the simple guide form fields with:

```html
- hidden `_id`
- `cardKey`
- `cardType` select (`map`, `notice`, `faq`, `service_qr`)
- `title`
- `summary`
- `content`
- `imageUrl`
- `sort`
- `status`
- `badgeText`
- `isPinned`
- `isDefaultExpanded`
- `contactName`
- `contactRole`
- `actionLabel`
- `address`
- `latitude`
- `longitude`
```

In `admin-web/conference-admin.js`:

```js
- `resetGuideForm()` initializes every new field
- `populateGuideForm()` fills both legacy and new card fields
- `saveGuide()` submits the new model shape
- `renderList()` shows `cardType`, `cardKey`, sort, status, pinned/default-expanded flags
- add a small `toggleGuideTypeFields()` helper so map/service/faq-only fields are visually grouped
```

Compatibility rules:

```js
- preserve `moduleKey` when editing old records by mapping it into `cardKey`
- do not break announcement or welfare forms
- do not touch routing or operations dashboard behavior
```

- [ ] **Step 4: Run the admin regression check**

Run the focused admin test if one was added, otherwise do this manual smoke checklist in the admin page:

1. Create a `notice` card and confirm it reappears in the guide list with the right type and sort.
2. Create a `faq` card with `isPinned=true` and confirm the saved row shows the flag.
3. Create a `service_qr` card with an image URL and contact role and confirm editing the row rehydrates the form.
4. Create a `map` card and confirm latitude/longitude/address round-trip through save and edit.

- [ ] **Step 5: Commit**

```bash
git add admin-web/index.html admin-web/conference-admin.js admin-web/test
git commit -m "feat: upgrade admin guide editor to card model"
```

### Task 5: Final verification and release-readiness check

**Files:**
- Modify: `cloudfunctions/admin/lib/conference/content.js`
- Modify: `cloudfunctions/admin/index.js`
- Modify: `cloudfunctions/conference/index.js`
- Modify: `cloudfunctions/conference/test/conference.test.js`
- Modify: `miniprogram/utils/conference.js`
- Modify: `miniprogram/utils/local-conference.js`
- Modify: `miniprogram/utils/guide-view.js`
- Modify: `miniprogram/pages/guide/guide.js`
- Modify: `miniprogram/pages/guide/guide.wxml`
- Modify: `miniprogram/pages/guide/guide.wxss`
- Modify: `miniprogram/tests/guide-view.test.cjs`
- Modify: `miniprogram/tests/guide-page.test.cjs`
- Modify: `admin-web/index.html`
- Modify: `admin-web/conference-admin.js`

- [ ] **Step 1: Run the automated verification suite**

Run:

```bash
node --test cloudfunctions/conference/test/conference.test.js miniprogram/tests/guide-view.test.cjs miniprogram/tests/guide-page.test.cjs
```

If an admin guide editor test was added, append it to the command.

Expected: PASS for all updated guide-related tests.

- [ ] **Step 2: Run syntax checks**

Run:

```bash
node --check cloudfunctions/admin/lib/conference/content.js
node --check cloudfunctions/admin/index.js
node --check cloudfunctions/conference/index.js
node --check miniprogram/utils/conference.js
node --check miniprogram/utils/local-conference.js
node --check miniprogram/utils/guide-view.js
node --check miniprogram/pages/guide/guide.js
```

Expected: Every command exits `0`.

- [ ] **Step 3: Run the manual smoke checklist**

Mini program:

1. Open the timeline homepage and confirm it still lands on the original Moments page.
2. Enter the guide page and confirm the order is `地图 -> 今日须知 -> FAQ -> 服务二维码`.
3. Tap a FAQ card twice and confirm it expands and collapses.
4. Tap `打开详细地图` and `复制地址` and confirm both work.
5. Confirm the QR section now shows multiple service cards instead of one giant image.

Admin:

1. Create or edit one card of each type.
2. Adjust `sort` values and confirm the guide page order changes accordingly.
3. Mark one card as `draft` and confirm it disappears from the mini program guide page.

- [ ] **Step 4: Commit**

```bash
git add cloudfunctions/admin/lib/conference/content.js cloudfunctions/admin/index.js cloudfunctions/conference/index.js cloudfunctions/conference/test/conference.test.js miniprogram/utils/conference.js miniprogram/utils/local-conference.js miniprogram/utils/guide-view.js miniprogram/pages/guide/guide.js miniprogram/pages/guide/guide.wxml miniprogram/pages/guide/guide.wxss miniprogram/tests/guide-view.test.cjs miniprogram/tests/guide-page.test.cjs admin-web/index.html admin-web/conference-admin.js
git commit -m "feat: link guide cards between admin and mini program"
```
