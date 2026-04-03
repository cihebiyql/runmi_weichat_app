App({
  onLaunch() {
    // 初始化云开发
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力');
    } else {
      wx.cloud.init({
        traceUser: true,
      });
    }
    
    // 获取系统信息
    this.globalData.systemInfo = wx.getSystemInfoSync();
  },
  
  globalData: {
    userInfo: null,
    systemInfo: null,
    statusBarHeight: 0
  }
});
