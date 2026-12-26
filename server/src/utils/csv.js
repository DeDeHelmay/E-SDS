function sanitizeCell(value) {
  if (value === null || value === undefined) return '';
  let str = '';
  if (value instanceof Date) {
    str = value.toISOString();
  } else if (Array.isArray(value)) {
    str = value.join('; ');
  } else if (typeof value === 'object') {
    str = JSON.stringify(value);
  } else {
    str = String(value);
  }
  // Neutralize spreadsheet formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    str = `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function toCsv(columns, rows) {
  const header = columns.map((col) => sanitizeCell(col.label)).join(',');
  const lines = rows.map((row) =>
    columns
      .map((col) => {
        const val = typeof col.getter === 'function' ? col.getter(row) : row[col.key];
        return sanitizeCell(val);
      })
      .join(',')
  );
  return [header, ...lines].join('\r\n');
}
