# 刘润年中大课会场地图能力设计

## 背景

当前小程序已经有 `大会指南` 页面，适合承接会场地址、会场地图和现场导航信息。用户的新需求不是做完整地图产品，而是围绕单一会场提供一套足够直接的到场辅助能力：

- 在小程序内直接看到会场位置
- 可以拖动、放大、缩小查看周边
- 可以一键打开更详细的外部地图
- 后续可以补充周边酒店、停车场、地铁口等推荐

当前已验证的现实约束：

- 微信原生 `<map>` 组件和 `wx.openLocation` 能直接覆盖地图展示与外部地图打开
- 腾讯位置服务 WebService key 已开通，但会受到日配额限制
- 现有 `guide` 页数据来自本地 `guideFaqContent`，适合在不改变主页面框架的前提下追加会场地图模块

## 目标

本次设计的目标：

- 把会场地图能力放进现有 `大会指南` 页面
- 先上线稳定的原生地图体验，不依赖插件
- 给后续周边推荐能力预留数据结构和调用入口
- 当腾讯地图额度不可用时，不影响地图卡片和打开外部地图能力

本次不做：

- 不接入微信插件市场里的地图插件
- 不做多会场切换
- 不做完整路线规划 UI
- 不做用户实时定位导航

## 方案对比

### 方案 A：只做原生地图卡片

使用微信原生 `<map>` 渲染会场位置，配合 `wx.openLocation` 打开外部地图。

优点：

- 接入最轻
- 不依赖腾讯位置服务 WebService 配额
- 用户核心目标可完成

缺点：

- 没有周边酒店、停车场、地铁口推荐
- 无法做更丰富的地点搜索和路线数据

### 方案 B：原生地图卡片 + 周边推荐，推荐采用

页面内仍然使用原生 `<map>`，周边推荐通过腾讯位置服务 WebService 获取，且通过云函数代理调用，避免把 key 直接写进仓库与前端代码。

优点：

- 用户先获得稳定地图体验
- 可逐步扩展酒店、停车场、地铁口等周边推荐
- 云函数代理更适合密钥管理和错误兜底

缺点：

- 需要新增一层云函数数据代理
- 要处理 key 配额耗尽时的降级文案

### 方案 C：直接上腾讯地图插件

通过微信插件机制接入路线规划或选点类插件。

优点：

- 某些复杂地图能力接入较快

缺点：

- 当前固定会场展示场景明显偏重
- 插件管理、版本管理和页面接入更复杂
- 不能直接替代当前最核心的嵌入式地图需求

结论：采用方案 B，但按“两阶段体验”落地。第一阶段先交付原生地图卡片和外部地图打开；第二阶段补周边推荐数据。

## 页面设计

地图能力放入现有 `pages/guide/guide` 页面，不新增一级入口，不改变首页和中枢页结构。

页面结构调整为：

1. 顶部 Hero 卡片
2. 会场地图卡片
3. FAQ 内容卡片

会场地图卡片包含以下内容：

- 会场名称
- 会场地址
- 一段简短提示文案，例如“可拖动查看周边，详细导航请打开地图”
- 一个可交互的 `<map>` 区域
- 主按钮：`打开详细地图`
- 次按钮：`复制地址`
- 周边推荐区，默认展示三个分组：
  - 附近酒店
  - 附近停车场
  - 附近地铁/交通点

交互要求：

- 地图默认聚焦会场 marker
- 用户可拖动、缩放、查看周边
- 点击“打开详细地图”后调用 `wx.openLocation`
- 点击“复制地址”后复制完整会场地址
- 周边推荐接口失败时，仍保留地图与地址，只隐藏推荐列表并显示轻量提示

## 数据模型

现有 `guide` 页 `viewModel` 结构需要扩展，不再只有 `title/subtitle/blocks/previewImages`，新增 `venueMap` 字段。

推荐结构：

```js
{
  title: '大会指南',
  subtitle: '...',
  blocks: [],
  previewImages: [],
  venueMap: {
    venueName: '会场名称',
    address: '完整地址',
    latitude: 31.227646,
    longitude: 121.453743,
    scale: 16,
    markerTitle: '刘润年中大课会场',
    openLocationName: '刘润年中大课会场',
    openLocationAddress: '完整地址',
    nearby: {
      status: 'ready',
      hintText: '',
      sections: [
        {
          key: 'hotel',
          title: '附近酒店',
          items: []
        }
      ]
    }
  }
}
```

其中 `nearby.status` 建议支持：

- `idle`：尚未请求
- `loading`：正在加载
- `ready`：已拿到推荐结果
- `degraded`：腾讯接口不可用，显示降级提示

## 技术设计

### 前端

新增或调整以下前端职责：

- `pages/guide/guide.js`
  - 页面加载时读取扩展后的 `guide` 数据
  - 绑定地图交互、打开详细地图、复制地址
- `pages/guide/guide.wxml`
  - 新增会场地图卡片和周边推荐区域
- `pages/guide/guide.wxss`
  - 新增地图卡片、地图容器、按钮、周边分组样式
- 新增前端辅助模块，建议命名为 `miniprogram/utils/venue-map.js`
  - 负责封装 `openLocation`、地址复制、marker 构造、推荐列表标准化

### 数据源

第一阶段先把固定会场信息放入本地数据层，确保没有腾讯接口也能工作。

建议新增本地数据文件：

- `miniprogram/data/conference/venue-map-content.js`

由 `local-conference.js` 在 `getGuideData()` 中合并到现有 `guideFaqContent` 返回值里。

### 腾讯位置服务接入

第二阶段周边推荐不在小程序前端直接请求腾讯 WebService，而是走现有云函数体系代理，建议复用 `conference` 云函数并新增 action，例如：

- `getVenueNearby`

原因：

- 避免把 key 直接落进仓库和页面代码
- 更容易统一处理配额、失败降级和返回结构
- 后续后台配置会场地址时也更容易复用

云函数层建议新增内部模块，例如：

- `cloudfunctions/conference/lib/venue-map-service.js`

它负责：

- 调用腾讯 WebService 的 POI 搜索接口
- 按分类抓取酒店、停车场、地铁/交通点
- 把腾讯返回转换成小程序可直接渲染的精简结构
- 在 key 配额耗尽或接口失败时返回 `degraded`

## 降级策略

这是本次设计的关键。

无论腾讯位置服务是否可用，页面都必须保证：

- 地图卡片能显示
- 地址能显示
- 外部地图能打开

失败分层：

1. 原生地图失败
   - 显示地址和“打开详细地图”按钮
   - 显示轻量提示“地图加载失败，请直接打开详细地图查看”

2. 腾讯周边推荐失败
   - 不报页面级错误
   - 周边区显示“周边推荐暂不可用，可打开详细地图继续查看”

3. 腾讯 key 配额耗尽
   - 归类为 `degraded`
   - 不阻断页面加载
   - 可考虑记录 analytics 事件，便于后台观察配额问题

## 埋点

地图能力建议新增以下埋点：

- `conference_venue_map_show`
- `conference_venue_map_open_location_click`
- `conference_venue_map_copy_address_click`
- `conference_venue_nearby_load_success`
- `conference_venue_nearby_load_degraded`

埋点接入方式沿用现有 `miniprogram/utils/analytics.js`。

## 测试设计

前端测试：

- `guide` 页渲染出会场地图卡片
- 点击“打开详细地图”时正确调用 `wx.openLocation`
- 点击“复制地址”时正确调用剪贴板 API
- 周边推荐 `ready`、`loading`、`degraded` 三种状态显示正确

数据层测试：

- `getGuideData()` 返回扩展后的 `venueMap`
- 本地 fallback 数据在无腾讯接口时可正常渲染

云函数测试：

- 腾讯接口成功时能正确返回标准化附近推荐
- 配额耗尽时返回 `degraded`
- 参数缺失时返回可读错误

## 实施顺序

1. 扩展本地 `guide` 数据结构，补会场静态信息
2. 在 `guide` 页插入会场地图卡片
3. 接入 `wx.openLocation` 与地址复制
4. 补充前端测试
5. 在 `conference` 云函数里增加周边推荐 action
6. 前端接入周边推荐和降级文案
7. 补充 analytics 埋点

## 决策摘要

最终设计采用：

- 页面内嵌原生 `<map>`，不接插件
- 外部详细地图通过 `wx.openLocation`
- 周边推荐通过腾讯位置服务 WebService 获取
- WebService 走云函数代理，不把 key 直接写进仓库和页面代码
- 腾讯接口不可用时，地图和地址能力仍然可用
