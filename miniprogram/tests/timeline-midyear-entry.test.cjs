const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const templatePath = path.join(__dirname, '../pages/timeline/timeline.wxml');
const stylePath = path.join(__dirname, '../pages/timeline/timeline.wxss');
const pageModulePath = path.join(__dirname, '../pages/timeline/timeline.js');

function readFile(filePath) {
  return fs.readFileSync(filePath, 'utf8');
}

function createPageInstance() {
  let pageOptions;
  let loadError;

  delete require.cache[pageModulePath];
  global.Page = (options) => {
    pageOptions = options;
  };

  try {
    require('../pages/timeline/timeline');
  } catch (error) {
    loadError = error;
  }

  delete global.Page;
  delete require.cache[pageModulePath];

  assert.ifError(loadError);
  assert.ok(pageOptions);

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

test('timeline template places the midyear entry card between cover and posts surface', () => {
  const template = readFile(templatePath);
  const coverIndex = template.indexOf('<cover');
  const cardIndex = template.indexOf('class="midyear-entry-card"');
  const postsIndex = template.indexOf('class="posts-surface"');

  assert.notEqual(coverIndex, -1, 'cover should exist');
  assert.notEqual(cardIndex, -1, 'midyear card should exist');
  assert.notEqual(postsIndex, -1, 'posts surface should exist');
  assert.ok(coverIndex < cardIndex, 'midyear card should appear after cover');
  assert.ok(cardIndex < postsIndex, 'midyear card should appear before posts surface');
  assert.ok(template.includes('bindtap="onOpenMidyearHub"'));
  assert.ok(template.includes('{{midyearEntry.title}}'));
  assert.ok(template.includes('{{midyearEntry.subtitle}}'));
  assert.ok(template.includes('{{midyearEntry.ctaText}}'));
});

test('timeline page exposes the midyear entry copy and opens the hub route', () => {
  let navigateArgs;
  let toastArgs;
  const loggedErrors = [];
  const originalConsoleError = console.error;
  const failure = new Error('midyear hub navigation failed');

  global.wx = {
    navigateTo(args) {
      navigateArgs = args;
    },
    showToast(args) {
      toastArgs = args;
    }
  };

  try {
    console.error = (...args) => {
      loggedErrors.push(args);
    };

    const page = createPageInstance();

    assert.deepEqual(page.data.midyearEntry, {
      title: '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe',
      subtitle: '\u6211\u7684\u5165\u573a\u3001\u5927\u4f1a\u6307\u5357\u3001\u798f\u5229\u9886\u53d6',
      ctaText: '\u8fdb\u5165\u4e13\u533a'
    });

    page.onOpenMidyearHub();
    assert.ok(navigateArgs, 'navigateTo should be called');
    assert.equal(navigateArgs.url, '/pages/midyear-hub/midyear-hub');

    navigateArgs.fail(failure);
    assert.ok(toastArgs, 'showToast should be called on failure');
    assert.equal(toastArgs.title, '\u9875\u9762\u6253\u5f00\u5931\u8d25\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5');
    assert.equal(toastArgs.icon, 'none');
    assert.deepEqual(loggedErrors, [['open midyear hub failed:', failure]]);
  } finally {
    console.error = originalConsoleError;
    delete global.wx;
  }
});

test('timeline midyear entry styles include non-gap spacing fallbacks', () => {
  const style = readFile(stylePath);

  assert.match(
    style,
    /\.midyear-entry-copy\s*\+\s*\.midyear-entry-cta\s*\{[^}]*margin-left:\s*24rpx;/s
  );
  assert.match(
    style,
    /\.midyear-entry-title\s*\+\s*\.midyear-entry-subtitle\s*\{[^}]*margin-top:\s*10rpx;/s
  );
});
