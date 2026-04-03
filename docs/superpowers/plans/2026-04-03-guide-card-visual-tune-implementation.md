# Guide Card Visual Tune Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tighten the guide page card presentation by shrinking and framing service QR codes and removing collapsed FAQ summary text.

**Architecture:** Keep all behavior and data flow intact. Limit the work to guide page template and styles, with a focused regression test that reads the template and stylesheet as text.

**Tech Stack:** Native WeChat Mini Program WXML/WXSS, Node built-in test runner.

---

### Task 1: Lock the visual contract with a failing test

**Files:**
- Modify: `miniprogram/tests/guide-page.test.cjs`

- [ ] **Step 1: Add a failing template/style assertion**

Add assertions that require:

```js
assert.equal(template.includes('class="faq-card-summary"'), false);
assert.ok(template.includes('service-qr-frame'));
assert.ok(styles.includes('.service-qr-frame'));
assert.ok(styles.includes('max-width: 280rpx'));
```

- [ ] **Step 2: Run the guide page test to verify it fails**

Run:

```bash
node --test miniprogram/tests/guide-page.test.cjs
```

Expected: FAIL because the current FAQ header still renders `faq-card-summary` and the QR frame style does not exist yet.

### Task 2: Apply the guide page visual tune

**Files:**
- Modify: `miniprogram/pages/guide/guide.wxml`
- Modify: `miniprogram/pages/guide/guide.wxss`

- [ ] **Step 1: Update the FAQ header and service QR markup**

In `miniprogram/pages/guide/guide.wxml`:

```xml
- remove the collapsed FAQ summary node from `.faq-card-header`
- wrap the QR `<image>` with a new `.service-qr-frame` container inside `.service-qr-panel`
```

- [ ] **Step 2: Update the QR frame styling**

In `miniprogram/pages/guide/guide.wxss`:

```css
.service-qr-panel {
  display: flex;
  justify-content: center;
}

.service-qr-frame {
  width: 100%;
  max-width: 280rpx;
  padding: 14rpx;
  border-radius: 22rpx;
  background: #ffffff;
  border: 1rpx solid rgba(176, 123, 53, 0.18);
  box-shadow: inset 0 0 0 6rpx rgba(245, 237, 225, 0.9), 0 10rpx 24rpx rgba(29, 36, 48, 0.08);
}

.service-qr-image {
  width: 100%;
}
```

- [ ] **Step 3: Run the guide page test to verify it passes**

Run:

```bash
node --test miniprogram/tests/guide-page.test.cjs
```

Expected: PASS.

### Task 3: Run focused regression verification

**Files:**
- Modify: `miniprogram/tests/guide-page.test.cjs`
- Modify: `miniprogram/pages/guide/guide.wxml`
- Modify: `miniprogram/pages/guide/guide.wxss`

- [ ] **Step 1: Run guide-related regression checks**

Run:

```bash
node --test miniprogram/tests/guide-page.test.cjs miniprogram/tests/guide-view.test.cjs
```

Expected: PASS.

- [ ] **Step 2: Run syntax verification for the guide page script**

Run:

```bash
node --check miniprogram/pages/guide/guide.js
```

Expected: PASS.
