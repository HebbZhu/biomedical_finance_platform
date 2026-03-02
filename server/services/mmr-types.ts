export interface KnowledgeCitation {
  type: "knowledge";
  id: string;
  title: string;
  excerpt: string;
  sourceRef?: string;
}

export interface SnippetCitation {
  type: "snippet";
  id: string;
  documentId: string;
  documentTitle: string;
  excerpt: string;
  sourceRef?: string;
}

export type Citation = KnowledgeCitation | SnippetCitation;

export interface SearchOptions {
  topK?: number;
  lambda?: number;
  useMMR?: boolean;
  threshold?: number;
}
