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

const OPEN_PAGE_FAIL_MESSAGE = '页面打开失败，请稍后重试';
const DISABLED_ENTRY_MESSAGE = '当前入口暂未开放';

const shareHandlers = createShareHandlers({
  title: '刘润年中大课',
  path: '/pages/home/home',
  favoritesTitle: '刘润年中大课',
  favoritesDescription: '查看大会首页、入场信息、指南与福利入口'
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
      wx.setNavigationBarTitle({ title: '刘润年中大课' });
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

  onTapMomentsBanner() {
    const banner = this.data.viewModel.momentsBanner;
    analytics.trackEvent(analytics.EVENT_KEYS.CONFERENCE_HOME_MOMENTS_BANNER_CLICK, {
      scope: 'conference',
      pageKey: 'home',
      source: 'click',
      ext: {
        targetPage: 'timeline'
      }
    });

    if (!banner || banner.url !== TIMELINE_HOME_URL) {
      this.showOpenPageFailure();
      return;
    }

    wx.switchTab({ url: TIMELINE_HOME_URL });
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
