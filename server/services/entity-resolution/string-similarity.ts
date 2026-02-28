export class StringSimilarity {
  static levenshteinDistance(str1: string, str2: string): number {
    const m = str1.length;
    const n = str2.length;
    const dp: number[][] = Array(m + 1)
      .fill(0)
      .map(() => Array(n + 1).fill(0));

    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;

    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        if (str1[i - 1] === str2[j - 1]) {
          dp[i][j] = dp[i - 1][j - 1];
        } else {
          dp[i][j] = Math.min(
            dp[i - 1][j] + 1,
            dp[i][j - 1] + 1,
            dp[i - 1][j - 1] + 1,
          );
        }
      }
    }

    return dp[m][n];
  }

  static levenshteinSimilarity(str1: string, str2: string): number {
    if (!str1 || !str2) return 0;
    const distance = this.levenshteinDistance(
      str1.toLowerCase(),
      str2.toLowerCase(),
    );
    const maxLen = Math.max(str1.length, str2.length);
    return maxLen === 0 ? 1 : 1 - distance / maxLen;
  }

  static jaccardSimilarity(
    str1: string,
    str2: string,
    nGramSize: number = 2,
  ): number {
    if (!str1 || !str2) return 0;

    const getNGrams = (s: string, n: number): Set<string> => {
      const grams = new Set<string>();
      const normalized = s.toLowerCase().replace(/\s+/g, "");
      for (let i = 0; i <= normalized.length - n; i++) {
        grams.add(normalized.substring(i, i + n));
      }
      return grams;
    };

    const grams1 = getNGrams(str1, nGramSize);
    const grams2 = getNGrams(str2, nGramSize);

    const intersection = new Set([...grams1].filter((x) => grams2.has(x)));
    const union = new Set([...grams1, ...grams2]);

    return union.size === 0 ? 0 : intersection.size / union.size;
  }

  static cosineSimilarity(str1: string, str2: string): number {
    if (!str1 || !str2) return 0;

    const getWordFreq = (s: string): Map<string, number> => {
      const freq = new Map<string, number>();
      const words = s.toLowerCase().split(/\s+/);
      for (const word of words) {
        freq.set(word, (freq.get(word) || 0) + 1);
      }
      return freq;
    };

    const freq1 = getWordFreq(str1);
    const freq2 = getWordFreq(str2);

    let dotProduct = 0;
    let mag1 = 0;
    let mag2 = 0;

    for (const [word, count] of freq1) {
      dotProduct += count * (freq2.get(word) || 0);
      mag1 += count * count;
    }

    for (const count of freq2.values()) {
      mag2 += count * count;
    }

    const magnitude = Math.sqrt(mag1) * Math.sqrt(mag2);
    return magnitude === 0 ? 0 : dotProduct / magnitude;
  }

  static hybridSimilarity(str1: string, str2: string): number {
    if (!str1 || !str2) return 0;

    const levenshtein = this.levenshteinSimilarity(str1, str2);
    const jaccard = this.jaccardSimilarity(str1, str2);
    const cosine = this.cosineSimilarity(str1, str2);

    return levenshtein * 0.4 + jaccard * 0.3 + cosine * 0.3;
  }

  static normalizeCompanyName(name: string): string {
    if (!name) return "";

    let normalized = name.toLowerCase().trim();

    const suffixes = [
      "co., ltd.",
      "co.,ltd.",
      "co. ltd.",
      "co.ltd.",
      "co., limited",
      "co.,limited",
      "co. limited",
      "co.limited",
      "corporation",
      "corp.",
      "corp",
      "company",
      "co.",
      "co",
      "limited",
      "ltd.",
      "ltd",
      "incorporated",
      "inc.",
      "inc",
      "holdings",
      "holding",
      "group",
      "股份有限公司",
      "有限责任公司",
      "有限公司",
      "集团",
      "控股",
    ];

    for (const suffix of suffixes) {
      const regex = new RegExp(`\\s*${suffix}\\s*$`, "i");
      normalized = normalized.replace(regex, "");
    }

    normalized = normalized.replace(/[^\w\u4e00-\u9fff]/g, " ");
    normalized = normalized.replace(/\s+/g, " ").trim();

    return normalized;
  }

  static normalizeDrugName(name: string): string {
    if (!name) return "";

    let normalized = name.toLowerCase().trim();
    normalized = normalized.replace(/[^\w\u4e00-\u9fff]/g, " ");
    normalized = normalized.replace(/\s+/g, " ").trim();

    return normalized;
  }
}
