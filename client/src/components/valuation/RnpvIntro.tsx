import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Info, TrendingUp, AlertTriangle, DollarSign } from "lucide-react";

export function RnpvIntro() {
  return (
    <div className="space-y-6">
      <Card className="border-l-4 border-l-primary">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Info className="h-5 w-5 text-primary" />
            什么是 rNPV (风险调整后净现值)？
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-muted-foreground">
            rNPV (Risk-Adjusted Net Present Value)
            是生物医药行业评估新药研发项目价值的<strong>黄金标准</strong>。
            与传统企业估值不同，新药研发面临极高的失败风险（"死亡之谷"），因此必须在估值模型中显式地引入
            <strong>临床成功率 (Probability of Success, PoS)</strong>。
          </p>

          <Alert>
            <AlertTitle className="font-semibold">核心逻辑公式</AlertTitle>
            <AlertDescription className="mt-2 font-mono text-sm bg-muted p-2 rounded">
              rNPV = Σ ( 预期现金流 × 阶段生存概率 ) / ( 1 + 折现率 )^年份
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              1. 风险调整 (Risk)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              并非所有项目都能上市。我们根据行业基准（如 BIO
              报告）设定每个临床阶段的通过率。只有"存活"下来的项目产生的现金流才会被计入。
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-blue-500" />
              2. 市场增长 (Growth)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              新药上市后不会立即达到峰值。我们使用{" "}
              <strong>Bass 扩散模型</strong>{" "}
              来模拟医生和患者的接受过程，生成符合真实市场规律的 S 型销售曲线。
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <DollarSign className="h-4 w-4 text-green-500" />
              3. 资金时间价值 (Time)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              今天的 100 万比未来的 100 万更值钱。我们使用 WACC
              (加权平均资本成本) 将未来的预期收益折算回今天的价值。
            </p>
          </CardContent>
        </Card>
      </div>

      <Accordion type="single" collapsible className="w-full">
        <AccordionItem value="item-1">
          <AccordionTrigger>
            为什么不能直接用 DCF (现金流折现)？
          </AccordionTrigger>
          <AccordionContent>
            传统的 DCF
            模型假设项目一定会产生预测的现金流，通常通过提高折现率（如
            50-60%）来粗略反映风险。这种方法不仅不准确，而且无法区分"技术风险"（临床失败）和"市场风险"（卖不出去）。rNPV
            将两者分离：用 PoS 处理技术风险，用 WACC
            处理市场风险，更加科学精准。
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="item-2">
          <AccordionTrigger>数据来源可靠吗？</AccordionTrigger>
          <AccordionContent>
            本系统的基准数据来自{" "}
            <strong>BIO (Biotechnology Innovation Organization)</strong>、
            <strong>QLS Advisors</strong> 和 <strong>ASPE</strong>{" "}
            的最新行业报告（2024版），涵盖了肿瘤、心血管、神经等主要领域的真实统计数据。
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  );
}
