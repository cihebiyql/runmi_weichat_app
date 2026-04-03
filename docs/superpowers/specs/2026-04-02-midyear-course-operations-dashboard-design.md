# 2026-04-02 年中大课运营看板设计

## 背景

当前小程序已经完成年中大课基础链路：

- 首页保持朋友圈主链路不变
- 新增 `midyear-hub` 作为年中大课入口页
- 新增 `admission`、`guide`、`welfare` 页面
- CloudBase 后台已支持年中大课首页配置、指南配置、福利配置、票务导入、白名单导入、导入批次查看、按手机号查询福利领取记录和身份核验记录

当前后台缺少的是面向运营的统一数据看板。根据 `刘润年中大课小程序_PRD_V1.pdf` 第 `5` 节和第 `8.3` 节，首期需要补齐一套能支撑运营观察的监控能力，重点覆盖：

- 小程序访问人数
- 登录人数
- 匹配票务人数
- 多票用户人数
- 白名单用户人数
- 试用领取点击人数
- 小鹅通跳转人数
- 领取成功人数
- 企微点击人数
- 资料访问人数

本轮工作仍处于设计阶段，不进入实现。

## 已确认决策

### 范围

- 先做 PRD 数据看板，只覆盖运营指标
- 首版需要同时支持累计总量、按天趋势和时间筛选
- 看板范围为“全小程序总览 + 年中大课专项”
- 历史数据从本次功能上线后开始正式统计，不强行完整回补

### 现有系统边界

- 继续沿用现有 CloudBase 架构：静态托管后台 + 云函数 + 小程序前端
- 继续沿用现有后台登录和 `admin` 云函数权限体系
- 不新建独立管理后台
- 不改首页仍为朋友圈的产品策略

## 目标

1. 在现有年中大课后台内新增一页可用的运营看板。
2. 统一展示“全小程序总览”和“年中大课专项”两组指标。
3. 支持 `7 天 / 30 天 / 自定义时间范围` 的筛选能力。
4. 同时展示累计指标卡片和按天趋势。
5. 口径统一，优先复用现有业务事实数据，避免重复造数。
6. 埋点采集失败不能影响现有小程序主业务链路。

## 非目标

- 本轮不做系统监控、错误告警、云函数健康告警
- 本轮不做消息推送、日报推送、飞书或企微告警
- 本轮不补全全部历史行为数据
- 本轮不重做后台框架或迁移到新的数据平台
- 本轮不改变现有年中大课页面的产品结构

## 现状梳理

### 现有后台能力

现有后台入口：

- `admin-web/index.html`
- `admin-web/conference-admin.js`
- `cloudfunctions/admin/index.js`

当前已支持：

- 年中大课首页配置
- 指南配置
- 福利配置
- 票务导入
- 白名单导入
- 最近导入批次查看
- 按手机号查询 `conference_welfare_claims`
- 按手机号查询 `conference_identity_logs`

### 现有可复用数据

现有年中大课链路中，已经落库且可直接复用的业务数据有：

- `conference_identity_logs`
  - 来源：`cloudfunctions/conference/index.js` 中 `writeIdentityLog`
  - 已记录字段：`openid`、`phone`、`matchResult`、`matchSource`、`ticketCount`、`fallbackTriggered`、`createdAt`
- `conference_welfare_claims`
  - 来源：`cloudfunctions/conference/index.js` 中 `claimWelfare`
  - 已记录字段：`openid`、`phone`、`welfareKey`、`claimStatus`、`claimedAt`

### 当前缺口

当前没有统一的运营事件埋点体系，因此以下指标还没有稳定数据来源：

- 小程序访问人数
- 登录人数
- 年中大课入口点击人数
- 大会指南访问人数
- 福利页访问人数
- 试用领取点击人数
- 小鹅通跳转人数
- 企微点击人数
- 资料访问人数

## 方案选择

本轮采用“事件日志 + 日汇总表”的方案。

### 备选方案

- 方案 A：只记原始事件，后台每次实时聚合
- 方案 B：原始事件 + 日汇总表
- 方案 C：CloudBase/微信分析能力 + 自有业务表拼接

### 选择方案 B 的原因

- 兼顾灵活性和查询性能
- 支持累计、趋势、筛选三类需求
- 便于同时做“全小程序总览”和“年中大课专项”
- 后续新增指标时不需要重构整体看板
- 避免完全依赖外部分析平台导致口径割裂

## 总体架构

### 后台展示层

在现有年中大课控制台中新增“运营看板”区块，位置放在年中大课配置区域内，优先展示。

推荐结构：

1. 时间筛选栏
2. 全小程序总览
3. 年中大课专项
4. 指标口径说明
5. 最后更新时间

后台继续使用：

- `admin-web/index.html` 负责页面结构
- `admin-web/conference-admin.js` 负责交互和渲染
- `cloudfunctions/admin/index.js` 负责返回看板数据

### 数据采集层

新增专门的埋点云函数，建议命名为：

- `analytics`

职责：

- 接收前端上报的运营事件
- 写入原始事件集合
- 更新按天汇总集合
- 不对前台主业务返回强依赖结果

### 数据查询层

后台仍走现有 `admin` 云函数，新增只读 action，例如：

- `getOperationDashboardData`

职责：

- 读取时间范围
- 拉取全局总览指标
- 拉取年中大课专项指标
- 返回累计值、趋势数据、最后更新时间、口径说明

## 数据流设计

### 采集流程

1. 小程序在关键行为发生时上报事件到 `analytics`
2. `analytics` 写入原始事件集合
3. `analytics` 按事件日期更新当日日汇总
4. 部分业务事实型指标直接由现有业务集合提供，不依赖埋点重算

### 查询流程

1. 后台运营看板请求 `admin` 云函数
2. `admin` 读取筛选参数并组装查询
3. UV 类累计值按筛选区间重新去重计算
4. 趋势图优先读取按天汇总
5. 返回两块看板数据：`global` 与 `conference`

## 指标设计

### 全小程序总览

#### 1. 小程序访问人数

- 指标键：`app_visit_uv`
- 来源：新增事件 `app_visit`
- 去重口径：按 `openid` 在筛选时间范围内去重
- 趋势口径：按日去重 UV

#### 2. 登录人数

- 指标键：`auth_profile_completed_uv`
- 来源：现有资料授权链路成功保存资料后记录事件
- 触发点：`pages/auth/auth.js` 中资料保存成功并 `syncUserDoc` 成功后
- 去重口径：按 `openid` 在筛选时间范围内去重

### 年中大课专项

#### 1. 匹配票务人数

- 指标键：`conference_matched_user_uv`
- 来源：`conference_identity_logs`
- 判断条件：`ticketCount > 0`
- 去重口径：按 `phone` 在筛选时间范围内去重

#### 2. 多票用户人数

- 指标键：`conference_multi_ticket_user_uv`
- 来源：`conference_identity_logs`
- 判断条件：`ticketCount > 1`
- 去重口径：按 `phone` 在筛选时间范围内去重

#### 3. 白名单用户人数

- 指标键：`conference_whitelist_user_uv`
- 来源：`conference_identity_logs`
- 判断条件：`matchSource` 包含白名单来源
- 去重口径：按 `phone` 在筛选时间范围内去重

#### 4. 试用领取点击人数

- 指标键：`conference_trial_click_uv`
- 来源：新增事件
- 触发点：福利页点击“领取/查看”类按钮时记录
- 去重口径：按 `openid` 去重

#### 5. 小鹅通跳转人数

- 指标键：`conference_xiaoe_jump_uv`
- 来源：新增事件
- 触发点：小鹅通相关跳转入口实际接入后记录
- 首版说明：若当前前台未接入对应跳转，则看板显示为 `0` 或“未接入”

#### 6. 领取成功人数

- 指标键：`conference_claim_success_uv`
- 来源：`conference_welfare_claims`
- 判断条件：`claimStatus = claimed`
- 去重口径：按 `openid` 在筛选时间范围内去重

#### 7. 企微点击人数

- 指标键：`conference_wecom_click_uv`
- 来源：新增事件
- 触发点：企微承接入口点击时记录
- 首版说明：对应前台入口接入前显示 `0` 或“未接入”

#### 8. 资料访问人数

- 指标键：`conference_material_access_uv`
- 来源：新增事件
- 触发点：PDF、资料链接、资料下载入口点击时记录
- 首版说明：对应前台入口接入前显示 `0` 或“未接入”

### 建议同步加入的辅助漏斗指标

这三项不一定放在主位，但建议首版一起做：

- `conference_entry_click_uv`
  - 首页或朋友圈中的年中大课入口点击人数
- `conference_admission_page_uv`
  - `我的入场` 页面访问人数
- `conference_guide_page_uv`
  - `大会指南` 页面访问人数
- `conference_welfare_page_uv`
  - `进化岛福利` 页面访问人数

这些指标用于判断用户卡在入口、识别、福利承接中的哪一段。

## 指标口径原则

### 原则 1：业务事实优先

以下指标优先直接使用现有业务表，不再通过埋点重算：

- 匹配票务人数
- 多票用户人数
- 白名单用户人数
- 领取成功人数

### 原则 2：行为事件单独采集

以下指标通过新增事件体系采集：

- 访问
- 点击
- 页面进入
- 外部跳转
- 资料访问

### 原则 3：累计值不简单累加日 UV

UV 类累计值必须按选定时间范围重新去重，不能直接把每天的 UV 相加，否则 7 天、30 天累计会失真。

### 原则 4：趋势图按天出

趋势图统一按日输出，支持空日期补零。

## 数据模型设计

### 原始事件集合

建议集合名：

- `operation_analytics_events`

建议字段：

```js
{
  _id,
  eventKey,
  scope,        // global / conference
  pageKey,      // timeline / midyear_hub / admission / guide / welfare / auth
  openid,
  source,       // click / page_show / submit / jump / claim
  ext,          // 可选扩展字段，如 welfareKey / targetType / targetKey
  eventAt,
  eventDate,    // YYYY-MM-DD
  createdAt
}
```

说明：

- 原始事件表不保存不必要的敏感业务字段
- `ext` 仅保存最小必要扩展信息
- 需要为 `eventDate + scope + eventKey`、`openid + eventDate + eventKey` 建立查询友好索引

### 按天汇总集合

建议集合名：

- `operation_analytics_daily`

建议字段：

```js
{
  _id,          // YYYY-MM-DD:scope
  date,         // YYYY-MM-DD
  scope,        // global / conference
  metrics: {
    app_visit_uv,
    auth_profile_completed_uv,
    conference_entry_click_uv,
    conference_admission_page_uv,
    conference_guide_page_uv,
    conference_welfare_page_uv,
    conference_trial_click_uv,
    conference_xiaoe_jump_uv,
    conference_wecom_click_uv,
    conference_material_access_uv
  },
  updatedAt
}
```

说明：

- 行为事件型指标在写事件时同步更新日汇总
- 业务事实型指标可在后台查询时直接算，也可后续再纳入汇总层

## 页面与交互设计

### 看板位置

放在年中大课控制台顶部，避免运营需要滚到内容配置区后才能看到数据。

### 时间筛选

支持：

- 最近 7 天
- 最近 30 天
- 自定义开始日期
- 自定义结束日期
- 刷新

默认值：

- 最近 7 天

### 页面结构

#### 1. 顶部筛选条

- 时间快捷选项
- 自定义日期
- 刷新按钮
- 最后更新时间

#### 2. 全小程序总览

- 访问人数卡片
- 登录人数卡片
- 一张按天趋势图

#### 3. 年中大课专项

- 匹配票务人数
- 多票用户人数
- 白名单用户人数
- 福利点击人数
- 小鹅通跳转人数
- 领取成功人数
- 企微点击人数
- 资料访问人数
- 一张或两张趋势图

#### 4. 口径说明区

明确展示：

- 数据统计起始日期
- 哪些指标已经接入
- 哪些指标当前尚未接入前台动作
- 业务事实型指标与行为事件型指标的区别

## 前端埋点接入建议

### 全局埋点

- `app.js`
  - 小程序启动或进入前台时上报 `app_visit`

### 资料授权链路

- `pages/auth/auth.js`
  - 资料保存成功后上报 `auth_profile_completed`

### 年中大课入口链路

- 首页年中大课入口点击时上报 `conference_entry_click`
- `pages/midyear-hub/midyear-hub.js`
  - 页面展示时上报 `conference_midyear_hub_page_show`
  - 点击进入 `admission/guide/welfare` 时上报入口点击事件

### 年中大课页面链路

- `pages/admission/admission.js`
  - 页面展示时上报 `conference_admission_page_show`
- `pages/guide/guide.js`
  - 页面展示时上报 `conference_guide_page_show`
  - 图片预览不纳入首期核心指标
- `pages/welfare/welfare.js`
  - 页面展示时上报 `conference_welfare_page_show`
  - 点击福利按钮时上报 `conference_trial_click`
  - 后续若接小鹅通、企微、资料入口，则在实际点击点分别上报

## 后台接口设计

### 新增后台 action

建议在 `cloudfunctions/admin/index.js` 中新增：

- `getOperationDashboardData`

请求参数：

```js
{
  rangeType,   // 7d / 30d / custom
  startDate,   // custom 时必填
  endDate      // custom 时必填
}
```

返回结构建议：

```js
{
  code: 0,
  message: 'ok',
  data: {
    range: {
      rangeType,
      startDate,
      endDate
    },
    updatedAt,
    global: {
      summary: {},
      trend: []
    },
    conference: {
      summary: {},
      trend: []
    },
    notes: []
  }
}
```

## 错误处理

### 前台侧

- 埋点上报失败不能阻断页面主逻辑
- 埋点失败只做静默处理或记录日志
- `我的入场` 查询、福利领取、页面跳转必须正常完成

### 后台侧

- 看板查询失败时显示明确错误提示
- 部分指标无数据时显示 `暂无数据` 或 `未接入`
- 不把“尚未接入”错误地显示成业务失败

## 验证策略

### 1. 口径单测

重点验证：

- UV 去重逻辑
- 时间范围累计逻辑
- 趋势补零逻辑
- 业务事实表与事件表混合计算逻辑

### 2. 云函数接口测试

重点验证：

- 空数据返回
- 只有事件数据时返回
- 只有业务事实数据时返回
- 混合数据返回
- 自定义时间范围参数校验

### 3. 人工 smoke check

按真实链路验证：

1. 打开小程序
2. 完成资料授权
3. 进入年中大课入口
4. 打开 `我的入场`
5. 打开 `大会指南`
6. 打开 `进化岛福利`
7. 执行一次福利点击或领取
8. 打开后台验证看板数据是否变化

## 实施顺序

1. 定义指标键、作用域和事件协议
2. 新增 `analytics` 云函数与原始事件写入
3. 新增按天汇总逻辑
4. 新增后台 `getOperationDashboardData`
5. 在后台新增看板 UI
6. 在小程序前台逐步接入埋点
7. 完成单测和 smoke check

## 风险与应对

### 风险 1：首版部分指标前台还没有实际点击入口

应对：

- 看板结构先支持
- 明确显示“未接入”或 `0`
- 从接入当日开始统计

### 风险 2：累计 UV 与日趋势口径不一致

应对：

- 累计值按选定时间范围重新去重
- 趋势图单独按天计算
- 在 spec 和代码中明确口径

### 风险 3：埋点过多影响主流程

应对：

- 埋点旁路处理
- 失败静默
- 批量上报能力可作为后续优化，但不作为首版前置条件

### 风险 4：后台聚合查询越来越重

应对：

- 首版即采用“事件日志 + 日汇总表”
- 后台优先读日汇总
- 对 UV 类累计值做必要范围内去重查询

## 范围检查结论

本设计仍聚焦单一子项目：为现有年中大课小程序补齐运营数据看板。

它不扩展到：

- 系统监控
- 告警系统
- 外部 BI 平台
- 后台重构

因此范围适合进入下一阶段实施计划。
