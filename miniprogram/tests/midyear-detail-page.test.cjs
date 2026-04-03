const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const appJsonPath = path.join(__dirname, '../app.json');
const detailPageModulePath = path.join(__dirname, '../pages/midyear-detail/midyear-detail.js');
const detailContentPath = require.resolve('../data/conference/detail-content');
const detailViewPath = require.resolve('../utils/detail-view');
const analyticsPath = require.resolve('../utils/analytics');

function buildDetailFixture() {
  return {
    title: '刘润年中大课',
    sectionKeys: [
      'hero',
      'speaker',
      'value_cards',
      'info_cards',
      'agenda',
      'actions'
    ],
    hero: {
      title: '进化的力量',
      primaryAction: {
        label: '查看我的入场',
        url: '/pages/admission/admission'
      }
    },
    speaker: {
      name: '刘润',
      role: '润米咨询创始人、企业战略咨询顾问',
      summary: '2026 年，我们的主题是“落地”。',
      imageUrl: '/assets/avatars/liurun.jpg'
    },
    valueCards: [
      {
        valueKey: 'smart-loop',
        title: '智能闭环',
        description: '构建感知到行动的商业闭环。'
      }
    ],
    infoCards: [
      {
        infoKey: 'venue',
        title: '大会信息',
        items: ['2026.5.16', '上海影城·一号厅（SHO 杜比剧场）']
      }
    ],
    agenda: {
      mode: 'timeline',
      items: [
        {
          agendaKey: 'agenda-1',
          time: '08:00-09:00',
          title: '签到'
        }
      ]
    },
    actions: [
      {
        actionKey: 'admission',
        label: '查看我的入场',
        url: '/pages/admission/admission'
      },
      {
        actionKey: 'guide',
        label: '查看大会指南',
        url: '/pages/guide/guide'
      },
      {
        actionKey: 'welfare',
        label: '查看福利领取',
        url: '/pages/welfare/welfare'
      }
    ]
  };
}

function createPageInstance(overrides = {}) {
  let pageOptions;
  let loadError;

  delete require.cache[detailContentPath];
  delete require.cache[detailViewPath];
  delete require.cache[analyticsPath];
  delete require.cache[detailPageModulePath];

  require.cache[detailContentPath] = {
    id: detailContentPath,
    filename: detailContentPath,
    loaded: true,
    exports: overrides.detailContent || {}
  };

  require.cache[detailViewPath] = {
    id: detailViewPath,
    filename: detailViewPath,
    loaded: true,
    exports: {
      buildMidyearDetailViewModel: overrides.buildMidyearDetailViewModel || (() => buildDetailFixture())
    }
  };

  require.cache[analyticsPath] = {
    id: analyticsPath,
    filename: analyticsPath,
    loaded: true,
    exports: overrides.analytics || {
      EVENT_KEYS: {
        CONFERENCE_MIDYEAR_DETAIL_PAGE_SHOW: 'conference_midyear_detail_page_show',
        CONFERENCE_MIDYEAR_DETAIL_CTA_CLICK: 'conference_midyear_detail_cta_click'
      },
      trackPageShow() {},
      trackEvent() {}
    }
  };

  global.Page = (options) => {
    pageOptions = options;
  };

  try {
    require('../pages/midyear-detail/midyear-detail');
  } catch (error) {
    loadError = error;
  }

  delete global.Page;
  delete require.cache[detailContentPath];
  delete require.cache[detailViewPath];
  delete require.cache[analyticsPath];
  delete require.cache[detailPageModulePath];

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

test('app registers the midyear detail route', () => {
  const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));

  assert.ok(appJson.pages.includes('pages/midyear-detail/midyear-detail'));
});

test('midyear detail page loads a stable view model and tracks page show', async () => {
  const trackCalls = [];
  const showShareMenuCalls = [];

  global.wx = {
    showShareMenu(options) {
      showShareMenuCalls.push(options);
    }
  };

  try {
    const page = createPageInstance({
      analytics: {
        EVENT_KEYS: {
          CONFERENCE_MIDYEAR_DETAIL_PAGE_SHOW: 'conference_midyear_detail_page_show',
          CONFERENCE_MIDYEAR_DETAIL_CTA_CLICK: 'conference_midyear_detail_cta_click'
        },
        trackPageShow(eventKey, payload) {
          trackCalls.push({ eventKey, payload });
        },
        trackEvent() {}
      }
    });

    page.onLoad();
    page.onShow();

    assert.equal(page.data.viewModel.hero.primaryAction.url, '/pages/admission/admission');
    assert.equal(page.data.viewModel.actions[1].url, '/pages/guide/guide');
    assert.equal(page.data.viewModel.agenda.mode, 'timeline');
    assert.deepEqual(showShareMenuCalls, [
      {
        withShareTicket: true,
        menus: ['shareAppMessage', 'shareTimeline']
      }
    ]);
    assert.deepEqual(trackCalls, [
      {
        eventKey: 'conference_midyear_detail_page_show',
        payload: {
          scope: 'conference',
          pageKey: 'midyear_detail'
        }
      }
    ]);
  } finally {
    delete global.wx;
  }
});

test('midyear detail page navigates CTA targets and shows failure toast on invalid urls', () => {
  let navigateArgs;
  let toastArgs;
  const eventCalls = [];

  global.wx = {
    navigateTo(args) {
      navigateArgs = args;
    },
    showToast(args) {
      toastArgs = args;
    }
  };

  try {
    const page = createPageInstance({
      analytics: {
        EVENT_KEYS: {
          CONFERENCE_MIDYEAR_DETAIL_PAGE_SHOW: 'conference_midyear_detail_page_show',
          CONFERENCE_MIDYEAR_DETAIL_CTA_CLICK: 'conference_midyear_detail_cta_click'
        },
        trackPageShow() {},
        trackEvent(eventKey, payload) {
          eventCalls.push({ eventKey, payload });
        }
      }
    });

    page.onTapAction({
      currentTarget: {
        dataset: {
          url: '/pages/guide/guide'
        }
      }
    });

    assert.equal(navigateArgs.url, '/pages/guide/guide');
    assert.deepEqual(eventCalls[0], {
      eventKey: 'conference_midyear_detail_cta_click',
      payload: {
        scope: 'conference',
        pageKey: 'midyear_detail',
        source: 'click',
        ext: {
          targetUrl: '/pages/guide/guide'
        }
      }
    });

    toastArgs = undefined;
    page.onTapAction({
      currentTarget: {
        dataset: {
          url: '   '
        }
      }
    });

    assert.deepEqual(toastArgs, {
      title: '页面打开失败，请稍后重试',
      icon: 'none'
    });
  } finally {
    delete global.wx;
  }
});

test('midyear detail template renders all six modules and action bindings', () => {
  const template = fs.readFileSync(
    path.join(__dirname, '../pages/midyear-detail/midyear-detail.wxml'),
    'utf8'
  );

  assert.ok(template.includes('detail-page'));
  assert.ok(template.includes('detail-hero'));
  assert.ok(template.includes('speaker-card'));
  assert.ok(template.includes('value-card'));
  assert.ok(template.includes('info-card'));
  assert.ok(template.includes('agenda-item'));
  assert.ok(template.includes('action-button'));
  assert.ok(template.includes('bindtap="onTapAction"'));
});
