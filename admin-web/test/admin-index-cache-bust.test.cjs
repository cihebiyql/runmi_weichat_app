const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const indexHtmlPath = path.join(__dirname, '..', 'index.html');

test('admin index should reference cache-busted asset versions for the dashboard release', () => {
  const html = fs.readFileSync(indexHtmlPath, 'utf8');

  assert.match(html, /styles\.css\?v=19/);
  assert.match(html, /app\.js\?v=15/);
  assert.match(html, /operation-dashboard-view\.js\?v=4/);
  assert.match(html, /conference-admin\.js\?v=5/);
  assert.match(html, /admin-view-routing\.js\?v=2/);
  assert.match(html, /control-home-view\.js\?v=1/);
});
