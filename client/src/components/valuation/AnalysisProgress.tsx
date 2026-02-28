import React from "react";
import { Progress } from "@/components/ui/progress";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  CheckCircle2,
  Circle,
  Loader2,
  BrainCircuit,
  Database,
  FileSearch,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface AnalysisProgressProps {
  progress: number;
  currentStep: string;
  status:
    | "idle"
    | "awaiting_confirmation"
    | "queued"
    | "pending"
    | "processing"
    | "completed"
    | "failed";
}

const STEPS = [
  { id: 1, label: "连接 SEC 数据库检索财报", icon: Database, threshold: 10 },
  { id: 2, label: "分析研发管线结构", icon: FileSearch, threshold: 40 },
  { id: 3, label: "测算临床成功率与成本", icon: BrainCircuit, threshold: 70 },
  { id: 4, label: "生成估值模型参数", icon: CheckCircle2, threshold: 90 },
];

export function AnalysisProgress({
  progress,
  currentStep,
  status,
}: AnalysisProgressProps) {
  return (
    <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
      <Card className="w-full max-w-md shadow-2xl border-primary/20">
        <CardHeader className="text-center pb-2">
          <div className="mx-auto w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-4 relative">
            <BrainCircuit className="w-8 h-8 text-primary animate-pulse" />
            <div className="absolute inset-0 rounded-full border-2 border-primary/30 animate-ping" />
          </div>
          <CardTitle className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-primary to-blue-600">
            AI 正在深度分析
          </CardTitle>
          <CardDescription className="text-base font-medium text-primary/80 min-h-[24px]">
            {currentStep}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6 pt-4">
          <Progress value={progress} className="h-3" />

          <div className="space-y-3">
            {STEPS.map((step) => {
              const isCompleted = progress >= step.threshold + 20; // Simple heuristic
              const isCurrent =
                progress >= step.threshold && progress < step.threshold + 30;

              return (
                <div key={step.id} className="flex items-center gap-3">
                  <div
                    className={cn(
                      "w-8 h-8 rounded-full flex items-center justify-center transition-colors",
                      isCompleted
                        ? "bg-green-100 text-green-600"
                        : isCurrent
                          ? "bg-primary/10 text-primary"
                          : "bg-muted text-muted-foreground",
                    )}
                  >
                    {isCompleted ? (
                      <CheckCircle2 className="w-5 h-5" />
                    ) : isCurrent ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <step.icon className="w-4 h-4" />
                    )}
                  </div>
                  <span
                    className={cn(
                      "text-sm font-medium transition-colors",
                      isCompleted
                        ? "text-foreground"
                        : isCurrent
                          ? "text-primary font-bold"
                          : "text-muted-foreground",
                    )}
                  >
                    {step.label}
                  </span>
                </div>
              );
            })}
          </div>

          <p className="text-xs text-center text-muted-foreground pt-2">
            正在调用 BioValuation 大模型引擎...
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
