const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const appJsonPath = path.join(__dirname, '../app.json');
const hubPagePath = path.join(__dirname, '../pages/midyear-hub/midyear-hub.js');

function createPageInstance() {
  let pageOptions;
  let loadError;

  delete require.cache[hubPagePath];
  global.Page = (options) => {
    pageOptions = options;
  };

  try {
    require('../pages/midyear-hub/midyear-hub');
  } catch (error) {
    loadError = error;
  }

  delete global.Page;
  delete require.cache[hubPagePath];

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

function assertEntryShape(entry) {
  assert.ok(entry);
  assert.equal(typeof entry.key, 'string');
  assert.equal(typeof entry.title, 'string');
  assert.equal(typeof entry.description, 'string');
  assert.equal(typeof entry.ctaText, 'string');
  assert.equal(typeof entry.url, 'string');
}

test('app keeps timeline as home page and registers the midyear hub route', () => {
  const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
  assert.equal(appJson.entryPagePath, 'pages/timeline/timeline');
  assert.ok(appJson.pages.includes('pages/midyear-hub/midyear-hub'));
});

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

test('midyear hub uses stable navigation targets and failure toast copy', () => {
  let navigateArgs;
  let toastArgs;
  let navigateCallCount = 0;

  global.wx = {
    navigateTo(args) {
      navigateCallCount += 1;
      navigateArgs = args;
    },
    showToast(args) {
      toastArgs = args;
    }
  };

  try {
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
    assert.equal(toastArgs.title, '\u9875\u9762\u6253\u5f00\u5931\u8d25\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5');

    toastArgs = undefined;
    page.onTapSecondaryEntry({
      currentTarget: {
        dataset: {}
      }
    });
    assert.equal(navigateCallCount, 2);
    assert.ok(toastArgs);
    assert.equal(toastArgs.title, '\u9875\u9762\u6253\u5f00\u5931\u8d25\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5');

    toastArgs = undefined;
    page.onTapSecondaryEntry({
      currentTarget: {
        dataset: {
          url: '   '
        }
      }
    });
    assert.equal(navigateCallCount, 2);
    assert.ok(toastArgs);
    assert.equal(toastArgs.title, '\u9875\u9762\u6253\u5f00\u5931\u8d25\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5');
  } finally {
    delete global.wx;
  }
});
