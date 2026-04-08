const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const path = require('node:path');

const timelinePageModulePath = require.resolve('../pages/timeline/timeline');
const homePageModulePath = require.resolve('../pages/home/home');
const midyearHubPageModulePath = require.resolve('../pages/midyear-hub/midyear-hub');
const midyearDetailPageModulePath = path.join(__dirname, '../pages/midyear-detail/midyear-detail.js');
const midyearPosterPageModulePath = require.resolve('../packagePoster/midyear-poster/midyear-poster');
const admissionPageModulePath = require.resolve('../pages/admission/admission');
const guidePageModulePath = require.resolve('../pages/guide/guide');
const welfarePageModulePath = require.resolve('../pages/welfare/welfare');
const conferenceModulePath = require.resolve('../utils/conference');

function createPageInstance(t, pageModulePath, pageRequirePath) {
  let pageOptions;
  let loadError;

  delete require.cache[pageModulePath];
  global.Page = (options) => {
    pageOptions = options;
  };

  try {
    require(pageRequirePath);
  } catch (error) {
    loadError = error;
  }

  delete global.Page;
  delete require.cache[pageModulePath];

  t.after(() => {
    delete global.Page;
    delete require.cache[pageModulePath];
  });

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

function withConferenceStub(t, stubExports) {
  const originalConferenceModule = require.cache[conferenceModulePath];
  require.cache[conferenceModulePath] = {
    id: conferenceModulePath,
    filename: conferenceModulePath,
    loaded: true,
    exports: stubExports
  };

  t.after(() => {
    if (originalConferenceModule) {
      require.cache[conferenceModulePath] = originalConferenceModule;
    } else {
      delete require.cache[conferenceModulePath];
    }
  });
}

test('home, timeline, midyear hub, detail, and poster expose approved share payloads', (t) => {
  const showShareMenuCalls = [];

  global.wx = {
    showShareMenu(options) {
      showShareMenuCalls.push(options);
    }
  };

  t.after(() => {
    delete global.wx;
  });

  const timelinePage = createPageInstance(t, timelinePageModulePath, '../pages/timeline/timeline');
  const homePage = createPageInstance(t, homePageModulePath, '../pages/home/home');
  const midyearHubPage = createPageInstance(t, midyearHubPageModulePath, '../pages/midyear-hub/midyear-hub');
  const midyearDetailPage = createPageInstance(t, midyearDetailPageModulePath, '../pages/midyear-detail/midyear-detail');
  const midyearPosterPage = createPageInstance(
    t,
    midyearPosterPageModulePath,
    '../packagePoster/midyear-poster/midyear-poster'
  );

  let bootstrapCalls = 0;
  timelinePage.bootstrap = () => {
    bootstrapCalls += 1;
  };

  timelinePage.onLoad();
  assert.equal(showShareMenuCalls.length, 1);
  assert.deepEqual(showShareMenuCalls[0], {
    withShareTicket: true,
    menus: ['shareAppMessage', 'shareTimeline']
  });
  assert.equal(bootstrapCalls, 1);

  midyearHubPage.onLoad();
  midyearDetailPage.onLoad();

  assert.equal(showShareMenuCalls.length, 3);
  assert.deepEqual(showShareMenuCalls[1], {
    withShareTicket: true,
    menus: ['shareAppMessage', 'shareTimeline']
  });
  assert.deepEqual(showShareMenuCalls[2], {
    withShareTicket: true,
    menus: ['shareAppMessage', 'shareTimeline']
  });

  assert.deepEqual(timelinePage.onShareAppMessage(), {
    title: '\u5218\u6da6\u670b\u53cb\u5708',
    path: '/pages/timeline/timeline'
  });
  assert.deepEqual(timelinePage.onShareTimeline(), {
    title: '\u5218\u6da6\u670b\u53cb\u5708',
    query: 'from=timeline'
  });
  assert.deepEqual(timelinePage.onAddToFavorites(), {
    title: '\u5218\u6da6\u670b\u53cb\u5708',
    query: 'from=favorites',
    content: '\u67e5\u770b\u5218\u6da6\u670b\u53cb\u5708\u5185\u5bb9\u4e0e\u5e74\u4e2d\u5927\u8bfe\u5165\u53e3'
  });
  assert.deepEqual(homePage.onShareAppMessage(), {
    title: '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe',
    path: '/pages/home/home',
    imageUrl: '/assets/share/midyear-share-cover.jpg'
  });
  assert.deepEqual(homePage.onShareTimeline(), {
    title: '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe',
    query: 'from=timeline',
    imageUrl: '/assets/share/midyear-share-cover.jpg'
  });
  assert.deepEqual(homePage.onAddToFavorites(), {
    title: '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe',
    query: 'from=favorites',
    content: '\u67e5\u770b\u5927\u4f1a\u9996\u9875\u3001\u5165\u573a\u4fe1\u606f\u3001\u6307\u5357\u4e0e\u798f\u5229\u5165\u53e3',
    imageUrl: '/assets/share/midyear-share-cover.jpg'
  });

  assert.deepEqual(midyearHubPage.onShareAppMessage(), {
    title: '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe',
    path: '/pages/midyear-hub/midyear-hub',
    imageUrl: '/assets/share/midyear-share-cover.jpg'
  });
  assert.deepEqual(midyearHubPage.onShareTimeline(), {
    title: '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe',
    query: 'from=timeline',
    imageUrl: '/assets/share/midyear-share-cover.jpg'
  });
  assert.deepEqual(midyearHubPage.onAddToFavorites(), {
    title: '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe',
    query: 'from=favorites',
    content: '\u67e5\u770b\u5927\u4f1a\u5165\u53e3\u3001\u5165\u573a\u4fe1\u606f\u3001\u6307\u5357\u4e0e\u798f\u5229',
    imageUrl: '/assets/share/midyear-share-cover.jpg'
  });
  assert.deepEqual(midyearDetailPage.onShareAppMessage(), {
    title: '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe\uff5c\u5927\u4f1a\u8be6\u60c5',
    path: '/pages/midyear-detail/midyear-detail'
  });
  assert.deepEqual(midyearDetailPage.onShareTimeline(), {
    title: '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe\uff5c\u5927\u4f1a\u8be6\u60c5',
    query: 'from=timeline'
  });
  assert.deepEqual(midyearDetailPage.onAddToFavorites(), {
    title: '\u5927\u4f1a\u8be6\u60c5',
    query: 'from=favorites',
    content: '\u67e5\u770b\u5927\u4f1a\u4ecb\u7ecd\u3001\u8bfe\u7a0b\u4eae\u70b9\u4e0e\u53c2\u4f1a\u5165\u53e3'
  });
  assert.deepEqual(midyearPosterPage.onShareAppMessage(), {
    title: '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe\uff5c\u9886\u53d6\u5927\u4f1a\u8d44\u6599',
    path: '/packagePoster/midyear-poster/midyear-poster',
    imageUrl: '/assets/share/midyear-share-cover.jpg'
  });
  assert.deepEqual(midyearPosterPage.onShareTimeline(), {
    title: '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe\uff5c\u9886\u53d6\u5927\u4f1a\u8d44\u6599',
    query: 'from=timeline',
    imageUrl: '/assets/share/midyear-share-cover.jpg'
  });
  assert.deepEqual(midyearPosterPage.onAddToFavorites(), {
    title: '\u9886\u53d6\u5927\u4f1a\u8d44\u6599',
    query: 'from=favorites',
    content: '\u67e5\u770b\u5927\u4f1a\u957f\u56fe\u8be6\u60c5\u4e0e\u8d44\u6599\u9886\u53d6\u8bf4\u660e',
    imageUrl: '/assets/share/midyear-share-cover.jpg'
  });
});

test('admission, guide, and welfare enable share menus and expose approved share payloads', async (t) => {
  const showShareMenuCalls = [];
  const callOrder = [];

  global.wx = {
    showShareMenu(options) {
      showShareMenuCalls.push(options);
    }
  };

  t.after(() => {
    delete global.wx;
  });

  withConferenceStub(t, {
    getAdmissionSnapshot: async () => {
      callOrder.push('admission-snapshot');
      assert.equal(showShareMenuCalls.length, 1);
      return {
        state: 'ok'
      };
    },
    getGuideData: async () => {
      callOrder.push('guide-data');
      assert.equal(showShareMenuCalls.length, 2);
      return {
        title: '\u5927\u4f1a\u6307\u5357',
        blocks: [],
        previewImages: []
      };
    },
    getWelfareData: async () => {
      callOrder.push('welfare-data');
      assert.equal(showShareMenuCalls.length, 3);
      return {
        title: '\u8fdb\u5316\u5c9b\u798f\u5229',
        items: []
      };
    },
    lookupAdmission: async () => {
      throw new Error('unexpected lookup');
    },
    claimWelfare: async () => {
      throw new Error('unexpected claim');
    }
  });

  const admissionPage = createPageInstance(t, admissionPageModulePath, '../pages/admission/admission');
  const guidePage = createPageInstance(t, guidePageModulePath, '../pages/guide/guide');
  const welfarePage = createPageInstance(t, welfarePageModulePath, '../pages/welfare/welfare');

  const originalAdmissionSetData = admissionPage.setData.bind(admissionPage);
  admissionPage.setData = (patch) => {
    callOrder.push('admission-setData');
    return originalAdmissionSetData(patch);
  };

  const originalGuideSetData = guidePage.setData.bind(guidePage);
  guidePage.setData = (patch) => {
    callOrder.push('guide-setData');
    return originalGuideSetData(patch);
  };

  const originalWelfareRefresh = welfarePage.refresh.bind(welfarePage);
  welfarePage.refresh = async () => {
    callOrder.push('welfare-refresh');
    assert.equal(showShareMenuCalls.length, 3);
    return originalWelfareRefresh();
  };

  await admissionPage.onLoad();
  await guidePage.onLoad();
  await welfarePage.onLoad();

  assert.equal(showShareMenuCalls.length, 3);
  assert.deepEqual(showShareMenuCalls, [
    {
      withShareTicket: true,
      menus: ['shareAppMessage', 'shareTimeline']
    },
    {
      withShareTicket: true,
      menus: ['shareAppMessage', 'shareTimeline']
    },
    {
      withShareTicket: true,
      menus: ['shareAppMessage', 'shareTimeline']
    }
  ]);

  assert.equal(callOrder[0], 'admission-snapshot');
  assert.equal(callOrder[1], 'admission-setData');
  assert.equal(callOrder[2], 'guide-data');
  assert.equal(callOrder[3], 'guide-setData');
  assert.equal(callOrder[4], 'welfare-refresh');

  assert.deepEqual(admissionPage.onShareAppMessage(), {
    title: '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe\uff5c\u6211\u7684\u5165\u573a',
    path: '/pages/admission/admission'
  });
  assert.deepEqual(admissionPage.onShareTimeline(), {
    title: '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe\uff5c\u6211\u7684\u5165\u573a',
    query: 'from=timeline'
  });
  assert.deepEqual(admissionPage.onAddToFavorites(), {
    title: '\u6211\u7684\u5165\u573a',
    query: 'from=favorites',
    content: '\u67e5\u770b\u5e74\u4e2d\u5927\u8bfe\u5165\u573a\u4fe1\u606f'
  });

  assert.deepEqual(guidePage.onShareAppMessage(), {
    title: '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe\uff5c\u5927\u4f1a\u6307\u5357',
    path: '/pages/guide/guide'
  });
  assert.deepEqual(guidePage.onShareTimeline(), {
    title: '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe\uff5c\u5927\u4f1a\u6307\u5357',
    query: 'from=timeline'
  });
  assert.deepEqual(guidePage.onAddToFavorites(), {
    title: '\u5927\u4f1a\u6307\u5357',
    query: 'from=favorites',
    content: '\u67e5\u770b\u4f1a\u52a1\u5b89\u6392\u3001FAQ \u4e0e\u73b0\u573a\u8bf4\u660e'
  });

  assert.deepEqual(welfarePage.onShareAppMessage(), {
    title: '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe\uff5c\u8fdb\u5316\u5c9b\u798f\u5229',
    path: '/pages/welfare/welfare'
  });
  assert.deepEqual(welfarePage.onShareTimeline(), {
    title: '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe\uff5c\u8fdb\u5316\u5c9b\u798f\u5229',
    query: 'from=timeline'
  });
  assert.deepEqual(welfarePage.onAddToFavorites(), {
    title: '\u8fdb\u5316\u5c9b\u798f\u5229',
    query: 'from=favorites',
    content: '\u67e5\u770b\u5e74\u4e2d\u5927\u8bfe\u76f8\u5173\u798f\u5229\u4e0e\u8d44\u6599'
  });
});
