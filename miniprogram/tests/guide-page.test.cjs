const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const conferencePath = require.resolve('../utils/conference');
const guidePagePath = require.resolve('../pages/guide/guide');
const guideFaqContent = require('../data/conference/guide-faq-content');

function createPageInstance(overrides = {}) {
  let pageOptions;

  delete require.cache[conferencePath];
  delete require.cache[guidePagePath];

  require.cache[conferencePath] = {
    id: conferencePath,
    filename: conferencePath,
    loaded: true,
    exports: {
      getGuideData: overrides.getGuideData || (async () => guideFaqContent)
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

test('guide page loads the full FAQ block flow', async () => {
  const page = createPageInstance();

  await page.onLoad();

  assert.equal(page.data.viewModel.title, '\u5927\u4f1a\u6307\u5357');
  assert.equal(page.data.viewModel.subtitle, '\u4ee5\u4e0b\u5185\u5bb9\u6309 FAQ \u539f\u6587\u987a\u5e8f\u5c55\u793a');
  assert.equal(page.data.viewModel.blocks.length, 65);
  assert.equal(page.data.viewModel.blocks[0].text, '2026\u5e74\u4e2d\u5927\u8bfe\u5e38\u89c1\u95ee\u7b54FAQ');
  assert.equal(page.data.viewModel.blocks[12].type, 'image');
  assert.equal(page.data.viewModel.blocks[12].src, '/assets/faq/faq-image-1.png');
});

test('guide page records the load error message when guide data fails', async () => {
  const page = createPageInstance({
    getGuideData: async () => {
      throw new Error('mock guide failure');
    }
  });

  await page.onLoad();

  assert.equal(page.data.loading, false);
  assert.equal(page.data.errorMessage, 'mock guide failure');
});

test('guide page previews the tapped image with the full preview list', async (t) => {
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
  assert.deepEqual(previewArgs.urls, [
    '/assets/faq/faq-image-1.png',
    '/assets/faq/faq-image-2.png',
    '/assets/faq/faq-image-3.png',
    '/assets/faq/faq-image-4.png',
    '/assets/faq/faq-image-5.png'
  ]);
});

test('guide page ignores preview taps when the current image is not in the preview list', async (t) => {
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

test('guide page ignores preview taps without a current image', async (t) => {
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
      dataset: {}
    }
  });

  assert.equal(previewCalls, 0);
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
  assert.ok(template.includes("item.type === 'text'"));
  assert.ok(template.includes("item.type === 'image'"));
  assert.ok(template.includes('bindtap="onPreviewImage"'));
  assert.ok(template.includes('data-current="{{item.previewSrc}}"'));
  assert.ok(template.includes('mode="widthFix"'));
});
