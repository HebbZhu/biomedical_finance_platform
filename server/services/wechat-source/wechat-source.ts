import axios from "axios";
import {
  WeChatSourceConfig,
  WeChatArticleListResponse,
  WeChatArticleDetailResponse,
  WeChatArticleDetail,
  FetchResult,
  HealthCheckResult,
  WeChatArticleListItem,
} from "./types";

export class WeChatSource {
  private sourceId: string;
  private name: string;
  private config: WeChatSourceConfig;
  private healthStatus: "healthy" | "unhealthy" | "unknown" = "unknown";
  private lastFetchTime: number = 0;
  private articleListEndpoint: string;
  private articleDetailEndpoint: string;
  private logger: {
    info: (msg: string, meta?: any) => void;
    error: (msg: string, meta?: any) => void;
    warn: (msg: string, meta?: any) => void;
    debug: (msg: string, meta?: any) => void;
  };

  constructor(sourceId: string, name: string, config: WeChatSourceConfig) {
    this.sourceId = sourceId;
    this.name = name;
    this.config = {
      ...config,
      timeout: config.timeout || 30,
    };
    this.articleListEndpoint = `${this.config.apiUrl}/tools/wechat_mp/web/fetch_mp_article_list`;
    this.articleDetailEndpoint = `${this.config.apiUrl}/tools/wechat_mp/web/fetch_mp_article_detail_json`;
    this.logger = {
      info: (msg, meta) => console.log(`[WeChatSource INFO] ${msg}`, meta),
      error: (msg, meta) => console.error(`[WeChatSource ERROR] ${msg}`, meta),
      warn: (msg, meta) => console.warn(`[WeChatSource WARN] ${msg}`, meta),
      debug: (msg, meta) => console.debug(`[WeChatSource DEBUG] ${msg}`, meta),
    };
  }

  private cleanWeChatUrl(url: string): string {
    if (!url) return "";
    let cleaned = url.replace("http://", "https://");
    if (cleaned.includes("sessionid=")) {
      const parts = cleaned.split("&");
      cleaned = parts.filter((p) => !p.startsWith("sessionid=")).join("&");
    }
    if (cleaned.endsWith("#rd")) {
      cleaned = cleaned.slice(0, -3);
    }
    if (cleaned.includes("scene=")) {
      const parts = cleaned.split("&");
      cleaned = parts.filter((p) => !p.startsWith("scene=")).join("&");
    }
    return cleaned;
  }

  private async retryRequest<T>(
    requestFn: () => Promise<T>,
    maxRetries = 5,
    initialDelay = 1.0,
  ): Promise<T> {
    let lastError: any;
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        return await requestFn();
      } catch (error) {
        lastError = error;
        if (attempt === maxRetries - 1) {
          throw error;
        }
        const delay = initialDelay * Math.pow(2, attempt) + Math.random();
        this.logger.warn(
          `Request failed, retrying in ${delay.toFixed(2)}s (attempt ${attempt + 1}/${maxRetries}): ${error}`,
        );
        await new Promise((resolve) => setTimeout(resolve, delay * 1000));
      }
    }
    throw lastError;
  }

  private updateHealthStatus(status: "healthy" | "unhealthy"): void {
    this.healthStatus = status;
  }

  private updateFetchTime(): void {
    this.lastFetchTime = Date.now();
  }

  async fetch(): Promise<FetchResult<WeChatArticleDetail[]>> {
    const startTime = Date.now();
    this.logger.info(
      `Starting to fetch WeChat articles: ${this.name} (ghid: ${this.config.ghid})`,
    );

    try {
      if (!this.config.apiUrl || !this.config.apiKey) {
        this.updateHealthStatus("unhealthy");
        const error = "Missing API configuration (api_url or api_key";
        this.logger.error(error);
        return {
          success: false,
          data: [],
          metadata: {
            sourceId: this.sourceId,
            name: this.name,
            type: "wechat",
            fetchTime: Date.now(),
            processingTime: 0,
            itemCount: 0,
          },
          error,
        };
      }

      const healthCheck = await this.checkHealth();
      if (healthCheck.status !== "healthy") {
        const error = `Source is unhealthy: ${healthCheck.error}`;
        this.logger.error(error);
        return {
          success: false,
          data: [],
          metadata: {
            sourceId: this.sourceId,
            name: this.name,
            type: "wechat",
            fetchTime: Date.now(),
            processingTime: 0,
            itemCount: 0,
          },
          error,
        };
      }

      const headers = {
        Authorization: `Bearer ${this.config.apiKey}`,
        Accept: "application/json",
      };

      const params = {
        ghid: this.config.ghid,
        offset: "",
        limit: 10,
      };

      const delay = 3 + Math.random() * 2;
      this.logger.info(`Adding random delay: ${delay.toFixed(2)}s`);
      await new Promise((resolve) => setTimeout(resolve, delay * 1000));

      const response = await this.retryRequest(() =>
        axios.get<WeChatArticleListResponse>(this.articleListEndpoint, {
          params,
          headers,
          timeout: this.config.timeout! * 1000,
        }),
      );

      if (response.status !== 200) {
        this.updateHealthStatus("unhealthy");
        const error = `API request failed with status ${response.status}: ${response.data}`;
        this.logger.error(error);
        return {
          success: false,
          data: [],
          metadata: {
            sourceId: this.sourceId,
            name: this.name,
            type: "wechat",
            fetchTime: Date.now(),
            processingTime: (Date.now() - startTime) / 1000,
            itemCount: 0,
          },
          error,
        };
      }

      const responseData = response.data;
      if (responseData.code !== 200) {
        this.updateHealthStatus("unhealthy");
        const error = `API returned error: ${responseData.message}`;
        this.logger.error(error);
        return {
          success: false,
          data: [],
          metadata: {
            sourceId: this.sourceId,
            name: this.name,
            type: "wechat",
            fetchTime: Date.now(),
            processingTime: (Date.now() - startTime) / 1000,
            itemCount: 0,
          },
          error,
        };
      }

      const articles: WeChatArticleDetail[] = [];
      const articleList = responseData.data?.list || [];

      this.logger.debug(`Fetched ${articleList.length} articles`);

      for (const article of articleList) {
        const author = this.processAuthor(article.Author || this.name);
        const publishTime = new Date(article.send_time * 1000);
        articles.push({
          title: article.Title || "",
          url: article.ContentUrl || "",
          content: "",
          full_text: "",
          summary: article.Digest || "",
          author,
          publish_time: publishTime.toISOString(),
          read_count: 0,
          like_count: 0,
          comment_count: 0,
          word_count: 0,
          image_count: 0,
          has_references: false,
          is_pay_subscribe: article.IsPaySubscribe === 1,
          source_url: article.SourceUrl || "",
          source: this.sourceId,
          source_name: this.name,
          ghid: this.config.ghid,
          authenticity_score: 70,
          keywords: [],
        });
      }

      this.updateFetchTime();
      this.updateHealthStatus("healthy");
      const processingTime = (Date.now() - startTime) / 1000;
      this.logger.info(
        `Successfully fetched articles: ${this.name}, count: ${articles.length}, time: ${processingTime.toFixed(2)}s`,
      );

      return {
        success: true,
        data: articles,
        metadata: {
          sourceId: this.sourceId,
          name: this.name,
          type: "wechat",
          fetchTime: Date.now(),
          processingTime,
          itemCount: articles.length,
        },
      };
    } catch (error: any) {
      this.updateHealthStatus("unhealthy");
      const errorMsg = error.message || String(error);
      this.logger.error(`Failed to fetch articles: ${errorMsg}`);
      return {
        success: false,
        data: [],
        metadata: {
          sourceId: this.sourceId,
          name: this.name,
          type: "wechat",
          fetchTime: Date.now(),
          processingTime: 0,
          itemCount: 0,
        },
        error: errorMsg,
      };
    }
  }

  private processAuthor(author: string): string {
    if (typeof author !== "string") {
      return this.name;
    }
    const hasValidChars = /[\u4e00-\u9fffA-Za-z]/.test(author);
    if (!hasValidChars) {
      return this.name;
    }
    const cleaned = author.replace(/[^\x20-\x7E\u4e00-\u9fff]/g, "").trim();
    return cleaned || this.name;
  }

  async getArticleDetail(
    articleUrl: string,
  ): Promise<FetchResult<WeChatArticleDetail>> {
    const startTime = Date.now();

    try {
      if (!articleUrl || typeof articleUrl !== "string") {
        this.logger.error(`Invalid article URL: ${typeof articleUrl}`);
        return {
          success: false,
          data: {} as any,
          metadata: {
            sourceId: this.sourceId,
            name: this.name,
            type: "wechat",
            fetchTime: Date.now(),
            processingTime: 0,
            itemCount: 0,
          },
          error: "Invalid article URL",
        };
      }

      this.logger.info(`Fetching article detail: ${articleUrl}`);

      if (!this.config.apiUrl || !this.config.apiKey) {
        const error = "Missing API configuration";
        this.logger.error(error);
        return {
          success: false,
          data: {} as any,
          metadata: {
            sourceId: this.sourceId,
            name: this.name,
            type: "wechat",
            fetchTime: Date.now(),
            processingTime: 0,
            itemCount: 0,
          },
          error,
        };
      }

      const headers = {
        Authorization: `Bearer ${this.config.apiKey}`,
        Accept: "application/json",
      };

      const cleanedUrl = this.cleanWeChatUrl(articleUrl);
      const params = { url: cleanedUrl };

      this.logger.debug(`Original URL: ${articleUrl}`);
      this.logger.debug(`Cleaned URL: ${cleanedUrl}`);

      const response = await this.retryRequest(() =>
        axios.get<WeChatArticleDetailResponse>(this.articleDetailEndpoint, {
          params,
          headers,
          timeout: this.config.timeout! * 1000,
        }),
      );

      const delay = 1 + Math.random() * 2;
      await new Promise((resolve) => setTimeout(resolve, delay * 1000));

      if (response.status !== 200) {
        const error = `API request failed with status ${response.status}: ${response.data}`;
        this.logger.error(error);
        return {
          success: false,
          data: {} as any,
          metadata: {
            sourceId: this.sourceId,
            name: this.name,
            type: "wechat",
            fetchTime: Date.now(),
            processingTime: (Date.now() - startTime) / 1000,
            itemCount: 0,
          },
          error,
        };
      }

      const responseData = response.data;
      if (responseData.code !== 200) {
        const error = `API returned error: ${responseData.message}`;
        this.logger.error(error);
        return {
          success: false,
          data: {} as any,
          metadata: {
            sourceId: this.sourceId,
            name: this.name,
            type: "wechat",
            fetchTime: Date.now(),
            processingTime: (Date.now() - startTime) / 1000,
            itemCount: 0,
          },
          error,
        };
      }

      const data = responseData.data || {};
      const contentInfo = data.content || {};
      const articleInfo = contentInfo.article || {};
      let articleContent = "";

      const fullText = articleInfo.full_text || "";
      if (typeof fullText === "string" && fullText) {
        articleContent = fullText;
      } else {
        const summary = articleInfo.summary || "";
        if (typeof summary === "string" && summary) {
          articleContent = summary;
        } else if (Array.isArray(articleInfo.sections)) {
          for (const section of articleInfo.sections) {
            if (section?.text) {
              articleContent += section.text + "\n";
            } else if (section?.content) {
              articleContent += section.content + "\n";
            }
          }
          articleContent = articleContent.trim();
        }
      }

      articleContent = articleContent.replace(/\s+/g, " ").trim();

      let publishTime: string;
      try {
        if (data.datetime) {
          const dt = new Date(data.datetime);
          if (!isNaN(dt.getTime())) {
            publishTime = dt.toISOString();
          } else {
            publishTime = new Date().toISOString();
          }
        } else {
          publishTime = new Date().toISOString();
        }
      } catch {
        publishTime = new Date().toISOString();
      }

      const safeInt = (value: any, defaultVal = 0): number => {
        if (typeof value === "string") return parseInt(value, 10) || defaultVal;
        if (typeof value === "number") return Math.floor(value);
        return defaultVal;
      };

      const author = this.processAuthor(data.author || this.name);
      const metadata = contentInfo.metadata || {};
      const wordCount = safeInt(metadata.word_count, 0);
      const imageCount = safeInt(metadata.image_count, 0);
      const hasReferences = !!metadata.has_references;

      let readCount = safeInt(articleInfo.read_count, 0);
      let likeCount = safeInt(articleInfo.like_count, 0);
      let commentCount = safeInt(articleInfo.comment_count, 0);

      if (readCount === 0) readCount = safeInt(data.read_count, 0);
      if (likeCount === 0) likeCount = safeInt(data.like_count, 0);
      if (commentCount === 0) commentCount = safeInt(data.comment_count, 0);

      let authenticityScore = safeInt(data.authenticity_score, 0);
      if (authenticityScore === 0) authenticityScore = 70;

      let keywords: string[] = [];
      if (Array.isArray(articleInfo.keywords)) {
        keywords = articleInfo.keywords;
      } else if (Array.isArray(data.keywords)) {
        keywords = data.keywords;
      }

      const articleDetail: WeChatArticleDetail = {
        title: data.title || "",
        url: articleUrl,
        content: articleContent,
        full_text: articleContent,
        summary: articleInfo.summary || "",
        author,
        publish_time: publishTime,
        read_count: readCount,
        like_count: likeCount,
        comment_count: commentCount,
        word_count: wordCount,
        image_count: imageCount,
        has_references: hasReferences,
        is_pay_subscribe: false,
        source_url: "",
        source: this.sourceId,
        source_name: this.name,
        ghid: this.config.ghid,
        authenticity_score: authenticityScore,
        keywords,
      };

      const processingTime = (Date.now() - startTime) / 1000;
      this.logger.info(
        `Successfully fetched article detail: ${articleUrl}, time: ${processingTime.toFixed(2)}s`,
      );

      return {
        success: true,
        data: articleDetail,
        metadata: {
          sourceId: this.sourceId,
          name: this.name,
          type: "wechat",
          fetchTime: Date.now(),
          processingTime,
          itemCount: 1,
        },
      };
    } catch (error: any) {
      const errorMsg = error.message || String(error);
      this.logger.error(`Failed to fetch article detail: ${errorMsg}`);
      return {
        success: false,
        data: {} as any,
        metadata: {
          sourceId: this.sourceId,
          name: this.name,
          type: "wechat",
          fetchTime: Date.now(),
          processingTime: 0,
          itemCount: 0,
        },
        error: errorMsg,
      };
    }
  }

  async checkHealth(): Promise<HealthCheckResult> {
    const startTime = Date.now();

    try {
      if (!this.config.apiUrl || !this.config.apiKey) {
        const responseTime = (Date.now() - startTime) / 1000;
        this.updateHealthStatus("unhealthy");
        return {
          status: "unhealthy",
          responseTime,
          error: "Missing API configuration",
          timestamp: Date.now(),
        };
      }

      if (!this.config.ghid) {
        const responseTime = (Date.now() - startTime) / 1000;
        this.updateHealthStatus("healthy");
        return {
          status: "healthy",
          responseTime,
          timestamp: Date.now(),
        };
      }

      const headers = {
        Authorization: `Bearer ${this.config.apiKey}`,
        "Content-Type": "application/json",
      };

      const response = await axios.get(this.articleListEndpoint, {
        params: {
          ghid: this.config.ghid,
          offset: "",
          limit: 1,
        },
        headers,
        timeout: this.config.timeout! * 1000,
      });

      const responseTime = (Date.now() - startTime) / 1000;

      if ([200, 301, 302].includes(response.status)) {
        this.updateHealthStatus("healthy");
        return {
          status: "healthy",
          responseTime,
          timestamp: Date.now(),
        };
      } else {
        this.updateHealthStatus("unhealthy");
        return {
          status: "unhealthy",
          responseTime,
          error: `HTTP status: ${response.status}`,
          timestamp: Date.now(),
        };
      }
    } catch (error: any) {
      const responseTime = (Date.now() - startTime) / 1000;
      this.updateHealthStatus("unhealthy");
      return {
        status: "unhealthy",
        responseTime,
        error: error.message || String(error),
        timestamp: Date.now(),
      };
    }
  }
}
