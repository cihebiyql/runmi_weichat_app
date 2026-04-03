# Taro 专项要点（面向小程序）

## 目录结构
- src/app.tsx: 应用入口
- src/app.config.ts: 全局配置（pages/tabBar/subpackages 等）
- src/pages/: 页面目录（index.tsx + index.config.ts + index.scss）
- src/components/: 组件目录
- config/: 构建配置（dev/prod）

## 生命周期差异
- 页面生命周期通过 Hooks 使用：useDidShow/useDidHide/useReady/usePullDownRefresh/useReachBottom
- React 组件生命周期与 Hooks 同时生效（useEffect/useState 等）
- 应用生命周期通过 useLaunch/useAppShow/useAppHide

## 配置要点
- app.config.ts 配置 pages/tabBar/subpackages/preloadRule/window
- 页面级配置放在 page.config.ts 或 index.config.ts
- 可在 config/index.js 中配置编译目标与插件

## 开发注意
- 视图层使用 JSX，样式使用 scss/less 等预处理器
- 使用 Taro.* API 替代 wx.*，如 Taro.request/Taro.login
- 不直接写 WXML/WXSS，组件封装遵循 React 习惯
