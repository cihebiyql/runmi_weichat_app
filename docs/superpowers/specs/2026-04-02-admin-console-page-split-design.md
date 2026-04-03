# Admin Console Page Split Design

## Background

当前后台把“朋友圈管理”和“刘润年中大课运营台”堆叠在同一个长页面里。对运营同学来说，页面过长，定位成本高，人工烟测时也容易误判为功能未上线。

本次目标是在不改登录机制、不改云函数接口、不影响朋友圈现有管理能力的前提下，把后台拆成两个独立视图，但继续保留单一入口 `/admin/`。

## Goals

- 把后台明确拆成两个页面级视图：
  - `朋友圈管理`
  - `刘润年中大课运营台`
- 保持单一登录入口和共用登录态
- 支持通过 URL hash 直接进入指定视图：
  - `#/moments`
  - `#/conference`
- 默认仍进入 `朋友圈管理`，保持既有使用习惯
- 让两个视图在同一时刻只显示一个主内容区，避免上下混排

## Non-Goals

- 不新增新的云函数 action
- 不调整 CloudBase 数据结构
- 不拆成两个物理 HTML 页面
- 不改小程序首页与朋友圈内容
- 不重做后台视觉风格，只做必要的信息架构调整

## Recommended Approach

采用“单页入口 + 双视图容器 + hash 路由”的方案。

原因：

- 改动面最小，现有 `/admin/` 静态部署路径可以直接复用
- 登录逻辑、CloudBase SDK 初始化、管理员 token 都可以保持单份
- 能满足“两个页面”的运营使用感受，同时避免再维护第二份 HTML 壳子
- 后续若要把任一视图单独提升为独立 URL，也可以在此基础上演进

## UX Structure

登录后后台增加顶部导航条，放在现有 header 下方、主内容区上方。

导航项：

- `朋友圈管理`
- `刘润年中大课运营台`

交互规则：

- 点击导航项时，更新当前 hash，并切换主视图
- 默认无 hash 时自动归一到 `#/moments`
- 非法 hash 自动回退到 `#/moments`
- 当前激活项要有明显高亮

页面内容边界：

### 朋友圈管理视图

仅保留：

- 发布朋友圈
- 底部工具栏配置
- 账户安全
- 朋友圈列表

### 刘润年中大课运营台视图

仅保留：

- PRD 数据看板
- 首页配置
- 指南配置
- 公告配置
- 福利配置
- 票务导表
- 白名单导表
- 手机号查询记录
- 最近导入批次

## Technical Design

### HTML Restructure

在 `admin-web/index.html` 中把当前登录后的内容分成两个主容器：

- `#momentsView`
- `#conferenceView`

新增顶部视图切换导航：

- `#adminViewTabs`
- 两个按钮分别带 `data-view="moments"`、`data-view="conference"`

保留现有元素 id，不改表单字段 id，避免破坏已有脚本依赖。

实现方式：

- 把朋友圈相关卡片整体包进 `#momentsView`
- 把年中大课运营台整体包进 `#conferenceView`

### View State

在 `admin-web/app.js` 中新增一个轻量级视图状态管理：

- `normalizeAdminViewHash(hash)`
- `getCurrentAdminView()`
- `applyAdminView(view)`
- `bindAdminViewRouting()`

职责：

- 解析 hash
- 维护激活 tab 样式
- 控制 `#momentsView` / `#conferenceView` 的显示隐藏
- 在 `hashchange` 和首次加载时同步视图

### Ownership Split

`app.js` 继续负责：

- 登录
- 登出
- CloudBase 初始化
- 朋友圈管理逻辑
- 顶部视图切换

`conference-admin.js` 继续负责：

- 年中大课运营台的数据加载
- 看板渲染
- 内容配置表单
- 导表与查询

但 `conference-admin.js` 需要适配新的视图切换策略：

- 在登录完成时继续响应 `admin-auth-changed`
- 初次加载和 hash 切换后不依赖“元素在首屏可见”，只依赖 DOM 存在
- 继续懒加载或刷新年中大课数据，但不主动影响朋友圈视图

### Data Flow

#### 朋友圈管理

- 登录成功
- `app.js` 加载配置与朋友圈数据
- 用户留在 `#/moments`
- 所有朋友圈相关动作仍调用既有 `admin` 云函数 action

#### 年中大课运营台

- 登录成功后，`conference-admin.js` 继续监听 `admin-auth-changed`
- 当视图切到 `#/conference` 时，页面展示该主容器
- 控制台数据与看板数据仍通过既有 `getConferenceConsoleData`、`getOperationDashboardData` 等 action 获取

### Error Handling

- hash 非法：回退到 `moments`
- 登录前访问任何 hash：允许保留 hash，登录后进入对应视图
- 某个视图数据加载失败时，只在该视图内部显示错误状态，不影响另一个视图
- 年中大课视图为空数据时，继续显示“暂无数据”而不是隐藏看板容器

## Testing Strategy

新增最小回归测试，覆盖以下行为：

1. `index.html` 含有两个主视图容器与两个 tab 按钮
2. 默认视图为 `moments`
3. 支持 `#/conference` 的 hash 切换
4. 两个视图不再同屏展示
5. 既有后台缓存破除版本号继续保留

同时保留现有后台相关测试：

- `admin-index-cache-bust.test.cjs`
- `operation-dashboard-view.test.cjs`

必要时补一条针对视图切换 helper 的 Node 侧单测，避免把逻辑只锁在 DOM 结构里。

## Deployment Notes

- 变更主要落在静态后台前端
- 发布后需要继续更新静态托管 `admin/index.html`、`admin/app.js`、`admin/conference-admin.js`、`admin/styles.css`
- 若资源 query 版本号发生变化，需要同步更新 `index.html` 中的资源引用，避免再次命中旧 CDN 缓存

## Acceptance Criteria

- 登录后默认看到 `朋友圈管理`，不会再和年中大课配置同屏混排
- 点击 `刘润年中大课运营台` 后，只看到该运营台内容
- `#/conference` 可直接打开年中大课运营台
- `#/moments` 可直接打开朋友圈管理页
- 两个视图切换不影响登录状态
- 年中大课看板与配置表单仍可正常加载、刷新、提交
- 朋友圈发布与管理能力保持可用
