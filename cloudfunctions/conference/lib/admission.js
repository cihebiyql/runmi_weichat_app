function normalizePhone(input) {
  const digits = String(input || '').trim().replace(/\D+/g, '');
  return digits.replace(/^86(?=\d{11}$)/, '');
}

function toAdmissionCard(source, item = {}) {
  return {
    source,
    name: item.name || '',
    ticketType: source === 'ticket' ? (item.ticketType || '') : (item.identityType || ''),
    ticketNo: item.ticketNo || '',
    seatNo: item.seatNo || '',
    status: item.status || 'active',
    remark: item.remark || ''
  };
}

function mergeAdmissionMatches({ tickets = [], whitelist = [] }) {
  return [
    ...tickets.map((item) => toAdmissionCard('ticket', item)),
    ...whitelist.map((item) => toAdmissionCard('whitelist', item))
  ];
}

function buildAdmissionResponse({ phone, matches, fallback = {} }) {
  const safeMatches = Array.isArray(matches) ? matches : [];
  let matchResult = 'none';

  if (safeMatches.length === 1) {
    matchResult = 'single';
  } else if (safeMatches.length > 1) {
    matchResult = 'multiple';
  }

  return {
    phone: phone || '',
    matchResult,
    matches: safeMatches,
    fallback: {
      type: 'contact',
      label: fallback.label || '联系会务工作人员',
      hint: fallback.hint || '请联系现场企微或服务台协助核验'
    }
  };
}

module.exports = {
  normalizePhone,
  mergeAdmissionMatches,
  buildAdmissionResponse
};
