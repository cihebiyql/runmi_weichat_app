# Midyear Content Completion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Complete the PRD-facing content layer for `midyear-hub`, `guide`, and `welfare` without changing the timeline homepage or adding any real service integrations.

**Architecture:** Keep the existing static-provider architecture and page routes intact. Restrict this round to content modules, copy fields, and regression tests so the pages become reviewable and demoable while preserving the current local-static behavior. Use structured `guide` items, copy-only `midyear-hub` updates, and explanation-first `welfare` cards with explicit `待补充` placeholders.

**Tech Stack:** WeChat Mini Program native pages, CommonJS data modules, Node.js built-in test runner (`node --test`), `node --check`, local static content under `miniprogram/data/conference/`

---

## File Map

- Modify: `miniprogram/pages/midyear-hub/midyear-hub.js`
  - Refresh the hub subtitle and entry descriptions only.
- Modify: `miniprogram/tests/midyear-hub-page.test.cjs`
  - Lock the updated hub copy while keeping route assertions unchanged.
- Modify: `miniprogram/data/conference/guide-content.js`
  - Replace summary-only sections with structured FAQ-derived groups and explicit placeholder notices.
- Modify: `miniprogram/tests/guide-view.test.cjs`
  - Lock grouped `guide` content, structured items, key FAQ facts, and `待补充` service hints.
- Modify: `miniprogram/data/conference/welfare-content.js`
  - Expand the four welfare cards with fuller descriptions and placeholder guidance.
- Modify: `miniprogram/tests/welfare-content.test.cjs`
  - Lock welfare copy, CTA semantics, and placeholder coverage.
- Verify: `miniprogram/tests/welfare-view.test.cjs`
  - Keep the existing action-state behavior intact while content changes underneath.

### Task 1: Refresh `midyear-hub` Copy

**Files:**
- Modify: `miniprogram/pages/midyear-hub/midyear-hub.js`
- Modify: `miniprogram/tests/midyear-hub-page.test.cjs`

- [ ] **Step 1: Write the failing hub-copy test**

```js
test('midyear hub exposes the expected entry data', () => {
  const page = createPageInstance();

  assert.equal(page.data.title, '刘润年中大课');
  assert.equal(page.data.subtitle, '先确认票务与入场信息，再查看大会指南和福利说明');
  assertEntryShape(page.data.primaryEntry);
  assert.equal(page.data.primaryEntry.description, '先查票务、座位与入场信息');
  assert.equal(page.data.primaryEntry.ctaText, '立即查看');
  assert.deepEqual(
    page.data.secondaryEntries.map((item) => ({
      title: item.title,
      description: item.description,
      ctaText: item.ctaText,
      url: item.url
    })),
    [
      {
        title: '大会指南',
        description: '查看时间地点、入场规则、交通住宿与发票退款',
        ctaText: '查看指南',
        url: '/pages/guide/guide'
      },
      {
        title: '福利领取',
        description: '查看会后资料、服务支持、试学入口与后续承接',
        ctaText: '查看福利',
        url: '/pages/welfare/welfare'
      }
    ]
  );
});
```

- [ ] **Step 2: Run the hub-page test to verify it fails**

Run: `node --test miniprogram/tests/midyear-hub-page.test.cjs`

Expected: FAIL because `midyear-hub.js` still uses the old subtitle and entry descriptions.

- [ ] **Step 3: Update the hub page data with the approved copy**

`miniprogram/pages/midyear-hub/midyear-hub.js`

```js
const OPEN_PAGE_FAIL_MESSAGE = '页面打开失败，请稍后重试';

Page({
  data: {
    title: '刘润年中大课',
    subtitle: '先确认票务与入场信息，再查看大会指南和福利说明',
    primaryEntry: {
      key: 'admission',
      title: '我的入场',
      description: '先查票务、座位与入场信息',
      ctaText: '立即查看',
      url: '/pages/admission/admission'
    },
    secondaryEntries: [
      {
        key: 'guide',
        title: '大会指南',
        description: '查看时间地点、入场规则、交通住宿与发票退款',
        ctaText: '查看指南',
        url: '/pages/guide/guide'
      },
      {
        key: 'welfare',
        title: '福利领取',
        description: '查看会后资料、服务支持、试学入口与后续承接',
        ctaText: '查看福利',
        url: '/pages/welfare/welfare'
      }
    ]
  },

  onTapPrimaryEntry() {
    this.navigateToPage(this.data.primaryEntry.url);
  },

  onTapSecondaryEntry(event) {
    const url = event && event.currentTarget && event.currentTarget.dataset
      ? event.currentTarget.dataset.url
      : undefined;

    this.navigateToPage(url);
  },

  showOpenPageFailure() {
    if (typeof wx !== 'undefined' && wx && typeof wx.showToast === 'function') {
      wx.showToast({
        title: OPEN_PAGE_FAIL_MESSAGE,
        icon: 'none'
      });
    }
  },

  navigateToPage(url) {
    const normalizedUrl = typeof url === 'string' ? url.trim() : '';

    if (!normalizedUrl) {
      this.showOpenPageFailure();
      return;
    }

    wx.navigateTo({
      url: normalizedUrl,
      fail: () => {
        this.showOpenPageFailure();
      }
    });
  }
});
```

- [ ] **Step 4: Run the hub regression tests**

Run: `node --test miniprogram/tests/midyear-hub-page.test.cjs miniprogram/tests/midyear-hub-view.test.cjs`

Expected: PASS. The page test should validate the new copy and the view test should remain green because no template or style selectors changed.

- [ ] **Step 5: Commit the hub-copy change**

```bash
git add miniprogram/pages/midyear-hub/midyear-hub.js miniprogram/tests/midyear-hub-page.test.cjs
git commit -m "feat: refine midyear hub guide copy"
```

### Task 2: Upgrade `guide` to Structured FAQ Content

**Files:**
- Modify: `miniprogram/data/conference/guide-content.js`
- Modify: `miniprogram/tests/guide-view.test.cjs`

- [ ] **Step 1: Write the failing guide-content regression test**

```js
test('actual guide content yields required grouped detail sections with structured items and placeholders', () => {
  const model = buildGuideViewModel(guideContent);

  assert.deepEqual(
    model.sections.map((section) => section.title),
    [
      LABELS.conferenceInfo,
      LABELS.admissionInstructions,
      LABELS.transportAccommodation,
      LABELS.invoiceRefund
    ]
  );
  assert.equal(model.announcements.length, 4);
  assert.ok(model.sections.every((section) => section.summary));
  assert.ok(model.sections.every((section) => section.hasStructuredItems === true));
  assert.ok(model.sections[0].items.some((item) => item.content.includes('上海影城·杜比厅')));
  assert.ok(model.sections[1].items.some((item) => item.content.includes('润米商城')));
  assert.ok(model.sections[1].items.some((item) => item.content.includes('活动开始前两周')));
  assert.ok(model.sections[2].items.some((item) => item.content.includes('停车位较少')));
  assert.ok(model.sections[2].items.some((item) => item.content.includes('午餐请同学们自行解决')));
  assert.ok(model.sections[3].items.some((item) => item.content.includes('2026年5月8日')));
  assert.ok(model.sections[3].items.some((item) => item.content.includes('活动结束后的14天内')));
  assert.ok(model.serviceLinks.some((link) => link.content.includes('待补充')));
});
```

- [ ] **Step 2: Run the guide-view test to verify it fails**

Run: `node --test miniprogram/tests/guide-view.test.cjs`

Expected: FAIL because the current `guide-content.js` still exposes summary-only sections without structured `items`.

- [ ] **Step 3: Replace the guide content with grouped FAQ-derived data**

`miniprogram/data/conference/guide-content.js`

```js
const guideContent = {
  title: '大会指南',
  announcements: [
    {
      announcementKey: 'event-date-location',
      title: '2026年5月16日，上海影城·杜比厅',
      content: '活动地址为上海市长宁区新华路160号番禺路口，请提前确认行程安排。',
      sort: 10,
      status: 'published'
    },
    {
      announcementKey: 'schedule-window',
      title: '入场时间 08:00-09:00，课程时间 09:00-17:00',
      content: '建议至少提前30分钟到场，预留签到与核验时间。',
      sort: 20,
      status: 'published'
    },
    {
      announcementKey: 'ticket-qr',
      title: '购票二维码是唯一入场凭证',
      content: '电子票券仅可使用一次，请妥善保管，不要转发截图。',
      sort: 30,
      status: 'published'
    },
    {
      announcementKey: 'notice-channel',
      title: '通知以短信和订单页为主，不会主动加微信或拉群',
      content: '如需微信通知，请主动联系年中大课小师妹；相关入口信息当前仍待补充。',
      sort: 40,
      status: 'published'
    }
  ],
  sections: [
    {
      sectionKey: 'conference-info',
      title: '大会信息',
      content: '先确认课程形式、票种差异与年中大课的基本安排。',
      sort: 10,
      status: 'published',
      items: [
        {
          itemKey: 'event-format',
          title: '课程形式',
          content: '本次为2026年5月16日在上海影城·杜比厅举行的线下闭门课程。',
          sort: 10,
          status: 'published'
        },
        {
          itemKey: 'course-difference',
          title: '与年度演讲的区别',
          content: '年中大课时长6小时，年度演讲时长4小时；年中大课不提供课后逐字稿，年度演讲为线上线下同步直播。',
          sort: 20,
          status: 'published'
        },
        {
          itemKey: 'ticket-types',
          title: '票种差异',
          content: '不同票种对应不同座区与权益，最终以购票页与出票结果为准。',
          sort: 30,
          status: 'published'
        },
        {
          itemKey: 'vip-session',
          title: '尊享席位说明',
          content: '尊享席位票包含全天课程及课后专属私享会；私享会席位有限，如未达最低开班要求将取消该环节并退还差价。',
          sort: 40,
          status: 'published'
        }
      ]
    },
    {
      sectionKey: 'admission-instructions',
      title: '入场说明',
      content: '这一组集中说明电子票券、查票路径、座位查询与转赠规则。',
      sort: 20,
      status: 'published',
      items: [
        {
          itemKey: 'ticket-proof',
          title: '入场凭证',
          content: '购票二维码就是电子票券，也是唯一入场凭证，现场凭二维码核验入场。',
          sort: 10,
          status: 'published'
        },
        {
          itemKey: 'order-channel',
          title: '不同渠道的查票路径',
          content: '直播间或视频号下单请到润米商城查看二维码；其他渠道下单可直接在订单里查看。',
          sort: 20,
          status: 'published'
        },
        {
          itemKey: 'seat-release',
          title: '出票与查座时间',
          content: '预售期间暂不支持在线选座；活动开始前两周正式出票，并开放自助查票和座位查询。',
          sort: 30,
          status: 'published'
        },
        {
          itemKey: 'adjacent-seat',
          title: '连座规则',
          content: '同一订单的多张门票默认安排连座，分开下单则无法保证座位相邻。',
          sort: 40,
          status: 'published'
        },
        {
          itemKey: 'transfer-rule',
          title: '转赠规则',
          content: '门票可转赠一次，但正式出票后无法再次转赠；早鸟票结束即正式出票，非不可抗力也无法退款。',
          sort: 50,
          status: 'published'
        }
      ]
    },
    {
      sectionKey: 'transport-accommodation',
      title: '交通住宿',
      content: '这一组只保留到场路线、午餐与停车建议，以及周边酒店参考。',
      sort: 30,
      status: 'published',
      items: [
        {
          itemKey: 'metro-route',
          title: '地铁路线',
          content: '地铁10号线/11号线交通大学站约600米可达，步行约5分钟。',
          sort: 10,
          status: 'published'
        },
        {
          itemKey: 'airport-station',
          title: '机场与火车站参考',
          content: '虹桥机场约14公里40分钟，浦东机场约56公里80分钟；上海站约7公里30分钟，虹桥火车站约14公里40分钟。',
          sort: 20,
          status: 'published'
        },
        {
          itemKey: 'lunch-arrangement',
          title: '午餐安排',
          content: '本次活动不提供餐饮，午餐请同学们自行解决。',
          sort: 30,
          status: 'published'
        },
        {
          itemKey: 'parking-tip',
          title: '停车建议',
          content: '上海影城停车位较少，建议优先乘坐公共交通前往。',
          sort: 40,
          status: 'published'
        },
        {
          itemKey: 'hotel-reference',
          title: '周边酒店参考',
          content: '可参考上海银星皇冠假日酒店、安和花园酒店、秋果酒店、宜必思酒店、科伦酒店、曼禾酒店与亚朵X酒店。',
          sort: 50,
          status: 'published'
        }
      ]
    },
    {
      sectionKey: 'invoice-refund',
      title: '发票与退款',
      content: '这一组集中说明退款时间线、不可抗力规则与发票开具路径。',
      sort: 40,
      status: 'published',
      items: [
        {
          itemKey: 'refund-before-0508',
          title: '早鸟期退款规则',
          content: '2026年5月8日之前为早鸟期，支持七天无理由退款；超过七天无理由退款需扣除10%手续费。',
          sort: 10,
          status: 'published'
        },
        {
          itemKey: 'refund-after-0508',
          title: '5月8日之后的退款规则',
          content: '2026年5月8日之后不可退款。',
          sort: 20,
          status: 'published'
        },
        {
          itemKey: 'force-majeure',
          title: '不可抗力说明',
          content: '如因不可抗力导致活动延期或取消，主办方将第一时间通知并全额退票。',
          sort: 30,
          status: 'published'
        },
        {
          itemKey: 'invoice-window',
          title: '发票开具时间',
          content: '统一开具电子增值税发票，支持普票或专票，并在活动结束后的14天内发送到填写的邮箱。',
          sort: 40,
          status: 'published'
        },
        {
          itemKey: 'invoice-entry',
          title: '发票填写入口',
          content: '常规订单可直接在订单页填写；直播间下单请进入润米商城 -> 我的 -> 我的订单。如遗漏填写，后续仍可补填。',
          sort: 50,
          status: 'published'
        }
      ]
    }
  ],
  serviceLinks: [
    {
      linkKey: 'order-page',
      title: '订单页处理事项',
      content: '常规订单可在订单页查看二维码、补填发票信息与核对购票信息。',
      sort: 10,
      status: 'published'
    },
    {
      linkKey: 'runmi-mall',
      title: '润米商城路径',
      content: '直播间或视频号下单请进入润米商城查看二维码与订单信息。',
      sort: 20,
      status: 'published'
    },
    {
      linkKey: 'wechat-service-placeholder',
      title: '小师妹服务入口',
      content: '如需微信通知或特殊协助，可联系年中大课小师妹；专属服务号与二维码待补充。',
      sort: 30,
      status: 'published'
    }
  ]
};

module.exports = guideContent;
```

- [ ] **Step 4: Run the guide regression test**

Run: `node --test miniprogram/tests/guide-view.test.cjs`

Expected: PASS. The test should validate structured `items`, four announcements, and at least one `待补充` service notice.

- [ ] **Step 5: Commit the guide-content change**

```bash
git add miniprogram/data/conference/guide-content.js miniprogram/tests/guide-view.test.cjs
git commit -m "feat: expand midyear guide content"
```

### Task 3: Expand the Four Welfare Cards

**Files:**
- Modify: `miniprogram/data/conference/welfare-content.js`
- Modify: `miniprogram/tests/welfare-content.test.cjs`
- Verify: `miniprogram/tests/welfare-view.test.cjs`

- [ ] **Step 1: Write the failing welfare-content regression test**

```js
test('welfare content exposes actionText, pendingText, and placeholder guidance', () => {
  assert.equal(welfareContent.title, '进化岛福利');
  assert.equal(welfareContent.items.length, 4);
  assert.deepEqual(
    welfareContent.items.map((item) => ({
      title: item.title,
      actionText: item.actionText,
      pendingText: item.pendingText
    })),
    [
      {
        title: '会后资料',
        actionText: '即将开放',
        pendingText: '即将开放'
      },
      {
        title: '企微服务',
        actionText: '联系小师妹',
        pendingText: '联系小师妹'
      },
      {
        title: '试学入口',
        actionText: '查看说明',
        pendingText: '查看说明'
      },
      {
        title: '后续承接',
        actionText: '联系小师妹',
        pendingText: '联系小师妹'
      }
    ]
  );
  assert.ok(welfareContent.items[0].description.includes('资料领取入口待补充'));
  assert.ok(welfareContent.items[1].description.includes('服务号二维码待补充'));
  assert.ok(welfareContent.items[2].description.includes('试学入口待补充'));
  assert.ok(welfareContent.items[3].description.includes('承接方式待补充'));
});
```

- [ ] **Step 2: Run the welfare-content test to verify it fails**

Run: `node --test miniprogram/tests/welfare-content.test.cjs`

Expected: FAIL because the current descriptions do not yet contain the required placeholder guidance.

- [ ] **Step 3: Expand the welfare content without changing CTA semantics**

`miniprogram/data/conference/welfare-content.js`

```js
const welfareContent = {
  title: '进化岛福利',
  items: [
    {
      welfareKey: 'post-materials',
      title: '会后资料',
      description: '会后将统一分享 PPT 与整理资料，开放时间以活动结束后统一通知为准。资料领取入口待补充。',
      actionText: '即将开放',
      pendingText: '即将开放',
      isOpen: false,
      sort: 10,
      status: 'published'
    },
    {
      welfareKey: 'wechat-service',
      title: '企微服务',
      description: '票务、签到与现场协助问题可联系年中大课小师妹，当前仅展示说明信息。服务号二维码待补充。',
      actionText: '联系小师妹',
      pendingText: '联系小师妹',
      isOpen: true,
      sort: 20,
      status: 'published'
    },
    {
      welfareKey: 'trial-entry',
      title: '试学入口',
      description: '这里用于展示进化岛试学说明与体验方式，当前暂不接真实试学页面。试学入口待补充。',
      actionText: '查看说明',
      pendingText: '查看说明',
      isOpen: true,
      sort: 30,
      status: 'published'
    },
    {
      welfareKey: 'follow-up',
      title: '后续承接',
      description: '会后持续学习、咨询与后续承接说明将统一整理，当前仅保留说明入口。承接方式待补充。',
      actionText: '联系小师妹',
      pendingText: '联系小师妹',
      isOpen: true,
      sort: 40,
      status: 'published'
    }
  ]
};

module.exports = welfareContent;
```

- [ ] **Step 4: Run the welfare regressions**

Run: `node --test miniprogram/tests/welfare-content.test.cjs miniprogram/tests/welfare-view.test.cjs miniprogram/tests/welfare-page.test.cjs`

Expected: PASS. The content test should validate the richer descriptions and the existing `welfare-view` / page tests should confirm CTA semantics remain unchanged.

- [ ] **Step 5: Commit the welfare-content change**

```bash
git add miniprogram/data/conference/welfare-content.js miniprogram/tests/welfare-content.test.cjs
git commit -m "feat: complete midyear welfare content"
```

### Task 4: Run the Full Content-Completion Regression Gate

**Files:**
- Verify: `miniprogram/pages/midyear-hub/midyear-hub.js`
- Verify: `miniprogram/data/conference/guide-content.js`
- Verify: `miniprogram/data/conference/welfare-content.js`
- Verify: `miniprogram/tests/midyear-hub-page.test.cjs`
- Verify: `miniprogram/tests/midyear-hub-view.test.cjs`
- Verify: `miniprogram/tests/guide-view.test.cjs`
- Verify: `miniprogram/tests/welfare-content.test.cjs`
- Verify: `miniprogram/tests/welfare-view.test.cjs`
- Verify: `miniprogram/tests/welfare-page.test.cjs`
- Verify: `miniprogram/tests/admission-view.test.cjs`
- Verify: `miniprogram/tests/conference-local.test.cjs`

- [ ] **Step 1: Run the focused regression suite**

Run:

```bash
node --test miniprogram/tests/midyear-hub-page.test.cjs miniprogram/tests/midyear-hub-view.test.cjs miniprogram/tests/guide-view.test.cjs miniprogram/tests/welfare-content.test.cjs miniprogram/tests/welfare-view.test.cjs miniprogram/tests/welfare-page.test.cjs miniprogram/tests/admission-view.test.cjs miniprogram/tests/conference-local.test.cjs
```

Expected: PASS with `fail 0`. This confirms the content completion did not break local admission fallback or welfare preview behavior.

- [ ] **Step 2: Run syntax checks on the touched runtime files**

Run:

```bash
node --check miniprogram/pages/midyear-hub/midyear-hub.js
node --check miniprogram/data/conference/guide-content.js
node --check miniprogram/data/conference/welfare-content.js
node --check miniprogram/utils/guide-view.js
```

Expected: No syntax errors from any command.

- [ ] **Step 3: Smoke-test in WeChat DevTools against the worktree**

Verify manually:

1. Open `C:\Users\ciheb\.config\superpowers\worktrees\小程序开发\liurun-midyear-course-upgrade` in WeChat DevTools.
2. Confirm the homepage is still the timeline / 朋友圈 page.
3. Open `刘润年中大课` and verify:
   - `midyear-hub` subtitle and three entry descriptions match the approved copy.
   - `大会指南` now shows four announcements, four structured sections, and at least one `待补充` service notice.
   - `福利领取` shows all four cards with richer descriptions and explicit `待补充` guidance where required.
4. Re-open `我的入场` once to confirm the previous local-static behavior remains intact.

Expected: The content looks complete enough for review, but no page introduces a fake live link or a real claim flow.

- [ ] **Step 4: Commit the integrated content-completion batch**

```bash
git add miniprogram/pages/midyear-hub/midyear-hub.js miniprogram/data/conference/guide-content.js miniprogram/data/conference/welfare-content.js miniprogram/tests/midyear-hub-page.test.cjs miniprogram/tests/guide-view.test.cjs miniprogram/tests/welfare-content.test.cjs
git commit -m "feat: complete midyear static content"
```
