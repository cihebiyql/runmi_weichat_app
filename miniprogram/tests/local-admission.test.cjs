const test = require('node:test');
const assert = require('node:assert/strict');

const {
  normalizeAdmissionPhone,
  buildAdmissionLookupResult
} = require('../utils/local-admission');
const {
  admissionDemoRecords,
  admissionFallback
} = require('../data/conference/admission-demo');

test('normalizeAdmissionPhone restores scientific notation and strips separators', () => {
  assert.equal(normalizeAdmissionPhone('1.3800001234E+10'), '13800001234');
  assert.equal(normalizeAdmissionPhone('13800001234.0'), '13800001234');
  assert.equal(normalizeAdmissionPhone('+86 139 0000 4567'), '13900004567');
  assert.equal(normalizeAdmissionPhone(' 138-0000-1234 '), '13800001234');
});

test('buildAdmissionLookupResult matches decimal-tail phone values from CSV imports', () => {
  const payload = buildAdmissionLookupResult(
    '13800001234',
    [
      {
        phone: '13800001234.0',
        name: '示例学员',
        ticketType: '单人票（早鸟）',
        seatNo: '2排08座',
        remark: 'CSV decimal tail'
      }
    ],
    admissionFallback
  );

  assert.equal(payload.matchResult, 'single');
  assert.equal(payload.matches.length, 1);
  assert.equal(payload.matches[0].phone, '13800001234');
  assert.equal(payload.matches[0].ticketType, '单人票（早鸟）');
});

test('buildAdmissionLookupResult keeps duplicate phone matches in the demo fixture', () => {
  const payload = buildAdmissionLookupResult('13900004567', admissionDemoRecords, admissionFallback);

  assert.equal(payload.phone, '13900004567');
  assert.equal(payload.matchResult, 'multiple');
  assert.equal(payload.matches.length, 2);
  assert.deepEqual(
    payload.matches.map((item) => item.ticketType),
    ['双人票（主票）', '双人票（同行）']
  );
});

test('buildAdmissionLookupResult exposes the configured fallback when no record matches', () => {
  const payload = buildAdmissionLookupResult('00000000000', admissionDemoRecords, admissionFallback);

  assert.equal(payload.matchResult, 'none');
  assert.equal(payload.fallback.label, '如需人工协助');
  assert.equal(payload.fallback.hint, '请核对购票手机号，或联系年中大课小师妹处理');
});
