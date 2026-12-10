import { compareAsBuilt } from '../compare';
import { parseAsBuilt } from '../asbuilt';
import { asBuiltXml } from '../../test/fixtures';

describe('compareAsBuilt', () => {
  it('reports character-level differences', () => {
    const report = compareAsBuilt(
      parseAsBuilt(
        asBuiltXml({ blocks: [{ label: '7D0-01-01', codes: ['8A6A', '0592', '50B4'] }] })
      ),
      parseAsBuilt(
        asBuiltXml({ blocks: [{ label: '7D0-01-01', codes: ['8A6A', '0592', '50B5'] }] })
      )
    );
    const [module] = report.modules;
    expect(module.differenceCount).toBe(1);
    expect(module.blocks[0]).toMatchObject({ status: 'different', diffs: [[], [], [3]] });
  });

  it('counts blocks present in only one car as differences', () => {
    const report = compareAsBuilt(
      parseAsBuilt(asBuiltXml({ blocks: [{ label: '7D0-01-01', codes: ['8A6A'] }] })),
      parseAsBuilt(
        asBuiltXml({
          blocks: [
            { label: '7D0-01-01', codes: ['8A6A'] },
            { label: '7D0-01-02', codes: ['02FC'] },
          ],
        })
      )
    );
    const [module] = report.modules;
    expect(module.differenceCount).toBe(1);
    expect(module.blocks.map(b => b.status)).toEqual(['same', 'only2']);
  });

  it('includes modules that exist only in the second car', () => {
    const report = compareAsBuilt(
      parseAsBuilt(asBuiltXml({ blocks: [{ label: '7D0-01-01', codes: ['8A6A'] }] })),
      parseAsBuilt(
        asBuiltXml({
          blocks: [
            { label: '7D0-01-01', codes: ['8A6A'] },
            { label: '726-01-01', codes: ['0A1D'] },
          ],
        })
      )
    );
    const bdycm = report.modules.find(m => m.id === '726');
    expect(bdycm).toBeDefined();
    expect(bdycm!.blocks[0].status).toBe('only2');
  });

  it('attaches part numbers and reports node changes', () => {
    const report = compareAsBuilt(
      parseAsBuilt(asBuiltXml({ vin: 'A', partNumber: 'JX7T-14G371-AE' })),
      parseAsBuilt(asBuiltXml({ vin: 'B', partNumber: 'JX7T-14G371-BE' }))
    );
    expect(report.vin1).toBe('A');
    expect(report.vin2).toBe('B');
    expect(report.modules[0]).toMatchObject({
      partNumber1: 'JX7T-14G371-AE',
      partNumber2: 'JX7T-14G371-BE',
    });
    expect(report.nodes).toEqual([
      {
        id: '7D0',
        name: 'APIM',
        status: 'changed',
        changes: [{ code: 'F113', value1: 'JX7T-14G371-AE', value2: 'JX7T-14G371-BE' }],
      },
    ]);
  });

  it('reports no node differences for identical files', () => {
    const xml = asBuiltXml();
    const report = compareAsBuilt(parseAsBuilt(xml), parseAsBuilt(xml));
    expect(report.nodes).toEqual([]);
    expect(report.modules.every(m => m.differenceCount === 0)).toBe(true);
  });
});
