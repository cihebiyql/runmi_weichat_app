# 项目结构（原生）
- 必备: app.js, app.json, app.wxss
- 推荐: sitemap.json, project.config.json, project.private.config.json
- pages/ 页面目录；每个页面通常包含 .js/.wxml/.wxss/.json
- components/ 自定义组件目录；component.json 需设置 "component": true
- utils/ 通用工具与共享模块
- assets/ 静态资源

# app.json 关键项
- pages: 页面路径列表（必填，首项为首页）
- window: 全局窗口样式（标题、背景、下拉刷新等）
- tabBar: 底部标签栏
- usingComponents: 全局自定义组件注册
- subpackages: 分包配置（root + pages）
- preloadRule: 预下载分包规则
- networkTimeout: 网络超时设置
- permission: 权限说明

# page.json 关键项
- navigationBarTitleText, navigationStyle
- usingComponents
- backgroundColor, enablePullDownRefresh, onReachBottomDistance

# component.json 关键项
- component: true
- usingComponents
- styleIsolation, multipleSlots, addGlobalClass

# 其他说明
- project.config.json 由开发者工具维护，包含 appid、编译配置等。
- 若配置 miniprogramRoot，项目根目录需相应调整。
- 分包与包体大小限制以官方文档为准。
