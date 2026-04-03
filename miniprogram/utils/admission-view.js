function maskPhone(phone) {
  const digits = String(phone || '').replace(/\D+/g, '');
  if (/^\d{11}$/.test(digits)) {
    return `${digits.slice(0, 3)}****${digits.slice(-4)}`;
  }
  return digits;
}

function toCard(item = {}) {
  return {
    title: item.ticketType || '入场资格',
    sourceLabel: item.source === 'whitelist' ? '白名单' : '票务',
    name: item.name || '',
    seatNo: item.seatNo || '',
    remark: item.remark || '请凭页面信息到现场核验'
  };
}

function buildAdmissionViewModel(payload = {}) {
  const matches = Array.isArray(payload.matches) ? payload.matches : [];
  const phoneLabel = maskPhone(payload.phone);

  if (matches.length === 0) {
    return {
      state: 'empty',
      phoneLabel,
      emptyMessage: '未查询到有效入场信息',
      fallback: payload.fallback || {}
    };
  }

  if (matches.length === 1) {
    return {
      state: 'single',
      phoneLabel,
      primaryCard: toCard(matches[0])
    };
  }

  return {
    state: 'multiple',
    phoneLabel,
    cards: matches.map(toCard)
  };
}

module.exports = {
  maskPhone,
  buildAdmissionViewModel
};
