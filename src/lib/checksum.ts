// Module ID "HHH-BB-BB": a 3-digit hex address and two hex block numbers.
export const MODULE_ID_PATTERN = /^[0-9A-F]{3}-[0-9A-F]{2}-[0-9A-F]{2}$/i;

export type ChecksumResult =
  | { ok: true; codes: string[]; formatted: string }
  | { ok: false; error: string };

function bytesOf(hex: string): number[] {
  const bytes: number[] = [];
  for (let i = 0; i < hex.length; i += 2) bytes.push(parseInt(hex.slice(i, i + 2), 16));
  return bytes;
}

/**
 * Validates the codes of one block. Codes are 4 hex characters, except the last
 * non-empty one, which may be 2 (a block can end on a single byte). Codes must be
 * filled in order.
 */
export function validateCodes(codes: string[]): string | null {
  const filled = codes.filter(code => code !== '');
  if (filled.length === 0) return 'Code 1 is required';
  if (codes.slice(0, filled.length).some(code => code === '')) {
    return 'Fill the codes in order: no empty code before a filled one';
  }
  for (let i = 0; i < filled.length; i++) {
    const code = filled[i];
    const isLast = i === filled.length - 1;
    if (!/^[0-9A-F]+$/i.test(code)) return `Code ${i + 1} must be hex`;
    if (code.length !== 4 && !(isLast && code.length === 2)) {
      return isLast
        ? `Code ${i + 1} must be 2 or 4 characters`
        : `Code ${i + 1} must be 4 characters`;
    }
  }
  return null;
}

/**
 * Ford AsBuilt checksum: the low byte of the sum of the address bytes, both block
 * numbers and every data byte except the last. The last byte is the checksum.
 * Returns the codes with their last byte replaced by the correct checksum.
 */
export function computeChecksum(moduleId: string, codes: string[]): ChecksumResult {
  const id = moduleId.toUpperCase();
  if (!MODULE_ID_PATTERN.test(id)) {
    return { ok: false, error: 'Invalid Module ID format (HHH-BB-BB, all hex)' };
  }
  const codeError = validateCodes(codes);
  if (codeError) return { ok: false, error: codeError };

  const [address, block1, block2] = id.split('-');
  const filled = codes.filter(code => code !== '').map(code => code.toUpperCase());
  const data = bytesOf(filled.join(''));

  const sum = [
    ...bytesOf(address.padStart(4, '0')),
    parseInt(block1, 16),
    parseInt(block2, 16),
    ...data.slice(0, -1),
  ].reduce((acc, byte) => acc + byte, 0);
  const checksum = (sum & 0xff).toString(16).toUpperCase().padStart(2, '0');

  const result = [...filled];
  const last = result.length - 1;
  result[last] = result[last].slice(0, -2) + checksum;
  while (result.length < codes.length) result.push('');

  return { ok: true, codes: result, formatted: `${id} : ${result.map(c => `[${c}]`).join(' ')}` };
}
