Component({
  properties: {
    oldUserLink: {
      type: String,
      value: ''
    },
    newUserLink: {
      type: String,
      value: ''
    }
  },

  methods: {
    // 老用户按钮点击
    onOldUserClick() {
      const link = this.data.oldUserLink;
      
      if (link) {
        // 实际项目中跳转到外部链接
        // wx.navigateTo({
        //   url: `/pages/webview/webview?url=${encodeURIComponent(link)}`
        // });
        console.log('老用户链接:', link);
        wx.showToast({
          title: '链接待配置',
          icon: 'none'
        });
      } else {
        wx.showToast({
          title: '链接待配置',
          icon: 'none'
        });
      }
    },

    // 新用户按钮点击
    onNewUserClick() {
      const link = this.data.newUserLink;
      
      if (link) {
        // 实际项目中跳转到外部链接
        // wx.navigateTo({
        //   url: `/pages/webview/webview?url=${encodeURIComponent(link)}`
        // });
        console.log('新用户链接:', link);
        wx.showToast({
          title: '链接待配置',
          icon: 'none'
        });
      } else {
        wx.showToast({
          title: '链接待配置',
          icon: 'none'
        });
      }
    }
  }
});
