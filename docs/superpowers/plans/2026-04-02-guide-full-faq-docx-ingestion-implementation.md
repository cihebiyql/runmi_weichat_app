# Guide Full FAQ Docx Ingestion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the current structured `guide` page body with the full `2026年中大课常见问答FAQ.docx` text and images, rendered in original order with image preview support.

**Architecture:** Keep the current route `/pages/guide/guide` and local-static conference provider, but switch `guide` page consumption from structured `guide-content.js` to a new `guide-faq-content.js` block stream. Preserve the existing `guide-view.js` and structured data modules for compatibility, while the page runtime and local provider move to the new `title + subtitle + previewImages + blocks` shape.

**Tech Stack:** WeChat Mini Program native pages, CommonJS local data modules, PowerShell asset extraction/copy, Node.js built-in test runner (`node --test`), `node --check`

---

## File Map

- Create: `miniprogram/data/conference/guide-faq-content.js`
  - Full FAQ text/image block stream in original Word order.
- Create: `miniprogram/assets/faq/faq-image-1.png`
- Create: `miniprogram/assets/faq/faq-image-2.png`
- Create: `miniprogram/assets/faq/faq-image-3.png`
- Create: `miniprogram/assets/faq/faq-image-4.png`
- Create: `miniprogram/assets/faq/faq-image-5.png`
  - Local image assets extracted from `2026年中大课常见问答FAQ.docx`.
- Modify: `miniprogram/utils/local-conference.js`
  - Return the new FAQ payload from `getGuideData()`.
- Modify: `miniprogram/tests/conference-local.test.cjs`
  - Verify FAQ payload shape, deep-copy behavior, repeated images, and local asset existence.
- Create: `miniprogram/tests/guide-page.test.cjs`
  - Page-level tests for loading FAQ blocks, template bindings, and `wx.previewImage`.
- Modify: `miniprogram/pages/guide/guide.js`
  - Load FAQ content directly and preview images.
- Modify: `miniprogram/pages/guide/guide.wxml`
  - Render text/image blocks in original order.
- Modify: `miniprogram/pages/guide/guide.wxss`
  - Long-form FAQ reading layout and image presentation.

## Task 1: Add FAQ Block Data and Local Provider Wiring

**Files:**
- Create: `miniprogram/data/conference/guide-faq-content.js`
- Create: `miniprogram/assets/faq/faq-image-1.png`
- Create: `miniprogram/assets/faq/faq-image-2.png`
- Create: `miniprogram/assets/faq/faq-image-3.png`
- Create: `miniprogram/assets/faq/faq-image-4.png`
- Create: `miniprogram/assets/faq/faq-image-5.png`
- Modify: `miniprogram/utils/local-conference.js`
- Modify: `miniprogram/tests/conference-local.test.cjs`

- [ ] **Step 1: Write the failing local FAQ provider tests**

Update `miniprogram/tests/conference-local.test.cjs` with these import and label additions near the top of the file:

```js
const fs = require('node:fs');
const path = require('node:path');
```

```js
  guideSubtitle: '以下内容按 FAQ 原文顺序展示',
  guideFirstText: '2026年中大课常见问答FAQ',
  guideLastText: '如有任何其他问题，还请联系专属服务“年中大课·小师妹”：',
  guideImage2: '/assets/faq/faq-image-2.png',
  guideImageCount: 7,
  guidePreviewImageCount: 5,
```

Replace the current guide assertions and add two new tests:

```js
test('getGuideData returns the full FAQ block payload with repeated image positions', async (t) => {
  const { getGuideData } = loadConference(t);
  const guide = await getGuideData();

  assert.equal(guide.title, LABELS.guideTitle);
  assert.equal(guide.subtitle, LABELS.guideSubtitle);
  assert.equal(Array.isArray(guide.blocks), true);
  assert.equal(guide.blocks.length, 65);
  assert.equal(
    guide.blocks.filter((block) => block.type === 'image').length,
    LABELS.guideImageCount
  );
  assert.deepEqual(guide.previewImages, [
    '/assets/faq/faq-image-1.png',
    '/assets/faq/faq-image-2.png',
    '/assets/faq/faq-image-3.png',
    '/assets/faq/faq-image-4.png',
    '/assets/faq/faq-image-5.png'
  ]);
  assert.equal(guide.blocks[0].type, 'text');
  assert.equal(guide.blocks[0].text, LABELS.guideFirstText);
  assert.equal(guide.blocks[12].type, 'image');
  assert.equal(guide.blocks[12].previewSrc, '/assets/faq/faq-image-1.png');
  assert.equal(guide.blocks[18].previewSrc, LABELS.guideImage2);
  assert.equal(guide.blocks[29].previewSrc, LABELS.guideImage2);
  assert.equal(guide.blocks[64].previewSrc, LABELS.guideImage2);
  assert.equal(guide.blocks[63].text, LABELS.guideLastText);
});

test('guide FAQ preview images point to committed local assets', async (t) => {
  const { getGuideData } = loadConference(t);
  const guide = await getGuideData();

  assert.equal(guide.previewImages.length, LABELS.guidePreviewImageCount);

  guide.previewImages.forEach((imagePath) => {
    const absolutePath = path.join(__dirname, '..', imagePath.replace(/^\//, ''));
    assert.equal(fs.existsSync(absolutePath), true);
  });
});
```

Update the current deep-copy test to mutate the new payload shape:

```js
  firstGuide.blocks[0].text = 'changed';
```

```js
  assert.equal(secondGuide.blocks[0].text, LABELS.guideFirstText);
```

- [ ] **Step 2: Run the provider test to verify it fails**

Run:

```bash
node --test miniprogram/tests/conference-local.test.cjs
```

Expected: FAIL because `getGuideData()` still returns `{ title, announcements, sections, serviceLinks }` and the FAQ image assets do not exist.

- [ ] **Step 3: Create the full FAQ data file, copy the images, and wire the local provider**

Create `miniprogram/data/conference/guide-faq-content.js` with the complete payload:

```js
const FAQ_IMAGE_1 = '/assets/faq/faq-image-1.png';
const FAQ_IMAGE_2 = '/assets/faq/faq-image-2.png';
const FAQ_IMAGE_3 = '/assets/faq/faq-image-3.png';
const FAQ_IMAGE_4 = '/assets/faq/faq-image-4.png';
const FAQ_IMAGE_5 = '/assets/faq/faq-image-5.png';

function textBlock(id, text) {
  return {
    blockKey: `text-${id}`,
    type: 'text',
    text
  };
}

function imageBlock(id, src) {
  return {
    blockKey: `image-${id}`,
    type: 'image',
    src,
    previewSrc: src
  };
}

const guideFaqContent = {
  title: '大会指南',
  subtitle: '以下内容按 FAQ 原文顺序展示',
  previewImages: [
    FAQ_IMAGE_1,
    FAQ_IMAGE_2,
    FAQ_IMAGE_3,
    FAQ_IMAGE_4,
    FAQ_IMAGE_5
  ],
  blocks: [
    textBlock('001', '2026年中大课常见问答FAQ'),
    textBlock('002', 'Q：今年年中大课的时间、地点？A：今年进化的力量·刘润年中大课的时间地点如下：'),
    textBlock('003', '入场时间：08:00-09:00'),
    textBlock('004', '课程时间：2026年5月16日 周六 09:00-17:00'),
    textBlock('005', '地点：上海影城·杜比厅（上海市长宁区新华路160号番禺路口）'),
    textBlock('006', '地铁指引：地铁10号线/11号线，交通大学站600米可达（步行约5分钟）'),
    textBlock('007', 'Q：是线上课程还是线下课程？'),
    textBlock('008', 'A：是【2026年5月16日】在【上海影城·杜比厅】线下的闭门课程'),
    textBlock('009', 'Q：年中大课和年度演讲的区别？'),
    textBlock('010', 'A：课程时长方面，年中大课为6小时，年度演讲为4小时。年中大课是闭门课程，不提供课后逐字稿；而年度演讲是线上线下同步直播的方式进行。在内容特点上，两者各具时效性，其中年中大课注重完整的课程体系建设，年度演讲则以主题式演讲为主要形式。'),
    textBlock('011', 'Q：尊享席位票和其他票种的区别？'),
    textBlock('012', 'A：尊享席位票包含5月16日全天课程及课后专属私享会。为确保高质量交流，私享会席位有限，满员即止。注：若报名人数未达最低开班要求，我们将取消私享会环节，并为您退还差价，保留课程门票。具体请扫码添加本文中的“年中大课小师妹”。'),
    imageBlock('013', FAQ_IMAGE_1),
    textBlock('014', 'Q：大课当天如何入场？'),
    textBlock('015', 'A：本次大课，凭购票时生成的购票二维码，经核验后入场。购票二维码就是电子票券，是入场的唯一凭证，仅可使用一次，请务必截图妥善保管，不要轻易转发。请注意：'),
    textBlock('016', '1）如果在直播间或视频号下单，因系统功能未上线，购票二维码需要在这里查看【#小程序://润米商城】，如找不到，请联系客服或任何一位刘润助手小师妹，我们会协助您。从其他渠道下单的（比如公众号文章），购票二维码都已经在订单里自动生成好了，点进订单就能看见~'),
    textBlock('017', '2）早鸟票结束即正式出票，此时无法更换入场来宾，非不可抗力也无法退款（不可抗力特指重大意外事故），请务必妥善安排行程。'),
    textBlock('018', '请关注短信通知，各类通知包括出票，都会通过短信发送（短信关键词：年中大课）。如您需要微信通知，请主动添加本文末的专属服务号“年中大课小师妹”。请了解，为尊重个人隐私，我们不会利用购票信息主动加您微信或拉群。'),
    imageBlock('019', FAQ_IMAGE_2),
    textBlock('020', 'Q：购票后如何查看我的具体座位？'),
    textBlock('021', 'A：我们年中大课为电子票券，无实体票。预售期间，尚无法提供在线选座，也无法提前查看座位，还请谅解。活动开始前两周，正式出票。出票后，就会开放自助查票功能，届时您就可以扫码查询门票和座位了。'),
    imageBlock('022', FAQ_IMAGE_3),
    textBlock('023', 'Q：我司计划采购多张门票用于赠送客户，座位可以安排在一起吗？'),
    textBlock('024', 'A：感谢支持。本次大课无法提前在线选座，待出票时，系统会根据您选择的票种，按下单先后次序和票种自动排座（先到先得原则）。同一订单的多张门票，默认会安排连座，如果分开下单，则无法保证座位相邻。如有特殊情况，请联系任何一位小师妹，我们会尽量协助安排。如您尚未加过小师妹，请扫码添加本文中的“年中大课小师妹”。'),
    textBlock('025', 'Q：购票后是否可以转赠他人？买票时必须填写本人姓名和手机号？比如我帮朋友买票，姓名和电话应如何填写？'),
    textBlock('026', 'A：您好，可以转赠。但请注意：转赠只能一次，且正式出票后无法转赠。请注意：您下单后获得的购票二维码，就是电子票券，是入场唯一凭证，且只能一次使用有效，如您确定转给朋友，请务必提醒他/她妥善保管，避免无法入场。'),
    textBlock('027', 'Q：购票后，会发送通知或微信拉群吗？'),
    textBlock('028', 'A：请了解，为尊重个人隐私，我们不会利用购票信息主动添加微信或拉群。购票后，我们主要通过短信向您发送通知，关键词：刘润年中大课。我们会在活动开始前，发送短信提醒，还请注意查看短信哦！也拜托您利用手机日历等功能，自行设好日程提醒，以免错过。'),
    textBlock('029', '如您需要微信通知，请主动添加专属服务号“刘润年中大课·小师妹”。如有任何问题，欢迎给任何一位小师妹留言，我们都会尽快回复。'),
    imageBlock('030', FAQ_IMAGE_2),
    textBlock('031', 'Q：年中大课上分享的PPT会提供吗？'),
    textBlock('032', 'A：会的。年中大课是私享会，对于参会会员，我们会统一分享PPT的。'),
    textBlock('033', 'Q：退款退票政策如何？'),
    textBlock('034', 'A：2026年5月8日之前为早鸟期，支持七天无理由退款，超过七天无理由，退款需扣除10%手续费。'),
    textBlock('035', '2026年5月8日之后，不可退款。'),
    textBlock('036', '如因不可抗力原因导致本次大课不得不延期或取消，主办方将第一时间通知大家，并全额退票。'),
    textBlock('037', 'Q：请问如何开具发票？'),
    textBlock('038', 'A：发票开具时间：在活动结束后2周内，我们会统一开好电子发票，寄送到您发票信息邮箱。'),
    textBlock('039', '发票申请入口：您的订单界面上可以直接填写发票信息，但微信直播间下单的比较特别，需要先点这浅蓝色字【#小程序：润米商城】，然后点击“我的”——“我的订单”就能看到填写发票的入口（这里也是您查看购票二维码的地方）。如果当时忘了填写，事后也可以扫码补填的。我们统一开具电子版本的增值税发票，支持开具普票或专票，请按需选择。我们会在活动结束后的14天内开具发票（默认普票），并发至您填写的邮箱，请耐心等候。'),
    imageBlock('040', FAQ_IMAGE_4),
    textBlock('041', 'Q：请问票价包含交通食宿吗？'),
    textBlock('042', 'A：票价不含您个人的出行及食宿费用哦。还请及早预订场馆周边的酒店。'),
    textBlock('043', '感谢您的支持和关注！期待活动现场相见~交通住宿参考：'),
    textBlock('044', '机场'),
    textBlock('045', '上海虹桥国际机场：驾车距离14公里，约40分钟'),
    textBlock('046', '上海浦东国际机场：驾车距离56公里，约80分钟'),
    textBlock('047', '火车站'),
    textBlock('048', '上海虹桥火车站：驾车距离14公里，约40分钟'),
    textBlock('049', '上海站：驾车距离7公里，约30分钟'),
    textBlock('050', '上海南站：驾车距离13公里，约40分钟'),
    textBlock('051', '上海西站：驾车距离8公里，约30分钟'),
    imageBlock('052', FAQ_IMAGE_5),
    textBlock('053', '餐饮/停车指引'),
    textBlock('054', '本次活动将不提供餐饮，午餐请同学们自行解决。'),
    textBlock('055', '停车建议：上海影城停车位较少，建议乘坐公共交通前往。'),
    textBlock('056', '酒店介绍（周边酒店信息供参考）'),
    textBlock('057', '上海银星皇冠假日酒店：直线距离100米'),
    textBlock('058', '安和花园酒店：直线距离100米'),
    textBlock('059', '秋果酒店（徐家汇交通大学地铁站店）：直线距离250米'),
    textBlock('060', '宜必思酒店（徐家汇店）：直线距离560米'),
    textBlock('061', '科伦酒店（交通大学店）：直线距离580米'),
    textBlock('062', '曼禾酒店（虹桥路地铁站店）：直线距离860米'),
    textBlock('063', '亚朵X酒店（徐家汇交通大学店）：直线距离880米'),
    textBlock('064', '如有任何其他问题，还请联系专属服务“年中大课·小师妹”：'),
    imageBlock('065', FAQ_IMAGE_2)
  ]
};

module.exports = guideFaqContent;
```

Copy the 5 source images out of the Word file into `miniprogram/assets/faq/`:

```powershell
$repo = 'C:/Users/ciheb/.config/superpowers/worktrees/小程序开发/liurun-midyear-course-upgrade'
$doc = 'C:/Users/ciheb/Desktop/runmi_work/商务/小程序年中大课/2026年中大课常见问答FAQ.docx'
$tmp = Join-Path $env:TEMP 'guide-faq-docx'
$zip = Join-Path $tmp 'faq.zip'
$expanded = Join-Path $tmp 'unzipped'
$target = Join-Path $repo 'miniprogram/assets/faq'

Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Path $tmp, $expanded, $target -Force | Out-Null
Copy-Item -LiteralPath $doc -Destination $zip
Expand-Archive -LiteralPath $zip -DestinationPath $expanded -Force

Copy-Item -LiteralPath (Join-Path $expanded 'word/media/image1.png') -Destination (Join-Path $target 'faq-image-1.png')
Copy-Item -LiteralPath (Join-Path $expanded 'word/media/image2.png') -Destination (Join-Path $target 'faq-image-2.png')
Copy-Item -LiteralPath (Join-Path $expanded 'word/media/image3.png') -Destination (Join-Path $target 'faq-image-3.png')
Copy-Item -LiteralPath (Join-Path $expanded 'word/media/image4.png') -Destination (Join-Path $target 'faq-image-4.png')
Copy-Item -LiteralPath (Join-Path $expanded 'word/media/image5.png') -Destination (Join-Path $target 'faq-image-5.png')
```

Update `miniprogram/utils/local-conference.js` to load the new file and return it directly from `getGuideData()`:

```js
const guideFaqContent = require('../data/conference/guide-faq-content');
```

```js
async function getGuideData() {
  return cloneData(guideFaqContent);
}
```

- [ ] **Step 4: Run the provider test to verify it passes**

Run:

```bash
node --test miniprogram/tests/conference-local.test.cjs
```

Expected: PASS. `getGuideData()` should now expose 65 ordered blocks, 7 image occurrences, and 5 unique preview images.

- [ ] **Step 5: Commit the provider/data change**

```bash
git add miniprogram/data/conference/guide-faq-content.js miniprogram/assets/faq/faq-image-1.png miniprogram/assets/faq/faq-image-2.png miniprogram/assets/faq/faq-image-3.png miniprogram/assets/faq/faq-image-4.png miniprogram/assets/faq/faq-image-5.png miniprogram/utils/local-conference.js miniprogram/tests/conference-local.test.cjs
git commit -m "feat: add full guide faq content"
```

## Task 2: Replace Guide Page Rendering with FAQ Block Flow

**Files:**
- Create: `miniprogram/tests/guide-page.test.cjs`
- Modify: `miniprogram/pages/guide/guide.js`
- Modify: `miniprogram/pages/guide/guide.wxml`
- Modify: `miniprogram/pages/guide/guide.wxss`

- [ ] **Step 1: Write the failing guide page and preview tests**

Create `miniprogram/tests/guide-page.test.cjs`:

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const guideContent = require('../data/conference/guide-faq-content');

const guidePagePath = path.join(__dirname, '../pages/guide/guide.js');
const conferenceModulePath = require.resolve('../utils/conference');

function createPageInstance(stubGuideData = guideContent) {
  let pageOptions;
  let loadError;

  delete require.cache[guidePagePath];
  delete require.cache[conferenceModulePath];
  require.cache[conferenceModulePath] = {
    id: conferenceModulePath,
    filename: conferenceModulePath,
    loaded: true,
    exports: {
      getGuideData: async () => JSON.parse(JSON.stringify(stubGuideData))
    }
  };

  global.Page = (options) => {
    pageOptions = options;
  };

  try {
    require('../pages/guide/guide');
  } catch (error) {
    loadError = error;
  }

  delete global.Page;
  delete require.cache[guidePagePath];
  delete require.cache[conferenceModulePath];

  assert.ifError(loadError);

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

test('guide page loads the full FAQ block flow', async () => {
  const page = createPageInstance();

  await page.onLoad();

  assert.equal(page.data.viewModel.title, '大会指南');
  assert.equal(page.data.viewModel.subtitle, '以下内容按 FAQ 原文顺序展示');
  assert.equal(page.data.viewModel.blocks.length, 65);
  assert.equal(page.data.viewModel.blocks[0].text, '2026年中大课常见问答FAQ');
  assert.equal(page.data.viewModel.blocks[12].type, 'image');
  assert.equal(page.data.viewModel.blocks[12].src, '/assets/faq/faq-image-1.png');
});

test('guide page previews the tapped image with the full preview list', async () => {
  let previewArgs;
  global.wx = {
    previewImage(args) {
      previewArgs = args;
    }
  };

  try {
    const page = createPageInstance();
    await page.onLoad();

    page.onPreviewImage({
      currentTarget: {
        dataset: {
          current: '/assets/faq/faq-image-2.png'
        }
      }
    });

    assert.deepEqual(previewArgs, {
      current: '/assets/faq/faq-image-2.png',
      urls: [
        '/assets/faq/faq-image-1.png',
        '/assets/faq/faq-image-2.png',
        '/assets/faq/faq-image-3.png',
        '/assets/faq/faq-image-4.png',
        '/assets/faq/faq-image-5.png'
      ]
    });
  } finally {
    delete global.wx;
  }
});

test('guide template renders faq blocks and image preview bindings', () => {
  const template = fs.readFileSync(
    path.join(__dirname, '../pages/guide/guide.wxml'),
    'utf8'
  );

  assert.ok(template.includes('{{viewModel.title}}'));
  assert.ok(template.includes('{{viewModel.subtitle}}'));
  assert.ok(template.includes('wx:for="{{viewModel.blocks}}"'));
  assert.ok(template.includes('wx:key="blockKey"'));
  assert.ok(template.includes('item.type === \'text\''));
  assert.ok(template.includes('item.type === \'image\''));
  assert.ok(template.includes('bindtap="onPreviewImage"'));
  assert.ok(template.includes('data-current="{{item.previewSrc}}"'));
  assert.ok(template.includes('mode="widthFix"'));
});
```

- [ ] **Step 2: Run the new guide page test to verify it fails**

Run:

```bash
node --test miniprogram/tests/guide-page.test.cjs
```

Expected: FAIL because `guide.js` still builds `sections/announcements/serviceLinks`, the template still expects structured guide sections, and there is no `onPreviewImage`.

- [ ] **Step 3: Implement FAQ loading, block rendering, and image preview**

Update `miniprogram/pages/guide/guide.js`:

```js
const {
  getGuideData
} = require('../../utils/conference');

Page({
  data: {
    loading: true,
    errorMessage: '',
    viewModel: {
      title: '大会指南',
      subtitle: '',
      blocks: [],
      previewImages: []
    }
  },

  async onLoad() {
    try {
      const data = await getGuideData();
      this.setData({
        loading: false,
        errorMessage: '',
        viewModel: data
      });
    } catch (error) {
      this.setData({
        loading: false,
        errorMessage: (error && error.message) || '大会指南加载失败'
      });
    }
  },

  onPreviewImage(event) {
    const current = event && event.currentTarget && event.currentTarget.dataset
      ? event.currentTarget.dataset.current
      : '';
    const urls = this.data && this.data.viewModel && Array.isArray(this.data.viewModel.previewImages)
      ? this.data.viewModel.previewImages.slice()
      : [];

    if (!current || !urls.length) {
      return;
    }

    if (typeof wx !== 'undefined' && wx && typeof wx.previewImage === 'function') {
      wx.previewImage({
        current,
        urls
      });
    }
  }
});
```

Replace `miniprogram/pages/guide/guide.wxml`:

```xml
<view class="guide-page">
  <view class="hero-card">
    <text class="guide-title">{{viewModel.title}}</text>
    <text wx:if="{{viewModel.subtitle}}" class="guide-subtitle">{{viewModel.subtitle}}</text>
  </view>

  <text wx:if="{{errorMessage}}" class="error-text">{{errorMessage}}</text>

  <view class="faq-card">
    <view
      wx:for="{{viewModel.blocks}}"
      wx:key="blockKey"
      class="faq-block"
    >
      <text
        wx:if="{{item.type === 'text'}}"
        class="faq-text"
      >
        {{item.text}}
      </text>
      <image
        wx:elif="{{item.type === 'image'}}"
        class="faq-image"
        mode="widthFix"
        src="{{item.src}}"
        data-current="{{item.previewSrc}}"
        bindtap="onPreviewImage"
      />
    </view>
  </view>
</view>
```

Replace `miniprogram/pages/guide/guide.wxss`:

```css
.guide-page {
  min-height: 100vh;
  padding: 28rpx;
  box-sizing: border-box;
  background: #f5f6f7;
}

.hero-card,
.faq-card {
  background: #ffffff;
  border-radius: 20rpx;
  padding: 28rpx;
  box-shadow: 0 6rpx 24rpx rgba(0, 0, 0, 0.06);
}

.faq-card {
  margin-top: 24rpx;
}

.guide-title {
  display: block;
  font-size: 38rpx;
  font-weight: 600;
  color: #111111;
}

.guide-subtitle {
  display: block;
  margin-top: 12rpx;
  font-size: 24rpx;
  line-height: 1.7;
  color: #666666;
}

.faq-block + .faq-block {
  margin-top: 20rpx;
}

.faq-text {
  display: block;
  font-size: 26rpx;
  line-height: 1.8;
  color: #333333;
  white-space: pre-wrap;
}

.faq-image {
  display: block;
  width: 100%;
  border-radius: 16rpx;
  background: #f0f0f0;
}

.error-text {
  display: block;
  margin-top: 20rpx;
  font-size: 24rpx;
  color: #d9534f;
}
```

- [ ] **Step 4: Run the guide page test to verify it passes**

Run:

```bash
node --test miniprogram/tests/guide-page.test.cjs
```

Expected: PASS. The page should now load ordered FAQ blocks and call `wx.previewImage` with the 5 unique images.

- [ ] **Step 5: Commit the guide page rendering change**

```bash
git add miniprogram/pages/guide/guide.js miniprogram/pages/guide/guide.wxml miniprogram/pages/guide/guide.wxss miniprogram/tests/guide-page.test.cjs
git commit -m "feat: render full guide faq page"
```

## Task 3: Run Final Regression and Syntax Verification

**Files:**
- Verify: `miniprogram/data/conference/guide-faq-content.js`
- Verify: `miniprogram/assets/faq/faq-image-1.png`
- Verify: `miniprogram/assets/faq/faq-image-2.png`
- Verify: `miniprogram/assets/faq/faq-image-3.png`
- Verify: `miniprogram/assets/faq/faq-image-4.png`
- Verify: `miniprogram/assets/faq/faq-image-5.png`
- Verify: `miniprogram/utils/local-conference.js`
- Verify: `miniprogram/pages/guide/guide.js`
- Verify: `miniprogram/pages/guide/guide.wxml`
- Verify: `miniprogram/pages/guide/guide.wxss`
- Verify: `miniprogram/tests/conference-local.test.cjs`
- Verify: `miniprogram/tests/guide-page.test.cjs`
- Verify: `miniprogram/tests/midyear-hub-page.test.cjs`
- Verify: `miniprogram/tests/welfare-content.test.cjs`
- Verify: `miniprogram/tests/welfare-view.test.cjs`
- Verify: `miniprogram/tests/welfare-page.test.cjs`
- Verify: `miniprogram/tests/admission-view.test.cjs`

- [ ] **Step 1: Run the focused regression suite**

Run:

```bash
node --test miniprogram/tests/conference-local.test.cjs miniprogram/tests/guide-page.test.cjs miniprogram/tests/midyear-hub-page.test.cjs miniprogram/tests/welfare-content.test.cjs miniprogram/tests/welfare-view.test.cjs miniprogram/tests/welfare-page.test.cjs miniprogram/tests/admission-view.test.cjs
```

Expected: PASS with `fail 0`.

- [ ] **Step 2: Run syntax checks on the touched runtime files**

Run:

```bash
node --check miniprogram/data/conference/guide-faq-content.js
node --check miniprogram/utils/local-conference.js
node --check miniprogram/pages/guide/guide.js
node --check miniprogram/utils/conference.js
```

Expected: no output and exit code `0` from all four commands.

- [ ] **Step 3: Smoke-test in WeChat DevTools against the worktree**

Verify manually:

1. Open `C:\Users\ciheb\.config\superpowers\worktrees\小程序开发\liurun-midyear-course-upgrade` in WeChat DevTools.
2. Confirm the homepage is still `pages/timeline/timeline`.
3. Open `刘润年中大课` -> `大会指南`.
4. Confirm:
   - The page shows `大会指南` and `以下内容按 FAQ 原文顺序展示`.
   - The Word text appears in original paragraph order from `2026年中大课常见问答FAQ` through `如有任何其他问题，还请联系专属服务“年中大课·小师妹”：`.
   - There are 7 image occurrences in the content flow.
   - The same “小师妹” image appears repeatedly where the Word repeats it.
   - Clicking any image opens WeChat image preview.
5. Re-open `福利领取` and `我的入场` once to confirm those pages still behave as before.

Expected: `guide` is now a full FAQ long page, while homepage, welfare, and local admission flow remain unchanged.

