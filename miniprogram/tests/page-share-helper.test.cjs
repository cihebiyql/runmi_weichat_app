const test = require('node:test');
const assert = require('node:assert/strict');

const pageSharePath = require.resolve('../utils/page-share');

function loadPageShare(wxOverrides = {}) {
  delete require.cache[pageSharePath];
  global.wx = wxOverrides;
  return require('../utils/page-share');
}

test('enablePageShareMenu calls wx.showShareMenu with the expected config', (t) => {
  const calls = [];
  const { enablePageShareMenu } = loadPageShare({
    showShareMenu(options) {
      calls.push(options);
    }
  });

  t.after(() => {
    delete global.wx;
    delete require.cache[pageSharePath];
  });

  enablePageShareMenu();

  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0], {
    withShareTicket: true,
    menus: ['shareAppMessage', 'shareTimeline']
  });
});

test('createShareHandlers returns three handlers', (t) => {
  const { createShareHandlers } = loadPageShare();

  t.after(() => {
    delete global.wx;
    delete require.cache[pageSharePath];
  });

  const handlers = createShareHandlers();

  assert.equal(typeof handlers.onShareAppMessage, 'function');
  assert.equal(typeof handlers.onShareTimeline, 'function');
  assert.equal(typeof handlers.onAddToFavorites, 'function');
});

test('createShareHandlers uses the default share contract when config is omitted', (t) => {
  const { createShareHandlers } = loadPageShare();

  t.after(() => {
    delete global.wx;
    delete require.cache[pageSharePath];
  });

  const handlers = createShareHandlers();

  assert.deepEqual(handlers.onShareAppMessage(), {
    title: '\u5218\u6da6\u670b\u53cb\u5708',
    path: '/pages/timeline/timeline'
  });

  assert.deepEqual(handlers.onShareTimeline(), {
    title: '\u5218\u6da6\u670b\u53cb\u5708',
    query: 'from=timeline'
  });

  assert.deepEqual(handlers.onAddToFavorites(), {
    title: '\u5218\u6da6\u670b\u53cb\u5708',
    query: 'from=favorites',
    content: '\u5218\u6da6\u670b\u53cb\u5708'
  });
});

test('createShareHandlers returns the configured share payloads', (t) => {
  const { createShareHandlers } = loadPageShare();

  t.after(() => {
    delete global.wx;
    delete require.cache[pageSharePath];
  });

  const handlers = createShareHandlers({
    title: '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe',
    path: '/pages/midyear-hub/midyear-hub',
    imageUrl: 'https://example.com/share.png',
    favoritesTitle: '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe',
    favoritesDescription: '\u67e5\u770b\u5927\u4f1a\u5165\u53e3\u3001\u5165\u573a\u4fe1\u606f\u3001\u6307\u5357\u4e0e\u798f\u5229'
  });

  assert.deepEqual(handlers.onShareAppMessage(), {
    title: '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe',
    path: '/pages/midyear-hub/midyear-hub',
    imageUrl: 'https://example.com/share.png'
  });

  assert.deepEqual(handlers.onShareTimeline(), {
    title: '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe',
    query: 'from=timeline',
    imageUrl: 'https://example.com/share.png'
  });

  assert.deepEqual(handlers.onAddToFavorites(), {
    title: '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe',
    query: 'from=favorites',
    imageUrl: 'https://example.com/share.png',
    content: '\u67e5\u770b\u5927\u4f1a\u5165\u53e3\u3001\u5165\u573a\u4fe1\u606f\u3001\u6307\u5357\u4e0e\u798f\u5229'
  });
});

test('createShareHandlers omits imageUrl when it is blank', (t) => {
  const { createShareHandlers } = loadPageShare();

  t.after(() => {
    delete global.wx;
    delete require.cache[pageSharePath];
  });

  const handlers = createShareHandlers({
    imageUrl: '   '
  });

  assert.equal('imageUrl' in handlers.onShareAppMessage(), false);
  assert.equal('imageUrl' in handlers.onShareTimeline(), false);
  assert.equal('imageUrl' in handlers.onAddToFavorites(), false);
});

test('createShareHandlers accepts null and falls back to defaults', (t) => {
  const { createShareHandlers } = loadPageShare();

  t.after(() => {
    delete global.wx;
    delete require.cache[pageSharePath];
  });

  const handlers = createShareHandlers(null);

  assert.deepEqual(handlers.onShareAppMessage(), {
    title: '\u5218\u6da6\u670b\u53cb\u5708',
    path: '/pages/timeline/timeline'
  });
});

test('enablePageShareMenu swallows wx.showShareMenu errors', (t) => {
  const { enablePageShareMenu } = loadPageShare({
    showShareMenu() {
      throw new Error('boom');
    }
  });

  t.after(() => {
    delete global.wx;
    delete require.cache[pageSharePath];
  });

  assert.doesNotThrow(() => enablePageShareMenu());
});
