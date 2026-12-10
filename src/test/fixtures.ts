interface FixtureOptions {
  vin?: string;
  vinAsAttribute?: boolean;
  partNumber?: string;
  blocks?: Array<{ label: string; codes: string[] }>;
  extraModules?: string;
}

/** Builds a small AsBuilt document shaped like a real export. */
export function asBuiltXml({
  vin = 'TEST123',
  vinAsAttribute = false,
  partNumber = 'JX7T-14G371-AE',
  blocks = [{ label: '7D0-01-01', codes: ['8A6A', '0592', '50B4'] }],
  extraModules = '',
}: FixtureOptions = {}): string {
  const data = blocks
    .map(
      block =>
        `<DATA LABEL="${block.label}">${block.codes.map(code => `<CODE>${code}</CODE>`).join('')}</DATA>`
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<AS_BUILT_DATA>
  <VEHICLE${vinAsAttribute ? ` VIN="${vin}"` : ''}>
    ${vinAsAttribute ? '' : `<VIN>${vin}</VIN>`}
    <VEHICLE_DATA><DATA LABEL=""><CODE>5B1F</CODE></DATA></VEHICLE_DATA>
    <BCE_MODULE>
      ${data}
    </BCE_MODULE>
    ${extraModules}
    <NODEID>7D0
      <F111>H1BT-14G380-CB</F111>
      <F113>${partNumber}</F113>
    </NODEID>
  </VEHICLE>
</AS_BUILT_DATA>`;
}
