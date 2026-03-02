export type NodeType =
  | "Company"
  | "Drug"
  | "Target"
  | "ClinicalTrial"
  | "Transaction"
  | "Unknown";

export interface GraphNode {
  id: string;
  type: NodeType | string;
  name: string;
  properties: Record<string, unknown>;
}

export interface GraphEdge {
  id: string;
  sourceId: string;
  targetId: string;
  type: string;
  properties: Record<string, unknown>;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
}
