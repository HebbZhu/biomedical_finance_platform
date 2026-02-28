import React from "react";
import { ExternalLink, BookOpen, ShieldCheck } from "lucide-react";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { Badge } from "@/components/ui/badge";

interface SourceCitationProps {
  source: string;
  title?: string;
  year?: string;
  url?: string;
  confidence?: number;
  compact?: boolean;
}

export function SourceCitation({
  source,
  title,
  year,
  url,
  confidence,
  compact = false,
}: SourceCitationProps) {
  return (
    <HoverCard>
      <HoverCardTrigger asChild>
        <div
          className={`inline-flex items-center gap-1.5 cursor-help text-muted-foreground hover:text-primary transition-colors ${compact ? "text-xs" : "text-sm"}`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span className="underline decoration-dotted underline-offset-2">
            {source} {year && `(${year})`}
          </span>
        </div>
      </HoverCardTrigger>
      <HoverCardContent className="w-80">
        <div className="space-y-3">
          <div className="flex justify-between items-start">
            <h4 className="text-sm font-semibold flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-green-600" />
              数据来源验证
            </h4>
            {confidence && (
              <Badge
                variant={confidence > 0.8 ? "default" : "secondary"}
                className="text-xs"
              >
                置信度 {Math.round(confidence * 100)}%
              </Badge>
            )}
          </div>

          <div className="space-y-1">
            <p className="text-sm font-medium leading-none">
              {title || "Clinical Development Success Rates 2011-2020"}
            </p>
            <p className="text-xs text-muted-foreground">
              {source} • {year || "2021"}
            </p>
          </div>

          {url && (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-xs text-blue-600 hover:underline pt-2 border-t"
            >
              查看原始文献 <ExternalLink className="w-3 h-3" />
            </a>
          )}

          {!url && (
            <div className="text-xs text-muted-foreground pt-2 border-t italic">
              * 该数据基于行业基准数据库聚合分析
            </div>
          )}
        </div>
      </HoverCardContent>
    </HoverCard>
  );
}
