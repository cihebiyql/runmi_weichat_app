# uni-app 专项要点（面向小程序）

## 目录结构
- pages.json: 页面路由与窗口配置
- manifest.json: 应用信息与平台配置
- App.vue: 应用入口（onLaunch/onShow/onHide）
- main.js: 初始化入口
- pages/: 页面目录（单文件组件 .vue）
- components/: 组件目录
- static/: 静态资源
- uni.scss: 全局样式变量

## 生命周期差异
- 页面生命周期（在页面 .vue 中）：onLoad/onShow/onReady/onHide/onUnload
- 应用生命周期（在 App.vue 中）：onLaunch/onShow/onHide/onError
- 组件生命周期以 Vue 为主，页面级生命周期不会在普通组件中触发

## 配置要点
- pages.json 管理 pages/tabBar/subPackages/preloadRule/globalStyle
- manifest.json 里配置 mp-weixin（如 appid、权限、云开发等）
- 使用条件编译区分平台：#ifdef MP-WEIXIN / #endif

## 开发注意
- 优先使用 uni.* API，必要时再使用 wx.*（需条件编译与兼容判断）。
- 数据更新使用 Vue 响应式，不使用 setData。
- 样式单位仍以 rpx 为主，注意 wxss 与浏览器差异。
