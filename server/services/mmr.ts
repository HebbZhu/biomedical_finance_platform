import type { KnowledgeCitation, SnippetCitation } from "./mmr-types";

export interface MMRCandidate {
  id: string;
  content: string;
  score: number;
  source?: string;
  category?: string;
}

type EmbeddedMMRCandidate = MMRCandidate & {
  embedding: number[];
};

export interface MMRConfig {
  topK: number;
  lambda: number;
}

export function cosineSimilarity(vec1: number[], vec2: number[]): number {
  const dot = vec1.reduce((sum, v, i) => sum + v * vec2[i], 0);
  const norm1 = Math.sqrt(vec1.reduce((sum, v) => sum + v * v, 0));
  const norm2 = Math.sqrt(vec2.reduce((sum, v) => sum + v * v, 0));
  if (norm1 === 0 || norm2 === 0) return 0;
  return dot / (norm1 * norm2);
}

export function simpleEmbedding(text: string): number[] {
  const hash = text.split("").reduce((acc, char) => {
    acc = ((acc << 5) - acc) + char.charCodeAt(0);
    return acc & acc;
  }, 0);
  
  const embedding: number[] = [];
  for (let i = 0; i < 128; i++) {
    const h = hash + i * 10007;
    embedding.push(Math.sin(h % 10000) * Math.cos(h % 10007));
  }
  
  const norm = Math.sqrt(embedding.reduce((sum, v) => sum + v * v, 0));
  return embedding.map(v => v / (norm || 1));
}

export function mmrRerank(
  query: string,
  candidates: MMRCandidate[],
  config: MMRConfig
): MMRCandidate[] {
  const { topK, lambda } = config;
  
  if (candidates.length === 0) return [];
  if (candidates.length <= topK) return candidates;
  
  if (lambda >= 1) {
    return [...candidates]
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  }
  
  const processedCandidates: EmbeddedMMRCandidate[] = candidates.map(cand => ({
    ...cand,
    embedding: simpleEmbedding(cand.content),
  }));
  
  const selected: EmbeddedMMRCandidate[] = [];
  const remaining = [...processedCandidates];
  
  const queryEmbedding = simpleEmbedding(query);
  
  for (const cand of remaining) {
    cand.embedding = cand.embedding || simpleEmbedding(cand.content);
  }
  
  const initialRelevance = remaining.map(cand => ({
    cand,
    relevance: cosineSimilarity(queryEmbedding, cand.embedding!),
  }));
  
  const first = initialRelevance.sort((a, b) => b.relevance - a.relevance)[0].cand;
  selected.push(first);
  const firstIdx = remaining.findIndex(c => c.id === first.id);
  remaining.splice(firstIdx, 1);
  
  while (selected.length < topK && remaining.length > 0) {
    let bestIdx = 0;
    let bestMMR = -Infinity;
    
    for (let i = 0; i < remaining.length; i++) {
      const cand = remaining[i];
      
      const relevance = cosineSimilarity(queryEmbedding, cand.embedding!);
      
      let maxSimilarityToSelected = 0;
      for (const sel of selected) {
        const sim = cosineSimilarity(cand.embedding!, sel.embedding!);
        if (sim > maxSimilarityToSelected) {
          maxSimilarityToSelected = sim;
        }
      }
      
      const mmrScore = lambda * relevance - (1 - lambda) * maxSimilarityToSelected;
      
      if (mmrScore > bestMMR) {
        bestMMR = mmrScore;
        bestIdx = i;
      }
    }
    
    selected.push(remaining[bestIdx]);
    remaining.splice(bestIdx, 1);
  }
  
  return selected.map(({ id, content, score, source, category }) => ({
    id, content, score, source, category
  }));
}

export function deduplicateByContent(
  citations: (KnowledgeCitation | SnippetCitation)[],
  similarityThreshold: number = 0.8
): (KnowledgeCitation | SnippetCitation)[] {
  const candidates: MMRCandidate[] = citations.map(c => ({
    id: c.id,
    content: c.excerpt,
    score: 1,
  }));
  
  const unique = mmrRerank("", candidates, {
    topK: candidates.length,
    lambda: 0.3,
  });
  
  const uniqueIds = new Set(unique.map(u => u.id));
  return citations.filter(c => uniqueIds.has(c.id));
}
