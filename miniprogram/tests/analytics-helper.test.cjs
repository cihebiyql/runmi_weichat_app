const test = require('node:test');
const assert = require('node:assert/strict');

const analyticsPath = require.resolve('../utils/analytics');

function loadAnalytics(wxOverrides = {}) {
  delete require.cache[analyticsPath];
  global.wx = wxOverrides;
  const analytics = require('../utils/analytics');
  return analytics;
}

test('trackEvent forwards the payload to the analytics cloud function', async (t) => {
  const calls = [];
  const analytics = loadAnalytics({
    cloud: {
      callFunction(args) {
        calls.push(args);
        return Promise.resolve({ result: { code: 0, message: 'ok' } });
      }
    }
  });

  global.getApp = () => ({ globalData: { envId: 'cloud1-2g03b7kc5ac8bbb8' } });
  t.after(() => {
    delete global.wx;
    delete global.getApp;
    delete require.cache[analyticsPath];
  });

  await analytics.trackEvent(analytics.EVENT_KEYS.APP_VISIT, {
    scope: 'global',
    pageKey: 'app',
    source: 'app_show'
  });

  assert.equal(calls.length, 1);
  assert.equal(calls[0].name, 'analytics');
  assert.equal(calls[0].data.eventKey, 'app_visit');
  assert.equal(calls[0].data.pageKey, 'app');
});

test('trackEvent swallows cloud failures and resolves cleanly', async (t) => {
  const analytics = loadAnalytics({
    cloud: {
      callFunction() {
        return Promise.reject(new Error('network down'));
      }
    }
  });

  t.after(() => {
    delete global.wx;
    delete require.cache[analyticsPath];
  });

  await assert.doesNotReject(() => analytics.trackEvent('app_visit', {
    scope: 'global',
    pageKey: 'app',
    source: 'app_show'
  }));
});
