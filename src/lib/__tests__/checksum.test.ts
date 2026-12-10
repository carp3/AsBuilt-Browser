import fs from 'fs';
import path from 'path';
import { computeChecksum, MODULE_ID_PATTERN, validateCodes } from '../checksum';
import { getModuleGroups, parseAsBuilt } from '../asbuilt';

describe('computeChecksum', () => {
  // Expected values are real blocks from an AsBuilt export.
  it.each([
    ['7D0-01-01', ['8A6A', '0592', '5000'], ['8A6A', '0592', '50B4']],
    ['7D0-02-03', ['0005', '00', ''], ['0005', 'E1', '']],
    // Block numbers are hex: reading "10" as decimal gives 18 here instead of 1E.
    ['716-10-01', ['F000', '', ''], ['F01E', '', '']],
  ])('%s %j -> %j', (moduleId, codes, expected) => {
    expect(computeChecksum(moduleId, codes)).toMatchObject({ ok: true, codes: expected });
  });

  it('formats the result', () => {
    expect(computeChecksum('7d0-01-01', ['8A6A', '0592', '5000'])).toMatchObject({
      formatted: '7D0-01-01 : [8A6A] [0592] [50B4]',
    });
  });

  it('rejects a bad module ID', () => {
    expect(computeChecksum('7D0-1-01', ['8A6A', '', ''])).toMatchObject({ ok: false });
  });
});

describe('validateCodes', () => {
  it.each([
    [['8A6A', '', ''], null],
    [['8A6A', 'E1', ''], null],
    [['805E', '', ''], null],
    [['E1', '', ''], null],
    [['', '', ''], 'Code 1 is required'],
    [['8A6A', '12', '50B4'], 'Code 2 must be 4 characters'],
    [['8A6A', '123', ''], 'Code 2 must be 2 or 4 characters'],
    [['8A6A', '', '50B4'], 'Fill the codes in order: no empty code before a filled one'],
  ])('%j -> %s', (codes, expected) => {
    expect(validateCodes(codes)).toBe(expected);
  });
});

// Checks every BCE block of the local sample export, if it is present (it is git-ignored).
const samplePath = path.join(process.cwd(), 'SimilarWithRearDoor.xml');
(fs.existsSync(samplePath) ? describe : describe.skip)('sample file', () => {
  it('every BCE block already carries the checksum computeChecksum produces', () => {
    const data = parseAsBuilt(fs.readFileSync(samplePath, 'utf8'));
    const blocks = getModuleGroups(data.AS_BUILT_DATA.VEHICLE)
      .flatMap(group => group.blocks)
      .filter(block => MODULE_ID_PATTERN.test(block.label));
    expect(blocks.length).toBeGreaterThan(0);
    for (const block of blocks) {
      const result = computeChecksum(block.label, block.codes);
      expect({ label: block.label, result }).toEqual({
        label: block.label,
        result: expect.objectContaining({ ok: true, codes: block.codes }),
      });
    }
  });
});
