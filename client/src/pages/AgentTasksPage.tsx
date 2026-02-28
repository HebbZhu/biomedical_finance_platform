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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import {
  Activity,
  Plus,
  Search,
  Eye,
  Trash2,
  Edit,
  Calendar,
  Clock,
  Zap,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { api, type Agent, type AgentTask } from "@/lib/api";
import { formatDistanceToNow } from "date-fns";
import { zhCN } from "date-fns/locale";

const getStatusBadge = (status?: string) => {
  switch (status) {
    case "pending":
      return <Badge variant="outline">待处理</Badge>;
    case "queued":
      return <Badge variant="outline">队列中</Badge>;
    case "running":
      return <Badge variant="default">运行中</Badge>;
    case "completed":
      return (
        <Badge variant="default" className="bg-green-500">
          已完成
        </Badge>
      );
    case "failed":
      return <Badge variant="destructive">失败</Badge>;
    case "cancelled":
      return <Badge variant="outline">已取消</Badge>;
    default:
      return <Badge variant="outline">未知</Badge>;
  }
};

const getPriorityBadge = (priority?: string) => {
  switch (priority) {
    case "low":
      return <Badge variant="outline">低</Badge>;
    case "medium":
      return <Badge variant="secondary">中</Badge>;
    case "high":
      return <Badge variant="default">高</Badge>;
    case "urgent":
      return <Badge variant="destructive">紧急</Badge>;
    default:
      return <Badge variant="outline">中</Badge>;
  }
};

export default function AgentTasksPage() {
  const [tasks, setTasks] = useState<(AgentTask & { agent?: Agent })[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [agentFilter, setAgentFilter] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [priorityFilter, setPriorityFilter] = useState<string>("");

  const { toast } = useToast();

  const fetchTasks = async () => {
    try {
      setLoading(true);
      const result = await api.listAgentTasks({
        agentId: agentFilter || undefined,
        status: statusFilter || undefined,
        priority: priorityFilter || undefined,
      });
      setTasks(result.tasks);
    } catch (error) {
      toast({
        title: "加载失败",
        description: "无法加载任务列表",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchAgents = async () => {
    try {
      const result = await api.listAgents();
      setAgents(result);
    } catch (error) {
      console.error("Failed to fetch agents:", error);
    }
  };

  useEffect(() => {
    fetchAgents();
  }, []);

  useEffect(() => {
    fetchTasks();
  }, [agentFilter, statusFilter, priorityFilter]);

  const handleDeleteTask = async (id: string) => {
    try {
      await api.deleteAgentTask(id);
      toast({
        title: "删除成功",
        description: "任务已删除",
      });
      fetchTasks();
    } catch (error) {
      toast({
        title: "删除失败",
        description: "任务删除失败",
        variant: "destructive",
      });
    }
  };

  const filteredTasks = tasks.filter((task) => {
    const matchesSearch =
      task.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      task.description?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSearch;
  });

  return (
    <DashboardLayout>
      <div className="container mx-auto max-w-[1600px] space-y-6 py-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2">
              <Activity className="w-8 h-8" />
              智能体任务
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              管理和监控智能体任务。
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <Input
              placeholder="搜索任务..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full sm:w-[300px]"
            />
          </div>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <CardTitle>任务列表</CardTitle>
                <CardDescription>
                  共 {filteredTasks.length} 个任务
                </CardDescription>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <Select value={agentFilter} onValueChange={setAgentFilter}>
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="所有智能体" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">所有智能体</SelectItem>
                    {agents.map((agent) => (
                      <SelectItem key={agent.id} value={agent.id}>
                        {agent.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-[150px]">
                    <SelectValue placeholder="所有状态" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">所有状态</SelectItem>
                    <SelectItem value="pending">待处理</SelectItem>
                    <SelectItem value="queued">队列中</SelectItem>
                    <SelectItem value="running">运行中</SelectItem>
                    <SelectItem value="completed">已完成</SelectItem>
                    <SelectItem value="failed">失败</SelectItem>
                    <SelectItem value="cancelled">已取消</SelectItem>
                  </SelectContent>
                </Select>

                <Select
                  value={priorityFilter}
                  onValueChange={setPriorityFilter}
                >
                  <SelectTrigger className="w-[120px]">
                    <SelectValue placeholder="所有优先级" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">所有优先级</SelectItem>
                    <SelectItem value="low">低</SelectItem>
                    <SelectItem value="medium">中</SelectItem>
                    <SelectItem value="high">高</SelectItem>
                    <SelectItem value="urgent">紧急</SelectItem>
                  </SelectContent>
                </Select>

                <Button onClick={fetchTasks} disabled={loading}>
                  <Zap className="w-4 h-4 mr-2" />
                  刷新
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex justify-center items-center py-8">
                <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
              </div>
            ) : filteredTasks.length === 0 ? (
              <div className="text-center py-8">
                <Activity className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">暂无任务</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>任务名称</TableHead>
                    <TableHead>智能体</TableHead>
                    <TableHead>状态</TableHead>
                    <TableHead>优先级</TableHead>
                    <TableHead>进度</TableHead>
                    <TableHead>创建时间</TableHead>
                    <TableHead className="text-right">操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredTasks.map((task) => (
                    <TableRow key={task.id}>
                      <TableCell className="font-medium">
                        <div>{task.title}</div>
                        {task.description && (
                          <div className="text-sm text-muted-foreground truncate max-w-[300px]">
                            {task.description}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>{task.agent?.name || "-"}</TableCell>
                      <TableCell>{getStatusBadge(task.status)}</TableCell>
                      <TableCell>{getPriorityBadge(task.priority)}</TableCell>
                      <TableCell>
                        {task.progress !== undefined ? (
                          <div className="flex items-center gap-2">
                            <div className="w-24 h-2 bg-secondary rounded-full overflow-hidden">
                              <div
                                className="h-full bg-primary"
                                style={{ width: `${task.progress}%` }}
                              />
                            </div>
                            <span className="text-sm">{task.progress}%</span>
                          </div>
                        ) : (
                          "-"
                        )}
                      </TableCell>
                      <TableCell>
                        {task.createdAt ? (
                          <div className="flex items-center gap-1">
                            <Calendar className="w-4 h-4" />
                            {formatDistanceToNow(new Date(task.createdAt), {
                              addSuffix: true,
                              locale: zhCN,
                            })}
                          </div>
                        ) : (
                          "-"
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button variant="outline" size="sm">
                            <Eye className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleDeleteTask(task.id)}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
