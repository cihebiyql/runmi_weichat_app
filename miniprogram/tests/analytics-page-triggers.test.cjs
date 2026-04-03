const test = require('node:test');
const assert = require('node:assert/strict');

function createPage(modulePath, stubs = {}) {
  let pageOptions;
  const resolvedPagePath = require.resolve(modulePath);
  const cleanupPaths = [];

  Object.entries(stubs).forEach(([requestPath, exports]) => {
    const resolved = require.resolve(requestPath);
    cleanupPaths.push(resolved);
    delete require.cache[resolved];
    require.cache[resolved] = {
      id: resolved,
      filename: resolved,
      loaded: true,
      exports
    };
  });

  delete require.cache[resolvedPagePath];
  global.Page = (options) => {
    pageOptions = options;
  };

  require(modulePath);

  delete global.Page;
  delete require.cache[resolvedPagePath];
  cleanupPaths.forEach((resolved) => {
    delete require.cache[resolved];
  });

  const page = {
    data: JSON.parse(JSON.stringify(pageOptions.data)),
    setData(patch) {
      Object.assign(this.data, patch);
    }
  };

  Object.entries(pageOptions).forEach(([key, value]) => {
    if (key !== 'data') {
      page[key] = value;
    }
  });

  return page;
}

test('auth submit emits auth_profile_completed after a successful save', async (t) => {
  const trackCalls = [];
  const originalSetTimeout = global.setTimeout;

  global.wx = {
    showToast() {},
    switchTab() {}
  };
  global.getCurrentPages = () => [];
  global.setTimeout = (callback) => {
    callback();
    return 1;
  };

  const page = createPage('../pages/auth/auth', {
    [require.resolve('../utils/auth')]: {
      getStoredProfile() {
        return null;
      },
      syncUserDoc: async () => ({}),
      saveProfile() {}
    },
    [require.resolve('../utils/analytics')]: {
      EVENT_KEYS: { AUTH_PROFILE_COMPLETED: 'auth_profile_completed' },
      trackEvent(eventKey, payload) {
        trackCalls.push({ eventKey, payload });
      }
    }
  });

  page.uploadAvatarIfNeeded = async () => ({
    avatarFileId: 'cloud://avatar',
    avatarUrl: 'https://example.com/avatar.jpg'
  });
  page.setData({
    nickname: 'Tester',
    avatarPreview: 'https://example.com/avatar.jpg',
    canSave: true
  });

  await page.onSubmit();

  t.after(() => {
    delete global.wx;
    delete global.getCurrentPages;
    global.setTimeout = originalSetTimeout;
  });

  assert.equal(trackCalls.length, 1);
  assert.equal(trackCalls[0].eventKey, 'auth_profile_completed');
});

test('timeline and hub handlers emit conference entry events before navigation', () => {
  const trackCalls = [];
  const analyticsStub = {
    EVENT_KEYS: {
      CONFERENCE_ENTRY_CLICK: 'conference_entry_click',
      CONFERENCE_MIDYEAR_HUB_PAGE_SHOW: 'conference_midyear_hub_page_show',
      CONFERENCE_HUB_ENTRY_CLICK: 'conference_hub_entry_click'
    },
    trackEvent(eventKey, payload) {
      trackCalls.push({ eventKey, payload });
    }
  };

  global.wx = {
    navigateTo() {}
  };

  const timelinePage = createPage('../pages/timeline/timeline', {
    [require.resolve('../utils/analytics')]: analyticsStub
  });
  const hubPage = createPage('../pages/midyear-hub/midyear-hub', {
    [require.resolve('../utils/analytics')]: analyticsStub
  });

  timelinePage.onOpenMidyearHub();
  hubPage.onShow();
  hubPage.onTapPrimaryEntry();

  delete global.wx;

  assert.equal(trackCalls[0].eventKey, 'conference_entry_click');
  assert.equal(trackCalls[1].eventKey, 'conference_midyear_hub_page_show');
  assert.equal(trackCalls[2].eventKey, 'conference_hub_entry_click');
  assert.equal(trackCalls[2].payload.ext.targetPage, 'admission');
});

test('admission, guide, and welfare pages emit page show metrics and welfare CTA metrics', async (t) => {
  const trackCalls = [];
  const analyticsStub = {
    EVENT_KEYS: {
      CONFERENCE_ADMISSION_PAGE_SHOW: 'conference_admission_page_show',
      CONFERENCE_GUIDE_PAGE_SHOW: 'conference_guide_page_show',
      CONFERENCE_WELFARE_PAGE_SHOW: 'conference_welfare_page_show'
    },
    trackPageShow(eventKey, payload) {
      trackCalls.push({ eventKey, payload });
    },
    trackWelfareTap(item) {
      trackCalls.push({ eventKey: 'mapped_welfare', payload: { welfareKey: item.welfareKey } });
    }
  };

  global.wx = {
    showToast() {}
  };

  const admissionPage = createPage('../pages/admission/admission', {
    [require.resolve('../utils/conference')]: {
      getAdmissionSnapshot: async () => ({ matchResult: 'none', matches: [] }),
      lookupAdmission: async () => ({ matchResult: 'none', matches: [] })
    },
    [require.resolve('../utils/admission-view')]: {
      buildAdmissionViewModel(data) {
        return data;
      }
    },
    [require.resolve('../utils/analytics')]: analyticsStub
  });
  const guidePage = createPage('../pages/guide/guide', {
    [require.resolve('../utils/conference')]: {
      getGuideData: async () => ({ title: '大会指南', blocks: [], previewImages: [] })
    },
    [require.resolve('../utils/analytics')]: analyticsStub
  });
  const welfarePage = createPage('../pages/welfare/welfare', {
    [require.resolve('../utils/conference')]: {
      getWelfareData: async () => ({ title: '进化岛福利', items: [] }),
      claimWelfare: async () => ({ claimStatus: 'preview' })
    },
    [require.resolve('../utils/welfare-view')]: {
      buildWelfareViewModel(payload) {
        return payload;
      }
    },
    [require.resolve('../utils/analytics')]: analyticsStub
  });

  admissionPage.onShow();
  guidePage.onShow();
  welfarePage.onShow();
  welfarePage.setData({
    viewModel: {
      title: '进化岛福利',
      items: [
        {
          welfareKey: 'trial-entry',
          buttonDisabled: false
        }
      ]
    }
  });
  await welfarePage.onTapClaim({
    currentTarget: {
      dataset: {
        key: 'trial-entry'
      }
    }
  });

  t.after(() => {
    delete global.wx;
  });

  assert.deepEqual(trackCalls.slice(0, 3).map((item) => item.eventKey), [
    'conference_admission_page_show',
    'conference_guide_page_show',
    'conference_welfare_page_show'
  ]);
  assert.equal(trackCalls[3].eventKey, 'mapped_welfare');
  assert.equal(trackCalls[3].payload.welfareKey, 'trial-entry');
});
