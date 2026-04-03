(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
    return;
  }

  root.adminViewRouting = factory();
}(typeof self !== 'undefined' ? self : this, function () {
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

  return {
    normalizeAdminViewHash,
    toAdminViewHash
  };
}));
