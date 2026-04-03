(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
    return;
  }

  root.ConferenceImportParser = factory();
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function pushCell(row, cell) {
    row.push(cell.trim());
  }

  function parseRows(text, delimiter) {
    const rows = [];
    let row = [];
    let cell = '';
    let inQuotes = false;

    for (let index = 0; index < text.length; index += 1) {
      const char = text[index];
      const nextChar = text[index + 1];

      if (char === '"') {
        if (inQuotes && nextChar === '"') {
          cell += '"';
          index += 1;
          continue;
        }
        inQuotes = !inQuotes;
        continue;
      }

      if (!inQuotes && char === delimiter) {
        pushCell(row, cell);
        cell = '';
        continue;
      }

      if (!inQuotes && (char === '\n' || char === '\r')) {
        if (char === '\r' && nextChar === '\n') {
          index += 1;
        }
        pushCell(row, cell);
        cell = '';
        if (row.some(function (item) { return item !== ''; })) {
          rows.push(row);
        }
        row = [];
        continue;
      }

      cell += char;
    }

    pushCell(row, cell);
    if (row.some(function (item) { return item !== ''; })) {
      rows.push(row);
    }

    return rows;
  }

  function parseDelimitedText(text) {
    const normalizedText = String(text || '').replace(/^\uFEFF/, '');
    const firstLine = normalizedText.split(/\r?\n/, 1)[0] || '';
    const delimiter = firstLine.indexOf('\t') >= 0 ? '\t' : ',';
    const rows = parseRows(normalizedText, delimiter);

    if (rows.length < 2) {
      return [];
    }

    const headers = rows[0];

    return rows.slice(1).map(function (values) {
      return headers.reduce(function (row, header, index) {
        row[header] = values[index] || '';
        return row;
      }, {});
    });
  }

  return {
    parseDelimitedText: parseDelimitedText
  };
}));
