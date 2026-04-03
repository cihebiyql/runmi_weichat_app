const {
  getWelfareData,
  claimWelfare
} = require('../../utils/conference');
const {
  buildWelfareViewModel
} = require('../../utils/welfare-view');
const {
  enablePageShareMenu,
  createShareHandlers
} = require('../../utils/page-share');
const analytics = require('../../utils/analytics');

function withClaimingState(viewModel, claimingKeyMap = {}) {
  const sourceItems = Array.isArray(viewModel && viewModel.items) ? viewModel.items : [];

  return {
    ...(viewModel || {}),
    items: sourceItems.map((item) => ({
      ...item,
      isClaiming: Boolean(item && item.welfareKey && claimingKeyMap[item.welfareKey])
    }))
  };
}

function showToastMessage(message) {
  if (typeof wx !== 'undefined' && wx && typeof wx.showToast === 'function') {
    wx.showToast({
      title: message,
      icon: 'none'
    });
  }
}

Page({
  ...createShareHandlers({
    title: '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe\uff5c\u8fdb\u5316\u5c9b\u798f\u5229',
    path: '/pages/welfare/welfare',
    favoritesTitle: '\u8fdb\u5316\u5c9b\u798f\u5229',
    favoritesDescription: '\u67e5\u770b\u5e74\u4e2d\u5927\u8bfe\u76f8\u5173\u798f\u5229\u4e0e\u8d44\u6599'
  }),

  data: {
    loading: true,
    errorMessage: '',
    claimingKeyMap: {},
    viewModel: {
      title: '进化岛福利',
      items: []
    }
  },

  onShow() {
    analytics.trackPageShow(analytics.EVENT_KEYS.CONFERENCE_WELFARE_PAGE_SHOW, {
      scope: 'conference',
      pageKey: 'welfare'
    });
  },

  onLoad() {
    enablePageShareMenu();

    this.refresh();
  },

  async refresh() {
    this.setData({
      loading: true
    });

    try {
      const data = await getWelfareData();
      this.setData({
        loading: false,
        errorMessage: '',
        viewModel: withClaimingState(
          buildWelfareViewModel(data),
          this.data.claimingKeyMap
        )
      });
    } catch (error) {
      this.setData({
        loading: false,
        errorMessage: (error && error.message) || '福利页加载失败'
      });
    }
  },

  async onTapClaim(event) {
    const welfareKey = event && event.currentTarget && event.currentTarget.dataset
      ? event.currentTarget.dataset.key
      : '';
    const claimingKeyMap = {
      ...(this.data.claimingKeyMap || {})
    };
    const currentItem = Array.isArray(this.data.viewModel && this.data.viewModel.items)
      ? this.data.viewModel.items.find((item) => item && item.welfareKey === welfareKey)
      : null;

    if (!welfareKey || claimingKeyMap[welfareKey] || (currentItem && currentItem.buttonDisabled)) {
      return;
    }

    claimingKeyMap[welfareKey] = true;
    this.setData({
      claimingKeyMap,
      viewModel: withClaimingState(this.data.viewModel, claimingKeyMap)
    });

    try {
      analytics.trackWelfareTap(currentItem || { welfareKey });
      const result = await claimWelfare({ welfareKey });

      if (result && result.claimStatus === 'preview') {
        showToastMessage(result.toastMessage || (currentItem && currentItem.buttonText) || '查看说明');
        return;
      }

      await this.refresh();
    } catch (error) {
      showToastMessage((error && error.message) || '领取失败');
    } finally {
      const nextClaimingKeyMap = {
        ...(this.data.claimingKeyMap || {})
      };

      delete nextClaimingKeyMap[welfareKey];
      this.setData({
        claimingKeyMap: nextClaimingKeyMap,
        viewModel: withClaimingState(this.data.viewModel, nextClaimingKeyMap)
      });
    }
  }
});
