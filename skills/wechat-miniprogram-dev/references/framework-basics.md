# 框架与渲染基础
- WXML 描述结构，WXSS 描述样式，JS 负责逻辑，JSON 负责配置。
- 使用 rpx 实现响应式布局；WXSS 支持的特性以官方文档为准。
- 运行环境不是浏览器，平台能力通过 wx API 访问。

# 数据绑定与模板
- 使用 {{ }} 进行数据绑定。
- 条件与列表: wx:if / wx:for / wx:show / wx:key。
- 可使用 <template> 及 import/include 复用模板片段。

# 事件系统
- 事件绑定使用 bind*（冒泡）和 catch*（阻止冒泡）。
- 通过 data-* 传递 dataset 数据。

# 生命周期（非穷尽）
App: onLaunch, onShow, onHide, onError
Page: onLoad, onShow, onReady, onHide, onUnload, onPullDownRefresh, onReachBottom, onShareAppMessage
Component: lifetimes(created/attached/ready/detached), pageLifetimes(show/hide/resize)

# 数据更新
- data 是渲染源，必须用 setData 更新。
- 避免在高频场景中大体量 setData。

# 组件开发
- 使用 Component() 声明 properties/data/methods/observers。
- 使用 slot/relations 等能力前先查官方组件文档。

# WXS
- WXS 适用于视图层轻量计算，不参与数据驱动渲染。
