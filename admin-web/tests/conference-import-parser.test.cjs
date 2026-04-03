const test = require('node:test');
const assert = require('node:assert/strict');

const { parseDelimitedText } = require('../conference-import-parser');

test('parseDelimitedText reads header and rows from csv', () => {
  const rows = parseDelimitedText([
    'name,phone,ticketType',
    'Liu Run,13800138000,VIP',
    'Evolution Island,13900139000,Standard'
  ].join('\n'));

  assert.deepEqual(rows, [
    {
      name: 'Liu Run',
      phone: '13800138000',
      ticketType: 'VIP'
    },
    {
      name: 'Evolution Island',
      phone: '13900139000',
      ticketType: 'Standard'
    }
  ]);
});

test('parseDelimitedText supports tab separated content', () => {
  const rows = parseDelimitedText([
    'name\tphone\tticketType',
    'Liu Run\t13800138000\tVIP'
  ].join('\n'));

  assert.deepEqual(rows, [
    {
      name: 'Liu Run',
      phone: '13800138000',
      ticketType: 'VIP'
    }
  ]);
});

test('parseDelimitedText keeps quoted comma fields and escaped quotes', () => {
  const rows = parseDelimitedText([
    'name,remark',
    '"Liu, Run","said ""hello"""'
  ].join('\n'));

  assert.deepEqual(rows, [
    {
      name: 'Liu, Run',
      remark: 'said "hello"'
    }
  ]);
});

test('parseDelimitedText keeps quoted multiline fields in one record', () => {
  const rows = parseDelimitedText([
    'name,remark',
    '"Liu Run","line 1',
    'line 2"',
    'Evolution Island,"single line"'
  ].join('\n'));

  assert.deepEqual(rows, [
    {
      name: 'Liu Run',
      remark: 'line 1\nline 2'
    },
    {
      name: 'Evolution Island',
      remark: 'single line'
    }
  ]);
});
