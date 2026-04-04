const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const pageModulePath = path.join(__dirname, '../pages/timeline/timeline.js');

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

test('timeline initial loading uses readable Chinese copy', async () => {
  const loadingCalls = [];

  global.getApp = () => ({
    globalData: {
      envId: 'cloud1-2g03b7kc5ac8bbb8'
    }
  });

  global.wx = {
    showLoading(args) {
      loadingCalls.push(args);
    },
    hideLoading() {},
    showToast() {},
    cloud: {
      callFunction() {
        return Promise.resolve({
          result: {
            code: 0,
            data: [
              {
                _id: 'post-1',
                createdAt: new Date('2026-04-04T08:00:00+08:00').getTime(),
                content: 'ok',
                authorName: '刘润',
                authorAvatar: '/assets/avatars/liurun.jpg',
                images: []
              }
            ],
            tempUrlReady: true,
            hasMore: false,
            nextOffset: 1
          }
        });
      }
    }
  };

  try {
    const page = createPageInstance();
    page.resolveCoverBackground = () => {};
    page.trackPostViews = () => {};
    page.resolveImageUrls = async (posts) => posts;
    page.sortPosts = (posts) => posts;
    page.shouldHidePost = () => false;
    page._seeded = true;

    await page.loadPosts({ reset: true });

    assert.equal(loadingCalls.length, 1);
    assert.equal(loadingCalls[0].title, '\u52a0\u8f7d\u4e2d...');
    assert.equal(loadingCalls[0].mask, true);
  } finally {
    delete global.getApp;
    delete global.wx;
  }
});
