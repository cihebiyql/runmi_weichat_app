# 后台全局暖色纸媒化改造设计

- 日期：2026-04-04
- 状态：已确认，进入实现
- 适用项目：`C:\Users\ciheb\.config\superpowers\worktrees\小程序开发\liurun-midyear-course-upgrade`

## 1. 背景

当前 CloudBase 后台已经拆成 `control / moments / conference` 三个页面，但视觉风格仍然是混合态：

- `control` 已经开始转向暖色纸媒目录式，但仍然只是局部改造
- `moments` 与 `conference` 仍保留深蓝科技感壳层
- `admin-web/index.html` 中大量可见中文已经乱码，影响后台可读性和可信度

本轮用户明确要求：

- 把“暖色纸媒感 + 专刊目录式”的主题应用到整个后台
- 同时修复后台中的中文乱码
- 保持 `control / moments / conference` 三个页面的业务行为不变
- 不重写 CloudBase 接口、保存流程和路由结构

## 2. 已确认决策

本轮已经与用户确认：

1. 改造范围选择 `B`
2. 统一全后台的暖色纸媒视觉语言
3. 重新整理 `control / moments / conference` 三页主要版式
4. 不改业务逻辑和保存流程
5. 需要把当前后台里可见的乱码一并修掉

## 3. 目标

### 3.1 视觉目标

- 整个后台使用统一的暖色纸媒专刊主题
- 顶部、tabs、hero、卡片、表单、按钮、指标卡统一成同一套设计系统
- `control` 保持“专刊目录页”气质
- `moments` 调整为“编辑台 / 内容工作台”气质
- `conference` 调整为“专题运营台 / 会务专刊”气质

### 3.2 内容目标

- 重写 `admin-web/index.html` 中所有主要可见中文文案
- 清除当前乱码标题、按钮、字段标签、说明文案
- 让每个页面的模块命名更符合运营后台语义

### 3.3 技术目标

- 保持现有 DOM id 不变，避免破坏 `app.js`、`control-home-view.js`、`conference-admin.js`
- 保持现有 hash 路由与 view 切换契约不变
- 保持现有测试锁点可继续工作，必要时扩充测试但不改变业务契约

## 4. 非目标

- 不新增 CloudBase 数据结构
- 不改保存接口、登录逻辑、导入逻辑、统计逻辑
- 不改后台页面切换机制
- 不改小程序前台业务
- 不在本轮接入新的外部依赖或前端框架

## 5. 设计方向

### 5.1 总体气质

- 暖色纸张底色
- 焦糖棕、铜棕、米白、墨棕作为主配色
- 更像杂志目录与编辑工作台，而不是通用 SaaS 仪表盘
- 强调版式层次、栏目分区、纸张质感和静态秩序感

### 5.2 页面定位

#### control

- 作为总控首页
- 强调“本期目录 / 当前首页模式 / 运营摘要 / 快捷分发”
- 保留现有 metrics 和跳转入口

#### moments

- 作为内容编辑台
- 突出“发布区 / 全局配置 / 素材预览 / 列表维护”
- 用更强的分栏和栏目标题，让表单不再像默认后台

#### conference

- 作为专题运营台
- 把 PRD 数据看板、首页配置、指南卡片、公告、福利、导表、查询模块做统一栏目化排版
- 保持现有字段、状态区和按钮 id 不变

## 6. 必须保留的技术契约

以下结构和标识必须继续存在：

- `#adminViewTabs`
- `#controlView`
- `#momentsView`
- `#conferenceView`
- `.hidden`
- `.is-active`
- `data-view="control|moments|conference"`
- `admin-auth-changed`
- `admin-view-changed`

以下 `control` 节点必须继续存在：

- `controlHomeModeStatus`
- `controlPrimaryStatus`
- `controlHomeMode`
- `controlSummaryMetrics`
- `controlConferenceMetrics`
- `controlSaveHomeModeBtn`
- `controlGoMoments`
- `controlGoConference`

以下资源版本引用需要同步维护：

- `styles.css`
- `app.js`
- `operation-dashboard-view.js`
- `conference-admin.js`
- `admin-view-routing.js`
- `control-home-view.js`

## 7. 测试要求

至少覆盖以下内容：

1. `index.html` 保留三页视图容器和关键 control id
2. `index.html` 暴露新的全局暖色版式 hooks
3. `moments` 和 `conference` 页面拥有新的专题壳层类名
4. 关键中文标题文案不再是乱码
5. cache bust 版本号与资源引用保持同步
6. 现有 routing 与 dashboard 相关测试继续通过

## 8. 验收标准

实现完成后应满足：

1. 整个后台统一为暖色纸媒专刊风格，而不是只有 `control` 一页特殊
2. `moments` 和 `conference` 的布局层级比当前明显更清晰
3. 主要中文标题、标签、按钮、说明文案都不再乱码
4. 首页模式切换、快捷跳转、PRD 数据看板、导表、搜索等现有功能不受影响
5. Node 测试与 JS 语法校验通过
6. 部署到 CloudBase 后，线上后台能直接看到新主题
