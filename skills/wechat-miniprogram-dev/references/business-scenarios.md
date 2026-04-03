# 业务场景速查（API/组件/注意事项）

## 电商/交易
- 常用 API: wx.requestPayment, wx.requestSubscribeMessage, wx.request, wx.uploadFile
- 常用组件: view/image/text/button/form/picker
- 注意事项:
  - 支付参数必须由服务端签名返回，客户端仅负责调用。
  - 订单状态建议与订阅消息联动，避免频繁轮询。
  - 商品列表注意首屏渲染与图片体积。

## 内容/社区/资讯
- 常用 API: wx.request, wx.previewImage, wx.chooseImage, wx.chooseVideo
- 常用组件: rich-text, swiper, scroll-view
- 注意事项:
  - 图片/视频需压缩与懒加载，避免首屏卡顿。
  - 列表加载建议分页 + 下拉刷新/触底加载。

## 到店/本地服务
- 常用 API: wx.getLocation, wx.openLocation, wx.chooseLocation, wx.scanCode
- 常用组件: map, view, form
- 注意事项:
  - 无定位权限时提供手动选择地址入口。
  - 地图与位置需考虑精度与耗电。

## 教育/课程
- 常用 API: wx.createInnerAudioContext, wx.openDocument
- 常用组件: video, scroll-view
- 注意事项:
  - 直播组件/能力需平台资质与审核。
  - 长视频与课件需处理断点续播与缓存。

## 工具/效率
- 常用 API: wx.openDocument, wx.getFileSystemManager, wx.setClipboardData, wx.scanCode
- 常用组件: form/input/textarea
- 注意事项:
  - 文件缓存要有清理策略，避免占用过大。
  - 重要操作需二次确认与失败提示。

## 会员/账号
- 常用 API: wx.login, wx.getUserProfile, wx.getSetting, wx.openSetting
- 常用组件: button/form
- 注意事项:
  - 用户信息需明确用途并获得授权；避免静默获取。
  - 登录态与业务态分离，避免前端长期缓存敏感信息。

# 示例代码
## 列表分页加载
```js
Page({
  data: { page: 1, list: [] },
  onReachBottom() {
    this.loadMore()
  },
  loadMore() {
    const page = this.data.page + 1
    wx.request({
      url: 'https://api.example.com/list',
      data: { page },
      success: (res) => {
        this.setData({
          page,
          list: this.data.list.concat(res.data.items || [])
        })
      }
    })
  }
})
```

## 位置授权与兜底
```js
wx.getLocation({
  type: 'gcj02',
  success: (res) => {
    // 使用位置
  },
  fail: () => {
    wx.showModal({
      title: '需要定位权限',
      content: '请在设置中开启定位权限',
      success: (modal) => {
        if (modal.confirm) {
          wx.openSetting()
        }
      }
    })
  }
})
```
