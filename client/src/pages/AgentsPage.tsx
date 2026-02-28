import React, { useState, useEffect } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Bot, Plus, Search, Eye, Edit, Calendar, Settings } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { api, type Agent } from "@/lib/api";
import { formatDistanceToNow } from "date-fns";
import { zhCN } from "date-fns/locale";

const getStatusBadge = (status?: string) => {
  switch (status) {
    case "active":
      return <Badge variant="default">活跃</Badge>;
    case "inactive":
      return <Badge variant="secondary">不活跃</Badge>;
    case "error":
      return <Badge variant="destructive">错误</Badge>;
    default:
      return <Badge variant="outline">未知</Badge>;
  }
};

const getTypeBadge = (type?: string) => {
  switch (type) {
    case "wechat_crawler":
      return <Badge variant="outline">微信爬虫</Badge>;
    case "company_analysis":
      return <Badge variant="outline">企业分析</Badge>;
    case "biotech_research":
      return <Badge variant="outline">生物科技研究</Badge>;
    case "content_writer":
      return <Badge variant="outline">内容创作</Badge>;
    default:
      return <Badge variant="outline">通用</Badge>;
  }
};

export default function AgentsPage() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  const { toast } = useToast();

  const fetchAgents = async () => {
    try {
      setLoading(true);
      const data = await api.listAgents();
      setAgents(data);
    } catch (error) {
      toast({
        title: "加载失败",
        description: "无法加载智能体列表",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAgents();
  }, []);

  const filteredAgents = agents.filter(
    (agent) =>
      agent.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (agent.description &&
        agent.description.toLowerCase().includes(searchQuery.toLowerCase())),
  );

  return (
    <DashboardLayout>
      <div className="container mx-auto max-w-[1600px] space-y-6 py-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2">
              <Bot className="w-8 h-8" />
              智能体
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              管理和配置生物医药智能体。
            </p>
          </div>

          <Button>
            <Plus className="w-4 h-4 mr-2" />
            创建智能体
          </Button>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <CardTitle>智能体列表</CardTitle>
                <CardDescription>
                  共 {filteredAgents.length} 个智能体
                </CardDescription>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    type="search"
                    placeholder="搜索智能体..."
                    className="pl-8 w-full sm:w-[300px]"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>
            </div>
          </CardHeader>

          <CardContent>
            {loading ? (
              <div className="flex justify-center py-12">
                <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
              </div>
            ) : filteredAgents.length === 0 ? (
              <div className="text-center py-12">
                <Bot className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium mb-2">暂无智能体</h3>
                <p className="text-muted-foreground mb-4">
                  {searchQuery
                    ? "没有找到匹配的智能体"
                    : "创建智能体开始您的自动化工作"}
                </p>
                {!searchQuery && (
                  <Button>
                    <Plus className="w-4 h-4 mr-2" />
                    创建第一个智能体
                  </Button>
                )}
              </div>
            ) : (
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>名称</TableHead>
                      <TableHead>类型</TableHead>
                      <TableHead>状态</TableHead>
                      <TableHead>描述</TableHead>
                      <TableHead>更新时间</TableHead>
                      <TableHead className="text-right">操作</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredAgents.map((agent) => (
                      <TableRow key={agent.id}>
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            <Bot className="w-4 h-4" />
                            {agent.name}
                          </div>
                        </TableCell>
                        <TableCell>{getTypeBadge(agent.type)}</TableCell>
                        <TableCell>{getStatusBadge(agent.status)}</TableCell>
                        <TableCell className="text-muted-foreground max-w-[300px]">
                          <div className="truncate" title={agent.description}>
                            {agent.description || "-"}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <Calendar className="w-3.5 h-3.5" />
                            {formatDistanceToNow(
                              new Date(agent.updatedAt || agent.createdAt),
                              {
                                addSuffix: true,
                                locale: zhCN,
                              },
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button variant="ghost" size="icon" title="配置">
                              <Settings className="w-4 h-4" />
                            </Button>
                            <Button variant="ghost" size="icon" title="查看">
                              <Eye className="w-4 h-4" />
                            </Button>
                            <Button variant="ghost" size="icon" title="编辑">
                              <Edit className="w-4 h-4" />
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
    </DashboardLayout>
  );
}
