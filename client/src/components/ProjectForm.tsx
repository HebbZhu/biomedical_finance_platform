import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Plus, Trash2, Save, ArrowLeft } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface ProjectFormProps {
  initialData?: any;
  onSubmit: (data: any) => void;
  onCancel: () => void;
}

export default function ProjectForm({ initialData, onSubmit, onCancel }: ProjectFormProps) {
  const [formData, setFormData] = useState({
    company_name: "",
    description: "",
    stage: "Series A",
    pipelines: [
      { name: "", indication: "", phase: "Pre-clinical", success_rate: 10, peak_sales: 0 }
    ]
  });

  useEffect(() => {
    if (initialData) {
      setFormData({
        company_name: initialData.inputs?.company_name || "",
        description: initialData.inputs?.description || "",
        stage: initialData.inputs?.financials?.stage || "Series A",
        pipelines: (initialData.inputs?.pipelines || []).map((p: any) => ({
          name: p.name || "",
          indication: p.indication || "",
          phase: p.phase || "Pre-clinical",
          success_rate: p.success_rate || 10,
          peak_sales: p.peak_sales || 0
        }))
      });
      if (!initialData.inputs?.pipelines?.length) {
        setFormData(prev => ({
          ...prev,
          pipelines: [{ name: "", indication: "", phase: "Pre-clinical", success_rate: 10, peak_sales: 0 }]
        }));
      }
    }
  }, [initialData]);

  const handlePipelineChange = (index: number, field: string, value: any) => {
    const newPipelines = [...formData.pipelines];
    newPipelines[index] = { ...newPipelines[index], [field]: value };
    setFormData({ ...formData, pipelines: newPipelines });
  };

  const addPipeline = () => {
    setFormData({
      ...formData,
      pipelines: [...formData.pipelines, { name: "", indication: "", phase: "Pre-clinical", success_rate: 10, peak_sales: 0 }]
    });
  };

  const removePipeline = (index: number) => {
    if (formData.pipelines.length > 1) {
      const newPipelines = formData.pipelines.filter((_, i) => i !== index);
      setFormData({ ...formData, pipelines: newPipelines });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(formData);
  };

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-8">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={onCancel}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold">{initialData ? "编辑项目参数" : "新建监控项目"}</h1>
            <p className="text-muted-foreground">
              {initialData ? "调整管线与财务假设，重新计算估值模型" : "输入基础信息，建立生物医药资产估值模型"}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={onCancel}>取消</Button>
          <Button onClick={handleSubmit} className="gap-2">
            <Save className="h-4 w-4" />
            {initialData ? "保存并重算" : "开始计算"}
          </Button>
        </div>
      </div>

      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle>基本信息</CardTitle>
            <CardDescription>企业主体与发展阶段</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>公司名称</Label>
                <Input 
                  placeholder="例如：恒瑞医药" 
                  value={formData.company_name}
                  onChange={(e) => setFormData({...formData, company_name: e.target.value})}
                />
              </div>
              <div className="space-y-2">
                <Label>融资阶段</Label>
                <Select 
                  value={formData.stage} 
                  onValueChange={(val) => setFormData({...formData, stage: val})}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Seed">Seed Round</SelectItem>
                    <SelectItem value="Series A">Series A</SelectItem>
                    <SelectItem value="Series B">Series B</SelectItem>
                    <SelectItem value="Pre-IPO">Pre-IPO</SelectItem>
                    <SelectItem value="Public">Public (Listed)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>项目描述</Label>
              <Input 
                placeholder="简要描述核心技术平台或竞争优势" 
                value={formData.description}
                onChange={(e) => setFormData({...formData, description: e.target.value})}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>研发管线 (Pipeline)</CardTitle>
              <CardDescription>输入核心资产参数，系统将自动匹配流行病学数据</CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={addPipeline} className="gap-1">
              <Plus className="h-4 w-4" /> 添加管线
            </Button>
          </CardHeader>
          <CardContent className="space-y-6">
            {formData.pipelines.map((pipeline, index) => (
              <div key={index} className="relative grid gap-4 p-4 border rounded-lg bg-muted/20">
                <div className="absolute right-2 top-2">
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-6 w-6 text-muted-foreground hover:text-destructive"
                    onClick={() => removePipeline(index)}
                    disabled={formData.pipelines.length === 1}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
                
                <div className="grid grid-cols-12 gap-4">
                  <div className="col-span-4 space-y-2">
                    <Label>管线代号/名称</Label>
                    <Input 
                      placeholder="e.g. GEN-001" 
                      value={pipeline.name}
                      onChange={(e) => handlePipelineChange(index, 'name', e.target.value)}
                    />
                  </div>
                  <div className="col-span-4 space-y-2">
                    <Label>适应症 (Indication)</Label>
                    <Input 
                      placeholder="e.g. NSCLC" 
                      value={pipeline.indication}
                      onChange={(e) => handlePipelineChange(index, 'indication', e.target.value)}
                    />
                  </div>
                  <div className="col-span-4 space-y-2">
                    <Label>临床阶段</Label>
                    <Select 
                      value={pipeline.phase} 
                      onValueChange={(val) => handlePipelineChange(index, 'phase', val)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Pre-clinical">Pre-clinical</SelectItem>
                        <SelectItem value="Phase I">Phase I</SelectItem>
                        <SelectItem value="Phase II">Phase II</SelectItem>
                        <SelectItem value="Phase III">Phase III</SelectItem>
                        <SelectItem value="NDA">NDA / Approved</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>预计成功率 (LOA, %)</Label>
                    <Input 
                      type="number" 
                      value={pipeline.success_rate}
                      onChange={(e) => handlePipelineChange(index, 'success_rate', parseFloat(e.target.value))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>峰值销售预测 ($M)</Label>
                    <Input 
                      type="number" 
                      placeholder="系统自动估算，可手动覆盖" 
                      value={pipeline.peak_sales === 0 ? '' : pipeline.peak_sales}
                      onChange={(e) => handlePipelineChange(index, 'peak_sales', e.target.value === '' ? 0 : parseFloat(e.target.value))}
                    />
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
