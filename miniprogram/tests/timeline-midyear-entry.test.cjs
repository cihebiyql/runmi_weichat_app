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

test('timeline template removes the midyear entry card and keeps posts surface after cover', () => {
  const template = readFile(templatePath);
  const coverIndex = template.indexOf('<cover');
  const postsIndex = template.indexOf('class="posts-surface"');

  assert.notEqual(coverIndex, -1, 'cover should exist');
  assert.notEqual(postsIndex, -1, 'posts surface should exist');
  assert.ok(coverIndex < postsIndex, 'posts surface should appear after cover');
  assert.equal(template.includes('class="midyear-entry-card"'), false);
  assert.equal(template.includes('class="midyear-entry-wrap"'), false);
  assert.equal(template.includes('bindtap="onOpenMidyearHub"'), false);
});

test('timeline page no longer exposes the midyear hub entry handler', () => {
  const page = createPageInstance();

  assert.equal(typeof page.onOpenMidyearHub, 'undefined');
});

test('timeline styles remove the midyear entry block rules', () => {
  const style = readFile(stylePath);

  assert.equal(style.includes('.midyear-entry-wrap'), false);
  assert.equal(style.includes('.midyear-entry-card'), false);
  assert.equal(style.includes('.midyear-entry-cta'), false);
});

test('timeline page selects the correct tab index for the active home mode', async () => {
  const selectedValues = [];

  global.getApp = () => ({
    loadAppConfig(force) {
      return Promise.resolve({
        homeTab: force ? 'midyear' : 'timeline',
        modules: {
          timeline: false
        }
      });
    }
  });

  global.wx = {
    showToast() {},
    showShareMenu() {}
  };

  try {
    const page = createPageInstance();
    page.getTabBar = () => ({
      setData(patch) {
        selectedValues.push(patch.selected);
      }
    });

    await page.refreshConfig(true);
    assert.equal(selectedValues[selectedValues.length - 1], 1);

    await page.refreshConfig(false);
    assert.equal(selectedValues[selectedValues.length - 1], 0);
  } finally {
    delete global.getApp;
    delete global.wx;
  }
});
