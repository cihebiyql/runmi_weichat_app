# Home Warm Paper Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle the midyear home page and custom tab bar into the approved warm-paper direction without changing business order or navigation behavior.

**Architecture:** Keep `pages/home/home.js` untouched and express the redesign through WXML and WXSS only. First lock the warm-paper look in focused tests, then apply the minimal markup and style changes for the paper-like hero, lighter cards, and white bottom directory bar.

**Tech Stack:** Native WeChat Mini Program, WXML, WXSS, Node built-in test runner.

---

### Task 1: Lock The Warm-Paper Home Style In Tests

**Files:**
- Modify: `miniprogram/tests/home-page.test.cjs`

- [ ] Add a failing style assertion for the warm paper page background.
- [ ] Add a failing style assertion for the warm white hero panel.
- [ ] Add a failing style assertion for white paper cards instead of blue glass cards.
- [ ] Run: `node --test miniprogram/tests/home-page.test.cjs`

### Task 2: Lock The White Tab Bar Style In Tests

**Files:**
- Modify: `miniprogram/tests/custom-tab-bar.test.cjs`

- [ ] Replace the blue tabbar assertions with warm white shell and white active item assertions.
- [ ] Run: `node --test miniprogram/tests/custom-tab-bar.test.cjs`

### Task 3: Rebuild The Home Hero Into A Paper Cover

**Files:**
- Modify: `miniprogram/pages/home/home.wxml`
- Modify: `miniprogram/pages/home/home.wxss`

- [ ] Remove blue floating decorations from the hero and replace them with paper-cover accents.
- [ ] Keep `viewModel` bindings and all tap handlers unchanged.
- [ ] Restyle the page background, hero, cards, badges, and CTA buttons to the warm-paper direction.
- [ ] Run: `node --test miniprogram/tests/home-page.test.cjs`

### Task 4: Restyle The Tab Bar Into A White Directory Strip

**Files:**
- Modify: `miniprogram/custom-tab-bar/index.wxss`

- [ ] Change the tab bar shell from blue to warm white.
- [ ] Change the inactive text to warm gray and the active item to bright white.
- [ ] Keep the two-tab layout and fixed bottom behavior unchanged.
- [ ] Run: `node --test miniprogram/tests/custom-tab-bar.test.cjs`

### Task 5: Sync Docs To The Warm-Paper Direction

**Files:**
- Create: `docs/superpowers/specs/2026-04-08-home-warm-paper-redesign-design.md`
- Create: `docs/superpowers/plans/2026-04-08-home-warm-paper-redesign.md`

- [ ] Write the approved warm-paper design spec.
- [ ] Save this implementation plan for the current direction.

### Task 6: Run The Relevant Regression Set

**Files:**
- Test: `miniprogram/tests/home-page.test.cjs`
- Test: `miniprogram/tests/custom-tab-bar.test.cjs`
- Test: `miniprogram/tests/home-mode-config.test.cjs`
- Test: `miniprogram/tests/page-share-pages.test.cjs`
- Test: `miniprogram/tests/timeline-midyear-entry.test.cjs`

- [ ] Run: `node --test miniprogram/tests/home-page.test.cjs miniprogram/tests/custom-tab-bar.test.cjs miniprogram/tests/home-mode-config.test.cjs miniprogram/tests/page-share-pages.test.cjs miniprogram/tests/timeline-midyear-entry.test.cjs`
- [ ] Review the diff for only these files:
  - `miniprogram/pages/home/home.wxml`
  - `miniprogram/pages/home/home.wxss`
  - `miniprogram/custom-tab-bar/index.wxss`
  - `miniprogram/tests/home-page.test.cjs`
  - `miniprogram/tests/custom-tab-bar.test.cjs`
  - `docs/superpowers/specs/2026-04-08-home-warm-paper-redesign-design.md`
  - `docs/superpowers/plans/2026-04-08-home-warm-paper-redesign.md`
