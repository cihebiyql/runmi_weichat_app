# Operation Dashboard Count Metrics Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add event-count metrics to the existing PRD operations dashboard so the admin can see UV and count side by side without changing the collection schema or analytics protocol.

**Architecture:** Reuse raw event rows in `operation_analytics_events` to derive `count` values in the admin aggregation helper, then render count as a secondary value in event cards and as extra columns in the trend tables. Business-fact metrics remain UV-only.

**Tech Stack:** CloudBase admin cloud function helpers, static `admin-web` console, Node built-in test runner, `node --check`.

---

## File Map

- Modify: `cloudfunctions/admin/lib/operation-dashboard.js`
  - Add count aggregation for event metrics and emit trend rows with `*_count`.
- Modify: `cloudfunctions/admin/test/operation-dashboard.test.js`
  - Add failing tests for summary `count` and trend `*_count` output.
- Modify: `admin-web/operation-dashboard-view.js`
  - Render optional count as a secondary line in metric cards.
- Modify: `admin-web/test/operation-dashboard-view.test.cjs`
  - Add failing tests for count rendering and extra trend columns.
- Modify: `admin-web/conference-admin.js`
  - Expand trend columns to show UV and count side by side.

### Task 1: Lock the backend aggregation contract with tests

**Files:**
- Modify: `cloudfunctions/admin/test/operation-dashboard.test.js`
- Test: `cloudfunctions/admin/test/operation-dashboard.test.js`

- [ ] Step 1: Add a failing test that feeds repeated event rows for one openid and expects `value=1` plus `count=2` on the matching summary card.
- [ ] Step 2: Run `node --test cloudfunctions/admin/test/operation-dashboard.test.js` and verify it fails because `count` is missing.
- [ ] Step 3: Add a failing assertion that trend rows expose `app_visit_count`, `conference_entry_click_count`, and `conference_trial_click_count`.
- [ ] Step 4: Re-run the same test command and verify the failure is still on the missing count fields, not on test syntax.

### Task 2: Implement minimal backend support for counts

**Files:**
- Modify: `cloudfunctions/admin/lib/operation-dashboard.js`
- Test: `cloudfunctions/admin/test/operation-dashboard.test.js`

- [ ] Step 1: Add a small event-definition layer that maps each event metric to both a UV key and an optional count key.
- [ ] Step 2: Implement minimal helpers to count raw matching rows and to populate day-level `*_count` trend values from `eventRows`.
- [ ] Step 3: Keep business metrics unchanged so only event metrics get `count`.
- [ ] Step 4: Run `node --test cloudfunctions/admin/test/operation-dashboard.test.js` and verify it passes.

### Task 3: Lock and implement the admin rendering

**Files:**
- Modify: `admin-web/test/operation-dashboard-view.test.cjs`
- Modify: `admin-web/operation-dashboard-view.js`
- Modify: `admin-web/conference-admin.js`
- Test: `admin-web/test/operation-dashboard-view.test.cjs`

- [ ] Step 1: Add a failing view test that expects a card with `count` to render a visible “次数” line.
- [ ] Step 2: Add a failing trend-table test that expects UV and count labels to coexist in the generated HTML.
- [ ] Step 3: Run `node --test admin-web/test/operation-dashboard-view.test.cjs` and verify it fails for the new expectations.
- [ ] Step 4: Update `renderMetricCards` to render optional `count`, then update `conference-admin.js` to pass UV/count columns for global and conference trends.
- [ ] Step 5: Re-run `node --test admin-web/test/operation-dashboard-view.test.cjs` and verify it passes.

### Task 4: Final verification

**Files:**
- Modify: `cloudfunctions/admin/lib/operation-dashboard.js`
- Modify: `cloudfunctions/admin/test/operation-dashboard.test.js`
- Modify: `admin-web/operation-dashboard-view.js`
- Modify: `admin-web/test/operation-dashboard-view.test.cjs`
- Modify: `admin-web/conference-admin.js`

- [ ] Step 1: Run `node --test cloudfunctions/admin/test/operation-dashboard.test.js admin-web/test/operation-dashboard-view.test.cjs`.
- [ ] Step 2: Run `node --check cloudfunctions/admin/lib/operation-dashboard.js`.
- [ ] Step 3: Run `node --check admin-web/operation-dashboard-view.js`.
- [ ] Step 4: Run `node --check admin-web/conference-admin.js`.
- [ ] Step 5: If all commands pass, proceed to deployment or handoff.
