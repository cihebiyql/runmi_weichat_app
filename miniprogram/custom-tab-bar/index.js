const DEFAULT_SECOND_PAGE = '/pages/liurun/liurun';
const TAB_PAGES = new Set(['/pages/timeline/timeline', '/pages/liurun/liurun']);

function normalizePagePath(path) {
  const raw = String(path || '').trim();
  if (!raw) return DEFAULT_SECOND_PAGE;
  if (raw.startsWith('/')) return raw;
  return `/${raw}`;
}

function buildSecondItem(tabBar = {}) {
  const secondType = ['webview', 'miniprogram', 'page'].includes(String(tabBar.secondType || ''))
    ? String(tabBar.secondType)
    : 'page';

  const item = {
    text: (typeof tabBar.secondText === 'string' && tabBar.secondText.trim()) ? tabBar.secondText.trim() : '知识红包',
    type: secondType
  };

  if (secondType === 'webview') {
    item.url = String(tabBar.secondUrl || '').trim();
    return item;
  }

  if (secondType === 'miniprogram') {
    item.appId = String(tabBar.secondAppId || '').trim();
    item.path = String(tabBar.secondPath || '').trim();
    return item;
  }

  const secondPath = normalizePagePath(tabBar.secondPagePath || DEFAULT_SECOND_PAGE);
  item.pagePath = secondPath === '/pages/chat/chat' ? DEFAULT_SECOND_PAGE : secondPath;
  return item;
}

Component({
  data: {
    selected: 0,
    list: [
      {
        pagePath: '/pages/timeline/timeline',
        text: '朋友圈',
        type: 'tab'
      },
      {
        pagePath: '/pages/liurun/liurun',
        text: '知识红包',
        type: 'page'
      }
    ]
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
      const app = getApp();
      if (!app || !app.loadAppConfig) return;
      try {
        const config = await app.loadAppConfig(force);
        const tabBar = config && config.tabBar ? config.tabBar : {};
        const rawFirstText = typeof tabBar.firstText === 'string' ? tabBar.firstText.trim() : '';
        const firstText = rawFirstText && rawFirstText !== '刘润朋友圈' ? rawFirstText : '朋友圈';
        const secondTab = buildSecondItem(tabBar);

        this.setData({
          list: [
            {
              pagePath: '/pages/timeline/timeline',
              text: firstText,
              type: 'tab'
            },
            secondTab
          ]
        });
      } catch (error) {
        // ignore config refresh errors
      }
    },

    onTapItem(e) {
      const index = Number(e.currentTarget.dataset.index || 0);
      const item = this.data.list[index];
      if (!item) return;

      if (item.type === 'page' || item.type === 'tab') {
        const targetPath = normalizePagePath(item.pagePath);
        if (TAB_PAGES.has(targetPath)) {
          if (index === this.data.selected) return;
          wx.switchTab({ url: targetPath });
          return;
        }
        wx.navigateTo({
          url: targetPath,
          fail: () => {
            wx.showToast({ title: '跳转失败', icon: 'none' });
          }
        });
        return;
      }

      if (item.type === 'webview') {
        const url = String(item.url || '').trim();
        if (!url) {
          wx.showToast({ title: '未配置链接', icon: 'none' });
          return;
        }
        wx.navigateTo({
          url: `/pages/webview/webview?url=${encodeURIComponent(url)}`,
          fail: () => {
            wx.showToast({ title: '跳转失败', icon: 'none' });
          }
        });
        return;
      }

      if (item.type === 'miniprogram') {
        const appId = String(item.appId || '').trim();
        if (!appId) {
          wx.showToast({ title: '未配置AppID', icon: 'none' });
          return;
        }
        wx.navigateToMiniProgram({
          appId,
          path: String(item.path || '').trim(),
          envVersion: 'release',
          fail: () => {
            wx.showToast({ title: '跳转失败', icon: 'none' });
          }
        });
      }
    }
  }
});
