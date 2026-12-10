import {
  BlockComparison,
  ComparisonReport,
  DataBlock,
  ModuleComparison,
  NodeCodeChange,
  NodeComparison,
  NodeInfo,
  ParsedAsBuilt,
} from '../types';
import { getModuleGroups, getModuleName, getNodes, getVin } from './asbuilt';
import { getNodeModuleName } from '../constants/moduleMapping';

const PART_NUMBER_CODE = 'F113';

function charDiffs(a: string, b: string): number[] {
  const positions: number[] = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i] !== b[i]) positions.push(i);
  }
  return positions;
}

function compareBlock(label: string, b1?: DataBlock, b2?: DataBlock): BlockComparison {
  if (!b1 || !b2) {
    return {
      label,
      codes1: b1?.codes ?? null,
      codes2: b2?.codes ?? null,
      diffs: [],
      status: b1 ? 'only1' : 'only2',
    };
  }
  const length = Math.max(b1.codes.length, b2.codes.length);
  const diffs = Array.from({ length }, (_, i) => charDiffs(b1.codes[i] ?? '', b2.codes[i] ?? ''));
  return {
    label,
    codes1: b1.codes,
    codes2: b2.codes,
    diffs,
    status: diffs.some(d => d.length > 0) ? 'different' : 'same',
  };
}

function blocksByModule(data: ParsedAsBuilt): Map<string, Map<string, DataBlock>> {
  const result = new Map<string, Map<string, DataBlock>>();
  for (const group of getModuleGroups(data.AS_BUILT_DATA.VEHICLE)) {
    result.set(group.id, new Map(group.blocks.map(block => [block.label, block])));
  }
  return result;
}

function nodesById(data: ParsedAsBuilt): Map<string, NodeInfo> {
  return new Map(getNodes(data.AS_BUILT_DATA.VEHICLE).map(node => [node.id, node]));
}

function compareNode(id: string, n1?: NodeInfo, n2?: NodeInfo): NodeComparison | null {
  const name = getNodeModuleName(id);
  if (!n1 || !n2) {
    return { id, name, status: n1 ? 'only1' : 'only2', changes: [] };
  }
  const codes = [...new Set([...Object.keys(n1.codes), ...Object.keys(n2.codes)])].sort();
  const changes: NodeCodeChange[] = codes
    .filter(code => n1.codes[code] !== n2.codes[code])
    .map(code => ({ code, value1: n1.codes[code] ?? null, value2: n2.codes[code] ?? null }));
  return changes.length > 0 ? { id, name, status: 'changed', changes } : null;
}

/** Compares two parsed AsBuilt files block by block and node by node. */
export function compareAsBuilt(data1: ParsedAsBuilt, data2: ParsedAsBuilt): ComparisonReport {
  const modules1 = blocksByModule(data1);
  const modules2 = blocksByModule(data2);
  const nodes1 = nodesById(data1);
  const nodes2 = nodesById(data2);

  // Union of both files, so modules and blocks that exist in only one car are reported.
  const moduleIds = new Set([...modules1.keys(), ...modules2.keys()]);
  const modules: ModuleComparison[] = [...moduleIds].map(id => {
    const blocks1 = modules1.get(id) ?? new Map<string, DataBlock>();
    const blocks2 = modules2.get(id) ?? new Map<string, DataBlock>();
    const labels = [...new Set([...blocks1.keys(), ...blocks2.keys()])].sort();
    const blocks = labels.map(label => compareBlock(label, blocks1.get(label), blocks2.get(label)));
    return {
      id,
      name: getModuleName(id),
      blocks,
      differenceCount: blocks.filter(block => block.status !== 'same').length,
      partNumber1: nodes1.get(id)?.codes[PART_NUMBER_CODE] ?? null,
      partNumber2: nodes2.get(id)?.codes[PART_NUMBER_CODE] ?? null,
    };
  });
  modules.sort((a, b) => a.name.localeCompare(b.name));

  const nodeIds = [...new Set([...nodes1.keys(), ...nodes2.keys()])];
  const nodes = nodeIds
    .map(id => compareNode(id, nodes1.get(id), nodes2.get(id)))
    .filter((node): node is NodeComparison => node !== null)
    .sort((a, b) => a.name.localeCompare(b.name));

  return {
    vin1: getVin(data1.AS_BUILT_DATA.VEHICLE),
    vin2: getVin(data2.AS_BUILT_DATA.VEHICLE),
    modules,
    nodes,
  };
}
