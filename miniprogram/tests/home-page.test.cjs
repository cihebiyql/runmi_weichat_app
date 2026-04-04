const test = require('node:test');
const assert = require('node:assert/strict');

const pageModulePath = require.resolve('../pages/home/home');
const conferencePath = require.resolve('../utils/conference');
const analyticsPath = require.resolve('../utils/analytics');

function createPageInstance(overrides = {}) {
  let pageOptions;

  delete require.cache[pageModulePath];
  delete require.cache[conferencePath];
  delete require.cache[analyticsPath];

  require.cache[conferencePath] = {
    id: conferencePath,
    filename: conferencePath,
    loaded: true,
    exports: overrides.conference || {
      getHomeData() {
        return Promise.resolve({
          headline: '刘润年中大课',
          noticeSummary: '先看入场，再看大会指南',
          serviceContactName: '会务服务',
          serviceContactHint: '请联系现场工作人员',
          entryConfig: {
            admission: { title: '我的入场', subtitle: '票务与座位', badge: '重要', enabled: true },
            guide: { title: '大会指南', subtitle: '时间地点与导航', badge: '必看', enabled: true },
            welfare: { title: '福利领取', subtitle: '资料与试学入口', badge: '限时', enabled: true }
          }
        });
      }
    }
  };

  require.cache[analyticsPath] = {
    id: analyticsPath,
    filename: analyticsPath,
    loaded: true,
    exports: overrides.analytics || {
      EVENT_KEYS: {
        CONFERENCE_HOME_PAGE_SHOW: 'conference_home_page_show',
        CONFERENCE_HOME_ENTRY_CLICK: 'conference_home_entry_click',
        CONFERENCE_HOME_MOMENTS_BANNER_CLICK: 'conference_home_moments_banner_click'
      },
      trackEvent() {}
    }
  };

  global.Page = (options) => {
    pageOptions = options;
  };

  require('../pages/home/home');

  delete global.Page;
  delete require.cache[pageModulePath];
  delete require.cache[conferencePath];
  delete require.cache[analyticsPath];

  const page = {
    route: 'pages/home/home',
    data: JSON.parse(JSON.stringify(pageOptions.data)),
    setData(patch) {
      Object.assign(this.data, patch);
    }
  };

  Object.keys(pageOptions).forEach((key) => {
    if (key !== 'data') {
      page[key] = pageOptions[key];
    }
  });

  return page;
}

test('home page builds the midyear shell when homeTab is midyear', async () => {
  const trackCalls = [];
  let switchTabArgs = null;

  global.getApp = () => ({
    loadAppConfig() {
      return Promise.resolve({ homeTab: 'midyear' });
    }
  });
  global.wx = {
    navigateTo() {},
    switchTab(args) {
      switchTabArgs = args;
    },
    showToast() {},
    showShareMenu() {},
    setNavigationBarTitle() {}
  };

  try {
    const page = createPageInstance({
      analytics: {
        EVENT_KEYS: {
          CONFERENCE_HOME_PAGE_SHOW: 'conference_home_page_show',
          CONFERENCE_HOME_ENTRY_CLICK: 'conference_home_entry_click',
          CONFERENCE_HOME_MOMENTS_BANNER_CLICK: 'conference_home_moments_banner_click'
        },
        trackEvent(eventKey, payload) {
          trackCalls.push({ eventKey, payload });
        }
      }
    });

    await page.onLoad();

    assert.equal(page.data.homeMode, 'midyear');
    assert.equal(page.data.viewModel.primaryEntry.url, '/pages/admission/admission');
    assert.equal(page.data.viewModel.secondaryEntries[0].url, '/pages/guide/guide');
    assert.equal(page.data.viewModel.momentsBanner.url, '/pages/timeline/timeline');
    assert.equal(trackCalls[0].eventKey, 'conference_home_page_show');

    page.onTapMomentsBanner();
    assert.deepEqual(switchTabArgs, { url: '/pages/timeline/timeline' });
  } finally {
    delete global.getApp;
    delete global.wx;
  }
});

test('home page redirects to timeline when homeTab is timeline', async () => {
  let switchTabArgs = null;

  global.getApp = () => ({
    loadAppConfig() {
      return Promise.resolve({ homeTab: 'timeline' });
    }
  });
  global.wx = {
    switchTab(args) {
      switchTabArgs = args;
    },
    showToast() {},
    showShareMenu() {}
  };

  try {
    const page = createPageInstance({
      conference: {
        getHomeData() {
          throw new Error('should not load conference data in timeline mode');
        }
      }
    });

    await page.onLoad();

    assert.equal(page.data.homeMode, 'timeline');
    assert.deepEqual(switchTabArgs, { url: '/pages/timeline/timeline' });
  } finally {
    delete global.getApp;
    delete global.wx;
  }
});
