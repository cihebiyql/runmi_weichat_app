const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const pageModulePath = require.resolve('../pages/home/home');
const conferencePath = require.resolve('../utils/conference');
const analyticsPath = require.resolve('../utils/analytics');
const templatePath = path.join(__dirname, '../pages/home/home.wxml');
const stylePath = path.join(__dirname, '../pages/home/home.wxss');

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
        CONFERENCE_HOME_ENTRY_CLICK: 'conference_home_entry_click'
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

test('home template removes the legacy service card and moments banner blocks', () => {
  const template = fs.readFileSync(templatePath, 'utf8');

  assert.equal(template.includes('class="home-service-card"'), false);
  assert.equal(template.includes('class="home-banner"'), false);
  assert.equal(template.includes('bindtap="onTapMomentsBanner"'), false);
});

test('home template and styles expose the approved cool-white professional language', () => {
  const template = fs.readFileSync(templatePath, 'utf8');
  const style = fs.readFileSync(stylePath, 'utf8');

  assert.equal(template.includes('class="home-hero-panel"'), true);
  assert.match(
    style,
    /\.home-page\s*\{[^}]*linear-gradient\(180deg,\s*#f8fafc\s*0%,\s*#eef3f8\s*100%\);/s
  );
  assert.match(
    style,
    /\.home-hero-panel\s*\{[^}]*background:\s*linear-gradient\(180deg,\s*rgba\(255,\s*255,\s*255,\s*0\.98\),\s*rgba\(247,\s*250,\s*253,\s*0\.94\)\);/s
  );
  assert.match(
    style,
    /\.home-primary-card,\s*\.home-secondary-card\s*\{[^}]*background:\s*rgba\(255,\s*255,\s*255,\s*0\.96\);/s
  );
  assert.match(
    style,
    /\.home-card-desc\s*\{[^}]*color:\s*#64748b;/s
  );
});

test('home page builds the midyear shell when homeTab is midyear', async () => {
  const trackCalls = [];

  global.getApp = () => ({
    loadAppConfig() {
      return Promise.resolve({ homeTab: 'midyear' });
    }
  });
  global.wx = {
    navigateTo() {},
    switchTab() {},
    showToast() {},
    showShareMenu() {},
    setNavigationBarTitle() {}
  };

  try {
    const page = createPageInstance({
      analytics: {
        EVENT_KEYS: {
          CONFERENCE_HOME_PAGE_SHOW: 'conference_home_page_show',
          CONFERENCE_HOME_ENTRY_CLICK: 'conference_home_entry_click'
        },
        trackEvent(eventKey, payload) {
          trackCalls.push({ eventKey, payload });
        }
      }
    });

    await page.onLoad();

    assert.equal(page.data.homeMode, 'midyear');
    assert.equal(page.data.viewModel.primaryEntry.url, '/pages/admission/admission');
    assert.deepEqual(
      page.data.viewModel.secondaryEntries.map((item) => ({
        key: item.key,
        title: item.title,
        url: item.url,
        ctaText: item.ctaText
      })),
      [
        {
          key: 'guide',
          title: '大会指南',
          url: '/pages/guide/guide',
          ctaText: '查看指南'
        },
        {
          key: 'detail',
          title: '大会详情',
          url: '/pages/midyear-detail/midyear-detail',
          ctaText: '查看详情'
        },
        {
          key: 'welfare',
          title: '福利领取',
          url: '/pages/welfare/welfare',
          ctaText: '查看福利'
        },
        {
          key: 'poster',
          title: '领取大会资料',
          url: '/packagePoster/midyear-poster/midyear-poster',
          ctaText: '领取资料'
        }
      ]
    );
    assert.equal(trackCalls[0].eventKey, 'conference_home_page_show');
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
