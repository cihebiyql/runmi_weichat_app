# Midyear Operations Dashboard Smoke Checklist

## Automated

```bash
npm --prefix cloudfunctions/analytics test
node --test cloudfunctions/admin/test/operation-dashboard.test.js cloudfunctions/admin/test/conference-importers.test.js cloudfunctions/admin/test/conference-content.test.js cloudfunctions/conference/test/conference.test.js
node --test admin-web/test/operation-dashboard-view.test.cjs
node --test miniprogram/tests/analytics-helper.test.cjs miniprogram/tests/app-analytics.test.cjs miniprogram/tests/analytics-page-triggers.test.cjs miniprogram/tests/timeline-midyear-entry.test.cjs miniprogram/tests/midyear-hub-page.test.cjs miniprogram/tests/guide-page.test.cjs miniprogram/tests/welfare-page.test.cjs
```

## Syntax

```bash
node --check cloudfunctions/analytics/index.js
node --check cloudfunctions/admin/index.js
node --check miniprogram/utils/analytics.js
node --check miniprogram/app.js
node --check miniprogram/pages/auth/auth.js
node --check miniprogram/pages/timeline/timeline.js
node --check miniprogram/pages/midyear-hub/midyear-hub.js
node --check miniprogram/pages/admission/admission.js
node --check miniprogram/pages/guide/guide.js
node --check miniprogram/pages/welfare/welfare.js
node --check admin-web/operation-dashboard-view.js
node --check admin-web/conference-admin.js
```

## Manual Mini Program

1. Open the worktree project in WeChat DevTools and confirm the default home page is still the timeline.
2. Tap the existing midyear entry card on the timeline and confirm the hub opens normally.
3. Open the `admission`, `guide`, and `welfare` pages once each.
4. Complete one successful auth-profile save flow.
5. Tap at least one welfare CTA that maps to a metric key.

## Manual Admin

1. Open `/admin/` and log into the current CloudBase admin console.
2. Open the conference console and confirm the new dashboard block renders above the existing content forms.
3. Switch between the `7d` preset, the `30d` preset, and one custom date range.
4. Confirm cards show cumulative totals and trend rows show one row per day in the range.
5. Confirm the global cards, business-fact cards, and funnel metrics all render without JS errors.
