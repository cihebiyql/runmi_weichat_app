const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const appJsonPath = path.join(__dirname, '../app.json');
const posterPagePath = path.join(
  __dirname,
  '../packagePoster/midyear-poster/midyear-poster.js'
);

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
  const posterPackage = (appJson.subpackages || []).find(
    (item) => item.root === 'packagePoster'
  );

  assert.ok(posterPackage);
  assert.ok(posterPackage.pages.includes('midyear-poster/midyear-poster'));
});

test('poster page exposes a stable poster image path', () => {
  const page = createPageInstance();

  assert.equal(
    page.data.posterUrl,
    '/packagePoster/assets/posters/midyear-poster.jpg'
  );
  assert.equal(
    page.data.shareImageUrl,
    '/assets/share/midyear-share-cover.jpg'
  );
  assert.equal(typeof page.onShareAppMessage, 'function');
  assert.equal(typeof page.onShareTimeline, 'function');
  assert.equal(typeof page.onAddToFavorites, 'function');
});

test('poster template renders the long image node', () => {
  const template = fs.readFileSync(
    path.join(__dirname, '../packagePoster/midyear-poster/midyear-poster.wxml'),
    'utf8'
  );

  assert.ok(template.includes('poster-page'));
  assert.ok(template.includes('poster-image'));
  assert.ok(template.includes('mode="widthFix"'));
});
