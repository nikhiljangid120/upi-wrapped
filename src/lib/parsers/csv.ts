export function parseCsvMatrix(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  const input = text.replace(/^\uFEFF/, ''); // strip UTF-8 BOM

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const next = input[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      field = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((c) => c.length > 0)) rows.push(row);
  }

  return rows;
}

export function matrixToObjects(
  matrix: unknown[][],
  headerMatchers: RegExp[]
): Record<string, unknown>[] {
  let headerIdx = -1;
  for (let i = 0; i < Math.min(matrix.length, 30); i++) {
    const rowStr = (matrix[i] || []).map((c) => String(c ?? '').trim()).join(' | ');
    const matches = headerMatchers.filter((rx) => rx.test(rowStr)).length;
    if (matches >= 2) {
      headerIdx = i;
      break;
    }
  }

  if (headerIdx === -1) return [];

  const headers = (matrix[headerIdx] || []).map((h, idx) => {
    const clean = String(h ?? '').trim();
    return clean || `col_${idx}`;
  });

  const objects: Record<string, unknown>[] = [];
  for (let r = headerIdx + 1; r < matrix.length; r++) {
    const rawRow = matrix[r] || [];
    if (rawRow.every((c) => String(c ?? '').trim() === '')) continue;
    const obj: Record<string, unknown> = {};
    headers.forEach((h, idx) => {
      obj[h] = rawRow[idx] ?? '';
    });
    objects.push(obj);
  }

  return objects;
}
