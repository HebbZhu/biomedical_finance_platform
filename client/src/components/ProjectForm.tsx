import React, { useEffect } from "react";
import { useForm, useFieldArray, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Plus, Trash2, Save, ArrowLeft } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { ProjectFormSchema, ProjectFormValues } from "@/lib/validation";

interface ProjectFormProps {
  initialData?: any;
  onSubmit: (data: ProjectFormValues) => void;
  onCancel: () => void;
}

export default function ProjectForm({
  initialData,
  onSubmit,
  onCancel,
}: ProjectFormProps) {
  const form = useForm<ProjectFormValues>({
    resolver: zodResolver(ProjectFormSchema),
    defaultValues: {
      company_name: "",
      description: "",
      stage: "Series A",
      pipelines: [
        {
          name: "",
          indication: "",
          phase: "Pre-clinical",
          success_rate: 10,
          peak_sales: 0,
        },
      ],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "pipelines",
  });

  useEffect(() => {
    if (initialData) {
      form.reset({
        company_name: initialData.inputs?.company_name || "",
        description: initialData.inputs?.description || "",
        stage: initialData.inputs?.financials?.stage || "Series A",
        pipelines:
          (initialData.inputs?.pipelines || []).length > 0
            ? (initialData.inputs?.pipelines || []).map((p: any) => ({
                name: p.name || "",
                indication: p.indication || "",
                phase: p.phase || "Pre-clinical",
                success_rate: p.success_rate || 10,
                peak_sales: p.peak_sales || 0,
              }))
            : [
                {
                  name: "",
                  indication: "",
                  phase: "Pre-clinical",
                  success_rate: 10,
                  peak_sales: 0,
                },
              ],
      });
    }
  }, [initialData, form]);

  const handleSubmit = (data: ProjectFormValues) => {
    onSubmit(data);
  };

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(handleSubmit)}
        className="max-w-4xl mx-auto p-6 space-y-8"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onCancel}
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <h1 className="text-2xl font-bold">
                {initialData ? "编辑项目参数" : "新建监控项目"}
              </h1>
              <p className="text-muted-foreground">
                {initialData
                  ? "调整管线与财务假设，重新计算估值模型"
                  : "输入基础信息，建立生物医药资产估值模型"}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onCancel}>
              取消
            </Button>
            <Button type="submit" className="gap-2">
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
                <FormField
                  control={form.control}
                  name="company_name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>公司名称</FormLabel>
                      <FormControl>
                        <Input placeholder="例如：恒瑞医药" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="stage"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>融资阶段</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="Seed">Seed Round</SelectItem>
                          <SelectItem value="Series A">Series A</SelectItem>
                          <SelectItem value="Series B">Series B</SelectItem>
                          <SelectItem value="Pre-IPO">Pre-IPO</SelectItem>
                          <SelectItem value="Public">
                            Public (Listed)
                          </SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>项目描述</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="简要描述核心技术平台或竞争优势"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>研发管线 (Pipeline)</CardTitle>
                <CardDescription>
                  输入核心资产参数，系统将自动匹配流行病学数据
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  append({
                    name: "",
                    indication: "",
                    phase: "Pre-clinical",
                    success_rate: 10,
                    peak_sales: 0,
                  })
                }
                className="gap-1"
              >
                <Plus className="h-4 w-4" /> 添加管线
              </Button>
            </CardHeader>
            <CardContent className="space-y-6">
              {fields.map((field, index) => (
                <div
                  key={field.id}
                  className="relative grid gap-4 p-4 border rounded-lg bg-muted/20"
                >
                  <div className="absolute right-2 top-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 text-muted-foreground hover:text-destructive"
                      onClick={() => remove(index)}
                      disabled={fields.length === 1}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>

                  <div className="grid grid-cols-12 gap-4">
                    <FormField
                      control={form.control}
                      name={`pipelines.${index}.name`}
                      render={({ field }) => (
                        <FormItem className="col-span-4">
                          <FormLabel>管线代号/名称</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g. GEN-001" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name={`pipelines.${index}.indication`}
                      render={({ field }) => (
                        <FormItem className="col-span-4">
                          <FormLabel>适应症 (Indication)</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g. NSCLC" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name={`pipelines.${index}.phase`}
                      render={({ field }) => (
                        <FormItem className="col-span-4">
                          <FormLabel>临床阶段</FormLabel>
                          <Select
                            onValueChange={field.onChange}
                            defaultValue={field.value}
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="Pre-clinical">
                                Pre-clinical
                              </SelectItem>
                              <SelectItem value="Phase I">Phase I</SelectItem>
                              <SelectItem value="Phase II">Phase II</SelectItem>
                              <SelectItem value="Phase III">
                                Phase III
                              </SelectItem>
                              <SelectItem value="NDA">
                                NDA / Approved
                              </SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name={`pipelines.${index}.success_rate`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>预计成功率 (LOA, %)</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              {...field}
                              onChange={(e) =>
                                field.onChange(parseFloat(e.target.value) || 0)
                              }
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name={`pipelines.${index}.peak_sales`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>峰值销售预测 ($M)</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              placeholder="系统自动估算，可手动覆盖"
                              {...field}
                              onChange={(e) =>
                                field.onChange(
                                  e.target.value === ""
                                    ? 0
                                    : parseFloat(e.target.value),
                                )
                              }
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </form>
    </Form>
  );
}
