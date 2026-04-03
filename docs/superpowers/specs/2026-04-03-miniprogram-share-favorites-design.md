# 2026-04-03 小程序系统转发与收藏能力设计

## 背景

当前线上小程序主链路页面在微信右上角菜单中的“转发”和“收藏”处于灰色不可用状态。排查结果表明，当前正在使用的主页面没有完整实现微信页面级分享与收藏能力：

- 缺少 `onShareAppMessage`
- 缺少 `onShareTimeline`
- 缺少 `onAddToFavorites`
- 缺少显式启用分享菜单的调用

现有项目中，旧页面 `pages/detail/detail.js` 和 `pages/profile/profile.js` 存在部分分享逻辑，但不覆盖当前主入口与年中大课主链路，因此不能解决当前线上问题。

## 目标

在不新增页面内按钮、不改朋友圈内容结构、不改后台的前提下，点亮微信右上角系统菜单中的：

- 转发给朋友
- 分享到朋友圈
- 收藏

覆盖当前主链路页面，使这些页面在微信内具备稳定可用的系统分享/收藏能力。

## 范围

本次只覆盖以下页面：

- `pages/timeline/timeline`
- `pages/midyear-hub/midyear-hub`
- `pages/admission/admission`
- `pages/guide/guide`
- `pages/welfare/welfare`

本次明确不做：

- 页面内新增“分享/收藏”按钮
- “我的收藏”真实数据页或收藏列表同步
- 朋友圈内容模型改造
- 后台管理功能改造
- 老页面 `detail/profile` 的统一重构

## 方案选择

### 方案 A：每个页面单独实现

在每个页面里分别写：

- `wx.showShareMenu`
- `onShareAppMessage`
- `onShareTimeline`
- `onAddToFavorites`

优点：

- 改动直观
- 实现最快

缺点：

- 五个页面重复代码较多
- 后续修改分享文案时需要逐页同步

### 方案 B：共享助手统一生成

新增统一分享助手文件，页面只提供自己的标题、路径、描述、封面图规则，由助手统一：

- 启用分享菜单
- 生成转发对象
- 生成朋友圈对象
- 生成收藏对象

优点：

- 维护成本低
- 规则统一
- 更适合当前“一组主链路页面一起补齐”的需求

缺点：

- 比方案 A 多一层抽象

### 结论

采用方案 B。

原因：

- 本次不是单页修补，而是整条主链路统一补能力
- 分享标题、路径、收藏描述需要保持一致口径
- 后续若再补其他页面，可以直接复用

## 实现设计

### 1. 共享助手

新增：

- `miniprogram/utils/page-share.js`

职责：

- 封装 `wx.showShareMenu`
- 根据页面配置生成 `onShareAppMessage`
- 根据页面配置生成 `onShareTimeline`
- 根据页面配置生成 `onAddToFavorites`
- 提供默认封面兜底逻辑，避免因图片缺失导致能力不稳定

建议导出能力：

- `enablePageShare()`
- `createShareAppMessage(config)`
- `createShareTimeline(config)`
- `createAddToFavorites(config)`

页面仅传入静态配置或轻量动态取值函数。

### 2. 页面接入方式

以下页面都接入统一助手：

- `timeline.js`
- `midyear-hub.js`
- `admission.js`
- `guide.js`
- `welfare.js`

接入方式：

- 页面加载或就绪时调用 `enablePageShare()`
- 在页面对象中补齐：
  - `onShareAppMessage`
  - `onShareTimeline`
  - `onAddToFavorites`

### 3. 分享/收藏内容

#### `pages/timeline/timeline`

- 转发标题：`刘润朋友圈`
- 转发路径：`/pages/timeline/timeline`
- 收藏标题：`刘润朋友圈`
- 收藏描述：`查看刘润朋友圈内容与年中大课入口`

#### `pages/midyear-hub/midyear-hub`

- 转发标题：`刘润年中大课`
- 转发路径：`/pages/midyear-hub/midyear-hub`
- 收藏标题：`刘润年中大课`
- 收藏描述：`查看大会入口、入场信息、指南与福利`

#### `pages/admission/admission`

- 转发标题：`刘润年中大课｜我的入场`
- 转发路径：`/pages/admission/admission`
- 收藏标题：`我的入场`
- 收藏描述：`查看年中大课入场信息`

#### `pages/guide/guide`

- 转发标题：`刘润年中大课｜大会指南`
- 转发路径：`/pages/guide/guide`
- 收藏标题：`大会指南`
- 收藏描述：`查看会务安排、FAQ 与现场说明`

#### `pages/welfare/welfare`

- 转发标题：`刘润年中大课｜进化岛福利`
- 转发路径：`/pages/welfare/welfare`
- 收藏标题：`进化岛福利`
- 收藏描述：`查看年中大课相关福利与资料`

### 4. 封面图策略

优先级如下：

1. 页面已有首图或封面图
2. 页面配置里的固定封面
3. 无可用封面时不传 `imageUrl`

原因：

- 避免因为图片地址不可用影响系统菜单能力
- 保证能力优先可用，视觉优化放在次级

## 错误处理

### 页面侧

- `wx.showShareMenu` 调用失败时静默降级，不阻断页面主逻辑
- 分享对象生成必须始终返回稳定结果，不依赖可能为空的异步数据
- 收藏对象中的标题与描述必须提供默认值

### 兼容性

- 只使用微信页面级标准能力
- 不引入需要页面内额外授权的分享逻辑
- 保持对当前小程序基础库环境的兼容

## 测试策略

### 自动化

新增或扩展测试，覆盖：

- 页面接入后存在 `onShareAppMessage`
- 页面接入后存在 `onShareTimeline`
- 页面接入后存在 `onAddToFavorites`
- 页面初始化时会调用 `wx.showShareMenu`
- 各页面返回的标题、路径、描述符合预期

### 手工验证

在微信真机中验证：

1. 打开 `timeline` 页面，右上角“转发/收藏”不再灰色
2. 打开 `midyear-hub` 页面，右上角“转发/收藏”不再灰色
3. 打开 `admission` 页面，右上角“转发/收藏”不再灰色
4. 打开 `guide` 页面，右上角“转发/收藏”不再灰色
5. 打开 `welfare` 页面，右上角“转发/收藏”不再灰色
6. 实测“转发给朋友”可拉起分享面板且标题路径正确
7. 实测“收藏”可进入收藏流程

## 风险与应对

### 风险 1：部分页面封面图取值不稳定

应对：

- 图片只做可选项
- 标题与路径优先保证正确

### 风险 2：页面数据异步加载导致分享对象为空

应对：

- 设计为以静态兜底文案为主
- 不依赖页面异步数据完成后才允许分享

### 风险 3：把旧页面逻辑和新页面主链路混在一起

应对：

- 本次只覆盖当前主链路五个页面
- 旧页面保持现状，不做顺手重构

## 结论

本次需求适合做成一个独立的小范围增量改造：以共享助手方式统一补齐主链路页面的系统转发与收藏能力，最小化改动面，同时确保微信右上角的“转发/收藏”从灰色变为可用。
