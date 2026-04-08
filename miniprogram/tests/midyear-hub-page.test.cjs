const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const appJsonPath = path.join(__dirname, '../app.json');
const hubPagePath = path.join(__dirname, '../pages/midyear-hub/midyear-hub.js');
const analyticsPath = require.resolve('../utils/analytics');

function createPageInstance(overrides = {}) {
  let pageOptions;
  let loadError;
  const originalAnalytics = require.cache[analyticsPath];

  delete require.cache[hubPagePath];
  delete require.cache[analyticsPath];

  if (overrides.analytics) {
    require.cache[analyticsPath] = {
      id: analyticsPath,
      filename: analyticsPath,
      loaded: true,
      exports: overrides.analytics
    };
  }

  global.Page = (options) => {
    pageOptions = options;
  };

  try {
    require('../pages/midyear-hub/midyear-hub');
  } catch (error) {
    loadError = error;
  }

  delete global.Page;
  delete require.cache[hubPagePath];
  delete require.cache[analyticsPath];

  if (originalAnalytics) {
    require.cache[analyticsPath] = originalAnalytics;
  }

  assert.ifError(loadError);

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

function assertEntryShape(entry) {
  assert.ok(entry);
  assert.equal(typeof entry.key, 'string');
  assert.equal(typeof entry.title, 'string');
  assert.equal(typeof entry.description, 'string');
  assert.equal(typeof entry.ctaText, 'string');
  assert.equal(typeof entry.url, 'string');
}

test('app registers the fixed home shell and keeps the midyear hub route', () => {
  const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
  assert.equal(appJson.entryPagePath, 'pages/home/home');
  assert.ok(appJson.pages.includes('pages/home/home'));
  assert.ok(appJson.pages.includes('pages/midyear-hub/midyear-hub'));
});

test('midyear hub exposes the expected entry data', () => {
  const page = createPageInstance();

  assert.equal(page.data.title, '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe');
  assert.equal(
    page.data.subtitle,
    '\u5148\u786e\u8ba4\u7968\u52a1\u4e0e\u5165\u573a\u4fe1\u606f\uff0c\u518d\u67e5\u770b\u5927\u4f1a\u6307\u5357\u548c\u798f\u5229\u8bf4\u660e'
  );
  assertEntryShape(page.data.primaryEntry);
  assert.equal(
    page.data.primaryEntry.description,
    '\u5148\u67e5\u7968\u52a1\u3001\u5ea7\u4f4d\u4e0e\u5165\u573a\u4fe1\u606f'
  );
  assert.equal(page.data.primaryEntry.ctaText, '\u7acb\u5373\u67e5\u770b');
  assert.deepEqual(
    page.data.secondaryEntries.map((item) => ({
      title: item.title,
      description: item.description,
      ctaText: item.ctaText,
      url: item.url
    })),
    [
      {
        title: '\u5927\u4f1a\u6307\u5357',
        description:
          '\u67e5\u770b\u65f6\u95f4\u5730\u70b9\u3001\u5165\u573a\u89c4\u5219\u3001\u4ea4\u901a\u4f4f\u5bbf\u4e0e\u53d1\u7968\u9000\u6b3e',
        ctaText: '\u67e5\u770b\u6307\u5357',
        url: '/pages/guide/guide'
      },
      {
        title: '\u5927\u4f1a\u8be6\u60c5',
        description:
          '\u67e5\u770b\u8bfe\u7a0b\u5b9a\u4f4d\u3001\u8bb2\u5e08\u4ecb\u7ecd\u3001\u4eae\u70b9\u4e0e\u5927\u4f1a\u5b89\u6392',
        ctaText: '\u67e5\u770b\u8be6\u60c5',
        url: '/pages/midyear-detail/midyear-detail'
      },
      {
        title: '\u798f\u5229\u9886\u53d6',
        description:
          '\u67e5\u770b\u4f1a\u540e\u8d44\u6599\u3001\u670d\u52a1\u652f\u6301\u3001\u8bd5\u5b66\u5165\u53e3\u4e0e\u540e\u7eed\u627f\u63a5',
        ctaText: '\u67e5\u770b\u798f\u5229',
        url: '/pages/welfare/welfare'
      },
      {
        title: '\u9886\u53d6\u5927\u4f1a\u8d44\u6599',
        description: '\u67e5\u770b\u5927\u4f1a\u5b8c\u6574\u957f\u56fe\u4e0e\u8d44\u6599\u9886\u53d6\u8bf4\u660e',
        ctaText: '\u9886\u53d6\u8d44\u6599',
        url: '/packagePoster/midyear-poster/midyear-poster'
      }
    ]
  );
});

test('midyear hub uses stable navigation targets and failure toast copy', () => {
  let navigateArgs;
  let toastArgs;
  let navigateCallCount = 0;

  global.wx = {
    navigateTo(args) {
      navigateCallCount += 1;
      navigateArgs = args;
    },
    showToast(args) {
      toastArgs = args;
    }
  };

  try {
    const page = createPageInstance();

    page.onTapPrimaryEntry();
    assert.equal(navigateArgs.url, '/pages/admission/admission');

    page.onTapSecondaryEntry({
      currentTarget: {
        dataset: {
          url: '/pages/guide/guide'
        }
      }
    });
    assert.equal(navigateArgs.url, '/pages/guide/guide');

    page.onTapSecondaryEntry({
      currentTarget: {
        dataset: {
          url: '/pages/midyear-detail/midyear-detail'
        }
      }
    });
    assert.equal(navigateArgs.url, '/pages/midyear-detail/midyear-detail');

    page.onTapSecondaryEntry({
      currentTarget: {
        dataset: {
          url: '/packagePoster/midyear-poster/midyear-poster'
        }
      }
    });
    assert.equal(navigateArgs.url, '/packagePoster/midyear-poster/midyear-poster');

    navigateArgs.fail();
    assert.equal(
      toastArgs.title,
      '\u9875\u9762\u6253\u5f00\u5931\u8d25\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5'
    );

    toastArgs = undefined;
    page.onTapSecondaryEntry({
      currentTarget: {
        dataset: {}
      }
    });
    assert.equal(navigateCallCount, 4);
    assert.ok(toastArgs);
    assert.equal(
      toastArgs.title,
      '\u9875\u9762\u6253\u5f00\u5931\u8d25\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5'
    );

    toastArgs = undefined;
    page.onTapSecondaryEntry({
      currentTarget: {
        dataset: {
          url: '   '
        }
      }
    });
    assert.equal(navigateCallCount, 4);
    assert.ok(toastArgs);
    assert.equal(
      toastArgs.title,
      '\u9875\u9762\u6253\u5f00\u5931\u8d25\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5'
    );
  } finally {
    delete global.wx;
  }
});

test('midyear hub tracks stable targetPage keys for package routes', () => {
  const trackCalls = [];

  global.wx = {
    navigateTo() {},
    showToast() {}
  };

  try {
    const page = createPageInstance({
      analytics: {
        EVENT_KEYS: {
          CONFERENCE_MIDYEAR_HUB_PAGE_SHOW: 'conference_midyear_hub_page_show',
          CONFERENCE_HUB_ENTRY_CLICK: 'conference_hub_entry_click'
        },
        trackEvent(eventKey, payload) {
          trackCalls.push({ eventKey, payload });
        }
      }
    });

    page.onTapSecondaryEntry({
      currentTarget: {
        dataset: {
          url: '/packagePoster/midyear-poster/midyear-poster'
        }
      }
    });

    assert.deepEqual(trackCalls, [
      {
        eventKey: 'conference_hub_entry_click',
        payload: {
          scope: 'conference',
          pageKey: 'midyear_hub',
          source: 'click',
          ext: {
            targetPage: 'midyear-poster'
          }
        }
      }
    ]);
  } finally {
    delete global.wx;
  }
});
