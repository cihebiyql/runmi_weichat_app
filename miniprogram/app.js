const auth = require('./utils/auth');
const analytics = require('./utils/analytics');
const {
  getHomeLaunchUrl,
  normalizeHomeMode
} = require('./utils/home-view');

App({
  onLaunch() {
    const envId = 'cloud1-2g03b7kc5ac8bbb8';

    // 初始化云开发
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力');
    } else {
      wx.cloud.init({
        env: envId,
        traceUser: true,
      });
    }

    this.globalData.envId = envId;

    if (wx.cloud && wx.cloud.callFunction) {
      wx.cloud.callFunction({
        name: 'getOpenId',
        config: {
          env: envId
        }
      }).then((res) => {
        const result = res && res.result ? res.result : {};
        this.globalData.openid = result.openid || '';
        console.log('CloudBase env check:', {
          envId,
          functionEnv: result.env || '',
          appid: result.appid || ''
        });
      }).catch((err) => {
        console.warn('CloudBase env check failed:', err);
      });
    }

    this.loadAppConfig();
    this.restoreUserProfile();

    // 获取系统信息（兼容新版 API）
    const systemInfo = {};

    if (wx.getDeviceInfo) {
      systemInfo.deviceInfo = wx.getDeviceInfo();
    }

    if (wx.getWindowInfo) {
      systemInfo.windowInfo = wx.getWindowInfo();
    }

    if (wx.getAppBaseInfo) {
      systemInfo.appBaseInfo = wx.getAppBaseInfo();
    }

    if (wx.getSystemSetting) {
      systemInfo.systemSetting = wx.getSystemSetting();
    }

    if (wx.getAppAuthorizeSetting) {
      systemInfo.appAuthorizeSetting = wx.getAppAuthorizeSetting();
    }

    this.globalData.systemInfo = systemInfo;
  },

  onShow() {
    analytics.trackEvent(analytics.EVENT_KEYS.APP_VISIT, {
      scope: 'global',
      pageKey: 'app',
      source: 'app_show'
    });
  },

  restoreUserProfile() {
    const profile = auth.getStoredProfile();
    if (auth.isProfileValid(profile)) {
      this.globalData.userProfile = profile;
      auth.syncUserDoc(profile);
      return;
    }
    if (profile) {
      auth.clearProfile();
    }
    this.globalData.userProfile = null;
  },

  defaultAppConfig() {
    return {
      homeTab: 'timeline',
      modules: {
        timeline: true,
        chat: false,
        member: false
      },
      adminEntry: false,
      ai: {
        enabled: false,
        systemPrompt: '',
        apiBase: '',
        model: '',
        temperature: 0.7
      },
      member: {
        enabled: true
      },
      tabBar: {
        firstText: '朋友圈',
        secondText: '知识红包',
        secondType: 'page',
        secondUrl: '',
        secondAppId: '',
        secondPath: '',
        secondPagePath: '/pages/liurun/liurun'
      },
      cover: {
        imageFileId: '',
        imageUrl: ''
      },
      redPacket: {
        imageFileId: '',
        imageUrl: ''
      }
    };
  },

  mergeAppConfig(patch = {}) {
    const base = this.defaultAppConfig();
    return {
      ...base,
      ...patch,
      modules: {
        ...base.modules,
        ...(patch && patch.modules ? patch.modules : {})
      },
      ai: {
        ...base.ai,
        ...(patch && patch.ai ? patch.ai : {})
      },
      member: {
        ...base.member,
        ...(patch && patch.member ? patch.member : {})
      },
      tabBar: {
        ...base.tabBar,
        ...(patch && patch.tabBar ? patch.tabBar : {})
      },
      cover: {
        ...base.cover,
        ...(patch && patch.cover ? patch.cover : {})
      },
      redPacket: {
        ...base.redPacket,
        ...(patch && patch.redPacket ? patch.redPacket : {})
      }
    };
  },

  loadAppConfig(force = false) {
    if (!force && this.globalData.appConfig) {
      return Promise.resolve(this.globalData.appConfig);
    }

    if (this._configLoading) return this._configLoading;

    if (!wx.cloud || !wx.cloud.callFunction) {
      const fallback = this.mergeAppConfig(this.globalData.appConfig || {});
      this.globalData.appConfig = fallback;
      return Promise.resolve(fallback);
    }

    const envId = this.globalData.envId;
    this._configLoading = wx.cloud.callFunction({
      name: 'config',
      data: {
        action: 'get'
      },
      config: { env: envId }
    }).then((res) => {
      const result = res && res.result ? res.result : {};
      const config = result.code === 0 && result.data
        ? this.mergeAppConfig(result.data)
        : this.defaultAppConfig();
      this.globalData.appConfig = config;
      this._configLoading = null;
      return config;
    }).catch((err) => {
      console.warn('load config failed:', err);
      const fallback = this.mergeAppConfig(this.globalData.appConfig || {});
      this.globalData.appConfig = fallback;
      this._configLoading = null;
      return fallback;
    });

    return this._configLoading;
  },

  redirectToHomeOnce(currentRoute) {
    const config = this.globalData.appConfig || this.defaultAppConfig();
    const targetUrl = this.getHomePageUrl(config);
    const normalizedRoute = String(currentRoute || '').replace(/^\//, '');
    const normalizedTarget = String(targetUrl || '').replace(/^\//, '');
    if (!normalizedTarget || normalizedRoute === normalizedTarget) {
      return;
    }
    wx.switchTab({ url: targetUrl });
  },

  getHomePageUrl(config = null) {
    const nextConfig = config || this.globalData.appConfig || this.defaultAppConfig();
    return getHomeLaunchUrl(nextConfig);
  },

  getHomeMode(config = null) {
    const nextConfig = config || this.globalData.appConfig || this.defaultAppConfig();
    return normalizeHomeMode(nextConfig.homeTab);
  },
  
  globalData: {
    envId: 'cloud1-2g03b7kc5ac8bbb8',
    openid: '',
    userInfo: null,
    userProfile: null,
    systemInfo: null,
    appConfig: null
  }
});

