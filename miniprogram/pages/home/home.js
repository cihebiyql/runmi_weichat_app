const analytics = require('../../utils/analytics');
const conference = require('../../utils/conference');
const {
  createShareHandlers,
  enablePageShareMenu
} = require('../../utils/page-share');
const {
  HOME_MODE_MIDYEAR,
  buildMidyearHomeViewModel,
  normalizeHomeMode,
  TIMELINE_HOME_URL
} = require('../../utils/home-view');

const OPEN_PAGE_FAIL_MESSAGE = '\u9875\u9762\u6253\u5f00\u5931\u8d25\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5';
const DISABLED_ENTRY_MESSAGE = '\u5f53\u524d\u5165\u53e3\u6682\u672a\u5f00\u653e';

const shareHandlers = createShareHandlers({
  title: '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe',
  path: '/pages/home/home',
  imageUrl: '/assets/share/midyear-share-cover.jpg',
  favoritesTitle: '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe',
  favoritesDescription: '\u67e5\u770b\u5927\u4f1a\u9996\u9875\u3001\u5165\u573a\u4fe1\u606f\u3001\u6307\u5357\u4e0e\u798f\u5229\u5165\u53e3'
});

function findSecondaryEntry(entries = [], key = '') {
  return entries.find((item) => item && item.key === key) || null;
}

Page({
  data: {
    loading: true,
    homeMode: 'timeline',
    viewModel: buildMidyearHomeViewModel()
  },

  async onLoad() {
    enablePageShareMenu();
    await this.bootstrap(true);
  },

  onShow() {
    this.updateTabBarSelection(0);
  },

  updateTabBarSelection(selected) {
    if (typeof this.getTabBar !== 'function') return;
    const tabBar = this.getTabBar();
    if (!tabBar || typeof tabBar.setData !== 'function') return;
    tabBar.setData({ selected });
  },

  async bootstrap(force = false) {
    const app = getApp();
    const config = app && app.loadAppConfig
      ? await app.loadAppConfig(force)
      : { homeTab: 'timeline' };
    const homeMode = normalizeHomeMode(config && config.homeTab);

    this.setData({ homeMode });

    if (homeMode !== HOME_MODE_MIDYEAR) {
      this.redirectToTimeline();
      return;
    }

    if (typeof wx !== 'undefined' && wx && typeof wx.setNavigationBarTitle === 'function') {
      wx.setNavigationBarTitle({ title: '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe' });
    }

    const homeData = await conference.getHomeData();
    const viewModel = buildMidyearHomeViewModel(homeData);
    this.setData({
      homeMode,
      viewModel,
      loading: false
    });

    analytics.trackEvent(analytics.EVENT_KEYS.CONFERENCE_HOME_PAGE_SHOW, {
      scope: 'conference',
      pageKey: 'home',
      source: 'page_show'
    });
  },

  redirectToTimeline() {
    this.setData({ loading: false });
    if (typeof wx !== 'undefined' && wx && typeof wx.switchTab === 'function') {
      wx.switchTab({ url: TIMELINE_HOME_URL });
    }
  },

  showToast(title) {
    if (typeof wx === 'undefined' || !wx || typeof wx.showToast !== 'function') return;
    wx.showToast({
      title,
      icon: 'none'
    });
  },

  showOpenPageFailure() {
    this.showToast(OPEN_PAGE_FAIL_MESSAGE);
  },

  onTapPrimaryEntry() {
    this.openEntry(this.data.viewModel.primaryEntry, 'primary');
  },

  onTapSecondaryEntry(event) {
    const key = event && event.currentTarget && event.currentTarget.dataset
      ? event.currentTarget.dataset.key
      : '';
    this.openEntry(findSecondaryEntry(this.data.viewModel.secondaryEntries, key), 'secondary');
  },

  openEntry(entry, slot = 'secondary') {
    if (!entry) {
      this.showOpenPageFailure();
      return;
    }

    if (entry.enabled === false) {
      this.showToast(DISABLED_ENTRY_MESSAGE);
      return;
    }

    analytics.trackEvent(analytics.EVENT_KEYS.CONFERENCE_HOME_ENTRY_CLICK, {
      scope: 'conference',
      pageKey: 'home',
      source: 'click',
      ext: {
        entryKey: entry.key,
        slot
      }
    });

    if (entry.url === TIMELINE_HOME_URL) {
      wx.switchTab({ url: entry.url });
      return;
    }

    wx.navigateTo({
      url: entry.url,
      fail: () => {
        this.showOpenPageFailure();
      }
    });
  },

  ...shareHandlers
});
