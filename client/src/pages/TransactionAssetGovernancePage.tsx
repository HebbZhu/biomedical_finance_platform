import React, { useEffect, useMemo, useState } from "react";
import PlatformLayout from "@/components/layout/PlatformLayout";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type AssetStatus = "PENDING" | "RESOLVED" | "BLOCKED" | "IGNORED";
type AssetKind = "DRUG" | "PLATFORM" | "TECHNOLOGY" | "PACKAGE" | "OTHER";
type ReviewStatus = "PENDING" | "APPROVED" | "BLOCKED";

const ASSET_STATUS_OPTIONS: AssetStatus[] = [
  "PENDING",
  "RESOLVED",
  "BLOCKED",
  "IGNORED",
];

const ASSET_KIND_OPTIONS: AssetKind[] = [
  "DRUG",
  "PACKAGE",
  "PLATFORM",
  "TECHNOLOGY",
  "OTHER",
];

const REVIEW_STATUS_OPTIONS: ReviewStatus[] = ["PENDING", "APPROVED", "BLOCKED"];

const QUALITY_BADGE: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  high: "default",
  medium: "secondary",
  low: "destructive",
};

export default function TransactionAssetGovernancePage() {
  const { toast } = useToast();
  const [loadingOverview, setLoadingOverview] = useState(true);
  const [loadingAssets, setLoadingAssets] = useState(true);
  const [loadingReviews, setLoadingReviews] = useState(true);

  const [overview, setOverview] = useState<{
    totalAssets: number;
    pendingAssets: number;
    resolvedAssets: number;
    blockedAssets: number;
    ignoredAssets: number;
    pendingAliasReviews: number;
    byKind: Array<{ kind: string; count: number }>;
  } | null>(null);

  const [assetSearch, setAssetSearch] = useState("");
  const [assetStatus, setAssetStatus] = useState<AssetStatus | "">("PENDING");
  const [assetKind, setAssetKind] = useState<AssetKind | "">("");
  const [assets, setAssets] = useState<
    Awaited<ReturnType<typeof api.listTransactionAssets>>["items"]
  >([]);

  const [reviewSearch, setReviewSearch] = useState("");
  const [reviewStatus, setReviewStatus] = useState<ReviewStatus | "PENDING">("PENDING");
  const [reviews, setReviews] = useState<
    Awaited<ReturnType<typeof api.listTransactionAssetAliasReviews>>["items"]
  >([]);

  const loadOverview = async () => {
    try {
      setLoadingOverview(true);
      const data = await api.getTransactionAssetOverview();
      setOverview(data);
    } catch (error) {
      toast({
        title: "浜ゆ槗璧勪骇鎬昏鍔犺浇澶辫触",
        description: String(error),
        variant: "destructive",
      });
    } finally {
      setLoadingOverview(false);
    }
  };

  const loadAssets = async () => {
    try {
      setLoadingAssets(true);
      const data = await api.listTransactionAssets({
        limit: 100,
        search: assetSearch || undefined,
        resolutionStatus: assetStatus || undefined,
        assetKind: assetKind || undefined,
      });
      setAssets(data.items);
    } catch (error) {
      toast({
        title: "浜ゆ槗璧勪骇鍒楄〃鍔犺浇澶辫触",
        description: String(error),
        variant: "destructive",
      });
    } finally {
      setLoadingAssets(false);
    }
  };

  const loadReviews = async () => {
    try {
      setLoadingReviews(true);
      const data = await api.listTransactionAssetAliasReviews({
        limit: 100,
        search: reviewSearch || undefined,
        status: reviewStatus || undefined,
      });
      setReviews(data.items);
    } catch (error) {
      toast({
        title: "鍒悕瀹℃牳鍒楄〃鍔犺浇澶辫触",
        description: String(error),
        variant: "destructive",
      });
    } finally {
      setLoadingReviews(false);
    }
  };

  useEffect(() => {
    void loadOverview();
  }, []);

  useEffect(() => {
    void loadAssets();
  }, [assetSearch, assetStatus, assetKind]);

  useEffect(() => {
    void loadReviews();
  }, [reviewSearch, reviewStatus]);

  const kindMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of overview?.byKind ?? []) map.set(item.kind, item.count);
    return map;
  }, [overview]);

  const handleApprove = async (id: string, canonicalDrugId?: string, canonicalDrugName?: string) => {
    try {
      await api.reviewTransactionAssetAlias(id, {
        status: "APPROVED",
        canonicalDrugId,
        canonicalDrugName,
      });
      toast({ title: "宸查€氳繃鍒悕鏄犲皠瀹℃牳" });
      await Promise.all([loadReviews(), loadAssets(), loadOverview()]);
    } catch (error) {
      toast({
        title: "瀹℃牳閫氳繃澶辫触",
        description: String(error),
        variant: "destructive",
      });
    }
  };

  const handleBlock = async (id: string) => {
    try {
      await api.reviewTransactionAssetAlias(id, { status: "BLOCKED" });
      toast({ title: "宸查樆鏂鍒悕鏄犲皠" });
      await Promise.all([loadReviews(), loadAssets(), loadOverview()]);
    } catch (error) {
      toast({
        title: "闃绘柇澶辫触",
        description: String(error),
        variant: "destructive",
      });
    }
  };

  const handleResolveBySuggestion = async (
    assetId: string,
    suggestion?: { drugId: string; standardName: string; score: number },
  ) => {
    if (!suggestion?.drugId) return;
    try {
      await api.updateTransactionAsset(assetId, {
        resolutionStatus: "RESOLVED",
        resolvedDrugId: suggestion.drugId,
        note: `resolved_by_top_suggestion:${suggestion.standardName}`,
      });
      toast({ title: "Resolved by top suggestion" });
      await Promise.all([loadAssets(), loadOverview()]);
    } catch (error) {
      toast({
        title: "瑙ｆ瀽澶辫触",
        description: String(error),
        variant: "destructive",
      });
    }
  };

  const handleIgnoreAsset = async (assetId: string) => {
    try {
      await api.updateTransactionAsset(assetId, {
        resolutionStatus: "IGNORED",
        note: "manual_ignore_non_drug_or_package",
      });
      toast({ title: "宸叉爣璁颁负蹇界暐" });
      await Promise.all([loadAssets(), loadOverview()]);
    } catch (error) {
      toast({
        title: "蹇界暐澶辫触",
        description: String(error),
        variant: "destructive",
      });
    }
  };

  return (
    <PlatformLayout>
      <div className="space-y-6 p-6">
        <h1 className="text-2xl font-semibold">浜ゆ槗璧勪骇娌荤悊鍙</h1>

        <Card>
          <CardHeader>
            <CardTitle>娌荤悊鎬昏</CardTitle>
          </CardHeader>
          <CardContent>
            {loadingOverview || !overview ? (
              <div className="text-sm text-muted-foreground">鍔犺浇涓?..</div>
            ) : (
              <div className="grid gap-3 md:grid-cols-3 lg:grid-cols-6">
                <Badge variant="outline">鎬昏祫浜? {overview.totalAssets}</Badge>
                <Badge variant="secondary">寰呭鐞? {overview.pendingAssets}</Badge>
                <Badge variant="default">宸茶В鏋? {overview.resolvedAssets}</Badge>
                <Badge variant="destructive">闃绘柇: {overview.blockedAssets}</Badge>
                <Badge variant="outline">蹇界暐: {overview.ignoredAssets}</Badge>
                <Badge variant="secondary">寰呭鏍稿埆鍚? {overview.pendingAliasReviews}</Badge>
              </div>
            )}
            <div className="mt-4 grid gap-2 md:grid-cols-5">
              {ASSET_KIND_OPTIONS.map((kind) => (
                <div key={kind} className="rounded border p-2 text-sm">
                  <div className="font-medium">{kind}</div>
                  <div className="text-muted-foreground">{kindMap.get(kind) ?? 0}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>璧勪骇鍙拌处锛堝彲鏌ヨ锛</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-2 md:grid-cols-3">
              <Input
                value={assetSearch}
                onChange={(e) => setAssetSearch(e.target.value)}
                placeholder="鎼滅储璧勪骇/浜ゆ槗鏍囬"
              />
              <select
                className="h-10 rounded-md border bg-background px-3 text-sm"
                value={assetStatus}
                onChange={(e) => setAssetStatus(e.target.value as AssetStatus | "")}
              >
                <option value="">鍏ㄩ儴鐘舵€</option>
                {ASSET_STATUS_OPTIONS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              <select
                className="h-10 rounded-md border bg-background px-3 text-sm"
                value={assetKind}
                onChange={(e) => setAssetKind(e.target.value as AssetKind | "")}
              >
                <option value="">鍏ㄩ儴鍒嗙被</option>
                {ASSET_KIND_OPTIONS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            {loadingAssets ? (
              <div className="text-sm text-muted-foreground">鍔犺浇涓?..</div>
            ) : (
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>璧勪骇</TableHead>
                      <TableHead>鍒嗙被/鐘舵€</TableHead>
                      <TableHead>璐ㄩ噺</TableHead>
                      <TableHead>鏉ユ簮</TableHead>
                      <TableHead>寤鸿</TableHead>
                      <TableHead className="text-right">鎿嶄綔</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {assets.map((item) => {
                      const topSuggestion = item.suggestions?.[0];
                      return (
                        <TableRow key={item.id}>
                          <TableCell>
                            <div className="font-medium">{item.assetRawName}</div>
                            <div className="text-xs text-muted-foreground">
                              row={item.sourceRow} | {item.dealName || "-"}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-col gap-1">
                              <Badge variant="outline">{item.assetKind}</Badge>
                              <Badge
                                variant={
                                  item.resolutionStatus === "RESOLVED"
                                    ? "default"
                                    : item.resolutionStatus === "PENDING"
                                      ? "secondary"
                                      : "destructive"
                                }
                              >
                                {item.resolutionStatus}
                              </Badge>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-col gap-1">
                              <Badge
                                variant={
                                  QUALITY_BADGE[item.quality?.qualityLevel || "low"] || "outline"
                                }
                              >
                                {(item.quality?.qualityLevel || "low").toUpperCase()}
                              </Badge>
                              <span className="text-xs text-muted-foreground">
                                score:{" "}
                                {item.quality?.qualityScore != null
                                  ? Math.round(item.quality.qualityScore * 100)
                                  : 0}
                                %
                              </span>
                              <span className="text-xs text-muted-foreground">
                                missing: {item.quality?.missingFields?.join(", ") || "none"}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="text-xs">{item.quality?.source || "-"}</div>
                            <div className="text-xs text-muted-foreground">
                              {item.quality?.updatedAt || item.updatedAt || "-"}
                            </div>
                          </TableCell>
                          <TableCell>
                            {topSuggestion ? (
                              <div className="text-xs">
                                {topSuggestion.standardName} ({topSuggestion.score.toFixed(2)})
                              </div>
                            ) : (
                              <div className="text-xs text-muted-foreground">-</div>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button
                                size="sm"
                                variant="secondary"
                                disabled={!topSuggestion || item.resolutionStatus === "RESOLVED"}
                                onClick={() =>
                                  void handleResolveBySuggestion(item.id, topSuggestion)
                                }
                              >
                                鎸夊缓璁В鏋?                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => void handleIgnoreAsset(item.id)}
                              >
                                蹇界暐
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>鍒悕瀹℃牳娴侊紙鐧藉悕鍗?榛戝悕鍗曪級</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-2 md:grid-cols-2">
              <Input
                value={reviewSearch}
                onChange={(e) => setReviewSearch(e.target.value)}
                placeholder="鎼滅储鍒悕"
              />
              <select
                className="h-10 rounded-md border bg-background px-3 text-sm"
                value={reviewStatus}
                onChange={(e) => setReviewStatus(e.target.value as ReviewStatus)}
              >
                {REVIEW_STATUS_OPTIONS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            {loadingReviews ? (
              <div className="text-sm text-muted-foreground">鍔犺浇涓?..</div>
            ) : (
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>鍒悕</TableHead>
                      <TableHead>寤鸿鏄犲皠</TableHead>
                      <TableHead>鐘舵€</TableHead>
                      <TableHead>缃俊搴?浣跨敤</TableHead>
                      <TableHead className="text-right">鎿嶄綔</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {reviews.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>
                          <div className="font-medium">{item.aliasRaw}</div>
                          <div className="text-xs text-muted-foreground">
                            {item.normalizedAlias}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm">
                            {item.canonicalDrug?.standardName ||
                              item.canonicalDrugName ||
                              "-"}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              item.status === "APPROVED"
                                ? "default"
                                : item.status === "PENDING"
                                  ? "secondary"
                                  : "destructive"
                            }
                          >
                            {item.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="text-xs">
                            conf={item.confidence?.toFixed(2) || "-"}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            usage={item.usage}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={item.status === "APPROVED"}
                              onClick={() =>
                                void handleApprove(
                                  item.id,
                                  item.canonicalDrugId,
                                  item.canonicalDrugName,
                                )
                              }
                            >
                              閫氳繃
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              disabled={item.status === "BLOCKED"}
                              onClick={() => void handleBlock(item.id)}
                            >
                              闃绘柇
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </PlatformLayout>
  );
}


