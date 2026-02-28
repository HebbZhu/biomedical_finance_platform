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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  BookOpen,
  MessageSquare,
  Plus,
  Search,
  Clock,
  User,
  Bot,
  Send,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  api,
  type KnowledgeChatSessionType,
  type KnowledgeChatMessageType,
  type KnowledgeChatRequestType,
} from "@/lib/api";
import { formatDistanceToNow } from "date-fns";
import { zhCN } from "date-fns/locale";

export default function KnowledgePage() {
  const [activeTab, setActiveTab] = useState("sessions");
  const [sessions, setSessions] = useState<KnowledgeChatSessionType[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSession, setSelectedSession] =
    useState<KnowledgeChatSessionType | null>(null);
  const [messages, setMessages] = useState<KnowledgeChatMessageType[]>([]);
  const [messageInput, setMessageInput] = useState("");
  const [sending, setSending] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const { toast } = useToast();

  const fetchSessions = async () => {
    try {
      setLoading(true);
      const data = await api.listKnowledgeChatSessions();
      setSessions(data);
    } catch (error) {
      toast({
        title: "加载失败",
        description: "无法加载知识会话列表",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSessions();
  }, []);

  const loadSessionMessages = async (session: KnowledgeChatSessionType) => {
    try {
      setSelectedSession(session);
      setLoadingMessages(true);
      const data = await api.listKnowledgeChatMessages(session.id);
      setMessages(data);
    } catch (error) {
      toast({
        title: "加载失败",
        description: "无法加载会话消息",
        variant: "destructive",
      });
    } finally {
      setLoadingMessages(false);
    }
  };

  const handleSendMessage = async () => {
    if (!messageInput.trim() || !selectedSession) return;

    try {
      setSending(true);
      const result = await api.sendKnowledgeChatMessage({
        sessionId: selectedSession.id,
        message: messageInput,
        userName: "用户",
      });

      const newMessages = await api.listKnowledgeChatMessages(
        selectedSession.id,
      );
      setMessages(newMessages);
      setMessageInput("");
    } catch (error) {
      toast({
        title: "发送失败",
        description: "消息发送失败",
        variant: "destructive",
      });
    } finally {
      setSending(false);
    }
  };

  const handleCreateSession = async () => {
    try {
      toast({
        title: "提示",
        description: "会话创建功能待完善",
      });
    } catch (error) {
      toast({
        title: "创建失败",
        description: "无法创建知识会话",
        variant: "destructive",
      });
    }
  };

  const filteredSessions = sessions.filter((session) =>
    session.title?.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  return (
    <DashboardLayout>
      <div className="container mx-auto max-w-[1600px space-y-6 py-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2">
              <BookOpen className="w-8 h-8" />
              知识管理
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              管理知识会话和知识条目。
            </p>
          </div>

          <Button onClick={handleCreateSession}>
            <Plus className="w-4 h-4 mr-2" />
            新建会话
          </Button>
        </div>

        <Tabs
          value={activeTab}
          onValueChange={setActiveTab}
          className="space-y-4"
        >
          <TabsList>
            <TabsTrigger value="sessions">知识会话</TabsTrigger>
            <TabsTrigger value="items">知识条目</TabsTrigger>
          </TabsList>

          <TabsContent value="sessions" className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-1">
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle>会话列表</CardTitle>
                    <CardDescription>
                      共 {filteredSessions.length} 个会话
                    </CardDescription>
                    <div className="relative">
                      <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        type="search"
                        placeholder="搜索会话..."
                        className="pl-8"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                      />
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {loading ? (
                      <div className="flex justify-center py-8">
                        <div className="w-6 h-6 border-3 border-primary border-t-transparent rounded-full animate-spin"></div>
                      </div>
                    ) : filteredSessions.length === 0 ? (
                      <div className="text-center py-8">
                        <MessageSquare className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
                        <p className="text-muted-foreground text-sm">
                          暂无会话
                        </p>
                      </div>
                    ) : (
                      filteredSessions.map((session) => (
                        <div
                          key={session.id}
                          onClick={() => loadSessionMessages(session)}
                          className={`p-3 rounded-lg cursor-pointer transition-colors ${
                            selectedSession?.id === session.id
                              ? "bg-primary text-primary-foreground"
                              : "hover:bg-muted"
                          }`}
                        >
                          <div className="font-medium truncate">
                            {session.title || "无标题会话"}
                          </div>
                          <div className="text-xs opacity-70 mt-1 flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {formatDistanceToNow(
                              new Date(session.updatedAt || session.createdAt),
                              {
                                addSuffix: true,
                                locale: zhCN,
                              },
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              </div>

              <div className="lg:col-span-2">
                <Card className="h-full flex flex-col">
                  {selectedSession ? (
                    <>
                      <CardHeader className="pb-3 border-b">
                        <CardTitle>
                          {selectedSession.title || "无标题会话"}
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="flex-1 overflow-auto p-4 space-y-4">
                        {loadingMessages ? (
                          <div className="flex justify-center py-8">
                            <div className="w-6 h-6 border-3 border-primary border-t-transparent rounded-full animate-spin"></div>
                          </div>
                        ) : messages.length === 0 ? (
                          <div className="text-center py-12">
                            <MessageSquare className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
                            <p className="text-muted-foreground">
                              开始对话以获取知识
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-4">
                            {messages.map((msg) => (
                              <div
                                key={msg.id}
                                className={`flex gap-3 ${
                                  msg.role === "user"
                                    ? "justify-end"
                                    : "justify-start"
                                }`}
                              >
                                <div
                                  className={`max-w-[80%] ${
                                    msg.role === "user"
                                      ? "bg-primary text-primary-foreground"
                                      : "bg-muted"
                                  } rounded-lg px-4 py-3`}
                                >
                                  <div className="flex items-center gap-2 mb-1 text-xs opacity-70">
                                    {msg.role === "user" ? (
                                      <User className="w-3.5 h-3.5" />
                                    ) : (
                                      <Bot className="w-3.5 h-3.5" />
                                    )}
                                    {msg.role === "user" ? "你" : "AI助手"}
                                  </div>
                                  <div className="whitespace-pre-wrap">
                                    {msg.content}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </CardContent>
                      <div className="p-4 border-t">
                        <div className="flex gap-2">
                          <Input
                            value={messageInput}
                            onChange={(e) => setMessageInput(e.target.value)}
                            placeholder="输入消息..."
                            onKeyDown={(e) => {
                              if (e.key === "Enter" && !e.shiftKey) {
                                e.preventDefault();
                                handleSendMessage();
                              }
                            }}
                            disabled={sending}
                          />
                          <Button
                            onClick={handleSendMessage}
                            disabled={sending || !messageInput.trim()}
                          >
                            {sending ? (
                              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                            ) : (
                              <Send className="w-4 h-4" />
                            )}
                          </Button>
                        </div>
                      </div>
                    </>
                  ) : (
                    <CardContent className="flex items-center justify-center h-64">
                      <div className="text-center">
                        <MessageSquare className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
                        <p className="text-muted-foreground">
                          选择一个会话开始对话
                        </p>
                      </div>
                    </CardContent>
                  )}
                </Card>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="items" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>知识条目</CardTitle>
                <CardDescription>知识条目管理功能开发中</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8">
                  <BookOpen className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">
                    知识条目管理功能即将上线
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
