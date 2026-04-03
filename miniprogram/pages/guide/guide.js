const { getGuideData } = require('../../utils/conference');
const {
  enablePageShareMenu,
  createShareHandlers
} = require('../../utils/page-share');
const analytics = require('../../utils/analytics');

Page({
  ...createShareHandlers({
    title: '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe\uff5c\u5927\u4f1a\u6307\u5357',
    path: '/pages/guide/guide',
    favoritesTitle: '\u5927\u4f1a\u6307\u5357',
    favoritesDescription: '\u67e5\u770b\u4f1a\u52a1\u5b89\u6392\u3001FAQ \u4e0e\u73b0\u573a\u8bf4\u660e'
  }),

  data: {
    loading: true,
    errorMessage: '',
    viewModel: {
      title: '\u5927\u4f1a\u6307\u5357',
      subtitle: '',
      blocks: [],
      previewImages: []
    }
  },

  onShow() {
    analytics.trackPageShow(analytics.EVENT_KEYS.CONFERENCE_GUIDE_PAGE_SHOW, {
      scope: 'conference',
      pageKey: 'guide'
    });
  },

  async onLoad() {
    enablePageShareMenu();

    try {
      const data = await getGuideData();
      this.setData({
        loading: false,
        errorMessage: '',
        viewModel: data
      });
    } catch (error) {
      this.setData({
        loading: false,
        errorMessage: (error && error.message) || '\u5927\u4f1a\u6307\u5357\u52a0\u8f7d\u5931\u8d25'
      });
    }
  },

  onPreviewImage(event) {
    const current =
      event && event.currentTarget && event.currentTarget.dataset
        ? event.currentTarget.dataset.current
        : '';
    const urls =
      this.data &&
      this.data.viewModel &&
      Array.isArray(this.data.viewModel.previewImages)
        ? this.data.viewModel.previewImages
        : [];

    if (
      !current ||
      urls.length === 0 ||
      urls.indexOf(current) === -1 ||
      typeof wx === 'undefined' ||
      !wx ||
      typeof wx.previewImage !== 'function'
    ) {
      return;
    }

    wx.previewImage({
      current,
      urls
    });
  }
});
