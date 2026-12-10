import { getErrors, getModuleGroups, getNodes, getVin, parseAsBuilt } from '../asbuilt';
import { asBuiltXml } from '../../test/fixtures';

describe('parseAsBuilt', () => {
  it('keeps codes exactly as written: leading zeros, hex that looks numeric, short and empty codes', () => {
    const data = parseAsBuilt(
      asBuiltXml({ blocks: [{ label: '7D0-02-03', codes: ['0005', '1E05', 'E1', ''] }] })
    );
    const [group] = getModuleGroups(data.AS_BUILT_DATA.VEHICLE);
    expect(group.blocks).toEqual([{ label: '7D0-02-03', codes: ['0005', '1E05', 'E1', ''] }]);
  });

  it('handles a module with a single DATA block holding a single CODE', () => {
    const data = parseAsBuilt(asBuiltXml({ blocks: [{ label: '726-01-01', codes: ['0A1D'] }] }));
    const groups = getModuleGroups(data.AS_BUILT_DATA.VEHICLE);
    expect(groups).toHaveLength(1);
    expect(groups[0].id).toBe('726');
    expect(groups[0].blocks[0].codes).toEqual(['0A1D']);
  });

  it('throws on a document that is not an AsBuilt file', () => {
    expect(() => parseAsBuilt('invalid xml content')).toThrow(/Not an AsBuilt file/);
  });
});

describe('getVin', () => {
  it('reads the VIN from an element or from an attribute', () => {
    const element = parseAsBuilt(asBuiltXml({ vin: 'ELEMENT1' }));
    const attribute = parseAsBuilt(asBuiltXml({ vin: 'ATTR1', vinAsAttribute: true }));
    expect(getVin(element.AS_BUILT_DATA.VEHICLE)).toBe('ELEMENT1');
    expect(getVin(attribute.AS_BUILT_DATA.VEHICLE)).toBe('ATTR1');
  });
});

describe('getModuleGroups', () => {
  it('groups BCE blocks by address and other modules by element name', () => {
    const data = parseAsBuilt(
      asBuiltXml({
        blocks: [
          { label: '7D0-01-01', codes: ['8A6A'] },
          { label: '7D0-01-02', codes: ['02FC'] },
          { label: '726-01-01', codes: ['0A1D'] },
        ],
        extraModules: `<PCM_MODULE>
          <DATA LABEL="PCM 1"><CODE>FFFF</CODE></DATA>
          <DATA LABEL="PCM 2"><CODE>FFFF</CODE></DATA>
        </PCM_MODULE>`,
      })
    );
    const groups = getModuleGroups(data.AS_BUILT_DATA.VEHICLE);
    const byId = Object.fromEntries(groups.map(g => [g.id, g.blocks.map(b => b.label)]));
    expect(byId).toEqual({
      '7D0': ['7D0-01-01', '7D0-01-02'],
      '726': ['726-01-01'],
      PCM: ['PCM 1', 'PCM 2'],
    });
  });
});

describe('getNodes and getErrors', () => {
  it('reads node IDs with their F-codes, and errors in either form', () => {
    const data = parseAsBuilt(`<AS_BUILT_DATA><VEHICLE>
      <VIN>X</VIN>
      <NODEID>7E0<F113>H1B1-12A650-FA</F113></NODEID>
      <NODEID>783</NODEID>
      <ERROR><ERRORCODE>614</ERRORCODE><ERRORMSG>CCC DATA NOT FOUND</ERRORMSG></ERROR>
      <ERROR CODE="1" DESC="Other"/>
    </VEHICLE></AS_BUILT_DATA>`);
    const vehicle = data.AS_BUILT_DATA.VEHICLE;
    expect(getNodes(vehicle)).toEqual([
      { id: '783', codes: {} },
      { id: '7E0', codes: { F113: 'H1B1-12A650-FA' } },
    ]);
    expect(getErrors(vehicle)).toEqual([
      { code: '614', message: 'CCC DATA NOT FOUND' },
      { code: '1', message: 'Other' },
    ]);
  });
});
