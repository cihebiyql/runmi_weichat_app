Page({
  data: {
    claimed: false,
    moduleEnabled: true,
    memberEnabled: true,
    disabledReason: ''
  },

  onShow() {
    this.refreshConfig();
  },

  async refreshConfig(force = false) {
    const app = getApp();
    if (!app || !app.loadAppConfig) return;
    const config = await app.loadAppConfig(force);
    this.applyConfig(config);
    if (app.redirectToHomeOnce) {
      app.redirectToHomeOnce(this.route);
    }
  },

  applyConfig(config) {
    const modules = (config && config.modules) ? config.modules : {};
    const moduleEnabled = modules.member !== false;
    const memberEnabled = Boolean(config && config.member ? config.member.enabled : true);
    let disabledReason = '';
    if (!moduleEnabled) {
      disabledReason = '会员入口暂未开放';
    } else if (!memberEnabled) {
      disabledReason = '会员领取暂未开启';
    }
    this.setData({ moduleEnabled, memberEnabled, disabledReason });
  },

  onClaim() {
    if (!this.data.moduleEnabled || !this.data.memberEnabled) {
      wx.showToast({ title: '当前入口未开启', icon: 'none' });
      return;
    }
    if (this.data.claimed) return;
    this.setData({ claimed: true });
    wx.showToast({ title: '领取成功', icon: 'success' });
  }
});
