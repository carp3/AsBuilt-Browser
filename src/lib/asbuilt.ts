import { XMLParser } from 'fast-xml-parser';
import {
  AsBuiltError,
  DataBlock,
  ModuleGroup,
  NodeInfo,
  ParsedAsBuilt,
  RawVehicle,
} from '../types';
import { getModuleInfo, getNodeModuleName } from '../constants/moduleMapping';

// Elements that can repeat. Forcing them to arrays means a file with a single
// <DATA>, <CODE> or <NODEID> has the same shape as one with many.
const ARRAY_TAGS = new Set(['DATA', 'CODE', 'NODEID', 'ERROR']);

// BCE block labels look like "7D0-01-02": module address, then the block numbers
// (normally two hex digits each, but exports also contain labels like "726-250-01").
const BCE_LABEL = /^([0-9A-F]{3})-[0-9A-F]+-[0-9A-F]+$/i;

function createParser() {
  return new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    textNodeName: '#text',
    trimValues: true,
    // Keep every value as the literal text. Codes are hex: number parsing would
    // drop leading zeros ("0592") or read "1E05" as scientific notation.
    // Codes can also be 2 characters or empty, so they must not be padded.
    parseTagValue: false,
    parseAttributeValue: false,
    isArray: (tagName, _jPath, _isLeafNode, isAttribute) => !isAttribute && ARRAY_TAGS.has(tagName),
  });
}

/** Reads a file as text (FileReader rather than Blob.text(), which older jsdom lacks). */
export function readFileText(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error ?? new Error('Error reading file'));
    reader.readAsText(file);
  });
}

/** Parses an AsBuilt (.ab) XML document. Throws if it is not one. */
export function parseAsBuilt(text: string): ParsedAsBuilt {
  const result = createParser().parse(text);
  const vehicle = result?.AS_BUILT_DATA?.VEHICLE;
  if (!vehicle || typeof vehicle !== 'object') {
    throw new Error('Not an AsBuilt file: missing AS_BUILT_DATA/VEHICLE');
  }
  return result as ParsedAsBuilt;
}

function textOf(value: unknown): string {
  if (value === undefined || value === null) return '';
  if (typeof value === 'object') {
    if (Array.isArray(value)) return value.map(textOf).join(', ');
    return textOf((value as Record<string, unknown>)['#text']);
  }
  return String(value);
}

/** The VIN, whether it is written as <VIN> or as an attribute on <VEHICLE>. */
export function getVin(vehicle: RawVehicle): string {
  return textOf(vehicle.VIN) || textOf(vehicle['@_VIN']) || 'Unknown VIN';
}

/** All <DATA> blocks under every *_MODULE element, tagged with the module key they came from. */
function getBlocks(vehicle: RawVehicle): Array<DataBlock & { moduleKey: string }> {
  const blocks: Array<DataBlock & { moduleKey: string }> = [];
  for (const [key, value] of Object.entries(vehicle)) {
    if (!key.endsWith('_MODULE')) continue;
    // A module element that appears more than once is parsed as an array.
    const modules = Array.isArray(value) ? value : [value];
    for (const module of modules) {
      if (!module || typeof module !== 'object') continue;
      const data = (module as Record<string, unknown>).DATA;
      if (!Array.isArray(data)) continue;
      for (const item of data) {
        if (!item || typeof item !== 'object') continue;
        const record = item as Record<string, unknown>;
        const codes = Array.isArray(record.CODE) ? record.CODE.map(textOf) : [];
        blocks.push({ label: textOf(record['@_LABEL']), codes, moduleKey: key });
      }
    }
  }
  return blocks;
}

/**
 * The module a block belongs to: the address for BCE labels ("7D0-01-01" -> "7D0"),
 * otherwise the module element's name ("PCM_MODULE" -> "PCM").
 */
function groupIdFor(label: string, moduleKey: string): string {
  const match = BCE_LABEL.exec(label);
  return match ? match[1].toUpperCase() : moduleKey.replace(/_MODULE$/, '');
}

export function getModuleName(id: string): string {
  const info = getModuleInfo(id);
  return info ? `${info.longName} (${info.shortName})` : id;
}

/** Blocks grouped by module, sorted by module name. */
export function getModuleGroups(vehicle: RawVehicle): ModuleGroup[] {
  const groups = new Map<string, ModuleGroup>();
  for (const { label, codes, moduleKey } of getBlocks(vehicle)) {
    const id = groupIdFor(label, moduleKey);
    let group = groups.get(id);
    if (!group) {
      group = { id, name: getModuleName(id), blocks: [] };
      groups.set(id, group);
    }
    group.blocks.push({ label, codes });
  }
  return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** The <NODEID> entries, sorted by module name. */
export function getNodes(vehicle: RawVehicle): NodeInfo[] {
  const nodes: NodeInfo[] = [];
  for (const node of vehicle.NODEID ?? []) {
    const id = textOf(node).trim().toUpperCase();
    if (!id) continue;
    const codes: Record<string, string> = {};
    if (node && typeof node === 'object') {
      for (const [key, value] of Object.entries(node)) {
        if (key === '#text' || key.startsWith('@_')) continue;
        codes[key] = textOf(value);
      }
    }
    nodes.push({ id, codes });
  }
  return nodes.sort((a, b) => getNodeModuleName(a.id).localeCompare(getNodeModuleName(b.id)));
}

/** Errors reported in the file, in either the attribute or the child-element form. */
export function getErrors(vehicle: RawVehicle): AsBuiltError[] {
  return (vehicle.ERROR ?? []).map(error => ({
    code: textOf(error['@_CODE']) || textOf(error.ERRORCODE),
    message: textOf(error['@_DESC']) || textOf(error.ERRORMSG),
  }));
}
