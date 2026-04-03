const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const conferencePath = require.resolve('../utils/conference');
const guidePagePath = require.resolve('../pages/guide/guide');

function buildGuideFixture() {
  return {
    title: '大会指南',
    subtitle: '按卡片顺序展示',
    mapCard: {
      cardKey: 'venue-map',
      cardType: 'map',
      title: '上海影城·杜比剧场',
      summary: '上海市长宁区新华路160号（番禺路路口）',
      content: '地铁10号线/11号线，交通大学站600米可达',
      venueName: '上海影城·杜比剧场',
      address: '上海市长宁区新华路160号（番禺路路口）',
      latitude: 31.227646,
      longitude: 121.453743,
      scale: 16,
      markerTitle: '上海影城·杜比剧场',
      openLocationName: '上海影城·杜比剧场',
      openLocationAddress: '上海市长宁区新华路160号（番禺路路口）',
      markers: [
        {
          id: 1,
          latitude: 31.227646,
          longitude: 121.453743,
          title: '上海影城·杜比剧场'
        }
      ],
      nearby: {
        hintText: '周边停车、酒店与地铁信息已整理',
        sections: [
          {
            key: 'hotel',
            title: '附近酒店',
            items: [{ name: '上生新所酒店', distanceText: '步行 5 分钟' }]
          },
          {
            key: 'parking',
            title: '附近停车',
            items: [{ name: '上海影城停车场', distanceText: '步行 2 分钟' }]
          }
        ]
      }
    },
    noticeCards: [
      {
        cardKey: 'notice-1',
        cardType: 'notice',
        title: '今日须知',
        summary: '请于开场前 30 分钟到场',
        content: '现场请出示购票二维码核验入场。',
        badgeText: '今日须知'
      }
    ],
    faqCards: [
      {
        cardKey: 'faq-1',
        cardType: 'faq',
        title: 'Q：今年年中大课的时间、地点？',
        summary: '先看时间和地点',
        content: 'A：今年进化的力量·刘润年中大课的时间地点如下。',
        badgeText: 'FAQ',
        expanded: false
      },
      {
        cardKey: 'faq-2',
        cardType: 'faq',
        title: 'Q：是线上课程还是线下课程？',
        summary: '闭门线下课程',
        content: 'A：是线下的闭门课程。',
        badgeText: 'FAQ',
        expanded: true
      }
    ],
    serviceCards: [
      {
        cardKey: 'service-1',
        cardType: 'service_qr',
        title: '年中大课小师妹',
        contactRole: '服务号',
        contactName: '年中大课小师妹',
        summary: '扫码添加后咨询',
        content: '如需帮助，请添加专属服务号。',
        imageUrl: '/assets/faq/faq-image-2.png',
        actionLabel: '复制微信号'
      }
    ],
    previewImages: ['/assets/faq/faq-image-2.png']
  };
}

function createPageInstance(overrides = {}) {
  let pageOptions;

  delete require.cache[conferencePath];
  delete require.cache[guidePagePath];

  require.cache[conferencePath] = {
    id: conferencePath,
    filename: conferencePath,
    loaded: true,
    exports: {
      getGuideData: overrides.getGuideData || (async () => buildGuideFixture())
    }
  };

  global.Page = (options) => {
    pageOptions = options;
  };

  require('../pages/guide/guide');

  delete global.Page;
  delete require.cache[conferencePath];
  delete require.cache[guidePagePath];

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

test('guide page loads card sections and keeps FAQ expansion by cardKey', async () => {
  const page = createPageInstance();

  await page.onLoad();

  assert.equal(page.data.loading, false);
  assert.equal(page.data.errorMessage, '');
  assert.equal(page.data.viewModel.title, '大会指南');
  assert.equal(page.data.viewModel.subtitle, '按卡片顺序展示');
  assert.equal(page.data.viewModel.mapCard.title, '上海影城·杜比剧场');
  assert.equal(page.data.viewModel.noticeCards.length, 1);
  assert.equal(page.data.viewModel.faqCards.length, 2);
  assert.equal(page.data.viewModel.serviceCards.length, 1);
  assert.deepEqual(page.data.faqExpandedMap, {
    'faq-1': false,
    'faq-2': true
  });
  assert.equal(page.data.viewModel.faqCards[0].expanded, false);
  assert.equal(page.data.viewModel.faqCards[1].expanded, true);
});

test('guide page toggles FAQ cards by cardKey', async () => {
  const page = createPageInstance();

  await page.onLoad();
  page.onToggleFaq({
    currentTarget: {
      dataset: {
        cardKey: 'faq-1'
      }
    }
  });

  assert.equal(page.data.faqExpandedMap['faq-1'], true);
  assert.equal(page.data.viewModel.faqCards[0].expanded, true);

  page.onToggleFaq({
    currentTarget: {
      dataset: {
        cardKey: 'faq-1'
      }
    }
  });

  assert.equal(page.data.faqExpandedMap['faq-1'], false);
  assert.equal(page.data.viewModel.faqCards[0].expanded, false);
});

test('guide page opens the venue map and copies the venue address', async (t) => {
  let openLocationArgs;
  let clipboardArgs;

  global.wx = {
    openLocation(args) {
      openLocationArgs = args;
    },
    setClipboardData(args) {
      clipboardArgs = args;
    }
  };
  t.after(() => {
    delete global.wx;
  });

  const page = createPageInstance();
  await page.onLoad();

  page.onOpenVenueMap();
  page.onCopyVenueAddress();

  assert.equal(openLocationArgs.latitude, 31.227646);
  assert.equal(openLocationArgs.longitude, 121.453743);
  assert.equal(openLocationArgs.name, '上海影城·杜比剧场');
  assert.equal(openLocationArgs.address, '上海市长宁区新华路160号（番禺路路口）');
  assert.equal(clipboardArgs.data, '上海市长宁区新华路160号（番禺路路口）');
});

test('guide page previews faq and service images from the merged preview list', async (t) => {
  let previewArgs;

  global.wx = {
    previewImage(args) {
      previewArgs = args;
    }
  };
  t.after(() => {
    delete global.wx;
  });

  const page = createPageInstance();
  await page.onLoad();

  page.onPreviewImage({
    currentTarget: {
      dataset: {
        current: '/assets/faq/faq-image-2.png'
      }
    }
  });

  assert.equal(previewArgs.current, '/assets/faq/faq-image-2.png');
  assert.deepEqual(previewArgs.urls, ['/assets/faq/faq-image-2.png']);
});

test('guide page ignores preview taps when the target image is not in the preview list', async (t) => {
  let previewCalls = 0;

  global.wx = {
    previewImage() {
      previewCalls += 1;
    }
  };
  t.after(() => {
    delete global.wx;
  });

  const page = createPageInstance();
  await page.onLoad();

  page.onPreviewImage({
    currentTarget: {
      dataset: {
        current: '/assets/faq/not-in-preview-list.png'
      }
    }
  });

  assert.equal(previewCalls, 0);
});

test('guide template renders the card sections in order and binds FAQ toggle actions', () => {
  const template = fs.readFileSync(
    path.join(__dirname, '../pages/guide/guide.wxml'),
    'utf8'
  );

  assert.ok(template.includes('{{viewModel.title}}'));
  assert.ok(template.includes('{{viewModel.subtitle}}'));
  assert.ok(template.includes('wx:if="{{viewModel.mapCard}}"'));
  assert.ok(template.includes('wx:if="{{viewModel.noticeCards.length}}"'));
  assert.ok(template.includes('wx:if="{{viewModel.faqCards.length}}"'));
  assert.ok(template.includes('wx:if="{{viewModel.serviceCards.length}}"'));
  assert.ok(template.includes('bindtap="onToggleFaq"'));
  assert.ok(template.includes('data-card-key="{{item.cardKey}}"'));
  assert.ok(template.includes('item.expanded'));

  const heroIndex = template.indexOf('hero-card');
  const venueIndex = template.indexOf('venue-map-card');
  const noticeIndex = template.indexOf('noticeCards');
  const faqIndex = template.indexOf('faqCards');
  const serviceIndex = template.indexOf('serviceCards');

  assert.ok(heroIndex >= 0);
  assert.ok(venueIndex > heroIndex);
  assert.ok(noticeIndex > venueIndex);
  assert.ok(faqIndex > noticeIndex);
  assert.ok(serviceIndex > faqIndex);
});

test('guide template hides collapsed faq summaries and uses a framed service qr container', () => {
  const template = fs.readFileSync(
    path.join(__dirname, '../pages/guide/guide.wxml'),
    'utf8'
  );
  const styles = fs.readFileSync(
    path.join(__dirname, '../pages/guide/guide.wxss'),
    'utf8'
  );

  assert.equal(template.includes('class="faq-card-summary"'), false);
  assert.ok(template.includes('service-qr-frame'));
  assert.ok(styles.includes('.service-qr-frame'));
  assert.ok(styles.includes('max-width: 210rpx'));
});
