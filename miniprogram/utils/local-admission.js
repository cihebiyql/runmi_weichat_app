function expandScientificNotation(value) {
  const source = String(value || '').trim();
  const match = source.match(/^([+-]?)(\d+)(?:\.(\d+))?[eE]([+-]?\d+)$/);

  if (!match) {
    return source;
  }

  const sign = match[1] === '-' ? '-' : '';
  const integerPart = match[2];
  const fractionalPart = match[3] || '';
  const exponent = Number(match[4]);
  const digits = integerPart + fractionalPart;
  const decimalIndex = integerPart.length + exponent;

  if (!Number.isFinite(exponent)) {
    return source;
  }

  if (decimalIndex <= 0) {
    return `${sign}0.${'0'.repeat(Math.abs(decimalIndex))}${digits}`.replace(/^-\./, '-0.');
  }

  if (decimalIndex >= digits.length) {
    return `${sign}${digits}${'0'.repeat(decimalIndex - digits.length)}`;
  }

  return `${sign}${digits.slice(0, decimalIndex)}.${digits.slice(decimalIndex)}`;
}

function normalizeAdmissionPhone(phone) {
  const source = String(phone || '').trim();

  if (!source) {
    return '';
  }

  const decimalTailMatch = source.match(/^([+-]?\d+)\.0+$/);
  if (decimalTailMatch) {
    return decimalTailMatch[1].replace(/^\+/, '');
  }

  const expanded = expandScientificNotation(source);
  let digits = String(expanded || '').replace(/\D+/g, '');

  if (digits.length === 13 && digits.startsWith('86')) {
    digits = digits.slice(2);
  }

  return digits;
}

function normalizeAdmissionRecord(record = {}) {
  if (!record || typeof record !== 'object') {
    return null;
  }

  const phone = normalizeAdmissionPhone(
    record.phone || record.mobile || record.phoneNumber || record.manualPhone
  );

  if (!phone) {
    return null;
  }

  return {
    ...record,
    phone,
    name: String(record.name || '').trim(),
    ticketType: String(record.ticketType || '').trim(),
    seatNo: String(record.seatNo || '').trim(),
    remark: String(record.remark || '').trim()
  };
}

function buildAdmissionLookupResult(phone, records = [], fallback = {}) {
  const normalizedPhone = normalizeAdmissionPhone(phone);
  const normalizedRecords = Array.isArray(records)
    ? records.map(normalizeAdmissionRecord).filter(Boolean)
    : [];
  const matches = normalizedRecords.filter((record) => record.phone === normalizedPhone);
  const matchResult = matches.length === 0 ? 'none' : matches.length === 1 ? 'single' : 'multiple';

  return {
    phone: normalizedPhone,
    matchResult,
    matches,
    fallback: {
      label: fallback.label || '如需人工协助',
      hint: fallback.hint || '请核对购票手机号，或联系年中大课小师妹处理'
    }
  };
}

module.exports = {
  normalizeAdmissionPhone,
  normalizeAdmissionRecord,
  buildAdmissionLookupResult
};
