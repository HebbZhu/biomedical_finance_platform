export interface IndustryStatusOverview {
  trendIndex: number;
  hotspotsSummary: Array<{
    id: string;
    title: string;
    score: number;
    trend: "上升" | "下降" | "平稳";
  }>;
  capitalFlowTotal: number;
  activeTrackCount: number;
}

export interface IndustryHotspotItem {
  id: string;
  title: string;
  type: string;
  score: number;
  trend: "上升" | "下降" | "平稳";
  eventDate: string;
}

export interface CompanyScoreDimension {
  name: string;
  score: number;
  weight: number;
  description: string;
}

export interface CompanyScoreResult {
  companyId: string;
  companyName: string;
  totalScore: number;
  dimensions: CompanyScoreDimension[];
  generatedAt: string;
}
