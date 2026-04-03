Page({
  data: {
    url: ''
  },

  onLoad(options = {}) {
    const raw = options.url || '';
    const decoded = decodeURIComponent(raw);
    if (!decoded) {
      wx.showToast({ title: '缺少跳转链接', icon: 'none' });
      return;
    }
    this.setData({ url: decoded });
  }
});
