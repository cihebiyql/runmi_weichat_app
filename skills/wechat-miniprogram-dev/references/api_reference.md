# 官方文档入口
- 小程序设计指南: https://developers.weixin.qq.com/miniprogram/design/index.html
- 小程序开发教程/框架: https://developers.weixin.qq.com/miniprogram/dev/framework/
- 组件参考: https://developers.weixin.qq.com/miniprogram/dev/component/
- API 参考: https://developers.weixin.qq.com/miniprogram/dev/api/
- 开发者工具: https://developers.weixin.qq.com/miniprogram/dev/devtools/devtools.html
- 云开发(可选): https://developers.weixin.qq.com/miniprogram/dev/wxcloud/basis/getting-started.html
- 云托管(可选): https://developers.weixin.qq.com/miniprogram/dev/wxcloudrun/src/basic/intro.html

# 基本开发要求（摘要）
- 使用 WXML/WXSS/JS/JSON 组织结构、样式、逻辑与配置。
- 在 app.json 注册 pages；路由由 pages 列表驱动。
- 使用 App()/Page()/Component() 注册逻辑与生命周期。
- 使用 setData 更新数据并触发渲染。
- 使用 {{ }} 绑定数据，wx:if/wx:for 控制渲染，bind/catch 绑定事件。
- 运行环境不是浏览器；平台能力通过 wx API 获取。
- 使用 rpx 做响应式布局；遵守 WXSS 支持范围。
- 涉及用户数据时需遵循授权与隐私规范。
- 以基础库版本为准，使用 wx.canIUse 做能力检测。

# API 分类速查（非穷尽）
## 基础与运行环境
- App(), Page(), Component()
- wx.getSystemInfo / wx.getSystemInfoSync
- wx.canIUse
- wx.getUpdateManager
- wx.getLogManager

## 路由与页面
- wx.navigateTo, wx.redirectTo, wx.switchTab, wx.reLaunch, wx.navigateBack

## 网络
- wx.request
- wx.uploadFile, wx.downloadFile
- wx.connectSocket, wx.onSocketOpen, wx.onSocketMessage, wx.sendSocketMessage

## 数据缓存
- wx.setStorage, wx.getStorage, wx.removeStorage, wx.clearStorage

## 文件与本地资源
- wx.getFileSystemManager
- wx.openDocument, wx.saveFile, wx.getSavedFileList, wx.removeSavedFile

## 媒体
- wx.chooseImage, wx.previewImage, wx.getImageInfo, wx.saveImageToPhotosAlbum
- wx.chooseVideo, wx.chooseMedia
- wx.getRecorderManager, wx.createInnerAudioContext

## 位置与地图
- wx.getLocation, wx.chooseLocation, wx.openLocation

## 设备与能力
- wx.getNetworkType, wx.onNetworkStatusChange
- wx.setClipboardData, wx.getClipboardData
- wx.onAccelerometerChange, wx.onCompassChange
- wx.vibrateShort, wx.vibrateLong
- wx.scanCode

## 界面与交互
- wx.showToast, wx.showModal, wx.showActionSheet, wx.showLoading, wx.hideLoading
- wx.setNavigationBarTitle, wx.setNavigationBarColor
- wx.showTabBar, wx.hideTabBar, wx.setTabBarItem

## 开放能力与用户
- wx.login
- wx.getUserProfile
- wx.getSetting, wx.authorize, wx.openSetting
- wx.requestSubscribeMessage
- wx.requestPayment
- wx.openCustomerServiceChat

## 云开发（可选）
- wx.cloud.init, wx.cloud.callFunction, wx.cloud.database, wx.cloud.uploadFile

# 业务方向常用 API（按场景）
## 电商/交易
- 订单与支付: wx.requestPayment, wx.requestSubscribeMessage
- 物流/地址: 位置相关 API 与地图能力（详见官方文档）
- 注意: 支付参数由服务端签名返回；交易链路需处理失败与重试。

## 内容/社区/资讯
- 资源展示: wx.previewImage, wx.chooseImage, wx.chooseVideo
- 分享与传播: onShareAppMessage / onShareTimeline
- 注意: 图片与视频需压缩与分辨率控制，避免首屏阻塞。

## 到店/本地服务
- 位置与导航: wx.getLocation, wx.openLocation, wx.chooseLocation
- 扫码/核销: wx.scanCode
- 注意: 位置权限需用户授权；落地页需容错无权限场景。

## 教育/课程
- 音视频: wx.createInnerAudioContext, video 组件相关 API
- 资料打开: wx.openDocument
- 注意: 直播能力需平台资质与审核。

## 工具/效率
- 文件处理: wx.openDocument, wx.getFileSystemManager
- 剪贴板/扫描: wx.setClipboardData, wx.scanCode
- 注意: 文件路径与缓存需清理策略。

## 会员/账号
- 登录: wx.login + 自有服务端换取会话
- 授权: wx.getUserProfile / wx.authorize / wx.openSetting
- 注意: 用户信息需明确用途与合规展示。

# 示例代码（精简）
## 登录换取会话
```js
wx.login({
  success: ({ code }) => {
    wx.request({
      url: 'https://api.example.com/session',
      method: 'POST',
      data: { code },
      success: (res) => {
        // 处理登录态
      },
      fail: () => {
        wx.showToast({ title: '网络异常', icon: 'none' })
      }
    })
  },
  fail: () => {
    wx.showToast({ title: '登录失败', icon: 'none' })
  }
})
```

## 订阅消息 + 支付
```js
wx.requestSubscribeMessage({
  tmplIds: ['TEMPLATE_ID'],
  success: () => {
    // 向服务端请求预支付参数
    wx.request({
      url: 'https://api.example.com/pay',
      method: 'POST',
      success: (res) => {
        const pay = res.data
        wx.requestPayment({
          timeStamp: pay.timeStamp,
          nonceStr: pay.nonceStr,
          package: pay.package,
          signType: pay.signType || 'RSA',
          paySign: pay.paySign,
          success: () => {},
          fail: () => {}
        })
      }
    })
  }
})
```

## 选择图片并上传
```js
wx.chooseImage({
  count: 1,
  success: (res) => {
    const filePath = res.tempFilePaths[0]
    wx.uploadFile({
      url: 'https://api.example.com/upload',
      filePath,
      name: 'file',
      success: () => {},
      fail: () => {}
    })
  }
})
```
