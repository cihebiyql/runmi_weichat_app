# 2026-04-02 FAQ Word 全量接入 Guide 设计

## 背景

当前小程序中：

- 首页继续保持朋友圈主链路
- `midyear-hub` 作为 PRD 入口页已经就位
- `guide` 当前已经补成结构化 FAQ 页面
- `welfare` 已补成静态说明页

这次新增需求不是继续补摘要，而是把 `C:\Users\ciheb\Desktop\runmi_work\商务\小程序年中大课\2026年中大课常见问答FAQ.docx` 中的**全部文字和全部图片**直接放进现有小程序，并且用户已经明确要求：

- 放在现有 `guide` 页面里，不新增独立 FAQ 页面
- 按 Word 原文顺序铺开，不做重新编排
- 图片保留原位显示
- 重复图片按原文重复出现
- 图片支持点击预览

因此，这一轮 `guide` 的职责会从“结构化摘要页”切换为“完整 FAQ 图文页”。

## 目标

本轮目标是把 `FAQ.docx` 的完整内容接入现有 `guide` 页面，并保持现有小程序整体路由和首页结构不变：

1. `guide` 页面直接展示 Word 的完整文字内容
2. `guide` 页面直接展示 Word 内嵌的全部图片
3. 文本与图片的顺序与 Word 原文一致
4. 图片支持点击预览
5. 不修改首页朋友圈内容
6. 不新增新页面、不引入真实外链、不接云服务

## 非目标

本轮明确不做以下内容：

- 不保留当前 `guide` 的“结构化摘要 + 分组 FAQ”页面形态
- 不新增 “完整 FAQ” 二级页面
- 不接入 Word 在线解析、云端文档服务或 WebView
- 不追求 Word 样式一比一复刻
- 不把图片上传到外部对象存储
- 不新增真实服务号、真实二维码落地能力
- 不修改 `midyear-hub`、`welfare`、朋友圈首页的信息架构

## 已确认需求边界

### 页面承载方式

用户已确认：

- 直接修改现有 `/pages/guide/guide`
- 不新增单独 FAQ 页面

### 内容呈现方式

用户已确认：

- 按 Word 原文顺序完整铺开
- 文字和图片都要全部保留
- 不需要再做结构化重排

### 图片策略

用户已确认：

- 图片按原顺序内嵌显示
- 图片支持点击大图预览
- 如果同一张图在 Word 中重复出现，则在页面中也重复显示

## 源文档抽取结果

`FAQ.docx` 已确认可离线抽取，文档内包含：

- `word/document.xml`
- 5 张内嵌图片：
  - `image1.png`
  - `image2.png`
  - `image3.png`
  - `image4.png`
  - `image5.png`

其中：

- `image2.png` 在原文中重复出现 3 次
- 全文主体是 FAQ 问答段落 + 若干说明性插图
- 文字内容包括但不限于：
  - 时间、地点、入场与交通
  - 线上线下与课程差异
  - 尊享席位说明
  - 入场二维码、出票与查座
  - 连座、转赠、通知方式
  - PPT、退款、发票
  - 食宿、机场/火车站交通、停车、酒店

## 方案选择

本轮采用“离线抽取为本地静态内容块”的方案。

### 为什么不用直接手写到 WXML

如果把全文直接硬编码进 `guide.wxml`：

- 模板会迅速失去可维护性
- 图片顺序和文案更新容易出错
- 测试难以稳定锁定

### 为什么不用富文本 / WebView

如果把 Word 转成富文本或 WebView：

- 会偏离当前小程序的本地静态架构
- 样式控制、图片预览、测试和后续维护都会更差
- 引入了这轮并不需要的复杂度

### 采用的最终方案

把 Word 内容抽取成一份本地静态数据文件，`guide` 页面只负责：

- 循环渲染文本块和图片块
- 处理图片预览

这样最符合当前小程序的静态内容架构，也最容易重复更新下一版 Word。

## 页面结构设计

`guide` 页面改成“完整 FAQ 图文页”，结构如下：

1. 顶部 Hero
2. 错误提示区域
3. FAQ 内容流

### Hero 区

保留极简标题区，但不再承载结构化摘要：

- 标题：`大会指南`
- 副标题：一句简短说明，例如“以下内容按 FAQ 原文顺序展示”

Hero 只做页面识别，不做信息摘要。

### FAQ 内容流

主体改成按顺序渲染 `blocks`：

- 文本块：显示原文段落
- 图片块：显示原图

文本与图片在一个统一的线性数组里，顺序与 Word 一致。

## 数据模型设计

新增一份本地静态内容文件，例如：

- `miniprogram/data/conference/guide-faq-blocks.js`

建议结构：

```js
const guideFaqContent = {
  title: '大会指南',
  subtitle: '以下内容按 FAQ 原文顺序展示',
  previewImages: [
    '/assets/faq/faq-image-1.png',
    '/assets/faq/faq-image-2.png',
    '/assets/faq/faq-image-3.png',
    '/assets/faq/faq-image-4.png',
    '/assets/faq/faq-image-5.png'
  ],
  blocks: [
    {
      blockKey: 'text-001',
      type: 'text',
      text: '2026年中大课常见问答FAQ'
    },
    {
      blockKey: 'text-002',
      type: 'text',
      text: 'Q：今年年中大课的时间、地点？A：今年进化的力量·刘润年中大课的时间地点如下：'
    },
    {
      blockKey: 'image-001',
      type: 'image',
      src: '/assets/faq/faq-image-1.png',
      previewSrc: '/assets/faq/faq-image-1.png'
    }
  ]
};
```

### 设计原则

- `blocks` 是唯一正文数据源
- 每个块只承担一种责任：`text` 或 `image`
- `blockKey` 必须稳定，便于测试和渲染
- 同一张图如原文重复出现，则在 `blocks` 中重复写入多个 `image` block
- `previewImages` 保留唯一图片列表，供预览使用

## 资源落地设计

Word 中的 5 张图片抽取后落到小程序本地资源目录：

- `miniprogram/assets/faq/faq-image-1.png`
- `miniprogram/assets/faq/faq-image-2.png`
- `miniprogram/assets/faq/faq-image-3.png`
- `miniprogram/assets/faq/faq-image-4.png`
- `miniprogram/assets/faq/faq-image-5.png`

说明：

- 页面展示时，重复出现的图片重复引用相同的本地路径
- 不使用远程 URL
- 不引入云存储

## 页面逻辑设计

### `guide.js`

`guide.js` 不再依赖现有结构化 `buildGuideViewModel()` 输出页面主体，而是直接加载新的 FAQ 内容数据。

页面职责变为：

1. 读取 FAQ 静态内容
2. 设置 `title / subtitle / blocks / previewImages`
3. 处理点击图片预览

新增图片预览逻辑：

```js
wx.previewImage({
  current,
  urls: previewImages
});
```

其中：

- `current` 为当前点击图片的 `previewSrc`
- `urls` 为所有唯一图片的本地路径列表

### `guide.wxml`

改成统一循环 `blocks`：

- `type === 'text'` 渲染文本段落
- `type === 'image'` 渲染图片组件

图片节点需要：

- 绑定点击事件
- 携带当前图片路径

### `guide.wxss`

样式目标：

- 长内容阅读友好
- 文本段落行高充足
- 图片宽度适配移动端
- 图片上下间距稳定

不追求 Word 原样复刻，但要保证观感规整、易读。

## 与现有结构的关系

### 保持不变

- `guide` 的页面路由不变
- 首页朋友圈不变
- `midyear-hub` 入口不变
- `welfare` 页面不变
- admission 本地静态链路不变

### 发生变化

- `guide` 不再承担结构化 FAQ 摘要页角色
- 当前 `announcements / sections / serviceLinks` 展示模板会退出页面主渲染路径
- 现有 `guide-view.js` 可能保留，但本轮页面渲染不再依赖它

## 测试策略

### 内容数据测试

新增或重写 `guide` 相关测试，验证：

- `blocks` 存在且顺序稳定
- 文本块数量符合抽取结果
- 图片块数量符合原文出现次数
- 重复图片被重复保留
- `previewImages` 只包含唯一图片路径

### 页面模板测试

验证：

- `guide.wxml` 基于 `blocks` 渲染
- 文本块和图片块均有稳定 `wx:key`
- 图片节点带点击事件

### 页面逻辑测试

验证：

- `guide` 页面能正确加载 FAQ 内容
- 点击图片会调用 `wx.previewImage`
- `current` 为当前点击图片
- `urls` 为全部唯一图片路径

### 回归验证

需重新跑与 `guide`、`midyear-hub`、`welfare`、`admission` 相关的聚焦回归，确认：

- 首页仍是朋友圈
- `guide` 能正常打开
- `welfare` CTA 语义不受影响
- admission 本地静态链路不受影响

## 风险与应对

### 风险 1：Word 原文段落较长，直接平铺后阅读密度偏高

应对：

- 用段落间距和图片间距解决
- Hero 保持极简，不再重复摘要
- 不额外加复杂装饰，保持阅读连续性

### 风险 2：结构化 `guide-view` 现有测试和页面实现会与新需求冲突

应对：

- 明确这轮是页面职责切换，不是继续兼容旧展示形态
- 对 `guide` 测试进行重写，而不是硬兼容两套主体渲染

### 风险 3：图片资源路径与预览路径容易写乱

应对：

- 统一用本地 `assets/faq/` 目录
- `previewImages` 单独维护唯一列表
- `blocks` 只引用本地静态路径

### 风险 4：后续 FAQ Word 更新时人工维护成本高

应对：

- 保持 `blocks` 结构简单
- 资源目录命名稳定
- 后续如需要，可再补一个内部抽取脚本，但不纳入本轮范围

## 验收标准

完成后应满足：

1. 打开 `guide` 页后，可看到 `FAQ.docx` 的全部文字内容
2. 5 张图片全部出现在页面中，且位置与原文顺序一致
3. 文档中重复出现的同一张图，在页面中也重复显示
4. 点击任意图片可打开图片预览
5. 页面不依赖远程资源，不接真实服务号或外链
6. 首页仍保持朋友圈
7. `midyear-hub` 与 `welfare` 不发生信息架构变化
8. 相关测试更新并通过

