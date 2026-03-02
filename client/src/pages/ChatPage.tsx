import { useEffect, useMemo, useRef, useState } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useTranslation } from "react-i18next";
import { Send, Bot, User, Plus, MessageSquare, Trash2 } from "lucide-react";
import { authedFetch, getStoredUser } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import {
  api,
  type KnowledgeChatMessageType,
  type KnowledgeChatSessionType,
} from "@/lib/api";

type UiMessage = KnowledgeChatMessageType & { local?: boolean };

const DRAFT_SESSION_ID = "__draft__";

const toDisplayTime = (createdAt: string) => {
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString();
};

export default function ChatPage() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [sessions, setSessions] = useState<KnowledgeChatSessionType[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string>(DRAFT_SESSION_ID);
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [deletingSessionId, setDeletingSessionId] = useState<string | null>(null);
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const loadingSessionRef = useRef<string | null>(null);

  const isDraftSession = currentSessionId === DRAFT_SESSION_ID;
  const currentUserName = getStoredUser()?.name || "User";

  const currentSession = useMemo(
    () => sessions.find((s) => s.id === currentSessionId),
    [sessions, currentSessionId],
  );

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  const loadSessions = async () => {
    const items = await api.listKnowledgeChatSessions();
    setSessions(items);
    if (items.length > 0) {
      setCurrentSessionId((prev) => (prev === DRAFT_SESSION_ID ? items[0].id : prev));
    } else {
      setCurrentSessionId(DRAFT_SESSION_ID);
      setMessages([]);
    }
  };

  const loadMessages = async (sessionId: string) => {
    if (sessionId === DRAFT_SESSION_ID) {
      setMessages([]);
      return;
    }
    loadingSessionRef.current = sessionId;
    const list = await api.listKnowledgeChatMessages(sessionId);
    if (loadingSessionRef.current !== sessionId) return;
    setMessages(list);
  };

  useEffect(() => {
    const bootstrap = async () => {
      try {
        setIsBootstrapping(true);
        await loadSessions();
      } finally {
        setIsBootstrapping(false);
      }
    };
    void bootstrap();
  }, []);

  useEffect(() => {
    if (isBootstrapping) return;
    void loadMessages(currentSessionId);
  }, [currentSessionId, isBootstrapping]);

  const mergeSession = (session: KnowledgeChatSessionType) => {
    setSessions((prev) => {
      const without = prev.filter((item) => item.id !== session.id);
      return [session, ...without];
    });
  };

  const handleSend = async () => {
    const text = input.trim();
    if (!text || isLoading) return;

    const optimisticUserMessage: UiMessage = {
      id: `local-user-${Date.now()}`,
      role: "user",
      content: text,
      citations: [],
      createdAt: new Date().toISOString(),
      local: true,
    };

    setMessages((prev) => [...prev, optimisticUserMessage]);
    setInput("");
    setIsLoading(true);

    try {
      const response = await api.sendKnowledgeChatMessage({
        message: text,
        userName: currentUserName,
        sessionId: isDraftSession ? undefined : currentSessionId,
      });

      const serverSession = response.session;
      mergeSession(serverSession);
      setCurrentSessionId(serverSession.id);
      await loadMessages(serverSession.id);
    } catch (_error) {
      setMessages((prev) => [
        ...prev,
        {
          id: `local-error-${Date.now()}`,
          role: "assistant",
          content: t("chat.error"),
          citations: [],
          createdAt: new Date().toISOString(),
          local: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  const createNewSession = () => {
    setCurrentSessionId(DRAFT_SESSION_ID);
    setMessages([]);
    setInput("");
  };

  const handleDeleteMessage = async (messageId: string) => {
    if (messageId.startsWith("local-")) return;
    try {
      await authedFetch(`/api/v1/knowledge/chat/messages/${messageId}`, {
        method: "DELETE",
      });
      setMessages((prev) => prev.filter((m) => m.id !== messageId));
    } catch {
      // keep UI stable on delete failure
    }
  };

  const handleDeleteSession = async (sessionId: string) => {
    if (deletingSessionId) return;
    const ok = window.confirm(t("chat.confirmDeleteSession"));
    if (!ok) return;
    try {
      setDeletingSessionId(sessionId);
      await api.deleteKnowledgeChatSession(sessionId);
      setSessions((prev) => prev.filter((session) => session.id !== sessionId));
      if (currentSessionId === sessionId) {
        setCurrentSessionId(DRAFT_SESSION_ID);
        setMessages([]);
      }
      toast({
        title: t("chat.sessionDeleted"),
      });
    } catch {
      toast({
        title: t("chat.deleteSessionFailed"),
        variant: "destructive",
      });
    } finally {
      setDeletingSessionId(null);
    }
  };

  return (
    <DashboardLayout>
      <div className="flex h-[calc(100vh-4rem)]">
        <div className="flex w-64 flex-col border-r bg-card">
          <div className="border-b p-4">
            <Button onClick={createNewSession} className="w-full" variant="outline">
              <Plus className="mr-2 h-4 w-4" />
              {t("chat.newChat")}
            </Button>
          </div>
          <ScrollArea className="flex-1">
            <div className="space-y-1 p-2">
              <button
                onClick={createNewSession}
                className={`w-full rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                  isDraftSession
                    ? "bg-primary text-primary-foreground"
                    : "hover:bg-muted"
                }`}
              >
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4" />
                  <span className="truncate">{t("chat.newChat")}</span>
                </div>
              </button>
              {sessions.map((session) => (
                <div
                  key={session.id}
                  className={`group flex items-center rounded-lg ${
                    currentSessionId === session.id ? "bg-primary/10" : "hover:bg-muted"
                  }`}
                >
                  <button
                    onClick={() => setCurrentSessionId(session.id)}
                    className={`flex-1 px-3 py-2 text-left text-sm transition-colors ${
                      currentSessionId === session.id
                        ? "text-primary"
                        : ""
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <MessageSquare className="h-4 w-4" />
                      <span className="truncate">{session.title}</span>
                    </div>
                  </button>
                  <button
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      void handleDeleteSession(session.id);
                    }}
                    disabled={deletingSessionId === session.id}
                    className="mr-1 rounded p-1 text-muted-foreground opacity-0 transition hover:bg-red-100 hover:text-red-600 group-hover:opacity-100 disabled:cursor-not-allowed disabled:opacity-100"
                    title={t("chat.deleteSession")}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </ScrollArea>
        </div>

        <div className="flex flex-1 flex-col">
          <div className="flex-1 overflow-y-auto p-4">
            {isBootstrapping ? (
              <Card>
                <CardContent className="p-6 text-sm text-muted-foreground">
                  Loading chat sessions...
                </CardContent>
              </Card>
            ) : messages.length === 0 ? (
              <Card>
                <CardContent className="p-6 text-sm text-muted-foreground">
                  {isDraftSession
                    ? t("chat.welcome")
                    : currentSession?.title || t("chat.welcome")}
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={`flex gap-3 ${
                      message.role === "user" ? "justify-end" : "justify-start"
                    }`}
                  >
                    {message.role === "assistant" && (
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10">
                        <Bot className="h-5 w-5" />
                      </div>
                    )}
                    <div
                      className={`group relative max-w-[70%] rounded-lg px-4 py-2 ${
                        message.role === "user"
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted"
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{message.content}</p>
                      <p className="mt-1 text-xs opacity-60">
                        {toDisplayTime(message.createdAt)}
                      </p>
                      {!message.local && (
                        <button
                          onClick={() => void handleDeleteMessage(message.id)}
                          className="absolute right-2 top-2 rounded p-1 opacity-0 transition-opacity hover:bg-red-100 group-hover:opacity-100"
                          title="Delete message"
                        >
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </button>
                      )}
                    </div>
                    {message.role === "user" && (
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary">
                        <User className="h-5 w-5" />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {isLoading && (
              <div className="mt-4 flex gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10">
                  <Bot className="h-5 w-5" />
                </div>
                <div className="rounded-lg bg-muted px-4 py-2">
                  <div className="flex gap-1">
                    <span className="h-2 w-2 animate-bounce rounded-full bg-current" />
                    <span
                      className="h-2 w-2 animate-bounce rounded-full bg-current"
                      style={{ animationDelay: "0.1s" }}
                    />
                    <span
                      className="h-2 w-2 animate-bounce rounded-full bg-current"
                      style={{ animationDelay: "0.2s" }}
                    />
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="border-t p-4">
            <div className="flex gap-2">
              <Input
                placeholder={t("chat.placeholder")}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={isLoading}
              />
              <Button onClick={() => void handleSend()} disabled={isLoading || !input.trim()}>
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
