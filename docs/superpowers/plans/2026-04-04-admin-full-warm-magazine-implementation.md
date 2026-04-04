# Admin Full Warm Magazine Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把 `admin-web` 的 `control / moments / conference` 三个后台页面统一改造成暖色纸媒专刊风格，并修复 `index.html` 中的主要中文乱码，同时不破坏现有后台逻辑、路由和 CloudBase 保存流程。

**Architecture:** 只重做 `admin-web/index.html` 的可见文案和版式壳层，并在 `admin-web/styles.css` 中建立全局暖色设计系统。现有业务脚本 `app.js`、`control-home-view.js`、`conference-admin.js` 只作为兼容层保留，不主动改动逻辑，除非测试证明有必要。

**Tech Stack:** 原生 HTML/CSS/vanilla JS、Node 内置测试运行器、现有 CloudBase 后台接口。

---

### Task 1: 用测试锁定全局暖色后台结构

**Files:**
- Modify: `admin-web/test/conference-home-mode-admin.test.cjs`
- Modify: `admin-web/test/admin-index-cache-bust.test.cjs`
- Test: `admin-web/test/conference-home-mode-admin.test.cjs`

- [ ] **Step 1: 扩展 HTML 结构断言**

在 `admin-web/test/conference-home-mode-admin.test.cjs` 中新增或改写断言，锁定以下结构：

```js
assert.ok(html.includes('class="section-shell section-shell--moments moments-edition"'));
assert.ok(html.includes('class="section-shell section-shell--conference conference-edition"'));
assert.ok(html.includes('moments-edition__hero'));
assert.ok(html.includes('moments-edition__workspace'));
assert.ok(html.includes('conference-edition__hero'));
assert.ok(html.includes('conference-edition__workspace'));
assert.ok(html.includes('刘润年中大课后台控制台'));
assert.ok(html.includes('朋友圈编辑台'));
assert.ok(html.includes('刘润年中大课运营台'));
```

同时继续保留现有关键契约断言：

```js
assert.ok(html.includes('id="controlView"'));
assert.ok(html.includes('id="momentsView"'));
assert.ok(html.includes('id="conferenceView"'));
assert.ok(html.includes('id="controlHomeMode"'));
assert.ok(html.includes('id="controlSaveHomeModeBtn"'));
assert.ok(html.includes('id="controlSummaryMetrics"'));
assert.ok(html.includes('id="controlConferenceMetrics"'));
```

- [ ] **Step 2: 运行单测验证 RED**

Run:

```bash
node --test admin-web/test/conference-home-mode-admin.test.cjs
```

Expected: FAIL，因为当前 `moments` 和 `conference` 还没有新的暖色专题壳层，也还存在乱码文案。

- [ ] **Step 3: 准备 cache bust 版本预期**

把 `admin-web/test/admin-index-cache-bust.test.cjs` 中的样式版本预期更新为本轮将要发布的新版本，例如：

```js
assert.match(html, /styles\.css\?v=19/);
```

先只更新样式版本，JS 版本号保持不变，避免无必要资源抖动。

### Task 2: 重写后台主要可见中文文案

**Files:**
- Modify: `admin-web/index.html`
- Test: `admin-web/test/conference-home-mode-admin.test.cjs`

- [ ] **Step 1: 重写顶部与登录区文案**

把以下区域的乱码文案改成正常中文：

- `<title>`
- `.app-brand h1` 与说明文案
- 登录卡片标题、提示、账号/密码标签、登录按钮、默认账号提示
- 三个 tabs 文案

目标文案应类似：

```html
<title>刘润年中大课后台控制台</title>
<h1>刘润年中大课后台控制台</h1>
<p>统一管理首页模式、朋友圈内容、年中大课运营配置与 PRD 运营指标。</p>
<button type="button" class="admin-view-tab is-active" data-view="control">总控首页</button>
<button type="button" class="admin-view-tab" data-view="moments">朋友圈编辑台</button>
<button type="button" class="admin-view-tab" data-view="conference">刘润年中大课运营台</button>
```

- [ ] **Step 2: 重写 `control` 页文案但保留所有关键 id**

保留 `control-edition` 现有结构和以下 id：

```html
id="controlPrimaryStatus"
id="controlHomeMode"
id="controlSaveHomeModeBtn"
id="controlHomeModeStatus"
id="controlGoMoments"
id="controlGoConference"
id="controlSummaryMetrics"
id="controlConferenceMetrics"
```

把该页面所有主要可见乱码文案改成“总控首页 / 本期目录 / 运行摘要 / 首页模式切换 / 快捷入口 / 全局运营摘要 / 年中大课摘要”等语义。

- [ ] **Step 3: 重写 `moments` 页文案并增加编辑台壳层**

在 `momentsView` 中把根容器改成：

```html
<div class="section-shell section-shell--moments moments-edition">
```

把 hero 和分区文案改成：

- 页面标题：`朋友圈编辑台`
- 页面说明：`发布新内容、维护底部工具栏、更新封面与知识红包素材。`
- 模块标题：`发布朋友圈`、`全局入口与素材`、`账户安全`、`内容列表`

保留原有字段 id 和按钮 id，不改保存逻辑。

- [ ] **Step 4: 重写 `conference` 页文案并增加专题运营壳层**

在 `conferenceView` 中把根容器改成：

```html
<div class="section-shell section-shell--conference conference-edition">
```

把 hero 和主要栏目重命名为：

- 页面标题：`刘润年中大课运营台`
- 页面说明：`维护大会首页文案、指南卡片、公告、福利、导表与 PRD 运营指标。`
- `PRD 数据看板`
- `首页配置`
- `入场入口`
- `大会指南入口`
- `福利入口`
- `公告配置`
- `福利配置`
- `票务导表`
- `白名单导表`
- `手机号查询记录`
- `最近导入批次`

保留所有现有配置字段 id、列表容器 id 与按钮 id。

- [ ] **Step 5: 运行单测验证 GREEN**

Run:

```bash
node --test admin-web/test/conference-home-mode-admin.test.cjs admin-web/test/admin-index-cache-bust.test.cjs
```

Expected: PASS，说明 HTML 结构、文案和版本预期已对齐。

### Task 3: 建立全局暖色纸媒设计系统

**Files:**
- Modify: `admin-web/styles.css`
- Modify: `admin-web/index.html`
- Test: `admin-web/test/conference-home-mode-admin.test.cjs`

- [ ] **Step 1: 重做全局 token**

把 `:root` 下的深蓝科技风变量改成暖色纸媒变量，例如：

```css
:root {
  --bg: #f5ecdf;
  --bg-soft: #efe2d0;
  --panel: rgba(255, 249, 241, 0.88);
  --panel-strong: rgba(252, 244, 234, 0.96);
  --line: rgba(123, 88, 56, 0.12);
  --line-strong: rgba(123, 88, 56, 0.22);
  --text: #2e2118;
  --muted: #7a6250;
  --accent: #9b6137;
  --accent-strong: #c9894a;
}
```

同时把 `body` 背景改成暖纸、网点、柔和渐变的组合，而不是深蓝发光背景。

- [ ] **Step 2: 统一 header、tabs、card、form、button 的暖色语言**

至少覆盖这些选择器：

```css
.app-header
.admin-view-tabs
.admin-view-tab
.section-hero
.control-hero
.card
.form-block
.operation-dashboard-shell
input, textarea, select
.primary
.ghost
```

设计要求：

- tabs 像专刊栏目标签，不像科技感胶囊
- 按钮层级更像编辑台工具按钮
- 表单输入框有纸面嵌入感
- 卡片阴影更柔和，边线更像印刷版面

- [ ] **Step 3: 为 `moments` 与 `conference` 增加专题壳层样式**

新增或补全以下类：

```css
.moments-edition
.moments-edition__hero
.moments-edition__workspace
.conference-edition
.conference-edition__hero
.conference-edition__workspace
```

要求：

- `moments` 更像“内容编辑台”
- `conference` 更像“专题运营专刊”
- 只改壳层、间距、卡片分区和视觉层级，不动现有行为

- [ ] **Step 4: 清理 `control` 局部 override，避免与全局主题冲突**

保留 `control-edition` 的目录式优势，但把它与新的全局暖色 token 对齐，避免出现一页暖、一页冷、局部重复覆盖的问题。

- [ ] **Step 5: 跑后台核心测试集**

Run:

```bash
node --test admin-web/test/admin-view-routing.test.cjs admin-web/test/conference-home-mode-admin.test.cjs admin-web/test/admin-index-cache-bust.test.cjs admin-web/test/operation-dashboard-view.test.cjs
```

Expected: PASS。

### Task 4: 语法校验、发布与回归

**Files:**
- Modify: `admin-web/index.html`
- Modify: `admin-web/styles.css`
- Docs: `docs/superpowers/specs/2026-04-04-admin-full-warm-magazine-design.md`
- Docs: `docs/superpowers/plans/2026-04-04-admin-full-warm-magazine-implementation.md`

- [ ] **Step 1: 做 JS 语法检查**

Run:

```bash
node --check admin-web/app.js
node --check admin-web/control-home-view.js
node --check admin-web/conference-admin.js
node --check admin-web/admin-view-routing.js
```

Expected: 全部通过。

- [ ] **Step 2: 发布到 CloudBase 后台静态资源**

至少上传：

```bash
admin-web/index.html
admin-web/styles.css
```

如 cache bust 或静态依赖有变化，一并上传。

- [ ] **Step 3: 人工回归**

检查线上后台：

1. 默认进入 `#/control`
2. tabs 可切到 `moments / conference`
3. `control` 的首页模式切换和快捷跳转还在
4. `conference` 的 PRD 数据看板还在
5. 页面主要中文文案已不再乱码

- [ ] **Step 4: 记录本轮结果**

在最终说明中明确列出：

- 修改了哪些页面壳层
- 是否改动业务逻辑
- 测试和语法校验结果
- 是否已发布到 CloudBase
