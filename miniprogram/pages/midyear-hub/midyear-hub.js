const analytics = require('../../utils/analytics');
const { createShareHandlers, enablePageShareMenu } = require('../../utils/page-share');

const OPEN_PAGE_FAIL_MESSAGE = '\u9875\u9762\u6253\u5f00\u5931\u8d25\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5';

const shareHandlers = createShareHandlers({
  title: '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe',
  path: '/pages/midyear-hub/midyear-hub',
  favoritesTitle: '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe',
  favoritesDescription: '\u67e5\u770b\u5927\u4f1a\u5165\u53e3\u3001\u5165\u573a\u4fe1\u606f\u3001\u6307\u5357\u4e0e\u798f\u5229'
});

Page({
  data: {
    title: '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe',
    subtitle: '\u5148\u786e\u8ba4\u7968\u52a1\u4e0e\u5165\u573a\u4fe1\u606f\uff0c\u518d\u67e5\u770b\u5927\u4f1a\u6307\u5357\u548c\u798f\u5229\u8bf4\u660e',
    primaryEntry: {
      key: 'admission',
      title: '\u6211\u7684\u5165\u573a',
      description: '\u5148\u67e5\u7968\u52a1\u3001\u5ea7\u4f4d\u4e0e\u5165\u573a\u4fe1\u606f',
      ctaText: '\u7acb\u5373\u67e5\u770b',
      url: '/pages/admission/admission'
    },
    secondaryEntries: [
      {
        key: 'guide',
        title: '\u5927\u4f1a\u6307\u5357',
        description: '\u67e5\u770b\u65f6\u95f4\u5730\u70b9\u3001\u5165\u573a\u89c4\u5219\u3001\u4ea4\u901a\u4f4f\u5bbf\u4e0e\u53d1\u7968\u9000\u6b3e',
        ctaText: '\u67e5\u770b\u6307\u5357',
        url: '/pages/guide/guide'
      },
      {
        key: 'welfare',
        title: '\u798f\u5229\u9886\u53d6',
        description: '\u67e5\u770b\u4f1a\u540e\u8d44\u6599\u3001\u670d\u52a1\u652f\u6301\u3001\u8bd5\u5b66\u5165\u53e3\u4e0e\u540e\u7eed\u627f\u63a5',
        ctaText: '\u67e5\u770b\u798f\u5229',
        url: '/pages/welfare/welfare'
      }
    ]
  },

  onShow() {
    analytics.trackEvent(analytics.EVENT_KEYS.CONFERENCE_MIDYEAR_HUB_PAGE_SHOW, {
      scope: 'conference',
      pageKey: 'midyear_hub',
      source: 'page_show'
    });
  },

  onLoad() {
    enablePageShareMenu();
  },

  onTapPrimaryEntry() {
    analytics.trackEvent(analytics.EVENT_KEYS.CONFERENCE_HUB_ENTRY_CLICK, {
      scope: 'conference',
      pageKey: 'midyear_hub',
      source: 'click',
      ext: {
        targetPage: 'admission'
      }
    });
    this.navigateToPage(this.data.primaryEntry.url);
  },

  onTapSecondaryEntry(event) {
    const url = event && event.currentTarget && event.currentTarget.dataset
      ? event.currentTarget.dataset.url
      : undefined;
    const normalizedUrl = typeof url === 'string' ? url.trim() : '';

    if (normalizedUrl) {
      analytics.trackEvent(analytics.EVENT_KEYS.CONFERENCE_HUB_ENTRY_CLICK, {
        scope: 'conference',
        pageKey: 'midyear_hub',
        source: 'click',
        ext: {
          targetPage: normalizedUrl.replace('/pages/', '').replace(/\/.+$/, '')
        }
      });
    }

    this.navigateToPage(url);
  },

  showOpenPageFailure() {
    if (typeof wx !== 'undefined' && wx && typeof wx.showToast === 'function') {
      wx.showToast({
        title: OPEN_PAGE_FAIL_MESSAGE,
        icon: 'none'
      });
    }
  },

  navigateToPage(url) {
    const normalizedUrl = typeof url === 'string' ? url.trim() : '';

    if (!normalizedUrl) {
      this.showOpenPageFailure();
      return;
    }

    wx.navigateTo({
      url: normalizedUrl,
      fail: () => {
        this.showOpenPageFailure();
      }
    });
  },

  ...shareHandlers
});
