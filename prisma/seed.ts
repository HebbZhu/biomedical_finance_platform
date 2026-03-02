import { PrismaClient } from "@prisma/client";
import { createHash } from "node:crypto";

const prisma = new PrismaClient();

type SeedCompany = {
  id: string;
  name: string;
  industry: string | null;
  region: string | null;
};

const buildDefaultScores = (company: SeedCompany, index: number) => {
  const innovation = Math.max(60, 88 - index * 5);
  const market = Math.max(58, 84 - index * 4);
  const capital = Math.max(55, 82 - index * 3);
  const operation = Math.max(62, 86 - index * 4);
  const total =
    innovation * 0.3 + market * 0.25 + capital * 0.25 + operation * 0.2;

  return {
    totalScore: Number(total.toFixed(2)),
    dimensionScores: [
      {
        name: "创新能力",
        score: innovation,
        weight: 0.3,
        description: `${company.industry ?? "生物医药"}技术储备与研发活跃度`,
      },
      {
        name: "市场潜力",
        score: market,
        weight: 0.25,
        description: `${company.region ?? "重点区域"}市场空间与可达性`,
      },
      {
        name: "资本活跃度",
        score: capital,
        weight: 0.25,
        description: "融资、合作与交易活跃程度",
      },
      {
        name: "经营稳健度",
        score: operation,
        weight: 0.2,
        description: "运营稳定性与合规表现",
      },
    ],
  };
};

async function seedSubsystemDemoData(tenantId: string, companies: SeedCompany[]) {
  if (companies.length === 0) return;

  const scoreRule = await prisma.companyScoringRule.upsert({
    where: {
      tenantId_name_version: {
        tenantId,
        name: "P0-默认企业竞争力评分规则",
        version: 1,
      },
    },
    update: {
      isActive: true,
      description: "用于演示产业态势评分看板的默认规则",
      config: {
        dimensions: [
          { key: "innovation", weight: 0.3 },
          { key: "market", weight: 0.25 },
          { key: "capital", weight: 0.25 },
          { key: "operation", weight: 0.2 },
        ],
      },
    },
    create: {
      tenantId,
      name: "P0-默认企业竞争力评分规则",
      version: 1,
      isActive: true,
      description: "用于演示产业态势评分看板的默认规则",
      config: {
        dimensions: [
          { key: "innovation", weight: 0.3 },
          { key: "market", weight: 0.25 },
          { key: "capital", weight: 0.25 },
          { key: "operation", weight: 0.2 },
        ],
      },
    },
  });

  for (const [index, company] of companies.entries()) {
    const score = buildDefaultScores(company, index);
    await prisma.companyScore.upsert({
      where: { id: `demo-company-score-${company.id}` },
      update: {
        ruleId: scoreRule.id,
        totalScore: score.totalScore,
        dimensionScores: score.dimensionScores,
        rank: index + 1,
        percentile: Number(
          (((companies.length - index) / companies.length) * 100).toFixed(2),
        ),
        generatedAt: new Date(),
      },
      create: {
        id: `demo-company-score-${company.id}`,
        tenantId,
        companyId: company.id,
        ruleId: scoreRule.id,
        totalScore: score.totalScore,
        dimensionScores: score.dimensionScores,
        rank: index + 1,
        percentile: Number(
          (((companies.length - index) / companies.length) * 100).toFixed(2),
        ),
      },
    });
  }

  const hotspotSeeds = [
    {
      id: "demo-hotspot-pd1",
      title: "PD-1 联合疗法在肺癌适应症持续升温",
      type: "技术热点",
      score: 88,
      trend: "上升",
      eventDate: new Date("2026-02-18T08:00:00.000Z"),
      summary: "多家企业披露联合疗法二/三期进展，市场关注度显著提升",
    },
    {
      id: "demo-hotspot-adc",
      title: "ADC 赛道并购与授权交易活跃",
      type: "市场热点",
      score: 81,
      trend: "上升",
      eventDate: new Date("2026-02-16T08:00:00.000Z"),
      summary: "跨境 BD 与许可交易增多，头部管线溢价明显",
    },
    {
      id: "demo-hotspot-cell",
      title: "细胞治疗产能扩建进入兑现期",
      type: "产业热点",
      score: 74,
      trend: "平稳",
      eventDate: new Date("2026-02-12T08:00:00.000Z"),
      summary: "产业化与商业化协同推进，供给能力改善",
    },
    {
      id: "demo-hotspot-policy",
      title: "创新药支付与准入政策持续优化",
      type: "政策热点",
      score: 77,
      trend: "上升",
      eventDate: new Date("2026-02-10T08:00:00.000Z"),
      summary: "多地探索支付机制创新，利好高价值创新药落地",
    },
  ] as const;

  for (const hotspot of hotspotSeeds) {
    await prisma.industryHotspot.upsert({
      where: { id: hotspot.id },
      update: {
        tenantId,
        title: hotspot.title,
        type: hotspot.type,
        score: hotspot.score,
        trend: hotspot.trend,
        eventDate: hotspot.eventDate,
        summary: hotspot.summary,
        details: {
          source: "seed",
          confidence: 0.78,
        },
      },
      create: {
        id: hotspot.id,
        tenantId,
        title: hotspot.title,
        type: hotspot.type,
        score: hotspot.score,
        trend: hotspot.trend,
        eventDate: hotspot.eventDate,
        summary: hotspot.summary,
        details: {
          source: "seed",
          confidence: 0.78,
        },
      },
    });
  }

  const trackSeeds = [
    {
      id: "demo-track-pd1",
      name: "PD-1 / PD-L1 免疫治疗",
      popularity: 87,
      stage: "成长期",
      description: "适应症拓展与联合疗法并行推进",
    },
    {
      id: "demo-track-adc",
      name: "抗体偶联药物（ADC）",
      popularity: 84,
      stage: "成长期",
      description: "临床数据改善推动交易活跃",
    },
    {
      id: "demo-track-cell",
      name: "细胞治疗",
      popularity: 72,
      stage: "萌芽期",
      description: "制造体系与商业化路径仍在爬坡",
    },
    {
      id: "demo-track-rna",
      name: "核酸药物",
      popularity: 69,
      stage: "萌芽期",
      description: "递送技术持续突破，应用场景扩展",
    },
  ] as const;

  for (const track of trackSeeds) {
    await prisma.techTrack.upsert({
      where: { tenantId_name: { tenantId, name: track.name } },
      update: {
        popularity: track.popularity,
        stage: track.stage,
        description: track.description,
        metadata: { source: "seed" },
      },
      create: {
        id: track.id,
        tenantId,
        name: track.name,
        popularity: track.popularity,
        stage: track.stage,
        description: track.description,
        metadata: { source: "seed" },
      },
    });
  }

  const primaryCompanies = companies.slice(0, 3);
  for (const [index, company] of primaryCompanies.entries()) {
    await prisma.capitalFlowEvent.upsert({
      where: { id: `demo-capital-${company.id}` },
      update: {
        tenantId,
        eventName: `${company.name} 战略融资轮`,
        investor: index === 0 ? "某产业基金" : "某创新资本",
        companyId: company.id,
        amount: 120 + index * 55,
        currency: "USD",
        round: ["B+", "C", "Pre-IPO"][index] ?? "C",
        eventDate: new Date(`2026-01-${12 + index}T09:00:00.000Z`),
        metadata: { source: "seed" },
      },
      create: {
        id: `demo-capital-${company.id}`,
        tenantId,
        eventName: `${company.name} 战略融资轮`,
        investor: index === 0 ? "某产业基金" : "某创新资本",
        companyId: company.id,
        amount: 120 + index * 55,
        currency: "USD",
        round: ["B+", "C", "Pre-IPO"][index] ?? "C",
        eventDate: new Date(`2026-01-${12 + index}T09:00:00.000Z`),
        metadata: { source: "seed" },
      },
    });
  }

  const graphCompanyNodes = await Promise.all(
    companies.slice(0, 4).map((company) =>
      prisma.graphNode.upsert({
        where: {
          tenantId_type_name: {
            tenantId,
            type: "Company",
            name: company.name,
          },
        },
        update: {
          properties: {
            companyId: company.id,
            industry: company.industry,
            region: company.region,
          },
        },
        create: {
          id: `demo-node-company-${company.id}`,
          tenantId,
          type: "Company",
          name: company.name,
          properties: {
            companyId: company.id,
            industry: company.industry,
            region: company.region,
          },
        },
      }),
    ),
  );

  const demoDrugNode = await prisma.graphNode.upsert({
    where: {
      tenantId_type_name: {
        tenantId,
        type: "Drug",
        name: "PD-1 抑制剂组合",
      },
    },
    update: {
      properties: { track: "免疫治疗", source: "seed" },
    },
    create: {
      id: "demo-node-drug-pd1-combo",
      tenantId,
      type: "Drug",
      name: "PD-1 抑制剂组合",
      properties: { track: "免疫治疗", source: "seed" },
    },
  });

  for (const companyNode of graphCompanyNodes.slice(0, 3)) {
    await prisma.graphEdge.upsert({
      where: {
        tenantId_sourceId_targetId_type: {
          tenantId,
          sourceId: companyNode.id,
          targetId: demoDrugNode.id,
          type: "Develops",
        },
      },
      update: {
        properties: { source: "seed", confidence: 0.8 },
      },
      create: {
        id: `demo-edge-develops-${companyNode.id}`,
        tenantId,
        sourceId: companyNode.id,
        targetId: demoDrugNode.id,
        type: "Develops",
        properties: { source: "seed", confidence: 0.8 },
      },
    });
  }

  for (const [index, company] of companies.slice(0, 3).entries()) {
    const monitored = await prisma.monitoredCompany.upsert({
      where: { companyId: company.id },
      update: {
        tenantId,
        status: "active",
        config: { source: "seed", refreshWindowDays: 7 },
      },
      create: {
        id: `demo-monitor-${company.id}`,
        tenantId,
        companyId: company.id,
        status: "active",
        config: { source: "seed", refreshWindowDays: 7 },
      },
    });

    const rule = await prisma.alertRule.upsert({
      where: { id: `demo-alert-rule-${index + 1}` },
      update: {
        tenantId,
        name:
          index === 0
            ? "融资活跃度异常预警"
            : index === 1
              ? "临床推进延迟预警"
              : "舆情负面波动预警",
        severity: index === 2 ? "high" : "medium",
        isActive: true,
        conditions: {
          metric:
            index === 0
              ? "capital_flow_drop"
              : index === 1
                ? "clinical_progress_delay"
                : "negative_sentiment_ratio",
          operator: index === 1 ? ">" : "<",
          threshold: index === 2 ? 0.35 : 0.2,
        },
      },
      create: {
        id: `demo-alert-rule-${index + 1}`,
        tenantId,
        name:
          index === 0
            ? "融资活跃度异常预警"
            : index === 1
              ? "临床推进延迟预警"
              : "舆情负面波动预警",
        severity: index === 2 ? "high" : "medium",
        isActive: true,
        conditions: {
          metric:
            index === 0
              ? "capital_flow_drop"
              : index === 1
                ? "clinical_progress_delay"
                : "negative_sentiment_ratio",
          operator: index === 1 ? ">" : "<",
          threshold: index === 2 ? 0.35 : 0.2,
        },
      },
    });

    const eventId = `demo-risk-${company.id}`;
    await prisma.riskEvent.upsert({
      where: { id: eventId },
      update: {
        tenantId,
        monitoredCompanyId: monitored.id,
        companyId: company.id,
        type: index === 0 ? "capital_warning" : "operation_warning",
        title:
          index === 0
            ? `${company.name} 融资节奏波动`
            : `${company.name} 经营指标波动`,
        severity: index === 2 ? "high" : "medium",
        description: "系统根据最近 30 天采集数据自动生成的监测事件",
        occurredAt: new Date(`2026-02-${20 + index}T10:00:00.000Z`),
        metadata: { source: "seed", generatedBy: "seed-script" },
      },
      create: {
        id: eventId,
        tenantId,
        monitoredCompanyId: monitored.id,
        companyId: company.id,
        type: index === 0 ? "capital_warning" : "operation_warning",
        title:
          index === 0
            ? `${company.name} 融资节奏波动`
            : `${company.name} 经营指标波动`,
        severity: index === 2 ? "high" : "medium",
        description: "系统根据最近 30 天采集数据自动生成的监测事件",
        occurredAt: new Date(`2026-02-${20 + index}T10:00:00.000Z`),
        metadata: { source: "seed", generatedBy: "seed-script" },
      },
    });

    await prisma.alert.upsert({
      where: { id: `demo-alert-${company.id}` },
      update: {
        tenantId,
        monitoredCompanyId: monitored.id,
        ruleId: rule.id,
        status: "open",
        triggeredAt: new Date(`2026-02-${20 + index}T10:10:00.000Z`),
        payload: { source: "seed", riskEventId: eventId },
      },
      create: {
        id: `demo-alert-${company.id}`,
        tenantId,
        monitoredCompanyId: monitored.id,
        ruleId: rule.id,
        status: "open",
        triggeredAt: new Date(`2026-02-${20 + index}T10:10:00.000Z`),
        payload: { source: "seed", riskEventId: eventId },
      },
    });
  }

  const investmentProfile = await prisma.investmentProfile.upsert({
    where: { tenantId_name: { tenantId, name: "创新药招商画像（演示）" } },
    update: {
      criteria: {
        industries: ["Biotechnology", "Pharmaceuticals"],
        regions: ["CN", "US"],
        keywords: ["肿瘤", "免疫", "抗体", "创新药"],
      },
      weights: {
        industryMatch: 0.4,
        regionMatch: 0.25,
        innovation: 0.2,
        capitalActivity: 0.15,
      },
      createdBy: "seed",
    },
    create: {
      id: "demo-investment-profile",
      tenantId,
      name: "创新药招商画像（演示）",
      criteria: {
        industries: ["Biotechnology", "Pharmaceuticals"],
        regions: ["CN", "US"],
        keywords: ["肿瘤", "免疫", "抗体", "创新药"],
      },
      weights: {
        industryMatch: 0.4,
        regionMatch: 0.25,
        innovation: 0.2,
        capitalActivity: 0.15,
      },
      createdBy: "seed",
    },
  });

  for (const company of companies.slice(0, 3)) {
    await prisma.investmentProject.upsert({
      where: { id: `demo-investment-project-${company.id}` },
      update: {
        tenantId,
        name: `${company.name} 招商跟进`,
        companyId: company.id,
        profileId: investmentProfile.id,
        status: "contacting",
        managerId: "system-seed",
        notes: {
          source: "seed",
          logs: [
            {
              message: "已完成首轮画像匹配并进入线索池",
              createdAt: new Date().toISOString(),
            },
          ],
        },
      },
      create: {
        id: `demo-investment-project-${company.id}`,
        tenantId,
        name: `${company.name} 招商跟进`,
        companyId: company.id,
        profileId: investmentProfile.id,
        status: "contacting",
        managerId: "system-seed",
        notes: {
          source: "seed",
          logs: [
            {
              message: "已完成首轮画像匹配并进入线索池",
              createdAt: new Date().toISOString(),
            },
          ],
        },
      },
    });
  }
}

async function main() {
  const now = new Date("2026-02-03T00:00:00.000Z");
  const version = "v2026.02";
  const tenantName = process.env.DEFAULT_TENANT_NAME ?? "Default Tenant";

  const tenant =
    (await prisma.tenant.findUnique({ where: { name: tenantName } })) ??
    (await prisma.tenant.create({
      data: { name: tenantName },
    }));

  const adminApiKey = process.env.ADMIN_API_KEY;
  if (adminApiKey) {
    const keyHash = createHash("sha256").update(adminApiKey).digest("hex");
    const existingKey = await prisma.apiKey.findUnique({ where: { keyHash } });
    if (!existingKey) {
      await prisma.apiKey.create({
        data: {
          tenantId: tenant.id,
          name: "bootstrap-admin",
          keyHash,
          role: "admin",
        },
      });
    }
  }

  const baseline = [
    { paramKey: "pos_p1", valueNumber: 0.6, unit: "prob" },
    { paramKey: "pos_p2", valueNumber: 0.4, unit: "prob" },
    { paramKey: "pos_p3", valueNumber: 0.6, unit: "prob" },
    { paramKey: "pos_nda", valueNumber: 0.9, unit: "prob" },

    { paramKey: "duration_p1", valueNumber: 18, unit: "month" },
    { paramKey: "duration_p2", valueNumber: 24, unit: "month" },
    { paramKey: "duration_p3", valueNumber: 30, unit: "month" },
    { paramKey: "duration_nda", valueNumber: 12, unit: "month" },

    { paramKey: "cost_p1", valueNumber: 5, unit: "USD_m" },
    { paramKey: "cost_p2", valueNumber: 15, unit: "USD_m" },
    { paramKey: "cost_p3", valueNumber: 45, unit: "USD_m" },
    { paramKey: "cost_nda", valueNumber: 6, unit: "USD_m" },

    { paramKey: "discount_rate", valueNumber: 0.12, unit: "rate" },
    { paramKey: "tax_rate", valueNumber: 0.21, unit: "rate" },
    { paramKey: "opex_rate", valueNumber: 0.2, unit: "rate" },
  ] as const;

  const nsclcUs = [
    { paramKey: "target_patients", valueNumber: 50000, unit: "count" },
    {
      paramKey: "price_per_patient",
      valueNumber: 150000,
      unit: "USD_per_year",
    },
    { paramKey: "peak_market_share", valueNumber: 15, unit: "percent" },
  ] as const;

  const nsclcCn = [
    { paramKey: "target_patients", valueNumber: 80000, unit: "count" },
    { paramKey: "price_per_patient", valueNumber: 50000, unit: "USD_per_year" },
    { paramKey: "peak_market_share", valueNumber: 12, unit: "percent" },
  ] as const;

  await prisma.referenceParam.createMany({
    data: baseline.map((p) => ({
      tenantId: tenant.id,
      scopeLevel: "baseline",
      region: "GLOBAL",
      paramKey: p.paramKey,
      valueNumber: p.valueNumber,
      unit: p.unit,
      version,
      effectiveDate: now,
      sourceType: "manual",
      sourceRef: "Baseline pack v2026.02",
      confidence: 0.55,
      notes:
        "Initial baseline package (internal). Replace by uploading PDF evidence and creating domain/project overrides.",
      status: "approved",
      approvedBy: "system",
      approvedAt: now,
      locked: true,
    })),
    skipDuplicates: true,
  });

  await prisma.referenceParam.createMany({
    data: nsclcUs.map((p) => ({
      tenantId: tenant.id,
      scopeLevel: "domain",
      region: "US",
      therapeuticArea: "oncology",
      indicationKey: "oncology-nsclc",
      paramKey: p.paramKey,
      valueNumber: p.valueNumber,
      unit: p.unit,
      version,
      effectiveDate: now,
      sourceType: "manual",
      sourceRef: "Domain sample v2026.02",
      confidence: 0.35,
      notes:
        "Domain demo sample. Replace with evidence-backed values for production.",
      status: "approved",
      approvedBy: "system",
      approvedAt: now,
      locked: true,
    })),
    skipDuplicates: true,
  });

  await prisma.referenceParam.createMany({
    data: nsclcCn.map((p) => ({
      tenantId: tenant.id,
      scopeLevel: "domain",
      region: "CN",
      therapeuticArea: "oncology",
      indicationKey: "oncology-nsclc",
      paramKey: p.paramKey,
      valueNumber: p.valueNumber,
      unit: p.unit,
      version,
      effectiveDate: now,
      sourceType: "manual",
      sourceRef: "Domain sample v2026.02",
      confidence: 0.35,
      notes:
        "Domain demo sample. Replace with evidence-backed values for production.",
      status: "approved",
      approvedBy: "system",
      approvedAt: now,
      locked: true,
    })),
    skipDuplicates: true,
  });

  const [category1, category2] = await Promise.all([
    prisma.category.upsert({
      where: { id: "cat-research" },
      update: {},
      create: {
        id: "cat-research",
        tenantId: tenant.id,
        name: "研究文献",
        description: "生物医药相关的研究文献和论文",
      },
    }),
    prisma.category.upsert({
      where: { id: "cat-news" },
      update: {},
      create: {
        id: "cat-news",
        tenantId: tenant.id,
        name: "行业新闻",
        description: "生物医药行业动态和新闻",
      },
    }),
  ]);

  const [tag1, tag2, tag3] = await Promise.all([
    prisma.tag.upsert({
      where: { id: "tag-oncology" },
      update: {},
      create: {
        id: "tag-oncology",
        tenantId: tenant.id,
        name: "肿瘤学",
        description: "肿瘤治疗研究",
      },
    }),
    prisma.tag.upsert({
      where: { id: "tag-clinical" },
      update: {},
      create: {
        id: "tag-clinical",
        tenantId: tenant.id,
        name: "临床试验",
        description: "临床研究相关",
      },
    }),
    prisma.tag.upsert({
      where: { id: "tag-market" },
      update: {},
      create: {
        id: "tag-market",
        tenantId: tenant.id,
        name: "市场分析",
        description: "市场动态分析",
      },
    }),
  ]);

  await prisma.article.upsert({
    where: { id: "art-nsclc-2025" },
    update: {},
    create: {
      id: "art-nsclc-2025",
      tenantId: tenant.id,
      title: "NSCLC免疫治疗最新研究进展",
      content: "本文综述了2025年非小细胞肺癌免疫治疗领域的最新研究成果...",
      summary: "NSCLC免疫治疗最新进展综述",
      url: "https://example.com/articles/nsclc-2025",
      categoryId: category1.id,
      sourceType: "manual",
      status: "published",
      articleTags: {
        create: [
          { tagId: tag1.id, tenantId: tenant.id },
          { tagId: tag2.id, tenantId: tenant.id },
        ],
      },
    },
  });

  await prisma.article.upsert({
    where: { id: "art-biotech-market-2026" },
    update: {},
    create: {
      id: "art-biotech-market-2026",
      tenantId: tenant.id,
      title: "2026年生物医药市场展望",
      content: "分析了全球生物医药市场在2026年的发展趋势和投资机会...",
      summary: "2026年生物医药市场分析报告",
      url: "https://example.com/articles/biotech-2026",
      categoryId: category2.id,
      sourceType: "manual",
      status: "published",
      articleTags: {
        create: [{ tagId: tag3.id, tenantId: tenant.id }],
      },
    },
  });

  await prisma.company.upsert({
    where: { id: "comp-hengrui" },
    update: {},
    create: {
      id: "comp-hengrui",
      tenantId: tenant.id,
      name: "恒瑞医药",
      normalizedName: "恒瑞医药",
      stockCode: "600276",
      stockExchange: "SH",
      businessScope: "药品研发、生产和销售",
      registeredCapital: "442192.38万元",
      establishmentDate: new Date("2000-01-01"),
      legalRepresentative: "孙飘扬",
      region: "CN",
      industry: "Pharmaceuticals",
      companyStatus: "active",
    },
  });

  await prisma.company.upsert({
    where: { id: "comp-innovent" },
    update: {},
    create: {
      id: "comp-innovent",
      tenantId: tenant.id,
      name: "信达生物",
      normalizedName: "信达生物",
      stockCode: "01801",
      stockExchange: "HK",
      businessScope: "单克隆抗体药物研发",
      registeredCapital: "100000万元",
      establishmentDate: new Date("2011-01-01"),
      legalRepresentative: "俞德超",
      region: "CN",
      industry: "Biotechnology",
      companyStatus: "active",
    },
  });

  await prisma.company.upsert({
    where: { id: "comp-百济" },
    update: {},
    create: {
      id: "comp-百济",
      tenantId: tenant.id,
      name: "百济神州",
      normalizedName: "百济神州",
      stockCode: "06160",
      stockExchange: "HK",
      businessScope: "肿瘤药物研发",
      registeredCapital: "80000万元",
      establishmentDate: new Date("2010-01-01"),
      legalRepresentative: "吴晓滨",
      region: "CN",
      industry: "Biotechnology",
      companyStatus: "active",
    },
  });

  await prisma.agent.upsert({
    where: { id: "agent-research" },
    update: {},
    create: {
      id: "agent-research",
      tenantId: tenant.id,
      name: "研究助理",
      type: "research",
      description: "负责文献检索和研究分析",
      config: { model: "gpt-4.1-mini" },
      status: "active",
      version: "1.0.0",
    },
  });

  await prisma.agent.upsert({
    where: { id: "agent-analysis" },
    update: {},
    create: {
      id: "agent-analysis",
      tenantId: tenant.id,
      name: "估值分析师",
      type: "analysis",
      description: "负责公司估值和财务分析",
      config: { model: "gpt-4.1-mini" },
      status: "active",
      version: "1.0.0",
    },
  });

  const knowledgeSession = await prisma.knowledgeChatSession.upsert({
    where: { id: "ks-demo" },
    update: {},
    create: {
      id: "ks-demo",
      tenantId: tenant.id,
      title: "生物医药行业研究",
      createdBy: "system",
    },
  });

  await prisma.knowledgeItem.upsert({
    where: { id: "ki-pd1-overview" },
    update: {},
    create: {
      id: "ki-pd1-overview",
      tenantId: tenant.id,
      title: "PD-1抑制剂市场概述",
      content: "PD-1抑制剂是一类重要的肿瘤免疫治疗药物...",
      summary: "PD-1抑制剂市场分析",
      status: "published",
      sourceType: "manual",
      contributorName: "系统",
      tags: ["肿瘤学", "免疫治疗"],
    },
  });

  const hengrui = await prisma.company.findUnique({
    where: { id: "comp-hengrui" },
  });
  const innovent = await prisma.company.findUnique({
    where: { id: "comp-innovent" },
  });
  const beigene = await prisma.company.findUnique({
    where: { id: "comp-百济" },
  });

  if (hengrui) {
    await prisma.drug.upsert({
      where: { id: "drug-shr1210" },
      update: {},
      create: {
        id: "drug-shr1210",
        tenantId: tenant.id,
        standardName: "SHR-1210 (卡瑞利珠单抗)",
        aliases: ["艾立妥", "Camrelizumab", "SHR-1210"],
        drugType: "monoclonal_antibody",
        companyId: hengrui.id,
        targets: ["PD-1"],
        indications: ["霍奇金淋巴瘤", "非小细胞肺癌", "肝细胞癌"],
        description: "恒瑞医药自主研发的PD-1抑制剂",
      },
    });

    await prisma.drug.upsert({
      where: { id: "drug-shr1701" },
      update: {},
      create: {
        id: "drug-shr1701",
        tenantId: tenant.id,
        standardName: "SHR-1701",
        aliases: ["PD-L1/TGF-β双抗"],
        drugType: "bispecific_antibody",
        companyId: hengrui.id,
        targets: ["PD-L1", "TGF-β"],
        indications: ["非小细胞肺癌"],
        description: "恒瑞医药自主研发的PD-L1/TGF-β双功能融合蛋白",
      },
    });
  }

  if (innovent) {
    await prisma.drug.upsert({
      where: { id: "drug-ibi308" },
      update: {},
      create: {
        id: "drug-ibi308",
        tenantId: tenant.id,
        standardName: "IBI308 (信迪利单抗)",
        aliases: ["达伯舒", "Sintilimab", "IBI-308"],
        drugType: "monoclonal_antibody",
        companyId: innovent.id,
        targets: ["PD-1"],
        indications: ["霍奇金淋巴瘤", "非小细胞肺癌", "肝细胞癌"],
        description: "信达生物自主研发的PD-1抑制剂",
      },
    });
  }

  if (beigene) {
    await prisma.drug.upsert({
      where: { id: "drug-tislelizumab" },
      update: {},
      create: {
        id: "drug-tislelizumab",
        tenantId: tenant.id,
        standardName: "替雷利珠单抗",
        aliases: ["百泽安", "Tislelizumab", "BGB-A317"],
        drugType: "monoclonal_antibody",
        companyId: beigene.id,
        targets: ["PD-1"],
        indications: ["霍奇金淋巴瘤", "尿路上皮癌", "非小细胞肺癌"],
        description: "百济神州自主研发的PD-1抑制剂",
      },
    });
  }

  const shr1210 = await prisma.drug.findUnique({
    where: { id: "drug-shr1210" },
  });
  const shr1701 = await prisma.drug.findUnique({
    where: { id: "drug-shr1701" },
  });

  if (hengrui && shr1210) {
    await prisma.clinicalTrial.upsert({
      where: { id: "trial-shr1210-cn-ii" },
      update: {},
      create: {
        id: "trial-shr1210-cn-ii",
        tenantId: tenant.id,
        drugId: shr1210.id,
        sponsorId: hengrui.id,
        phase: "PHASE_II",
        region: "China",
        countries: ["China"],
        trialNumbers: { CTR: "CTR20160176" },
        indication: "霍奇金淋巴瘤",
        status: "COMPLETED",
        startDate: new Date("2016-06-01"),
        completionDate: new Date("2018-06-01"),
        enrolledPatients: 75,
        targetPatients: 80,
        primaryEndpoint: "ORR (客观缓解率)",
        sourceType: "manual",
      },
    });

    await prisma.clinicalTrial.upsert({
      where: { id: "trial-shr1210-cn-iii" },
      update: {},
      create: {
        id: "trial-shr1210-cn-iii",
        tenantId: tenant.id,
        drugId: shr1210.id,
        sponsorId: hengrui.id,
        phase: "PHASE_III",
        region: "China",
        countries: ["China"],
        trialNumbers: { CTR: "CTR20191087" },
        indication: "非小细胞肺癌",
        status: "COMPLETED",
        startDate: new Date("2019-03-01"),
        completionDate: new Date("2021-03-01"),
        enrolledPatients: 480,
        targetPatients: 500,
        primaryEndpoint: "PFS (无进展生存期)",
        sourceType: "manual",
      },
    });
  }

  if (hengrui && shr1701) {
    await prisma.clinicalTrial.upsert({
      where: { id: "trial-shr1701-cn-ii" },
      update: {},
      create: {
        id: "trial-shr1701-cn-ii",
        tenantId: tenant.id,
        drugId: shr1701.id,
        sponsorId: hengrui.id,
        phase: "PHASE_II",
        region: "China",
        countries: ["China"],
        trialNumbers: { CTR: "CTR20222458" },
        indication: "非小细胞肺癌",
        status: "ACTIVE",
        startDate: new Date("2022-08-01"),
        enrolledPatients: 120,
        targetPatients: 150,
        primaryEndpoint: "ORR (客观缓解率)",
        sourceType: "manual",
      },
    });
  }

  if (hengrui && beigene && shr1210) {
    await prisma.transaction.upsert({
      where: { id: "trans-license-demo" },
      update: {},
      create: {
        id: "trans-license-demo",
        tenantId: tenant.id,
        transactionType: "LICENSE_OUT",
        sellerId: hengrui.id,
        buyerId: beigene.id,
        drugId: shr1210.id,
        amount: 150,
        currency: "USD",
        description: "SHR-1210海外权益许可",
        terms: { upfront: 20, milestones: 130 },
        announcedDate: new Date("2020-06-15"),
        closedDate: new Date("2020-07-15"),
        sourceType: "manual",
      },
    });
  }

  const demoCompanies = await prisma.company.findMany({
    where: { tenantId: tenant.id },
    select: {
      id: true,
      name: true,
      industry: true,
      region: true,
    },
    orderBy: { createdAt: "asc" },
    take: 8,
  });

  await seedSubsystemDemoData(tenant.id, demoCompanies);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
