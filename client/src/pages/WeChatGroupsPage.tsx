import React, { useState, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import PlatformLayout from "@/components/layout/PlatformLayout";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { Checkbox } from "@/components/ui/checkbox";
import { useTranslation } from 'react-i18next';
import axios from "axios";

interface WeChatGroup {
  id: string;
  name: string;
  description: string | null;
  ghids: string[];
  sortOrder?: number;
  enabled?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

interface WeChatArticle {
  id: string;
  ghid: string;
  title: string;
  digest?: string | null;
  contentUrl?: string;
  coverImageUrl?: string | null;
  author?: string | null;
  publishTime?: string | null;
  isOriginal?: boolean;
  isPaid?: boolean;
  sourceUrl?: string | null;
}

type UpdateWeChatGroupPayload = {
  name?: string;
  description?: string;
  ghids?: string[];
  sortOrder?: number;
  enabled?: boolean;
};

export default function WeChatGroupsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { t } = useTranslation();

  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [articleDialogOpen, setArticleDialogOpen] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState<WeChatGroup | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [newGroup, setNewGroup] = useState({
    name: "",
    description: "",
    ghids: [] as string[],
    sortOrder: 0,
    enabled: true,
  });

  const [editGhids, setEditGhids] = useState("");

  const groupsQuery = useQuery({
    queryKey: ["wechat-groups"],
    queryFn: () => api.listWeChatGroups(),
  });

  const articlesQuery = useQuery({
    queryKey: ["wechat-articles", selectedGroup?.id],
    queryFn: () => api.listWeChatArticles({ groupId: selectedGroup!.id, limit: 100 }),
    enabled: !!selectedGroup && articleDialogOpen,
  });

  const createMutation = useMutation({
    mutationFn: api.createWeChatGroup,
    onSuccess: async () => {
      toast({ title: t('wechat.createGroupSuccess'), description: t('wechat.createGroupSuccessDescription') });
      setCreateDialogOpen(false);
      setNewGroup({ name: "", description: "", ghids: [], sortOrder: 0, enabled: true });
      await queryClient.invalidateQueries({ queryKey: ["wechat-groups"] });
    },
    onError: (error: unknown) => {
      const message = axios.isAxiosError(error)
        ? error.message
        : error instanceof Error
          ? error.message
          : undefined;
      toast({
        title: t('wechat.createGroupFailed'),
        description: message ?? t('wechat.createGroupFailedDescription'),
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      groupId,
      payload,
    }: {
      groupId: string;
      payload: UpdateWeChatGroupPayload;
    }) =>
      api.updateWeChatGroup(groupId, payload),
    onSuccess: async () => {
      toast({ title: t('wechat.updateGroupSuccess'), description: t('wechat.updateGroupSuccessDescription') });
      setEditDialogOpen(false);
      setSelectedGroup(null);
      setEditGhids("");
      await queryClient.invalidateQueries({ queryKey: ["wechat-groups"] });
    },
    onError: (error: unknown) => {
      const message = axios.isAxiosError(error)
        ? error.message
        : error instanceof Error
          ? error.message
          : undefined;
      toast({
        title: t('wechat.updateGroupFailed'),
        description: message ?? t('wechat.updateGroupFailedDescription'),
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: api.deleteWeChatGroup,
    onSuccess: async () => {
      toast({ title: t('wechat.deleteGroupSuccess'), description: t('wechat.deleteGroupSuccessDescription') });
      await queryClient.invalidateQueries({ queryKey: ["wechat-groups"] });
    },
    onError: (error: unknown) => {
      const message = axios.isAxiosError(error)
        ? error.message
        : error instanceof Error
          ? error.message
          : undefined;
      toast({
        title: t('wechat.deleteGroupFailed'),
        description: message ?? t('wechat.deleteGroupFailedDescription'),
        variant: "destructive",
      });
    },
  });

  const crawlMutation = useMutation({
    mutationFn: api.crawlWeChatGroup,
    onSuccess: async () => {
      toast({ title: t('wechat.crawlStarted'), description: t('wechat.crawlStartedDescription') });
      await queryClient.invalidateQueries({ queryKey: ["wechat-articles", selectedGroup?.id] });
    },
    onError: (error: unknown) => {
      const message = axios.isAxiosError(error)
        ? error.message
        : error instanceof Error
          ? error.message
          : undefined;
      toast({
        title: t('wechat.crawlFailed'),
        description: message ?? t('wechat.crawlFailedDescription'),
        variant: "destructive",
      });
    },
  });

  const parseGhidsFromInput = (input: string): string[] => {
    const lines = input.split("\n").filter((line) => line.trim());
    const ghids: string[] = [];
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed && !trimmed.includes(",")) {
        ghids.push(trimmed);
      } else if (trimmed.includes(",")) {
        const ghid = trimmed.split(",")[0].trim();
        if (ghid) ghids.push(ghid);
      }
    }
    return [...new Set(ghids)];
  };

  const handleCreateGroup = () => {
    if (!newGroup.name.trim()) {
      toast({
        title: "Validation Error",
        description: "Please input group name.",
        variant: "destructive",
      });
      return;
    }
    if (newGroup.ghids.length === 0) {
      toast({ title: "閿欒", description: "璇锋坊鍔犺嚦灏戜竴涓?GHID", variant: "destructive" });
      return;
    }
    createMutation.mutate(newGroup);
  };

  const handleEditGroup = () => {
    if (!selectedGroup) return;
    const ghids = parseGhidsFromInput(editGhids);
    updateMutation.mutate({
      groupId: selectedGroup.id,
      payload: { ghids },
    });
  };

  const openEditDialog = (group: WeChatGroup) => {
    setSelectedGroup(group);
    setEditGhids(group.ghids?.join("\n") || "");
    setEditDialogOpen(true);
  };

  const openArticleDialog = (group: WeChatGroup) => {
    setSelectedGroup(group);
    setArticleDialogOpen(true);
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      const lines = content.split("\n");
      let existingGhids = [...newGroup.ghids];
      
      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed) {
          const ghid = trimmed.includes(",") ? trimmed.split(",")[0].trim() : trimmed;
          if (ghid) existingGhids.push(ghid);
        }
      }

      setNewGroup((prev) => ({
        ...prev,
        ghids: [...new Set(existingGhids)],
      }));
    };
    reader.readAsText(file);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleEditFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      const lines = content.split("\n");
      let ghids: string[] = [];
      
      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed) {
          const ghid = trimmed.includes(",") ? trimmed.split(",")[0].trim() : trimmed;
          if (ghid) ghids.push(ghid);
        }
      }

      const existingGhids = selectedGroup?.ghids || [];
      setEditGhids([...new Set([...existingGhids, ...ghids])].join("\n"));
    };
    reader.readAsText(file);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const addGhidToNewGroup = (ghid: string) => {
    if (ghid.trim()) {
      setNewGroup((prev) => ({
        ...prev,
        ghids: [...new Set([...prev.ghids, ghid.trim()])],
      }));
    }
  };

  const removeGhidFromNewGroup = (ghid: string) => {
    setNewGroup((prev) => ({
      ...prev,
      ghids: prev.ghids.filter((g) => g !== ghid),
    }));
  };

  return (
    <PlatformLayout>
      <div className="space-y-6 p-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold">{t('wechat.groupManagement')}</h1>
            <p className="text-sm text-muted-foreground">
              {t('wechat.groupManagement')}
            </p>
          </div>
          <Button onClick={() => setCreateDialogOpen(true)}>
            {t('wechat.createGroup')}
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{t('wechat.groups')}</CardTitle>
            <CardDescription>{t('wechat.groupManagement')}</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('wechat.groupName')}</TableHead>
                  <TableHead>{t('common.description')}</TableHead>
                  <TableHead>{t('wechat.ghidCount')}</TableHead>
                  <TableHead>{t('common.status')}</TableHead>
                  <TableHead>{t('common.createdAt')}</TableHead>
                  <TableHead>{t('common.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(groupsQuery.data ?? []).map((group: WeChatGroup) => (
                  <TableRow key={group.id}>
                    <TableCell className="font-medium">{group.name}</TableCell>
                    <TableCell>{group.description || "-"}</TableCell>
                    <TableCell>{group.ghids?.length ?? 0}</TableCell>
                    <TableCell>
                      <Badge variant={group.enabled ? "default" : "secondary"}>
                        {group.enabled ? t('common.enabled') : t('common.disabled')}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {group.createdAt
                        ? new Date(group.createdAt).toLocaleDateString()
                        : "-"}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openArticleDialog(group)}
                        >
                          {t('wechat.articles')}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openEditDialog(group)}
                        >
                          {t('common.edit')}
                        </Button>
                        <Button
                          size="sm"
                          variant="default"
                          onClick={() => {
                            setSelectedGroup(group);
                            crawlMutation.mutate(group.id);
                          }}
                          disabled={crawlMutation.isPending}
                        >
                          {crawlMutation.isPending ? t('wechat.crawling') : t('wechat.crawl')}
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => deleteMutation.mutate(group.id)}
                          disabled={deleteMutation.isPending}
                        >
                          {t('common.delete')}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {(groupsQuery.data ?? []).length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-muted-foreground">
                      {t('wechat.noGroups')}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{t('wechat.createGroup')}</DialogTitle>
              <DialogDescription>{t('wechat.createGroup')}</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>{t('wechat.groupName')}</Label>
                <Input
                  value={newGroup.name}
                  onChange={(e) => setNewGroup((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder={t('wechat.groupName')}
                />
              </div>
              <div className="space-y-2">
                <Label>{t('common.description')}</Label>
                <Input
                  value={newGroup.description}
                  onChange={(e) => setNewGroup((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder={t('common.description')}
                />
              </div>
              <div className="space-y-2">
                <Label>{t('wechat.ghidList')}</Label>
                <div className="flex gap-2">
                  <Input
                    placeholder={t('wechat.addGhids')}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        const target = e.target as HTMLInputElement;
                        addGhidToNewGroup(target.value);
                        target.value = "";
                      }
                    }}
                    onBlur={(e) => {
                      if (e.target.value.trim()) {
                        addGhidToNewGroup(e.target.value);
                        e.target.value = "";
                      }
                    }}
                  />
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept=".csv,.txt"
                    className="hidden"
                    onChange={handleFileUpload}
                  />
                  <Button
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {t('wechat.uploadCsv')}
                  </Button>
                </div>
                <textarea
                  className="min-h-[150px] w-full rounded-md border border-input bg-background p-3 text-sm"
                  value={newGroup.ghids.join("\n")}
                  onChange={(e) => {
                    const ghids = parseGhidsFromInput(e.target.value);
                    setNewGroup((prev) => ({ ...prev, ghids }));
                  }}
                  placeholder={t('wechat.pasteGhids')}
                />
                <div className="flex flex-wrap gap-2">
                  {newGroup.ghids.map((ghid) => (
                    <Badge key={ghid} variant="secondary" className="cursor-pointer" onClick={() => removeGhidFromNewGroup(ghid)}>
                      {ghid} 脳
                    </Badge>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">
                  {t('wechat.ghidsAdded', { count: newGroup.ghids.length })}
                </p>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={newGroup.enabled}
                  onCheckedChange={(checked) =>
                    setNewGroup((prev) => ({ ...prev, enabled: !!checked }))
                  }
                />
                {t('common.enabled')}
              </label>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setCreateDialogOpen(false)}>
                {t('common.cancel')}
              </Button>
              <Button onClick={handleCreateGroup} disabled={createMutation.isPending}>
                {createMutation.isPending ? t('common.loading') : t('common.create')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{t('wechat.editGroup')} - {selectedGroup?.name}</DialogTitle>
              <DialogDescription>{t('wechat.editGroup')}</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>{t('wechat.ghidList')}</Label>
                <div className="flex gap-2">
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept=".csv,.txt"
                    className="hidden"
                    onChange={handleEditFileUpload}
                  />
                  <Button
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {t('wechat.uploadCsv')}
                  </Button>
                </div>
                <textarea
                  className="min-h-[200px] w-full rounded-md border border-input bg-background p-3 text-sm font-mono"
                  value={editGhids}
                  onChange={(e) => setEditGhids(e.target.value)}
                  placeholder={t('wechat.pasteGhids')}
                />
                <p className="text-xs text-muted-foreground">
                  {t('wechat.ghidsAdded', { count: parseGhidsFromInput(editGhids).length })}
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
                {t('common.cancel')}
              </Button>
              <Button onClick={handleEditGroup} disabled={updateMutation.isPending}>
                {updateMutation.isPending ? t('common.loading') : t('common.save')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={articleDialogOpen} onOpenChange={setArticleDialogOpen}>
          <DialogContent className="max-w-4xl max-h-[80vh] overflow-auto">
            <DialogHeader>
              <DialogTitle>{t('wechat.articles')} - {selectedGroup?.name}</DialogTitle>
              <DialogDescription>
                {t('wechat.totalArticles', { count: articlesQuery.data?.total ?? 0 })}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              {articlesQuery.isLoading ? (
                <div className="text-center py-4">{t('common.loading')}</div>
              ) : (articlesQuery.data?.articles ?? []).length === 0 ? (
                <div className="text-center text-muted-foreground py-4">{t('wechat.noArticles')}</div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('wechat.articleTitle')}</TableHead>
                      <TableHead>{t('wechat.ghidList')}</TableHead>
                      <TableHead>{t('wechat.articleAuthor')}</TableHead>
                      <TableHead>{t('wechat.articlePublishTime')}</TableHead>
                      <TableHead>{t('wechat.articleOriginal')}</TableHead>
                      <TableHead>{t('common.actions')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(articlesQuery.data?.articles ?? []).map((article: WeChatArticle) => (
                      <TableRow key={article.id}>
                        <TableCell className="font-medium max-w-[300px] truncate">
                          {article.title}
                        </TableCell>
                        <TableCell className="font-mono text-xs">{article.ghid}</TableCell>
                        <TableCell>{article.author || "-"}</TableCell>
                        <TableCell>
                          {article.publishTime
                            ? new Date(article.publishTime).toLocaleDateString()
                            : "-"}
                        </TableCell>
                        <TableCell>
                          {article.isOriginal && (
                            <Badge variant="default">{t('wechat.articleOriginal')}</Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <a
                            href={article.contentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:underline text-sm"
                          >
                            {t('wechat.viewOriginal')}
                          </a>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => {
                  if (selectedGroup) {
                    crawlMutation.mutate(selectedGroup.id);
                  }
                }}
                disabled={crawlMutation.isPending}
              >
                {crawlMutation.isPending ? t('wechat.crawling') : t('wechat.crawl')}
              </Button>
              <Button variant="outline" onClick={() => setArticleDialogOpen(false)}>
                {t('common.close')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </PlatformLayout>
  );
}

