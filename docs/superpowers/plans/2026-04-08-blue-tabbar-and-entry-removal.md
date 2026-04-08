# Blue Tabbar And Entry Removal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the bottom tabbar use the same blue family as the home header, remove redundant entry cards from the home page and timeline page, and keep navigation behavior stable.

**Architecture:** Keep the existing two-tab custom tabbar and only restyle it. Remove redundant UI blocks from the `home` and `timeline` templates so the bottom tabbar becomes the only page switch mechanism, and update tests to lock those removals.

**Tech Stack:** Native WeChat Mini Program, WXML/WXSS/JS, Node built-in test runner.

---

### Task 1: Lock The Removed UI Blocks In Tests

**Files:**
- Modify: `miniprogram/tests/home-page.test.cjs`
- Modify: `miniprogram/tests/timeline-midyear-entry.test.cjs`
- Modify: `miniprogram/tests/analytics-page-triggers.test.cjs`

- [ ] Write failing assertions that the home template no longer contains `home-service-card` and `home-banner`
- [ ] Run: `node --test miniprogram/tests/home-page.test.cjs`
- [ ] Write failing assertions that the timeline template no longer contains `midyear-entry-card` or `bindtap="onOpenMidyearHub"`
- [ ] Run: `node --test miniprogram/tests/timeline-midyear-entry.test.cjs`
- [ ] Update analytics test so it no longer depends on `timelinePage.onOpenMidyearHub()`
- [ ] Run: `node --test miniprogram/tests/analytics-page-triggers.test.cjs`

### Task 2: Restyle The Bottom Tabbar To Match The Blue Header

**Files:**
- Modify: `miniprogram/custom-tab-bar/index.wxss`
- Modify: `miniprogram/tests/custom-tab-bar.test.cjs`

- [ ] Write failing style assertions for a blue gradient tabbar and blue active item
- [ ] Run: `node --test miniprogram/tests/custom-tab-bar.test.cjs`
- [ ] Implement the blue header-aligned tabbar style
- [ ] Run: `node --test miniprogram/tests/custom-tab-bar.test.cjs`

### Task 3: Remove Redundant Home And Timeline Entry Blocks

**Files:**
- Modify: `miniprogram/pages/home/home.wxml`
- Modify: `miniprogram/pages/home/home.wxss`
- Modify: `miniprogram/pages/home/home.js`
- Modify: `miniprogram/pages/timeline/timeline.wxml`
- Modify: `miniprogram/pages/timeline/timeline.wxss`
- Modify: `miniprogram/pages/timeline/timeline.js`

- [ ] Remove the home service card and moments banner from the home page template
- [ ] Remove the timeline midyear entry card from the timeline template
- [ ] Trim unused page handlers and keep the tab selection logic intact
- [ ] Run: `node --test miniprogram/tests/home-page.test.cjs miniprogram/tests/timeline-midyear-entry.test.cjs miniprogram/tests/analytics-page-triggers.test.cjs`

### Task 4: Verify The Full Relevant Regression Set

**Files:**
- Test: `miniprogram/tests/custom-tab-bar.test.cjs`
- Test: `miniprogram/tests/home-page.test.cjs`
- Test: `miniprogram/tests/timeline-midyear-entry.test.cjs`
- Test: `miniprogram/tests/analytics-page-triggers.test.cjs`
- Test: `miniprogram/tests/page-share-pages.test.cjs`

- [ ] Run: `node --test miniprogram/tests/custom-tab-bar.test.cjs miniprogram/tests/home-page.test.cjs miniprogram/tests/timeline-midyear-entry.test.cjs miniprogram/tests/analytics-page-triggers.test.cjs miniprogram/tests/page-share-pages.test.cjs`
- [ ] Review: `git diff -- miniprogram/custom-tab-bar/index.wxss miniprogram/pages/home/home.wxml miniprogram/pages/home/home.wxss miniprogram/pages/home/home.js miniprogram/pages/timeline/timeline.wxml miniprogram/pages/timeline/timeline.wxss miniprogram/pages/timeline/timeline.js miniprogram/tests/custom-tab-bar.test.cjs miniprogram/tests/home-page.test.cjs miniprogram/tests/timeline-midyear-entry.test.cjs miniprogram/tests/analytics-page-triggers.test.cjs docs/superpowers/plans/2026-04-08-blue-tabbar-and-entry-removal.md`
