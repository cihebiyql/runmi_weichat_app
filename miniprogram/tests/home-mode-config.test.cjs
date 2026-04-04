const test = require('node:test');
const assert = require('node:assert/strict');

const appPath = require.resolve('../app');
const authPath = require.resolve('../utils/auth');
const analyticsPath = require.resolve('../utils/analytics');
const adminPagePath = require.resolve('../pages/admin/admin');
const {
  normalizeHomeMode,
  getPrimaryHomeTab
} = require('../utils/home-view');

function loadAppOptions() {
  let appOptions;

  delete require.cache[appPath];
  delete require.cache[authPath];
  delete require.cache[analyticsPath];

  require.cache[authPath] = {
    id: authPath,
    filename: authPath,
    loaded: true,
    exports: {
      getStoredProfile() { return null; },
      isProfileValid() { return false; },
      clearProfile() {},
      syncUserDoc() {}
    }
  };

  require.cache[analyticsPath] = {
    id: analyticsPath,
    filename: analyticsPath,
    loaded: true,
    exports: {
      EVENT_KEYS: { APP_VISIT: 'app_visit' },
      trackEvent() {}
    }
  };

  global.App = (options) => {
    appOptions = options;
  };
  global.wx = {
    cloud: {
      init() {},
      callFunction() {
        return Promise.resolve({ result: {} });
      }
    }
  };

  require('../app');

  delete global.App;
  delete global.wx;
  delete require.cache[appPath];
  delete require.cache[authPath];
  delete require.cache[analyticsPath];

  return appOptions;
}

function loadAdminPageOptions() {
  let pageOptions;

  delete require.cache[adminPagePath];
  global.Page = (options) => {
    pageOptions = options;
  };

  require('../pages/admin/admin');

  delete global.Page;
  delete require.cache[adminPagePath];

  return pageOptions;
}

test('home mode config exposes timeline as default and midyear as supported mode', () => {
  const appOptions = loadAppOptions();
  const adminPage = loadAdminPageOptions();
  const config = appOptions.defaultAppConfig();

  assert.equal(config.homeTab, 'timeline');
  assert.equal(normalizeHomeMode('midyear'), 'midyear');
  assert.deepEqual(
    getPrimaryHomeTab({ homeTab: 'midyear' }),
    {
      pagePath: '/pages/home/home',
      text: '年中大课'
    }
  );
  assert.deepEqual(
    adminPage.data.homeTabOptions.map((item) => item.value),
    ['timeline', 'midyear']
  );
});
