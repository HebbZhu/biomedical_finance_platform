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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import {
  FileText,
  Upload,
  Search,
  Plus,
  Download,
  Trash2,
  Eye,
  Calendar,
  FileSpreadsheet,
  File,
  FileText as FileTextIcon,
  FileQuestion,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { api, type DocumentListItem, type DocumentSourceType } from "@/lib/api";
import { formatDistanceToNow } from "date-fns";
import { zhCN } from "date-fns/locale";
import { useTranslation } from 'react-i18next';

const getSourceIcon = (sourceType: DocumentSourceType) => {
  switch (sourceType) {
    case "paper":
      return <FileTextIcon className="w-4 h-4" />;
    case "report":
      return <FileSpreadsheet className="w-4 h-4" />;
    case "regulatory":
      return <File className="w-4 h-4" />;
    case "manual":
      return <File className="w-4 h-4" />;
    default:
      return <FileQuestion className="w-4 h-4" />;
  }
};

const getSourceBadge = (sourceType: DocumentSourceType, t: (key: string) => string) => {
  switch (sourceType) {
    case "paper":
      return <Badge variant="default">{t('document.paper')}</Badge>;
    case "report":
      return <Badge variant="secondary">{t('document.report')}</Badge>;
    case "regulatory":
      return <Badge variant="outline">{t('document.regulatory')}</Badge>;
    case "manual":
      return <Badge variant="outline">{t('document.manual')}</Badge>;
    default:
      return <Badge variant="outline">{t('document.other')}</Badge>;
  }
};

const formatFileSize = (bytes: number) => {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
};

export default function DocumentsPage() {
  const [documents, setDocuments] = useState<DocumentListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadSourceType, setUploadSourceType] =
    useState<DocumentSourceType>("other");
  const [uploadSourceRef, setUploadSourceRef] = useState("");
  const [uploadPublishedYear, setUploadPublishedYear] = useState<
    number | undefined
  >();
  const [uploadNotes, setUploadNotes] = useState("");

  const { toast } = useToast();
  const { t } = useTranslation();

  const fetchDocuments = async () => {
    try {
      setLoading(true);
      const data = await api.listDocuments();
      setDocuments(data);
    } catch (error) {
      console.error("Failed to fetch documents:", error);
      toast({
        title: "加载失败",
        description: "无法加载文档列表",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocuments();
  }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
      if (!uploadTitle) {
        setUploadTitle(e.target.files[0].name.replace(/\.[^/.]+$/, ""));
      }
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      toast({
        title: "请选择文件",
        description: "请先选择要上传的文件",
        variant: "destructive",
      });
      return;
    }

    try {
      setUploading(true);
      await api.uploadDocument({
        file: selectedFile,
        title: uploadTitle || selectedFile.name,
        sourceType: uploadSourceType,
        sourceRef: uploadSourceRef || undefined,
        publishedYear: uploadPublishedYear,
        notes: uploadNotes || undefined,
      });

      toast({
        title: "上传成功",
        description: "文档已成功上传",
      });

      setUploadDialogOpen(false);
      resetUploadForm();
      fetchDocuments();
    } catch (error) {
      console.error("Failed to upload document:", error);
      toast({
        title: "上传失败",
        description: "文档上传失败，请重试",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  const resetUploadForm = () => {
    setSelectedFile(null);
    setUploadTitle("");
    setUploadSourceType("other");
    setUploadSourceRef("");
    setUploadPublishedYear(undefined);
    setUploadNotes("");
  };

  const handleDownload = (doc: DocumentListItem) => {
    window.open(api.documentDownloadUrl(doc.id), "_blank");
  };

  const filteredDocuments = documents.filter(
    (doc) =>
      doc.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (doc.sourceRef &&
        doc.sourceRef.toLowerCase().includes(searchQuery.toLowerCase())),
  );

  return (
    <DashboardLayout>
      <div className="container mx-auto max-w-[1600px] space-y-6 py-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2">
              <FileText className="w-8 h-8" />
              文档管理
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              管理和查看所有上传的文档。
            </p>
          </div>

          <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="w-4 h-4 mr-2" />
                上传文档
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>上传文档</DialogTitle>
                <DialogDescription>上传新的文档到知识库</DialogDescription>
              </DialogHeader>

              <div className="space-y-4 py-4">
                <div className="grid gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="file">选择文件</Label>
                    <Input
                      id="file"
                      type="file"
                      onChange={handleFileSelect}
                      disabled={uploading}
                    />
                    {selectedFile && (
                      <p className="text-sm text-muted-foreground">
                        已选择: {selectedFile.name} (
                        {formatFileSize(selectedFile.size)})
                      </p>
                    )}
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="title">标题</Label>
                    <Input
                      id="title"
                      value={uploadTitle}
                      onChange={(e) => setUploadTitle(e.target.value)}
                      placeholder="文档标题"
                      disabled={uploading}
                    />
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="sourceType">{t('document.sourceType')}</Label>
                    <Select
                      value={uploadSourceType}
                      onValueChange={(value) =>
                        setUploadSourceType(value as DocumentSourceType)
                      }
                      disabled={uploading}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder={t('document.selectSourceType')} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="paper">{t('document.paper')}</SelectItem>
                        <SelectItem value="report">{t('document.report')}</SelectItem>
                        <SelectItem value="regulatory">{t('document.regulatory')}</SelectItem>
                        <SelectItem value="manual">{t('document.manual')}</SelectItem>
                        <SelectItem value="other">{t('document.other')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="sourceRef">来源引用</Label>
                    <Input
                      id="sourceRef"
                      value={uploadSourceRef}
                      onChange={(e) => setUploadSourceRef(e.target.value)}
                      placeholder="来源引用（可选）"
                      disabled={uploading}
                    />
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="publishedYear">发表年份</Label>
                    <Input
                      id="publishedYear"
                      type="number"
                      value={uploadPublishedYear || ""}
                      onChange={(e) =>
                        setUploadPublishedYear(
                          e.target.value ? Number(e.target.value) : undefined,
                        )
                      }
                      placeholder="发表年份（可选）"
                      disabled={uploading}
                    />
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="notes">备注</Label>
                    <Input
                      id="notes"
                      value={uploadNotes}
                      onChange={(e) => setUploadNotes(e.target.value)}
                      placeholder="备注（可选）"
                      disabled={uploading}
                    />
                  </div>
                </div>
              </div>

              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => {
                    setUploadDialogOpen(false);
                    resetUploadForm();
                  }}
                  disabled={uploading}
                >
                  取消
                </Button>
                <Button
                  onClick={handleUpload}
                  disabled={uploading || !selectedFile}
                >
                  {uploading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                      上传中...
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4 mr-2" />
                      上传
                    </>
                  )}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <CardTitle>文档列表</CardTitle>
                <CardDescription>
                  共 {filteredDocuments.length} 个文档
                </CardDescription>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    type="search"
                    placeholder="搜索文档..."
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
            ) : filteredDocuments.length === 0 ? (
              <div className="text-center py-12">
                <FileText className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium mb-2">暂无文档</h3>
                <p className="text-muted-foreground mb-4">
                  {searchQuery
                    ? "没有找到匹配的文档"
                    : "上传文档开始管理您的知识库"}
                </p>
                {!searchQuery && (
                  <Button onClick={() => setUploadDialogOpen(true)}>
                    <Plus className="w-4 h-4 mr-2" />
                    上传第一个文档
                  </Button>
                )}
              </div>
            ) : (
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>标题</TableHead>
                      <TableHead>类型</TableHead>
                      <TableHead>来源</TableHead>
                      <TableHead>大小</TableHead>
                      <TableHead>上传时间</TableHead>
                      <TableHead className="text-right">操作</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredDocuments.map((doc) => (
                      <TableRow key={doc.id}>
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            {getSourceIcon(doc.sourceType)}
                            {doc.title}
                          </div>
                        </TableCell>
                        <TableCell>{getSourceBadge(doc.sourceType, t)}</TableCell>
                        <TableCell className="text-muted-foreground">
                          {doc.sourceRef || "-"}
                        </TableCell>
                        <TableCell>{formatFileSize(doc.sizeBytes)}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <Calendar className="w-3.5 h-3.5" />
                            {formatDistanceToNow(new Date(doc.createdAt), {
                              addSuffix: true,
                              locale: zhCN,
                            })}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDownload(doc)}
                              title="下载"
                            >
                              <Download className="w-4 h-4" />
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
