const DEFAULT_SCALE = 16;
const DEGRADED_HINT_TEXT = '周边推荐暂不可用，可打开详细地图继续查看。';

function normalizeText(value) {
  return value == null ? '' : String(value).trim();
}

function normalizeNearbySection(section = {}, index = 0) {
  const items = Array.isArray(section.items)
    ? section.items
        .filter((item) => item && typeof item === 'object')
        .map((item) => ({
          name: normalizeText(item.name),
          distanceText: normalizeText(item.distanceText),
          description: normalizeText(item.description)
        }))
        .filter((item) => item.name)
    : [];

  return {
    key: normalizeText(section.key) || `nearby-section-${index + 1}`,
    title: normalizeText(section.title) || `附近推荐 ${index + 1}`,
    items
  };
}

function normalizeNearby(nearby) {
  if (!nearby || typeof nearby !== 'object' || !Array.isArray(nearby.sections)) {
    return {
      status: 'degraded',
      hintText: DEGRADED_HINT_TEXT,
      sections: []
    };
  }

  return {
    status: normalizeText(nearby.status) || 'ready',
    hintText: normalizeText(nearby.hintText),
    sections: nearby.sections.map(normalizeNearbySection).filter((section) => section.items.length)
  };
}

function createVenueMapViewModel(content = {}) {
  const venueName = normalizeText(content.venueName);
  const address = normalizeText(content.address);
  const latitude = Number(content.latitude || 0);
  const longitude = Number(content.longitude || 0);
  const scale = Number(content.scale || DEFAULT_SCALE);

  return {
    venueName,
    address,
    latitude,
    longitude,
    scale,
    tipText: normalizeText(content.tipText),
    markerTitle: normalizeText(content.markerTitle) || venueName,
    openLocationName: normalizeText(content.openLocationName) || venueName,
    openLocationAddress: normalizeText(content.openLocationAddress) || address,
    markers: latitude && longitude
      ? [
          {
            id: 1,
            latitude,
            longitude,
            title: venueName,
            callout: {
              content: venueName,
              display: 'ALWAYS',
              padding: 10,
              borderRadius: 12,
              bgColor: '#ffffff',
              color: '#2f3b52',
              fontSize: 12
            }
          }
        ]
      : [],
    nearby: normalizeNearby(content.nearby)
  };
}

function openVenueLocation(venueMap = {}) {
  if (typeof wx === 'undefined' || !wx || typeof wx.openLocation !== 'function') {
    return;
  }

  const latitude = Number(venueMap.latitude || 0);
  const longitude = Number(venueMap.longitude || 0);

  if (!latitude || !longitude) {
    return;
  }

  wx.openLocation({
    latitude,
    longitude,
    scale: Number(venueMap.scale || DEFAULT_SCALE),
    name: normalizeText(venueMap.openLocationName) || normalizeText(venueMap.venueName),
    address: normalizeText(venueMap.openLocationAddress) || normalizeText(venueMap.address)
  });
}

function copyVenueAddress(venueMap = {}) {
  if (typeof wx === 'undefined' || !wx || typeof wx.setClipboardData !== 'function') {
    return;
  }

  const address = normalizeText(venueMap.address);
  if (!address) {
    return;
  }

  wx.setClipboardData({
    data: address
  });
}

module.exports = {
  createVenueMapViewModel,
  openVenueLocation,
  copyVenueAddress
};
