const analytics = require('../../utils/analytics');
const {
  createShareHandlers,
  enablePageShareMenu
} = require('../../utils/page-share');
const detailContent = require('../../data/conference/detail-content');
const {
  buildMidyearDetailViewModel
} = require('../../utils/detail-view');

const OPEN_PAGE_FAIL_MESSAGE = '\u9875\u9762\u6253\u5f00\u5931\u8d25\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5';

const shareHandlers = createShareHandlers({
  title: '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe\uff5c\u5927\u4f1a\u8be6\u60c5',
  path: '/pages/midyear-detail/midyear-detail',
  favoritesTitle: '\u5927\u4f1a\u8be6\u60c5',
  favoritesDescription: '\u67e5\u770b\u5927\u4f1a\u4ecb\u7ecd\u3001\u8bfe\u7a0b\u4eae\u70b9\u4e0e\u53c2\u4f1a\u5165\u53e3'
});

function buildViewModel() {
  return buildMidyearDetailViewModel(detailContent);
}

function normalizeUrl(url) {
  return typeof url === 'string' ? url.trim() : '';
}

Page({
  ...shareHandlers,

  data: {
    viewModel: buildViewModel()
  },

  onLoad() {
    enablePageShareMenu();
    this.setData({
      viewModel: buildViewModel()
    });
  },

  onShow() {
    analytics.trackPageShow(analytics.EVENT_KEYS.CONFERENCE_MIDYEAR_DETAIL_PAGE_SHOW, {
      scope: 'conference',
      pageKey: 'midyear_detail'
    });
  },

  onTapAction(event) {
    const url = normalizeUrl(
      event && event.currentTarget && event.currentTarget.dataset
        ? event.currentTarget.dataset.url
        : ''
    );

    if (!url) {
      this.showOpenPageFailure();
      return;
    }

    analytics.trackEvent(analytics.EVENT_KEYS.CONFERENCE_MIDYEAR_DETAIL_CTA_CLICK, {
      scope: 'conference',
      pageKey: 'midyear_detail',
      source: 'click',
      ext: {
        targetUrl: url
      }
    });

    if (typeof wx === 'undefined' || !wx || typeof wx.navigateTo !== 'function') {
      this.showOpenPageFailure();
      return;
    }

    wx.navigateTo({
      url,
      fail: () => {
        this.showOpenPageFailure();
      }
    });
  },

  showOpenPageFailure() {
    if (typeof wx === 'undefined' || !wx || typeof wx.showToast !== 'function') {
      return;
    }

    wx.showToast({
      title: OPEN_PAGE_FAIL_MESSAGE,
      icon: 'none'
    });
  }
});
