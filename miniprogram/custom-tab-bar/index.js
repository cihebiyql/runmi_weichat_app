const {
  HOME_MODE_MIDYEAR,
  HOME_SHELL_URL,
  TIMELINE_HOME_URL,
  normalizeHomeMode
} = require('../utils/home-view');

const FALLBACK_PAGE = TIMELINE_HOME_URL;
const TAB_PAGES = new Set([HOME_SHELL_URL, TIMELINE_HOME_URL]);

function normalizePagePath(path) {
  const raw = String(path || '').trim();
  if (!raw) return FALLBACK_PAGE;
  if (raw.startsWith('/')) return raw;
  return `/${raw}`;
}

function buildTabList(config = {}) {
  const homeMode = normalizeHomeMode(config.homeTab);
  const midyearTab = {
    pagePath: HOME_SHELL_URL,
    text: '\u5e74\u4e2d\u5927\u8bfe',
    type: 'tab'
  };
  const timelineTab = {
    pagePath: TIMELINE_HOME_URL,
    text: '\u5218\u6da6\u670b\u53cb\u5708',
    type: 'tab'
  };

  return homeMode === HOME_MODE_MIDYEAR
    ? [midyearTab, timelineTab]
    : [timelineTab, midyearTab];
}

Component({
  data: {
    selected: 0,
    list: buildTabList({ homeTab: 'timeline' })
  },

  lifetimes: {
    attached() {
      this.refreshFromConfig();
    }
  },

  pageLifetimes: {
    show() {
      this.refreshFromConfig();
    }
  },

  methods: {
    async refreshFromConfig(force = false) {
      const app = typeof getApp === 'function' ? getApp() : null;
      if (!app || typeof app.loadAppConfig !== 'function') return;

      try {
        const config = await app.loadAppConfig(force);
        this.setData({
          list: buildTabList(config || {})
        });
      } catch (error) {
        // ignore config refresh errors
      }
    },

    onTapItem(e) {
      const index = Number(e.currentTarget.dataset.index || 0);
      const item = this.data.list[index];
      if (!item) return;

      const targetPath = normalizePagePath(item.pagePath);
      if (!TAB_PAGES.has(targetPath)) return;
      if (index === this.data.selected) return;

      wx.switchTab({
        url: targetPath,
        fail: () => {
          if (typeof wx !== 'undefined' && wx && typeof wx.showToast === 'function') {
            wx.showToast({
              title: '\u9875\u9762\u6253\u5f00\u5931\u8d25',
              icon: 'none'
            });
          }
        }
      });
    }
  }
});
