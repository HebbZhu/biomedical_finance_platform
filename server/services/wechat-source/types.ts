export interface WeChatSourceConfig {
  ghid: string;
  apiUrl: string;
  apiKey: string;
  timeout?: number;
}

export interface WeChatArticleListItem {
  Title: string;
  ContentUrl: string;
  Digest: string;
  Author: string;
  send_time: number;
  CoverImgUrl: string;
  IsOriginal: number;
  IsPaid: number;
  IsPaySubscribe: number;
  SourceUrl: string;
}

export interface WeChatArticleListResponse {
  code: number;
  message: string;
  data: {
    list: WeChatArticleListItem[];
  };
}

export interface WeChatArticleDetail {
  title: string;
  url: string;
  content: string;
  full_text: string;
  summary: string;
  author: string;
  publish_time: string;
  read_count: number;
  like_count: number;
  comment_count: number;
  word_count: number;
  image_count: number;
  has_references: boolean;
  is_pay_subscribe: boolean;
  source_url: string;
  source: string;
  source_name: string;
  ghid: string;
  authenticity_score: number;
  keywords: string[];
}

export interface WeChatArticleDetailResponse {
  code: number;
  message: string;
  data: {
    datetime?: string;
    author?: string;
    title?: string;
    content?: {
      article?: {
        full_text?: string;
        summary?: string;
        sections?: Array<{ text?: string; content?: string }>;
        read_count?: number;
        like_count?: number;
        comment_count?: number;
        keywords?: string[];
      };
      metadata?: {
        word_count?: number;
        image_count?: number;
        has_references?: boolean;
      };
    };
    read_count?: number;
    like_count?: number;
    comment_count?: number;
    authenticity_score?: number;
    keywords?: string[];
  };
}

export interface FetchResult<T> {
  success: boolean;
  data: T;
  metadata: {
    sourceId: string;
    name: string;
    type: string;
    fetchTime: number;
    processingTime: number;
    itemCount: number;
  };
  error?: string;
}

export interface HealthCheckResult {
  status: "healthy" | "unhealthy" | "unknown";
  responseTime: number;
  error?: string;
  timestamp: number;
}
