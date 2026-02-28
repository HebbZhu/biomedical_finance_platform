import prisma from "../../db/prisma";

export interface HotspotTopic {
  id: string;
  topic: string;
  category: string;
 热度: number;
  trend: "rising" | "stable" | "declining";
  relatedEntities: {
    companies: string[];
    drugs: string[];
    indications: string[];
  };
  sourceArticles: string[];
  firstSeen: Date;
  lastUpdated: Date;
}

export interface HotspotConfig {
  minArticleCount: number;
  minEngagementScore: number;
  timeWindowDays: number;
  trendingThreshold: number;
}

const DEFAULT_CONFIG: HotspotConfig = {
  minArticleCount: 3,
  minEngagementScore: 10,
  timeWindowDays: 7,
  trendingThreshold: 0.3,
};

const TOPIC_CATEGORIES = [
  "临床进展",
  "融资并购",
  "政策监管",
  "技术突破",
  "市场动态",
  "合作授权",
  "研发管线",
  "不良反应",
  "医保调整",
  "新药上市",
];

export class HotspotIdentifier {
  private tenantId: string;
  private config: HotspotConfig;

  constructor(tenantId: string, config?: Partial<HotspotConfig>) {
    this.tenantId = tenantId;
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  async identifyHotspots(limit: number = 20): Promise<HotspotTopic[]> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - this.config.timeWindowDays);

    const articles = await prisma.article.findMany({
      where: {
        tenantId: this.tenantId,
        createdAt: { gte: cutoffDate },
      },
      orderBy: { createdAt: "desc" },
      take: 500,
    });

    const keywordMap = this.extractKeywords(articles);
    const topicClusters = this.clusterKeywords(keywordMap);
    const hotspots = await this.buildHotspots(topicClusters, articles);

    return hotspots
      .sort((a, b) => b.热度 - a.热度)
      .slice(0, limit);
  }

  async identifyTrendingTopics(limit: number = 10): Promise<HotspotTopic[]> {
    const now = new Date();
    const recentCutoff = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000);
    const olderCutoff = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const recentArticles = await prisma.article.findMany({
      where: {
        tenantId: this.tenantId,
        createdAt: { gte: recentCutoff },
      },
    });

    const olderArticles = await prisma.article.findMany({
      where: {
        tenantId: this.tenantId,
        createdAt: {
          gte: olderCutoff,
          lt: recentCutoff,
        },
      },
    });

    const recentKeywords = this.extractKeywords(recentArticles);
    const olderKeywords = this.extractKeywords(olderArticles);

    const trendingKeywords: Map<string, number> = new Map();

    for (const [keyword, recentCount] of recentKeywords.entries()) {
      const olderCount = olderKeywords.get(keyword) || 0;
      const totalCount = recentCount + olderCount;
      
      if (totalCount >= this.config.minArticleCount) {
        const trendScore = totalCount > 0 
          ? (recentCount - olderCount) / totalCount 
          : 0;
        
        if (trendScore > this.config.trendingThreshold) {
          trendingKeywords.set(keyword, recentCount);
        }
      }
    }

    const trendingTopics: HotspotTopic[] = [];
    const sortedTrending = Array.from(trendingKeywords.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit);

    for (const [keyword, count] of sortedTrending) {
      const category = this.categorizeKeyword(keyword);
      trendingTopics.push({
        id: `trending-${keyword}`,
        topic: keyword,
        category,
        热度: count,
        trend: "rising",
        relatedEntities: await this.findRelatedEntities(keyword),
        sourceArticles: [],
        firstSeen: new Date(),
        lastUpdated: new Date(),
      });
    }

    return trendingTopics;
  }

  async getHotspotByCategory(category: string, limit: number = 10): Promise<HotspotTopic[]> {
    const hotspots = await this.identifyHotspots(100);
    return hotspots
      .filter(h => h.category === category)
      .slice(0, limit);
  }

  async getCategoryDistribution(): Promise<Record<string, number>> {
    const hotspots = await this.identifyHotspots(100);
    const distribution: Record<string, number> = {};
    
    for (const hotspot of hotspots) {
      distribution[hotspot.category] = (distribution[hotspot.category] || 0) + 1;
    }
    
    return distribution;
  }

  private extractKeywords(articles: any[]): Map<string, number> {
    const keywordCount: Map<string, number> = new Map();
    
    const stopWords = new Set([
      "的", "了", "和", "是", "在", "有", "我", "也", "就", "都", "而", "及",
      "the", "a", "an", "and", "or", "but", "in", "on", "at", "to", "for",
      "公司", "企业", "产品", "项目", "用户", "平台", "服务", "系统",
    ]);

    const biomedicalTerms = new Set([
      "药物", "药品", "疗法", "治疗", "临床", "试验", "研发", "上市",
      "获批", "审批", "医保", "集采", "融资", "并购", "合作", "授权",
      "drug", "therapy", "clinical", "trial", "approval", "fda", "nda",
    ]);

    for (const article of articles) {
      const text = `${article.title} ${article.content || ""}`;
      const words = text.toLowerCase().split(/[\s,\.!?;:\(\)\[\]{}""'']+/);
      
      for (const word of words) {
        if (word.length < 2) continue;
        if (stopWords.has(word)) continue;
        if (/^\d+$/.test(word)) continue;

        const currentCount = keywordCount.get(word) || 0;
        keywordCount.set(word, currentCount + 1);
      }

      for (const term of biomedicalTerms) {
        if (text.toLowerCase().includes(term)) {
          const currentCount = keywordCount.get(term) || 0;
          keywordCount.set(term, currentCount + 1);
        }
      }
    }

    return keywordCount;
  }

  private clusterKeywords(keywordMap: Map<string, number>): Map<string, string[]> {
    const clusters: Map<string, string[]> = new Map();
    
    const relatedGroups: Record<string, string[]> = {
      "临床进展": ["临床", "试验", "三期", "二期", "一期", "揭盲", "数据", "结果"],
      "融资并购": ["融资", "并购", "收购", "投资", "估值", "上市", "ipo"],
      "政策监管": ["审批", "获批", "医保", "集采", "政策", "监管", "fda", "nmpa"],
      "技术突破": ["突破", "创新", "技术", "平台", "专利", "first-in-class", "best-in-class"],
      "市场动态": ["市场", "销售", "收入", "增长", "份额", "竞争"],
      "合作授权": ["合作", "授权", "许可", "引进", "出海", "license-in", "license-out"],
      "研发管线": ["管线", "研发", "在研", "储备", "布局"],
    };

    for (const [keyword, count] of keywordMap.entries()) {
      if (count < this.config.minArticleCount) continue;

      let assigned = false;
      
      for (const [category, terms] of Object.entries(relatedGroups)) {
        for (const term of terms) {
          if (keyword.includes(term)) {
            const existing = clusters.get(category) || [];
            existing.push(keyword);
            clusters.set(category, existing);
            assigned = true;
            break;
          }
        }
        if (assigned) break;
      }

      if (!assigned && keyword.length >= 3) {
        const existing = clusters.get("其他") || [];
        existing.push(keyword);
        clusters.set("其他", existing);
      }
    }

    return clusters;
  }

  private categorizeKeyword(keyword: string): string {
    const categoryKeywords: Record<string, string[]> = {
      "临床进展": ["临床", "试验", "揭盲", "数据", "结果", "phase", "trial"],
      "融资并购": ["融资", "并购", "收购", "上市", "ipo", "m&a"],
      "政策监管": ["审批", "获批", "医保", "fda", "nmpa", "批准"],
      "技术突破": ["突破", "创新", "first-in-class", "best-in-class", "机制"],
      "市场动态": ["市场", "销售", "收入", "增长", "份额"],
      "合作授权": ["合作", "授权", "license", "引进", "出海"],
      "研发管线": ["管线", "在研", "布局", "储备", "pipeline"],
      "新药上市": ["上市", "获批", "批准", "商业化"],
    };

    for (const [category, terms] of Object.entries(categoryKeywords)) {
      for (const term of terms) {
        if (keyword.includes(term)) {
          return category;
        }
      }
    }

    return "市场动态";
  }

  private async buildHotspots(
    clusters: Map<string, string[]>,
    articles: any[]
  ): Promise<HotspotTopic[]> {
    const hotspots: HotspotTopic[] = [];

    for (const [category, keywords] of clusters.entries()) {
      for (const keyword of keywords.slice(0, 5)) {
        const relatedArticles = articles.filter(a => 
          `${a.title} ${a.content || ""}`.includes(keyword)
        );

        if (relatedArticles.length < this.config.minArticleCount) continue;

        const trend = this.calculateTrend(relatedArticles);

        hotspots.push({
          id: `hotspot-${keyword}`,
          topic: keyword,
          category,
          热度: relatedArticles.length,
          trend,
          relatedEntities: await this.findRelatedEntities(keyword),
          sourceArticles: relatedArticles.slice(0, 10).map(a => a.id),
          firstSeen: relatedArticles[relatedArticles.length - 1].createdAt,
          lastUpdated: relatedArticles[0].createdAt,
        });
      }
    }

    return hotspots;
  }

  private calculateTrend(articles: any[]): "rising" | "stable" | "declining" {
    if (articles.length < 2) return "stable";

    const midpoint = Math.floor(articles.length / 2);
    const recentArticles = articles.slice(0, midpoint);
    const olderArticles = articles.slice(midpoint);

    const recentCount = recentArticles.length;
    const olderCount = olderArticles.length;

    if (recentCount > olderCount * 1.3) return "rising";
    if (recentCount < olderCount * 0.7) return "declining";
    return "stable";
  }

  private async findRelatedEntities(keyword: string): Promise<{
    companies: string[];
    drugs: string[];
    indications: string[];
  }> {
    const relatedArticles = await prisma.article.findMany({
      where: {
        tenantId: this.tenantId,
        OR: [
          { title: { contains: keyword } },
          { content: { contains: keyword } },
        ],
      },
      take: 20,
    });

    const companies = new Set<string>();
    const drugs = new Set<string>();
    const indications = new Set<string>();

    const companyMatches = await prisma.company.findMany({
      where: {
        tenantId: this.tenantId,
        OR: [
          { name: { contains: keyword } },
          { aliases: { has: keyword } },
        ],
      },
      take: 5,
    });

    for (const company of companyMatches) {
      companies.add(company.name);
    }

    const drugMatches = await prisma.drug.findMany({
      where: {
        tenantId: this.tenantId,
        OR: [
          { standardName: { contains: keyword } },
          { aliases: { has: keyword } },
        ],
      },
      take: 5,
    });

    for (const drug of drugMatches) {
      drugs.add(drug.standardName);
    }

    return {
      companies: Array.from(companies),
      drugs: Array.from(drugs),
      indications: Array.from(indications),
    };
  }
}

export const hotspotIdentifier = {
  create: (tenantId: string, config?: Partial<HotspotConfig>) => 
    new HotspotIdentifier(tenantId, config),
};
