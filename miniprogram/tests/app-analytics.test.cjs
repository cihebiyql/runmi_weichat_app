const test = require('node:test');
const assert = require('node:assert/strict');

const authPath = require.resolve('../utils/auth');
const analyticsPath = require.resolve('../utils/analytics');
const appPath = require.resolve('../app');

test('app onShow emits the global app_visit event', () => {
  let appOptions;
  const trackCalls = [];

  delete require.cache[authPath];
  delete require.cache[analyticsPath];
  delete require.cache[appPath];

  require.cache[authPath] = {
    id: authPath,
    filename: authPath,
    loaded: true,
    exports: {
      getStoredProfile() {
        return null;
      },
      isProfileValid() {
        return false;
      },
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
      trackEvent(eventKey, payload) {
        trackCalls.push({ eventKey, payload });
      }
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
  appOptions.globalData = {
    envId: 'cloud1-2g03b7kc5ac8bbb8'
  };
  appOptions.onShow();

  delete global.App;
  delete global.wx;
  delete require.cache[authPath];
  delete require.cache[analyticsPath];
  delete require.cache[appPath];

  assert.deepEqual(trackCalls, [
    {
      eventKey: 'app_visit',
      payload: {
        scope: 'global',
        pageKey: 'app',
        source: 'app_show'
      }
    }
  ]);
});
