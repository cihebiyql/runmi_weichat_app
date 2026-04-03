# Admin Console Page Split Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把 `/admin/` 后台拆成 `朋友圈管理` 与 `刘润年中大课运营台` 两个独立视图，支持 `#/moments` 和 `#/conference`，并保持共用登录态与既有后台能力。

**Architecture:** 保持单 HTML 入口，登录逻辑继续由 `admin-web/app.js` 负责，新增顶部视图导航和 hash 路由；朋友圈相关内容包进 `moments` 视图，年中大课控制台包进 `conference` 视图；`conference-admin.js` 保持年中大课专属逻辑，只适配新容器和切换时机。

**Tech Stack:** 原生 HTML/CSS/JavaScript、CloudBase Web SDK、Node 内置测试 (`node:test`)

---

### Task 1: 锁定双视图页面结构

**Files:**
- Modify: `admin-web/test/operation-dashboard-view.test.cjs`
- Modify: `admin-web/test/admin-index-cache-bust.test.cjs`
- Test: `admin-web/test/operation-dashboard-view.test.cjs`
- Test: `admin-web/test/admin-index-cache-bust.test.cjs`

- [ ] **Step 1: 写失败测试，要求后台存在双视图容器与导航**

在 `admin-web/test/operation-dashboard-view.test.cjs` 增加断言，检查 `index.html` 至少包含：

```js
assert.ok(html.includes('id="adminViewTabs"'));
assert.ok(html.includes('data-view="moments"'));
assert.ok(html.includes('data-view="conference"'));
assert.ok(html.includes('id="momentsView"'));
assert.ok(html.includes('id="conferenceView"'));
```

- [ ] **Step 2: 写失败测试，要求缓存版本号抬高**

在 `admin-web/test/admin-index-cache-bust.test.cjs` 把断言更新为：

```js
assert.match(html, /styles\.css\?v=14/);
assert.match(html, /app\.js\?v=14/);
assert.match(html, /operation-dashboard-view\.js\?v=2/);
assert.match(html, /conference-admin\.js\?v=4/);
```

- [ ] **Step 3: 跑测试确认当前确实失败**

Run:

```bash
node --test admin-web/test/operation-dashboard-view.test.cjs admin-web/test/admin-index-cache-bust.test.cjs
```

Expected:

- 结构断言失败，因为目前没有 `adminViewTabs` / `momentsView` / `conferenceView`
- 缓存版本断言失败，因为当前还是 `v=13` / `v=3`

### Task 2: 重构 HTML 与样式为双视图布局

**Files:**
- Modify: `admin-web/index.html`
- Modify: `admin-web/styles.css`
- Test: `admin-web/test/operation-dashboard-view.test.cjs`
- Test: `admin-web/test/admin-index-cache-bust.test.cjs`

- [ ] **Step 1: 在 HTML 中加入顶部视图导航**

在 header 下、`#adminPanel` 内加入导航容器：

```html
<div id="adminViewTabs" class="admin-view-tabs">
  <button type="button" class="admin-view-tab is-active" data-view="moments">朋友圈管理</button>
  <button type="button" class="admin-view-tab" data-view="conference">刘润年中大课运营台</button>
</div>
```

- [ ] **Step 2: 把现有后台内容拆进两个主视图容器**

在 `index.html` 中把原登录后主内容改成：

```html
<section id="momentsView" class="admin-view-panel">
  <!-- 发布朋友圈 / 工具栏 / 账户安全 / 朋友圈列表 -->
</section>

<section id="conferenceView" class="admin-view-panel hidden">
  <!-- conferenceConsole 整块内容 -->
</section>
```

要求：

- `#postList` 仍保留在 `momentsView`
- `#conferenceConsole` 仍保留在 `conferenceView`
- 所有既有字段 id 不变

- [ ] **Step 3: 为双视图导航与独立页面态补样式**

在 `admin-web/styles.css` 增加：

```css
.admin-view-tabs {
  display: flex;
  gap: 12px;
  margin: 0 0 18px;
}

.admin-view-tab {
  padding: 10px 16px;
  border: 1px solid #dbe2ef;
  border-radius: 999px;
  background: #fff;
  color: #0f172a;
}

.admin-view-tab.is-active {
  background: #07c160;
  border-color: #07c160;
  color: #fff;
}

.admin-view-panel {
  display: block;
}
```

- [ ] **Step 4: 更新静态资源版本号**

在 `admin-web/index.html` 中把资源改为：

```html
<link rel="stylesheet" href="styles.css?v=14" />
<script src="app.js?v=14"></script>
<script src="conference-admin.js?v=4"></script>
```

- [ ] **Step 5: 跑结构测试，确认 HTML 和版本号已通过**

Run:

```bash
node --test admin-web/test/operation-dashboard-view.test.cjs admin-web/test/admin-index-cache-bust.test.cjs
```

Expected:

- 两个测试通过

### Task 3: 在 app.js 中实现视图路由与默认页

**Files:**
- Modify: `admin-web/app.js`
- Test: `admin-web/test/admin-view-routing.test.cjs`

- [ ] **Step 1: 写失败测试，锁定 hash 视图路由帮助函数**

新建 `admin-web/test/admin-view-routing.test.cjs`，要求 `app.js` 暴露一个可测试 helper 模块，至少覆盖：

```js
assert.equal(normalizeAdminViewHash(''), 'moments');
assert.equal(normalizeAdminViewHash('#/moments'), 'moments');
assert.equal(normalizeAdminViewHash('#/conference'), 'conference');
assert.equal(normalizeAdminViewHash('#/unknown'), 'moments');
```

- [ ] **Step 2: 跑测试确认失败**

Run:

```bash
node --test admin-web/test/admin-view-routing.test.cjs
```

Expected:

- 失败，因为 helper 还不存在

- [ ] **Step 3: 抽出最小视图路由 helper**

新增 `admin-web/admin-view-routing.js`：

```js
const VALID_VIEWS = new Set(['moments', 'conference']);

function normalizeAdminViewHash(hash = '') {
  const raw = String(hash || '').trim().toLowerCase();
  const match = raw.match(/^#\/([a-z0-9_-]+)$/);
  const view = match ? match[1] : 'moments';
  return VALID_VIEWS.has(view) ? view : 'moments';
}

function toAdminViewHash(view = 'moments') {
  return `#/${normalizeAdminViewHash(`#/${view}`)}`;
}

module.exports = {
  normalizeAdminViewHash,
  toAdminViewHash
};
```

- [ ] **Step 4: 在 app.js 中接入视图切换**

在 `admin-web/app.js` 中：

- 引入页面级函数：

```js
const normalizeAdminViewHash = (hash) => {
  const raw = String(hash || '').trim().toLowerCase();
  const match = raw.match(/^#\/([a-z0-9_-]+)$/);
  const view = match ? match[1] : 'moments';
  return view === 'conference' ? 'conference' : 'moments';
};
```

- 补充 UI 引用：

```js
tabs: Array.from(document.querySelectorAll('#adminViewTabs [data-view]')),
momentsView: $('momentsView'),
conferenceView: $('conferenceView')
```

- 增加：

```js
const applyAdminView = (view) => {
  const current = view === 'conference' ? 'conference' : 'moments';
  ui.tabs.forEach((button) => {
    button.classList.toggle('is-active', button.dataset.view === current);
  });
  ui.momentsView.classList.toggle('hidden', current !== 'moments');
  ui.conferenceView.classList.toggle('hidden', current !== 'conference');
  window.dispatchEvent(new CustomEvent('admin-view-changed', { detail: { view: current } }));
};
```

- 在 `load` 时：

```js
if (!window.location.hash) {
  window.location.hash = '#/moments';
}
applyAdminView(normalizeAdminViewHash(window.location.hash));
```

- 绑定：

```js
window.addEventListener('hashchange', () => {
  applyAdminView(normalizeAdminViewHash(window.location.hash));
});

ui.tabs.forEach((button) => {
  button.addEventListener('click', () => {
    window.location.hash = `#/${button.dataset.view}`;
  });
});
```

- [ ] **Step 5: 跑路由 helper 测试和语法检查**

Run:

```bash
node --test admin-web/test/admin-view-routing.test.cjs
node --check admin-web/admin-view-routing.js
node --check admin-web/app.js
```

Expected:

- 全部通过

### Task 4: 让 conference-admin.js 适配独立视图

**Files:**
- Modify: `admin-web/conference-admin.js`
- Modify: `admin-web/test/operation-dashboard-view.test.cjs`
- Test: `admin-web/test/operation-dashboard-view.test.cjs`

- [ ] **Step 1: 调整年中大课控制台的初始化时机**

在 `admin-web/conference-admin.js` 中保留现有 DOM id，但新增对视图切换事件的响应：

```js
window.addEventListener('admin-view-changed', async (event) => {
  if (event && event.detail && event.detail.view === 'conference') {
    await Promise.all([loadConferenceConsole(), loadOperationDashboard()]);
  }
});
```

- [ ] **Step 2: 避免登出或切回朋友圈时遗留状态误导**

在 `admin-auth-changed` 的未登录分支中继续清空：

```js
setStatus('conferenceConsoleStatus', '', false);
setDashboardStatus('', false);
$('operationDashboardLastUpdated').textContent = '';
```

- [ ] **Step 3: 保持首登后年中大课视图可直接加载**

在登录成功事件里保留：

```js
await Promise.all([loadConferenceConsole(), loadOperationDashboard()]);
```

这样即使用户登录后第一时间点到 `#/conference`，也已有数据。

- [ ] **Step 4: 跑后台前端测试与语法检查**

Run:

```bash
node --test admin-web/test/operation-dashboard-view.test.cjs admin-web/test/admin-index-cache-bust.test.cjs admin-web/test/admin-view-routing.test.cjs
node --check admin-web/app.js
node --check admin-web/conference-admin.js
node --check admin-web/admin-view-routing.js
```

Expected:

- 全部通过

### Task 5: 线上部署与人工烟测

**Files:**
- Modify: `admin-web/index.html`
- Modify: `admin-web/styles.css`
- Modify: `admin-web/app.js`
- Modify: `admin-web/conference-admin.js`
- Create: `admin-web/admin-view-routing.js`
- Create: `admin-web/test/admin-view-routing.test.cjs`

- [ ] **Step 1: 上传后台静态资源**

Upload:

```text
admin/index.html
admin/styles.css
admin/app.js
admin/conference-admin.js
admin/admin-view-routing.js
```

并在 `index.html` 中补上：

```html
<script src="admin-view-routing.js?v=1"></script>
```

放在 `app.js` 前面。

- [ ] **Step 2: 用线上地址验证两个视图切换**

Manual:

- 打开 `/admin/`
- 登录后确认默认显示 `朋友圈管理`
- 点击 `刘润年中大课运营台`，确认只显示年中大课内容
- 直接访问 `/admin/#/conference`，确认落在年中大课视图
- 再切回 `/admin/#/moments`，确认只显示朋友圈管理

- [ ] **Step 3: 记录人工验证结果**

把结果补充到：

```text
docs/superpowers/checklists/2026-04-02-midyear-operations-dashboard-smoke.md
```

至少新增“后台双页面视图切换”的烟测结论。
