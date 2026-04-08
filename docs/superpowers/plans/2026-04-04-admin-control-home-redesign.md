# Admin Control Home Warm Magazine Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign the `admin-web` control homepage into a warm editorial table-of-contents dashboard without breaking the existing homepage-mode switch, quick-entry navigation, or summary metric loading.

**Architecture:** Keep all existing data and save flows in `admin-web/app.js` and `admin-web/control-home-view.js`, but rebuild the `#controlView` DOM hierarchy in `admin-web/index.html` and layer a control-only warm magazine theme in `admin-web/styles.css`. Preserve all existing control-home ids so the JS controller and conference/admin tests continue to target the same elements while the visual layout changes around them.

**Tech Stack:** Plain HTML/CSS/vanilla JS for `admin-web`, Node built-in test runner, existing CloudBase admin APIs.

---

### Task 1: Lock the new control-home structure with failing tests

**Files:**
- Modify: `admin-web/test/conference-home-mode-admin.test.cjs`
- Test: `admin-web/test/conference-home-mode-admin.test.cjs`

- [ ] **Step 1: Write the failing structure assertions**

Update `admin-web/test/conference-home-mode-admin.test.cjs` so the control-home DOM test also asserts the new editorial hooks:

```js
test('admin index exposes the warm magazine control-home structure', () => {
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  assert.ok(html.includes('control-edition'));
  assert.ok(html.includes('control-edition__masthead'));
  assert.ok(html.includes('control-toc-card'));
  assert.ok(html.includes('control-mode-card'));
  assert.ok(html.includes('control-status-card'));
  assert.ok(html.includes('control-summary-column'));
});
```

Keep the existing assertions for:

```js
assert.ok(html.includes('id="controlHomeMode"'));
assert.ok(html.includes('id="controlSaveHomeModeBtn"'));
assert.ok(html.includes('id="controlPrimaryStatus"'));
assert.ok(html.includes('id="controlGoMoments"'));
assert.ok(html.includes('id="controlGoConference"'));
assert.ok(html.includes('id="controlSummaryMetrics"'));
assert.ok(html.includes('id="controlConferenceMetrics"'));
```

- [ ] **Step 2: Run the targeted test to verify RED**

Run:

```bash
node --test admin-web/test/conference-home-mode-admin.test.cjs
```

Expected: FAIL because the current `index.html` still renders the old `control-grid` card stack and does not contain the new editorial structure classes.

- [ ] **Step 3: Commit the failing test checkpoint**

Run:

```bash
git add admin-web/test/conference-home-mode-admin.test.cjs
git commit -m "test: cover warm control home structure"
```

### Task 2: Rebuild `#controlView` as an editorial table-of-contents page

**Files:**
- Modify: `admin-web/index.html`
- Test: `admin-web/test/conference-home-mode-admin.test.cjs`

- [ ] **Step 1: Implement the new control-home markup around the preserved ids**

Replace the current `#controlView` inner layout with a warm magazine shell that still keeps the current ids intact:

```html
<section id="controlView" class="admin-view-panel">
  <div class="section-shell section-shell--control control-edition">
    <section class="control-edition__masthead">
      <div class="control-edition__headline">
        <p class="eyebrow">RUNMI CONTROL MAGAZINE</p>
        <h2>刘润年中大课运营台</h2>
        <p>以暖色专刊目录页管理首页模式、快捷入口和运营摘要。</p>
      </div>
      <div class="control-edition__mode-pill">
        <span id="controlPrimaryStatus" class="muted"></span>
      </div>
    </section>

    <section class="control-edition__hero-grid">
      <article class="card control-toc-card">...</article>
      <article class="card control-overview-card">...</article>
    </section>

    <section class="control-edition__body-grid">
      <div class="control-control-column">
        <article class="card control-mode-card">...</article>
        <div class="control-secondary-grid">
          <article class="card control-entry-card">...</article>
          <article class="card control-status-card">...</article>
        </div>
      </div>
      <div class="control-summary-column">
        <article class="card control-metrics-card">...</article>
        <article class="card control-metrics-card">...</article>
      </div>
    </section>
  </div>
</section>
```

Inside that structure, preserve:

```html
<select id="controlHomeMode">...</select>
<button id="controlSaveHomeModeBtn" class="primary" type="button">...</button>
<span id="controlHomeModeStatus" class="muted"></span>
<button id="controlGoMoments" class="quick-entry-card" type="button">...</button>
<button id="controlGoConference" class="quick-entry-card" type="button">...</button>
<div id="controlSummaryMetrics" class="dashboard-card-grid"></div>
<div id="controlConferenceMetrics" class="dashboard-card-grid"></div>
```

Also add a numbered directory list in the TOC card:

```html
<ol class="control-toc-list">
  <li><span>01</span><strong>首页模式切换</strong></li>
  <li><span>02</span><strong>快捷入口</strong></li>
  <li><span>03</span><strong>全局运营摘要</strong></li>
  <li><span>04</span><strong>年中大课摘要</strong></li>
</ol>
```

- [ ] **Step 2: Run the targeted test to verify GREEN**

Run:

```bash
node --test admin-web/test/conference-home-mode-admin.test.cjs
```

Expected: PASS for the new warm magazine structure assertions while all preserved-id assertions still pass.

- [ ] **Step 3: Commit the markup change**

Run:

```bash
git add admin-web/index.html admin-web/test/conference-home-mode-admin.test.cjs
git commit -m "feat: rebuild admin control home layout"
```

### Task 3: Add a control-only warm editorial design system

**Files:**
- Modify: `admin-web/styles.css`
- Modify: `admin-web/index.html`
- Test: `admin-web/test/conference-home-mode-admin.test.cjs`

- [ ] **Step 1: Add failing style-hook assertions**

Extend the existing design-hook test to assert the new class hooks that the stylesheet must target:

```js
test('admin index uses warm editorial control-home hooks', () => {
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  assert.ok(html.includes('control-edition__hero-grid'));
  assert.ok(html.includes('control-edition__body-grid'));
  assert.ok(html.includes('control-toc-list'));
  assert.ok(html.includes('control-overview-stat'));
});
```

- [ ] **Step 2: Run the targeted test to verify RED**

Run:

```bash
node --test admin-web/test/conference-home-mode-admin.test.cjs
```

Expected: FAIL until both the HTML hooks and matching stylesheet-backed structure are in place.

- [ ] **Step 3: Implement the warm editorial styles**

Add control-home-specific CSS to `admin-web/styles.css` using warm paper colors and editorial spacing:

```css
.section-shell--control.control-edition {
  color: #36261c;
}

.control-edition__masthead,
.control-toc-card,
.control-overview-card,
.control-mode-card,
.control-status-card,
.control-metrics-card {
  background: rgba(255, 249, 242, 0.84);
  border: 1px solid rgba(92, 63, 39, 0.1);
  box-shadow: 0 22px 44px rgba(84, 51, 24, 0.1);
}

.control-edition__hero-grid {
  display: grid;
  grid-template-columns: 1.05fr 0.95fr;
  gap: 16px;
}

.control-edition__body-grid {
  display: grid;
  grid-template-columns: 0.92fr 1.08fr;
  gap: 16px;
}
```

The full CSS must also define:

- `control-edition`
- `control-edition__masthead`
- `control-edition__headline`
- `control-edition__mode-pill`
- `control-toc-card`
- `control-toc-list`
- `control-overview-card`
- `control-overview-stat`
- `control-mode-card`
- `control-entry-card`
- `control-status-card`
- `control-summary-column`
- responsive rules under `960px` and `768px`

Keep the warm palette local to `section-shell--control` so the already-approved `conference` page styling stays intact.

- [ ] **Step 4: Run the focused admin test suite**

Run:

```bash
node --test admin-web/test/admin-view-routing.test.cjs admin-web/test/conference-home-mode-admin.test.cjs admin-web/test/admin-index-cache-bust.test.cjs admin-web/test/operation-dashboard-view.test.cjs
```

Expected: PASS.

- [ ] **Step 5: Commit the styling change**

Run:

```bash
git add admin-web/styles.css admin-web/index.html admin-web/test/conference-home-mode-admin.test.cjs
git commit -m "feat: add warm editorial control home theme"
```

### Task 4: Verify runtime safety and publish the updated admin

**Files:**
- Modify: `admin-web/index.html`
- Modify: `admin-web/styles.css`
- Modify: `docs/superpowers/specs/2026-04-04-admin-control-home-redesign-design.md`
- Modify: `docs/superpowers/plans/2026-04-04-admin-control-home-redesign.md`

- [ ] **Step 1: Run syntax verification**

Run:

```bash
node --check admin-web/app.js
node --check admin-web/control-home-view.js
node --check admin-web/conference-admin.js
node --check admin-web/admin-view-routing.js
```

Expected: PASS.

- [ ] **Step 2: Run the complete verification command**

Run:

```bash
node --test admin-web/test/admin-view-routing.test.cjs admin-web/test/conference-home-mode-admin.test.cjs admin-web/test/admin-index-cache-bust.test.cjs admin-web/test/operation-dashboard-view.test.cjs
```

Expected: PASS.

- [ ] **Step 3: Publish the admin static assets**

Upload the changed static files:

```bash
admin-web/index.html
admin-web/styles.css
admin-web/admin-view-routing.js
admin-web/app.js
admin-web/control-home-view.js
admin-web/operation-dashboard-view.js
admin-web/conference-admin.js
admin-web/vendor/cloudbase.full.js
```

Target paths:

```text
admin/index.html
admin/styles.css
admin/admin-view-routing.js
admin/app.js
admin/control-home-view.js
admin/operation-dashboard-view.js
admin/conference-admin.js
admin/vendor/cloudbase.full.js
```

- [ ] **Step 4: Verify the deployed HTML contains the new hooks**

Fetch:

```bash
https://cloud1-2g03b7kc5ac8bbb8-1402150671.tcloudbaseapp.com/admin/index.html?v=20260404-control-home-warm
```

Check for:

```text
control-edition
control-toc-card
control-mode-card
control-summary-column
styles.css?v=
```

- [ ] **Step 5: Commit the final documentation and implementation state**

Run:

```bash
git add admin-web/index.html admin-web/styles.css admin-web/test/conference-home-mode-admin.test.cjs docs/superpowers/specs/2026-04-04-admin-control-home-redesign-design.md docs/superpowers/plans/2026-04-04-admin-control-home-redesign.md
git commit -m "feat: redesign admin control home as warm editorial dashboard"
```
