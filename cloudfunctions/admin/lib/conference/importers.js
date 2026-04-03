const {
  TICKET_FIELD_ALIASES,
  WHITELIST_FIELD_ALIASES,
  TICKET_REQUIRED_FIELDS,
  WHITELIST_REQUIRED_FIELDS
} = require('./constants');

const MOBILE_PHONE_RE = /^1[3-9]\d{9}$/;

const normalizeKey = (value) => String(value || '')
  .trim()
  .toLowerCase()
  .replace(/[\s_\-]+/g, '')
  .replace(/[：:]/g, '');

const normalizeText = (value) => {
  if (value === null || value === undefined) return '';
  return String(value).trim();
};

const normalizePhone = (input) => {
  const raw = normalizeText(input);
  if (!raw) return '';

  let digits = raw.replace(/[^\d]/g, '');
  if (!digits) return '';

  if (digits.startsWith('0086')) {
    digits = digits.slice(4);
  } else if (digits.startsWith('86') && digits.length === 13) {
    digits = digits.slice(2);
  }

  if (digits.length > 11 && digits.startsWith('1')) {
    digits = digits.slice(-11);
  }

  return MOBILE_PHONE_RE.test(digits) ? digits : '';
};

const buildNormalizedKeyMap = (row) => {
  const map = new Map();
  if (!row || typeof row !== 'object') return map;

  Object.entries(row).forEach(([key, value]) => {
    const normalizedKey = normalizeKey(key);
    if (!normalizedKey || map.has(normalizedKey)) return;
    map.set(normalizedKey, value);
  });

  return map;
};

const pickAliasValue = (row, aliases = []) => {
  const map = buildNormalizedKeyMap(row);
  for (const alias of aliases) {
    const value = map.get(normalizeKey(alias));
    if (normalizeText(value)) return value;
  }
  return '';
};

const mapRow = (row, fieldAliases) => {
  const mapped = {};

  Object.keys(fieldAliases).forEach((fieldName) => {
    const value = pickAliasValue(row, fieldAliases[fieldName]);
    if (fieldName === 'phone') {
      mapped.phone = normalizePhone(value);
      return;
    }
    mapped[fieldName] = normalizeText(value);
  });

  return mapped;
};

const buildValidationResult = (row, errors) => {
  const hasErrors = errors.length > 0;
  const normalizedRow = hasErrors ? null : row;
  return {
    ok: !hasErrors,
    valid: !hasErrors,
    row: normalizedRow,
    data: normalizedRow,
    errors
  };
};

const validateRequiredFields = (row, requiredFields) => {
  const errors = [];
  requiredFields.forEach((fieldName) => {
    if (!normalizeText(row[fieldName])) {
      errors.push(`${fieldName} required`);
    }
  });
  return errors;
};

const validateTicketRow = (row) => {
  const normalizedRow = mapRow(row, TICKET_FIELD_ALIASES);
  const errors = validateRequiredFields(normalizedRow, TICKET_REQUIRED_FIELDS);
  return buildValidationResult(normalizedRow, errors);
};

const validateWhitelistRow = (row) => {
  const normalizedRow = mapRow(row, WHITELIST_FIELD_ALIASES);
  const errors = validateRequiredFields(normalizedRow, WHITELIST_REQUIRED_FIELDS);
  return buildValidationResult(normalizedRow, errors);
};

const summarizeImportResults = (input = {}) => {
  const source = Array.isArray(input) ? { rows: input } : input;
  const rows = Array.isArray(source.rows) ? source.rows : null;

  let totalRows = Number(source.totalRows || source.total || 0);
  let validRows = Number(source.validRows || source.successRows || 0);
  let invalidRows = Number(source.invalidRows || source.failureRows || 0);
  let storedRows = Number(source.storedRows || source.insertedRows || 0);
  let failedRows = Number(source.failedRows || 0);
  let errors = Array.isArray(source.errors) ? source.errors.slice() : [];

  if (rows) {
    totalRows = rows.length;
    validRows = rows.filter((item) => item && (item.valid === true || item.ok === true)).length;
    invalidRows = rows.filter((item) => !item || (item.valid === false || item.ok === false)).length;
    storedRows = Number(source.storedRows || validRows);
    failedRows = Number(source.failedRows || 0);
    if (errors.length === 0) {
      errors = rows
        .map((item, index) => {
          if (!item || !Array.isArray(item.errors) || item.errors.length === 0) return null;
          return {
            rowIndex: Number(item.rowIndex || index + 1),
            errors: item.errors.slice()
          };
        })
        .filter(Boolean);
    }
  }

  const successRows = Number.isFinite(storedRows) ? storedRows : validRows;
  const failureRows = invalidRows + failedRows;
  const successRate = totalRows > 0 ? Number((successRows / totalRows).toFixed(2)) : 0;

  return {
    kind: normalizeText(source.kind),
    batchId: normalizeText(source.batchId),
    totalRows,
    validRows,
    invalidRows,
    storedRows: successRows,
    failedRows,
    successRows,
    failureRows,
    successRate,
    errors
  };
};

module.exports = {
  normalizePhone,
  validateTicketRow,
  validateWhitelistRow,
  summarizeImportResults
};
