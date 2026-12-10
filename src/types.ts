/** Raw shape produced by the shared XML parser (see lib/asbuilt.ts). */
export interface RawVehicle {
  VIN?: string;
  '@_VIN'?: string;
  NODEID?: Array<string | Record<string, unknown>>;
  ERROR?: Array<Record<string, unknown>>;
  [key: string]: unknown;
}

export interface ParsedAsBuilt {
  AS_BUILT_DATA: {
    VEHICLE: RawVehicle;
  };
}

/** One <DATA> block: a label and its codes, exactly as written in the file. */
export interface DataBlock {
  label: string;
  codes: string[];
}

/** Blocks grouped by module (e.g. "7D0" for BCE blocks, "PCM" for PCM_MODULE). */
export interface ModuleGroup {
  id: string;
  name: string;
  blocks: DataBlock[];
}

/** One <NODEID> entry: the module address and its identification codes (F113, F188, ...). */
export interface NodeInfo {
  id: string;
  codes: Record<string, string>;
}

export interface AsBuiltError {
  code: string;
  message: string;
}

export type BlockStatus = 'same' | 'different' | 'only1' | 'only2';

export interface BlockComparison {
  label: string;
  codes1: string[] | null;
  codes2: string[] | null;
  /** Per code index, the character positions that differ. */
  diffs: number[][];
  status: BlockStatus;
}

export interface ModuleComparison {
  id: string;
  name: string;
  blocks: BlockComparison[];
  differenceCount: number;
  partNumber1: string | null;
  partNumber2: string | null;
}

export interface NodeCodeChange {
  code: string;
  value1: string | null;
  value2: string | null;
}

export interface NodeComparison {
  id: string;
  name: string;
  status: 'only1' | 'only2' | 'changed';
  changes: NodeCodeChange[];
}

export interface ComparisonReport {
  vin1: string;
  vin2: string;
  modules: ModuleComparison[];
  nodes: NodeComparison[];
}
