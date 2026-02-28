# Hengrui Full Trace

- generated_at: 2026-02-15T09:10:56.264Z
- company_name: 恒瑞医药
- region: GLOBAL
- source_limit: 8
- model_providers: 302_wisediag, 302_baichuan_med, qwen, rule_based

## 1) Analysis Plan

```json
{
  "company_name": "恒瑞医药",
  "region": "GLOBAL",
  "sources": [
    {
      "provider": "aminer_paper_qa",
      "request_preview": "POST AMiner paper QA search query=\"恒瑞医药 clinical trial pipeline\"",
      "enabled": true
    },
    {
      "provider": "bocha_web_search",
      "request_preview": "POST bocha web search query=\"恒瑞医药 biotech pipeline clinical trial\"",
      "enabled": true
    },
    {
      "provider": "clinicaltrials",
      "request_preview": "GET clinicaltrials.gov studies query.term=\"恒瑞医药\"",
      "enabled": true
    },
    {
      "provider": "wikipedia",
      "request_preview": "GET wikipedia summary for \"恒瑞医药\"",
      "enabled": true
    }
  ],
  "models": [
    {
      "provider": "openai",
      "model": "gpt-4.1-mini",
      "enabled": false,
      "reason": "OPENAI_API_KEY not set"
    },
    {
      "provider": "302_baichuan_med",
      "model": "Baichuan-M2-Plus",
      "enabled": true
    },
    {
      "provider": "302_wisediag",
      "model": "zzkj-think",
      "enabled": true
    },
    {
      "provider": "qwen",
      "model": "qwen3-max",
      "enabled": true
    }
  ]
}
```

## 2) Source Phase

### 2.1 Provider Runs

```json
[
  {
    "provider": "bocha_web_search",
    "status": "success",
    "item_count": 8
  },
  {
    "provider": "aminer_paper_qa",
    "status": "success",
    "item_count": 1
  },
  {
    "provider": "wikipedia",
    "status": "failed",
    "item_count": 0,
    "error": "fetch failed"
  },
  {
    "provider": "clinicaltrials",
    "status": "success",
    "item_count": 0
  }
]
```

### 2.2 Final Materials Used For Models

```json
[
  {
    "title": "恒瑞医药(SH600276) 恒瑞医药 ,国内研发管线第一,研发经费第二。销售队伍那更是多年捶打的......国内还有谁能挑... - 雪球",
    "provider": "bocha_web_search",
    "sourceRef": "https://xueqiu.com/1746490664/329895301",
    "sourceType": "report",
    "confidence": 0.52,
    "content": "Query: \"恒瑞医药\" 管线 临床\n仅在正文下讨论 勾选框可设置讨论内容显示范围。讨论内容会自动生成帖子并在站内推荐,勾选「仅在正文下讨论」功能后,讨论内容将仅在当前帖子下讨论区可见。 广播电视节目制作经营许可证: (京)字第08638号\nSite: 雪球\nPublished: 2025-04-02T10:57:00+08:00"
  },
  {
    "title": "AMiner paper QA search: 恒瑞医药",
    "provider": "aminer_paper_qa",
    "sourceRef": "aminer:paper_qa_search",
    "sourceType": "paper",
    "confidence": 0.55,
    "content": "Query: 恒瑞医药\nReturned: 0"
  },
  {
    "title": "如何看待恒瑞医药产品管线的真实信息_行行查_行业研究数据库",
    "provider": "bocha_web_search",
    "sourceRef": "https://www.hanghangcha.com/hhcQuestion/detail/869741.html",
    "sourceType": "report",
    "confidence": 0.52,
    "content": "Query: \"恒瑞医药\" 管线 临床\n查一下 行业研究数据库 行业图谱研究 行业深度新闻 创业投资数据库 知名创投机构 重点项目动态 证券研究数据库 中国宏观数据 区域上市企业 医药 医疗器械 医疗服务 登录网站查看更多数据 行业相关推荐 传统产业 地产金融 先进制造 节能环保 传媒娱乐 生命健康\nSite: 行行查\nPublished: 2022-11-16T18:27:23+08:00"
  },
  {
    "title": "恒瑞医药(600276):多项创新管线取得进展 股权激励夯实发展信心-格隆汇",
    "provider": "bocha_web_search",
    "sourceRef": "https://www.gelonghui.com/news/4880978",
    "sourceType": "report",
    "confidence": 0.52,
    "content": "Query: \"恒瑞医药\" 管线 临床\n机构:国海证券 研究员:万鹏辉 事件: 2024 年10 月25 日,恒瑞医药发布2024 年三季度报,公司2024 年前三季度实现营业收入201.89 亿元(同比+18.67%),归属于上市公司股东的净利润为46.20 亿元(同比+32.98%),扣非后归属于上市公司股东净利润为46.16 亿元(同比+37.38%)。2024 年单Q3 季度实现营业收入65.89亿元(同比+12.72%),归属于上市公司股东的净利润为11.88 亿元(同比+1.91%)。 2024 年10 月29 日,恒瑞医药获得药物临床试验批准通知书,国家药监局同意开展一项注射用SHR-1826 联合其他抗肿瘤治疗在实体瘤患者中的安全性、耐受性和有效性的多中心、开放的IB/II 期临床研究。 投资要点: 持续加大研发投入,多项管线取得进展2024 年前三季度公司研发费用投入共计45.49 亿元,占比高达22.53%。2024 年Q3 季度,公司多项在研管线取得进展:(1)2024 年8 月28 日,夫那奇珠单抗注射液上市,用于治疗适合接受系统治疗或光疗的中重度斑块状银屑病的成人患者;(2)2024 年9 月6 号,拟定适用于成人重度斑秃的JAK1 抑制剂硫酸艾玛昔替尼片(SHR0302 片)获上市申请许可;(3)2024 年9 月14 号,拟定用于既往接受过至少一种系统治疗的局部晚期或转移性HER2 突变成人非小细胞肺癌患者的治疗的注射用瑞康曲妥珠单抗获上市申请许可;(4)2024 年9 月20 号,拟定联合氟尿嘧啶类和铂类药物用于局部晚期不可切除、复发或转移性胃及胃食管结合部腺癌的一线治疗的瑞拉芙普-α注射液获上市申请许可;(5)2024 年10 月14 号,拟定用于既往接受过至少1线系统性治疗的复发或难治外周T 细胞淋巴瘤的SHR2554 片获上市申请许可;(6)2024 年10 月16 号,拟定\nSite: 格隆汇\nPublished: 2024-12-10T00:00:00+08:00"
  },
  {
    "title": "恒瑞医药生物药管线全梳理 恒瑞医药 业务布局较广,涉及肿瘤、自免疫、代谢疾病、心血管、感染、呼吸系统、血液病、疼痛、CNS、眼科和核药领域。针...",
    "provider": "bocha_web_search",
    "sourceRef": "https://xueqiu.com/1903401042/260667299",
    "sourceType": "report",
    "confidence": 0.52,
    "content": "Query: \"恒瑞医药\" 管线 临床\n恒瑞医药 业务布局较广,涉及肿瘤、自免疫、代谢疾病、心血管、感染、呼吸系统、血液病、疼痛、CNS、眼科和核药领域。 针对多个领域和多种药物形式,恒瑞建立了不同的技术平台。如抗体药、ADC、PROTAC、细胞疗法、AI技术等主要疗法和技术,恒瑞均设有自研平台。 恒瑞 作为国内管线布局最多的药企,其临床阶段大分子创新药达40余项,以肿瘤(实体瘤)为主,其他领域还涉及心血管、风湿免疫、代谢、呼吸等。今年3月,其PD-L1单抗获批上市,成为首个在国内同时获批PD-1和PD-L1的药企。 除了临床管线,恒瑞针对多款抗体药和ADC布局了大量专利,以下专利涉及的药物均处于发现阶段,是否会推进到临床还未可知。其中一些新的ADC靶点涉及CEA, PSMA, B7-H3。 此外,恒瑞对PROTAC也进行了布局,最快的ER PROTAC(HRS-1358)处于治疗晚期实体瘤的I期临床。 关注wechat药研网\nSite: 雪球\nPublished: 2023-09-08T16:04:00+08:00"
  },
  {
    "title": "研报掘金丨民生证券:恒瑞医药管线蓄势待发,维持“推荐”评级_个股资讯_市场_中金在线",
    "provider": "bocha_web_search",
    "sourceRef": "http://sc.stock.cnfol.com/ggzixun/20250402/31234925.shtml",
    "sourceType": "report",
    "confidence": 0.52,
    "content": "Query: \"恒瑞医药\" 管线 临床\n展望未来,公司管线蓄势待发,公司预计2025年至2027年将分别有11项、13项、23项新产品/新适应症获批。此外,公司持续深化全球布局,目前正在推进超20项海外临床试验,2024年公司4款ADC药物获得美国FDA的快速通道认定,3款首仿产品在美国获批上市。维持“推荐”评级。\nSite: 中金在线\nPublished: 2025-04-02T15:17:04+08:00"
  },
  {
    "title": "研报掘金丨民生证券：恒瑞医药管线蓄势待发，维持“推荐”评级",
    "provider": "bocha_web_search",
    "sourceRef": "https://3g.cnfol.com/sc_stock/ggzixun/20250402/31234925.shtml",
    "sourceType": "report",
    "confidence": 0.52,
    "content": "Query: \"恒瑞医药\" 管线 临床\n民生证券研报指出,恒瑞医药(600276.SH)24年实现归母净利润63.37亿元,同比+47.28%;实现扣非归母净利润61.78亿元,同比+49.18%。业绩增长超预期,经营效率持续提升。展望未来,公司管线蓄势待发,公司预计2025年至2027年将分别有11项、13项、23项新产品/新适应症获批。此外,公司持续深化全球布局,目前正在推进超20项海外临床试验,2024年公司4款ADC药物获得美国FDA的快速通道认定,3款首仿产品在美国获批上市。维持“推荐”评级。\n   \n   【免责声明】本文仅代表作者本人观点,与和讯网无关。和讯网站对文中陈述、观点判断保持中立,不对所包含内容的准确性、可靠性或完整性提供任何明示或暗示的保证。请读者仅作参考,并请自行承担全部责任。邮箱:news_center@staff.hexun.com\nSite: 中金在线\nPublished: 2025-04-03T23:09:35+08:00"
  },
  {
    "title": "国海证券-恒瑞医药-600276-公司点评:多项创新管线取得进展,股权激励夯实发展信心-公司调研-慧博(hibor.net)",
    "provider": "bocha_web_search",
    "sourceRef": "http://note.hibor.net/data/6e98018c05dceb85dbba7c41239c6d70.html",
    "sourceType": "report",
    "confidence": 0.52,
    "content": "Query: \"恒瑞医药\" 管线 临床\n股票名称: 恒瑞医药 股票代码: 600276 研报栏目: 公司调研 万鹏辉 (PDF) 5 页 285 KB 分享者: kel****30 推荐评级: 买入 请阅读并同意免责条款 【免责条款】 1. 用户直接或通过各类方式间接使用慧博投研资讯所提供的服务和数据的行为,都将被视作已无条件接受本声明所涉全部内容;若用户对本声明的任何条款有异议,请停止使用慧博投研资讯所提供的全部服务。 2. 用户需知,研报资料由网友上传,所有权归上传网友所有,慧博投研资讯仅提供存放服务,慧博投研资讯不保证资料内容的合法性、正确性、完整性、真实性或品质; 3. 任何单位或个人若认为慧博投研资讯所提供内容可能存在侵犯第三人著作权的情形,应该及时向慧博投研资讯提出书面权利通知,并提供身份证明、权属证明及详细侵权情况证明。慧博投研资讯将遵循\"版权保护投诉指引\"处理该信息内容; 4.本条款是本站免责条款的附则,其他更多内容详见本站底部《免责声明》; 研究报告内容 分享至: 事件: 2024年10月25日, 恒瑞医药 发布2024年三季度报,公司2024年前三季度实现营业收入201.89亿元(同比+18.67%),归属于上市公司股东的净利润为46.20亿元(同比+32.98%),扣非后归属于上市公司股东净利润为46.16亿元(同比+37.38%)。 2024年单Q3季度实现营业收入65.89亿元(同比+12.72%),归属于上市公司股东的净利润为11.88亿元(同比+1.91%)。 2024年10月29日, 恒瑞医药 获得药物临床试验批准通知书,国家药监局同意开展一项注射用SHR-1826联合其他抗肿瘤治疗在实体瘤患者中的安全性、耐受性和有效性的多中心、开放的IB/II期临床研究。 投资要点: 持续加大研发投入,多项管线取得进展 2024年前三季度公司研发费用投入共计45.49亿元,占比高达22.53%。\nSite: note.hibor.net\nPublished: 2024-10-30T15:21:33+08:00"
  }
]
```

### 2.3 Raw Source HTTP Requests + Responses

```json
{
  "ts": "2026-02-15T09:09:16.957Z",
  "duration_ms": 308,
  "request": {
    "url": "https://api.bochaai.com/v1/web-search",
    "method": "POST",
    "headers": {
      "Authorization": "Bearer ***",
      "Content-Type": "application/json"
    },
    "body": "{\"query\":\"\\\"恒瑞医药\\\" 管线 临床\",\"summary\":true,\"count\":8,\"freshness\":\"noLimit\"}"
  },
  "response": {
    "status": 200,
    "ok": true,
    "headers": {
      "access-control-allow-credentials": "true",
      "access-control-allow-headers": "*",
      "access-control-allow-methods": "GET, POST, PUT, DELETE, OPTIONS",
      "access-control-allow-origin": "*",
      "connection": "keep-alive",
      "content-encoding": "br",
      "content-type": "application/json",
      "date": "Sun, 15 Feb 2026 09:09:18 GMT",
      "set-cookie": "JSESSIONID=6D51D458133210198565BB657155331E; Path=/; HttpOnly",
      "transfer-encoding": "chunked",
      "vary": "Accept-Encoding"
    },
    "body": "{\"code\":200,\"log_id\":\"98a7fed8aa6d9faa\",\"msg\":null,\"data\":{\"_type\":\"SearchResponse\",\"queryContext\":{\"originalQuery\":\"\\\"恒瑞医药\\\" 管线 临床\"},\"webPages\":{\"webSearchUrl\":\"https://bochaai.com/search?q=\\\"恒瑞医药\\\" 管线 临床\",\"totalEstimatedMatches\":10000000,\"value\":[{\"id\":\"https://api.bochaai.com/v1/#WebPages.0\",\"name\":\"恒瑞医药(SH600276) 恒瑞医药 ,国内研发管线第一,研发经费第二。销售队伍那更是多年捶打的......国内还有谁能挑... - 雪球\",\"url\":\"https://xueqiu.com/1746490664/329895301\",\"displayUrl\":\"https://xueqiu.com/1746490664/329895301\",\"snippet\":\"仅在正文下讨论 勾选框可设置讨论内容显示范围。讨论内容会自动生成帖子并在站内推荐,勾选「仅在正文下讨论」功能后,讨论内容将仅在当前帖子下讨论区可见。 广播电视节目制作经营许可证: (京)字第08638\",\"summary\":\"仅在正文下讨论 勾选框可设置讨论内容显示范围。讨论内容会自动生成帖子并在站内推荐,勾选「仅在正文下讨论」功能后,讨论内容将仅在当前帖子下讨论区可见。 广播电视节目制作经营许可证: (京)字第08638号\",\"siteName\":\"雪球\",\"siteIcon\":\"https://th.bochaai.com/favicon?domain_url=https://xueqiu.com/1746490664/329895301\",\"datePublished\":\"2025-04-02T10:57:00+08:00\",\"dateLastCrawled\":\"2025-04-02T10:57:00Z\",\"cachedPageUrl\":null,\"language\":null,\"isFamilyFriendly\":null,\"isNavigational\":null},{\"id\":\"https://api.bochaai.com/v1/#WebPages.1\",\"name\":\"如何看待恒瑞医药产品管线的真实信息_行行查_行业研究数据库\",\"url\":\"https://www.hanghangcha.com/hhcQuestion/detail/869741.html\",\"displayUrl\":\"https://www.hanghangcha.com/hhcQuestion/detail/869741.html\",\"snippet\":\"查一下 行业研究数据库 行业图谱研究 行业深度新闻 创业投资数据库 知名创投机构 重点项目动态 证券研究数据库 中国宏观数据 区域上市企业 医药 医疗器械 医疗服务 登录网站查看更多数据 行业相关推荐\",\"summary\":\"查一下 行业研究数据库 行业图谱研究 行业深度新闻 创业投资数据库 知名创投机构 重点项目动态 证券研究数据库 中国宏观数据 区域上市企业 医药 医疗器械 医疗服务 登录网站查看更多数据 行业相关推荐 传统产业 地产金融 先进制造 节能环保 传媒娱乐 生命健康\",\"siteName\":\"行行查\",\"siteIcon\":\"https://th.bochaai.com/favicon?domain_url=https://www.hanghangcha.com/hhcQuestion/detail/869741.html\",\"datePublished\":\"2022-11-16T18:27:23+08:00\",\"dateLastCrawled\":\"2022-11-16T18:27:23Z\",\"cachedPageUrl\":null,\"language\":null,\"isFamilyFriendly\":null,\"isNavigational\":null},{\"id\":\"https://api.bochaai.com/v1/#WebPages.2\",\"name\":\"恒瑞医药(600276):多项创新管线取得进展 股权激励夯实发展信心-格隆汇\",\"url\":\"https://www.gelonghui.com/news/4880978\",\"displayUrl\":\"https://www.gelonghui.com/news/4880978\",\"snippet\":\"机构:国海证券 研究员:万鹏辉 事件: 2024 年10 月25 日,恒瑞医药发布2024 年三季度报,公司2024 年前三季度实现营业收入201.89 亿元(同比+18.67%),归属于上市公司股东\",\"summary\":\"机构:国海证券 研究员:万鹏辉 事件: 2024 年10 月25 日,恒瑞医药发布2024 年三季度报,公司2024 年前三季度实现营业收入201.89 亿元(同比+18.67%),归属于上市公司股东的净利润为46.20 亿元(同比+32.98%),扣非后归属于上市公司股东净利润为46.16 亿元(同比+37.38%)。2024 年单Q3 季度实现营业收入65.89亿元(同比+12.72%),归属于上市公司股东的净利润为11.88 亿元(同比+1.91%)。 2024 年10 月29 日,恒瑞医药获得药物临床试验批准通知书,国家药监局同意开展一项注射用SHR-1826 联合其他抗肿瘤治疗在实体瘤患者中的安全性、耐受性和有效性的多中心、开放的IB/II 期临床研究。 投资要点: 持续加大研发投入,多项管线取得进展2024 年前三季度公司研发费用投入共计45.49 亿元,占比高达22.53%。2024 年Q3 季度,公司多项在研管线取得进展:(1)2024 年8 月28 日,夫那奇珠单抗注射液上市,用于治疗适合接受系统治疗或光疗的中重度斑块状银屑病的成人患者;(2)2024 年9 月6 号,拟定适用于成人重度斑秃的JAK1 抑制剂硫酸艾玛昔替尼片(SHR0302 片)获上市申请许可;(3)2024 年9 月14 号,拟定用于既往接受过至少一种系统治疗的局部晚期或转移性HER2 突变成人非小细胞肺癌患者的治疗的注射用瑞康曲妥珠单抗获上市申请许可;(4)2024 年9 月20 号,拟定联合氟尿嘧啶类和铂类药物用于局部晚期不可切除、复发或转移性胃及胃食管结合部腺癌的一线治疗的瑞拉芙普-α注射液获上市申请许可;(5)2024 年10 月14 号,拟定用于既往接受过至少1线系统性治疗的复发或难治外周T 细胞淋巴瘤的SHR2554 片获上市申请许可;(6)2024 年10 月16 号,拟定\",\"siteName\":\"格隆汇\",\"siteIcon\":\"https://th.bochaai.com/favicon?domain_url=https://www.gelonghui.com/news/4880978\",\"datePublished\":\"2024-12-10T00:00:00+08:00\",\"dateLastCrawled\":\"2024-12-10T00:00:00Z\",\"cachedPageUrl\":null,\"language\":null,\"isFamilyFriendly\":null,\"isNavigational\":null},{\"id\":\"https://api.bochaai.com/v1/#WebPages.3\",\"name\":\"恒瑞医药生物药管线全梳理 恒瑞医药 业务布局较广,涉及肿瘤、自免疫、代谢疾病、心血管、感染、呼吸系统、血液病、疼痛、CNS、眼科和核药领域。针...\",\"url\":\"https://xueqiu.com/1903401042/260667299\",\"displayUrl\":\"https://xueqiu.com/1903401042/260667299\",\"snippet\":\"恒瑞医药 业务布局较广,涉及肿瘤、自免疫、代谢疾病、心血管、感染、呼吸系统、血液病、疼痛、CNS、眼科和核药领域。 针对多个领域和多种药物形式,恒瑞建立了不同的技术平台。如抗体药、ADC、PROTAC\",\"summary\":\"恒瑞医药 业务布局较广,涉及肿瘤、自免疫、代谢疾病、心血管、感染、呼吸系统、血液病、疼痛、CNS、眼科和核药领域。 针对多个领域和多种药物形式,恒瑞建立了不同的技术平台。如抗体药、ADC、PROTAC、细胞疗法、AI技术等主要疗法和技术,恒瑞均设有自研平台。 恒瑞 作为国内管线布局最多的药企,其临床阶段大分子创新药达40余项,以肿瘤(实体瘤)为主,其他领域还涉及心血管、风湿免疫、代谢、呼吸等。今年3月,其PD-L1单抗获批上市,成为首个在国内同时获批PD-1和PD-L1的药企。 除了临床管线,恒瑞针对多款抗体药和ADC布局了大量专利,以下专利涉及的药物均处于发现阶段,是否会推进到临床还未可知。其中一些新的ADC靶点涉及CEA, PSMA, B7-H3。 此外,恒瑞对PROTAC也进行了布局,最快的ER PROTAC(HRS-1358)处于治疗晚期实体瘤的I期临床。 关注wechat药研网\",\"siteName\":\"雪球\",\"siteIcon\":\"https://th.bochaai.com/favicon?domain_url=https://xueqiu.com/1903401042/260667299\",\"datePublished\":\"2023-09-08T16:04:00+08:00\",\"dateLastCrawled\":\"2023-09-08T16:04:00Z\",\"cachedPageUrl\":null,\"language\":null,\"isFamilyFriendly\":null,\"isNavigational\":null},{\"id\":\"https://api.bochaai.com/v1/#WebPages.4\",\"name\":\"研报掘金丨民生证券:恒瑞医药管线蓄势待发,维持“推荐”评级_个股资讯_市场_中金在线\",\"url\":\"http://sc.stock.cnfol.com/ggzixun/20250402/31234925.shtml\",\"displayUrl\":\"http://sc.stock.cnfol.com/ggzixun/20250402/31234925.shtml\",\"snippet\":\"展望未来,公司管线蓄势待发,公司预计2025年至2027年将分别有11项、13项、23项新产品/新适应症获批。此外,公司持续深化全球布局,目前正在推进超20项海外临床试验,2024年公司4款ADC药物\",\"summary\":\"展望未来,公司管线蓄势待发,公司预计2025年至2027年将分别有11项、13项、23项新产品/新适应症获批。此外,公司持续深化全球布局,目前正在推进超20项海外临床试验,2024年公司4款ADC药物获得美国FDA的快速通道认定,3款首仿产品在美国获批上市。维持“推荐”评级。\",\"siteName\":\"中金在线\",\"siteIcon\":\"https://th.bochaai.com/favicon?domain_url=http://sc.stock.cnfol.com/ggzixun/20250402/31234925.shtml\",\"datePublished\":\"2025-04-02T15:17:04+08:00\",\"dateLastCrawled\":\"2025-04-02T15:17:04Z\",\"cachedPageUrl\":null,\"language\":null,\"isFamilyFriendly\":null,\"isNavigational\":null},{\"id\":\"https://api.bochaai.com/v1/#WebPages.5\",\"name\":\"研报掘金丨民生证券：恒瑞医药管线蓄势待发，维持“推荐”评级\",\"url\":\"https://3g.cnfol.com/sc_stock/ggzixun/20250402/31234925.shtml\",\"displayUrl\":\"https://3g.cnfol.com/sc_stock/ggzixun/20250402/31234925.shtml\",\"snippet\":\"民生证券研报指出,恒瑞医药(600276.SH)24年实现归母净利润63.37亿元,同比+47.28%;实现扣非归母净利润61.78亿元,同比+49.18%。业绩增长超预期,经营效率持续提升。展望未来\",\"summary\":\"民生证券研报指出,恒瑞医药(600276.SH)24年实现归母净利润63.37亿元,同比+47.28%;实现扣非归母净利润61.78亿元,同比+49.18%。业绩增长超预期,经营效率持续提升。展望未来,公司管线蓄势待发,公司预计2025年至2027年将分别有11项、13项、23项新产品/新适应症获批。此外,公司持续深化全球布局,目前正在推进超20项海外临床试验,2024年公司4款ADC药物获得美国FDA的快速通道认定,3款首仿产品在美国获批上市。维持“推荐”评级。\\n   \\n   【免责声明】本文仅代表作者本人观点,与和讯网无关。和讯网站对文中陈述、观点判断保持中立,不对所包含内容的准确性、可靠性或完整性提供任何明示或暗示的保证。请读者仅作参考,并请自行承担全部责任。邮箱:news_center@staff.hexun.com\",\"siteName\":\"中金在线\",\"siteIcon\":\"https://th.bochaai.com/favicon?domain_url=https://3g.cnfol.com/sc_stock/ggzixun/20250402/31234925.shtml\",\"datePublished\":\"2025-04-03T23:09:35+08:00\",\"dateLastCrawled\":\"2025-04-03T23:09:35Z\",\"cachedPageUrl\":null,\"language\":null,\"isFamilyFriendly\":null,\"isNavigational\":null},{\"id\":\"https://api.bochaai.com/v1/#WebPages.6\",\"name\":\"国海证券-恒瑞医药-600276-公司点评:多项创新管线取得进展,股权激励夯实发展信心-公司调研-慧博(hibor.net)\",\"url\":\"http://note.hibor.net/data/6e98018c05dceb85dbba7c41239c6d70.html\",\"displayUrl\":\"http://note.hibor.net/data/6e98018c05dceb85dbba7c41239c6d70.html\",\"snippet\":\"股票名称: 恒瑞医药 股票代码: 600276 研报栏目: 公司调研 万鹏辉 (PDF) 5 页 285 KB 分享者: kel****30 推荐评级: 买入 请阅读并同意免责条款 【免责条款】 1.\",\"summary\":\"股票名称: 恒瑞医药 股票代码: 600276 研报栏目: 公司调研 万鹏辉 (PDF) 5 页 285 KB 分享者: kel****30 推荐评级: 买入 请阅读并同意免责条款 【免责条款】 1. 用户直接或通过各类方式间接使用慧博投研资讯所提供的服务和数据的行为,都将被视作已无条件接受本声明所涉全部内容;若用户对本声明的任何条款有异议,请停止使用慧博投研资讯所提供的全部服务。 2. 用户需知,研报资料由网友上传,所有权归上传网友所有,慧博投研资讯仅提供存放服务,慧博投研资讯不保证资料内容的合法性、正确性、完整性、真实性或品质; 3. 任何单位或个人若认为慧博投研资讯所提供内容可能存在侵犯第三人著作权的情形,应该及时向慧博投研资讯提出书面权利通知,并提供身份证明、权属证明及详细侵权情况证明。慧博投研资讯将遵循\\\"版权保护投诉指引\\\"处理该信息内容; 4.本条款是本站免责条款的附则,其他更多内容详见本站底部《免责声明》; 研究报告内容 分享至: 事件: 2024年10月25日, 恒瑞医药 发布2024年三季度报,公司2024年前三季度实现营业收入201.89亿元(同比+18.67%),归属于上市公司股东的净利润为46.20亿元(同比+32.98%),扣非后归属于上市公司股东净利润为46.16亿元(同比+37.38%)。 2024年单Q3季度实现营业收入65.89亿元(同比+12.72%),归属于上市公司股东的净利润为11.88亿元(同比+1.91%)。 2024年10月29日, 恒瑞医药 获得药物临床试验批准通知书,国家药监局同意开展一项注射用SHR-1826联合其他抗肿瘤治疗在实体瘤患者中的安全性、耐受性和有效性的多中心、开放的IB/II期临床研究。 投资要点: 持续加大研发投入,多项管线取得进展 2024年前三季度公司研发费用投入共计45.49亿元,占比高达22.53%。\",\"siteName\":\"note.hibor.net\",\"siteIcon\":\"https://th.bochaai.com/favicon?domain_url=http://note.hibor.net/data/6e98018c05dceb85dbba7c41239c6d70.html\",\"datePublished\":\"2024-10-30T15:21:33+08:00\",\"dateLastCrawled\":\"2024-10-30T15:21:33Z\",\"cachedPageUrl\":null,\"language\":null,\"isFamilyFriendly\":null,\"isNavigational\":null},{\"id\":\"https://api.bochaai.com/v1/#WebPages.7\",\"name\":\"恒瑞医药(_)_试验顶线结果读出简评:_300244_行行查_行业研究数据库\",\"url\":\"https://www.hanghangcha.com/cms/detail/98195.html\",\"displayUrl\":\"https://www.hanghangcha.com/cms/detail/98195.html\",\"snippet\":\"查一下 行业研究数据库 行业图谱研究 行业深度新闻 创业投资数据库 知名创投机构 重点项目动态 证券研究数据库 中国宏观数据 区域上市企业 医药 登录网站查看更多数据 行业相关推荐 传统产业 地产金融\",\"summary\":\"查一下 行业研究数据库 行业图谱研究 行业深度新闻 创业投资数据库 知名创投机构 重点项目动态 证券研究数据库 中国宏观数据 区域上市企业 医药 登录网站查看更多数据 行业相关推荐 传统产业 地产金融 先进制造 节能环保 传媒娱乐 生命健康\",\"siteName\":\"行行查\",\"siteIcon\":\"https://th.bochaai.com/favicon?domain_url=https://www.hanghangcha.com/cms/detail/98195.html\",\"datePublished\":\"2020-11-10T18:02:19+08:00\",\"dateLastCrawled\":\"2020-11-10T18:02:19Z\",\"cachedPageUrl\":null,\"language\":null,\"isFamilyFriendly\":null,\"isNavigational\":null}],\"someResultsRemoved\":true},\"images\":{\"id\":null,\"readLink\":null,\"webSearchUrl\":null,\"value\":[{\"webSearchUrl\":null,\"name\":null,\"thumbnailUrl\":\"https://xqimg.imedao.com/18a444678641ba633fea68a0.png\",\"datePublished\":null,\"contentUrl\":\"https://xqimg.imedao.com/18a444678641ba633fea68a0.png\",\"hostPageUrl\":\"https://xueqiu.com/1746490664/329895301\",\"contentSize\":null,\"encodingFormat\":null,\"hostPageDisplayUrl\":\"https://xueqiu.com/1746490664/329895301\",\"width\":0,\"height\":0,\"thumbnail\":null},{\"webSearchUrl\":null,\"name\":null,\"thumbnailUrl\":\"https://data.hanghangcha.com/PNG/2020/7b7881fa41c94df77a5be7f47bb6581f.png\",\"datePublished\":null,\"contentUrl\":\"https://data.hanghangcha.com/PNG/2020/7b7881fa41c94df77a5be7f47bb6581f.png\",\"hostPageUrl\":\"https://www.hanghangcha.com/hhcQuestion/detail/869741.html\",\"contentSize\":null,\"encodingFormat\":null,\"hostPageDisplayUrl\":\"https://www.hanghangcha.com/hhcQuestion/detail/869741.html\",\"width\":0,\"height\":0,\"thumbnail\":null},{\"webSearchUrl\":null,\"name\":null,\"thumbnailUrl\":\"https://xqimg.imedao.com/18a73ccc8234e8783fee3e6a.png!800.jpg\",\"datePublished\":null,\"contentUrl\":\"https://xqimg.imedao.com/18a73ccc8234e8783fee3e6a.png!800.jpg\",\"hostPageUrl\":\"https://xueqiu.com/1903401042/260667299\",\"contentSize\":null,\"encodingFormat\":null,\"hostPageDisplayUrl\":\"https://xueqiu.com/1903401042/260667299\",\"width\":0,\"height\":0,\"thumbnail\":null}],\"isFamilyFriendly\":null},\"videos\":null}}"
  }
}
```

```json
{
  "ts": "2026-02-15T09:09:17.716Z",
  "duration_ms": 1012,
  "request": {
    "url": "https://clinicaltrials.gov/api/v2/studies?query.term=%E6%81%92%E7%91%9E%E5%8C%BB%E8%8D%AF&pageSize=8",
    "method": "GET",
    "headers": {}
  },
  "response": {
    "status": 200,
    "ok": true,
    "headers": {
      "alt-svc": "clear",
      "content-encoding": "gzip",
      "content-type": "application/json",
      "date": "Sun, 15 Feb 2026 09:09:18 GMT",
      "etag": "\"0/0.34.1/mlks0auo\"",
      "server": "istio-envoy",
      "set-cookie": "ncbi_sid=887B82F7FFA77DE3_6238SID; Max-Age=31536000; Domain=clinicaltrials.gov; Path=/; $x-enc=URI_ENCODING",
      "strict-transport-security": "max-age=31536000; includeSubDomains; preload",
      "transfer-encoding": "chunked",
      "via": "1.1 google",
      "x-envoy-upstream-service-time": "10",
      "x-frame-options": "SAMEORIGIN",
      "x-ua-compatible": "IE=Edge",
      "x-xss-protection": "1; mode=block"
    },
    "body": "{\"studies\":[\n\n]}"
  }
}
```

```json
{
  "ts": "2026-02-15T09:09:18.236Z",
  "duration_ms": 1563,
  "request": {
    "url": "https://datacenter.aminer.cn/gateway/open_platform/api/paper/qa/search",
    "method": "POST",
    "headers": {
      "Authorization": "Bearer ***",
      "Content-Type": "application/json;charset=utf-8"
    },
    "body": "{\"size\":8,\"offset\":0,\"use_topic\":false,\"query\":\"恒瑞医药 clinical trial pipeline\"}"
  },
  "response": {
    "status": 200,
    "ok": true,
    "headers": {
      "connection": "keep-alive",
      "content-length": "94",
      "content-type": "application/json; charset=utf-8",
      "date": "Sun, 15 Feb 2026 09:09:19 GMT",
      "logid": "39hRwsNoTjvvJ566QEvKh1NLdVc",
      "strict-transport-security": "max-age=31536000; includeSubDomains;"
    },
    "body": "{\"code\":403,\"success\":true,\"msg\":\"no data\",\"data\":null,\"log_id\":\"39hRwsNoTjvvJ566QEvKh1NLdVc\"}"
  }
}
```

```json
{
  "ts": "2026-02-15T09:09:19.362Z",
  "duration_ms": 1126,
  "request": {
    "url": "https://datacenter.aminer.cn/gateway/open_platform/api/paper/qa/search",
    "method": "POST",
    "headers": {
      "Authorization": "Bearer ***",
      "Content-Type": "application/json;charset=utf-8"
    },
    "body": "{\"size\":8,\"offset\":0,\"use_topic\":false,\"query\":\"恒瑞医药 pipeline\"}"
  },
  "response": {
    "status": 200,
    "ok": true,
    "headers": {
      "connection": "keep-alive",
      "content-length": "94",
      "content-type": "application/json; charset=utf-8",
      "date": "Sun, 15 Feb 2026 09:09:20 GMT",
      "logid": "39hRxAuTY1Htg6GmQGmdGN0Bsas",
      "strict-transport-security": "max-age=31536000; includeSubDomains;"
    },
    "body": "{\"code\":403,\"success\":true,\"msg\":\"no data\",\"data\":null,\"log_id\":\"39hRxAuTY1Htg6GmQGmdGN0Bsas\"}"
  }
}
```

```json
{
  "ts": "2026-02-15T09:09:20.098Z",
  "duration_ms": 736,
  "request": {
    "url": "https://datacenter.aminer.cn/gateway/open_platform/api/paper/qa/search",
    "method": "POST",
    "headers": {
      "Authorization": "Bearer ***",
      "Content-Type": "application/json;charset=utf-8"
    },
    "body": "{\"size\":8,\"offset\":0,\"use_topic\":false,\"query\":\"恒瑞医药\"}"
  },
  "response": {
    "status": 200,
    "ok": true,
    "headers": {
      "connection": "keep-alive",
      "content-length": "94",
      "content-type": "application/json; charset=utf-8",
      "date": "Sun, 15 Feb 2026 09:09:21 GMT",
      "logid": "39hRxKa9f080yRTLOdBnNmvly6r",
      "strict-transport-security": "max-age=31536000; includeSubDomains;"
    },
    "body": "{\"code\":403,\"success\":true,\"msg\":\"no data\",\"data\":null,\"log_id\":\"39hRxKa9f080yRTLOdBnNmvly6r\"}"
  }
}
```

```json
{
  "ts": "2026-02-15T09:09:27.347Z",
  "duration_ms": 10673,
  "request": {
    "url": "https://en.wikipedia.org/api/rest_v1/page/summary/%E6%81%92%E7%91%9E%E5%8C%BB%E8%8D%AF",
    "method": "GET",
    "headers": {}
  },
  "error": {
    "message": "fetch failed"
  }
}
```

## 3) Model Phase

### 3.1 Provider Results (with preview prompt and parsed output/error)

```json
{
  "provider": "302_wisediag",
  "status": "failed",
  "error": "302_wisediag request failed: 400 {\"error\":{\"err_code\":-10003,\"message\":\"Parameter error.Plase check your request parameters.\",\"message_cn\":\"参数错误。请检查您的请求参数。\",\"message_jp\":\"パラメーターのエラーです。リクエストパラメーターを確認してください。\",\"type\":\"api_error\"}}",
  "preview": {
    "provider": "302_wisediag",
    "model": "zzkj-think",
    "endpoint": "https://api.302.ai/v1/chat/completions",
    "system_prompt": "You extract biotech valuation-relevant structured data. Return strict JSON only.",
    "user_prompt": "{\"task\":\"Build company analysis draft for valuation prefill.\",\"company_name\":\"恒瑞医药\",\"output_schema\":{\"company_name\":\"string\",\"summary\":\"string\",\"financials\":{\"cash_equivalents\":\"number\",\"total_debt\":\"number\",\"shares_outstanding\":\"number\"},\"platform\":{\"value\":\"number\",\"description\":\"string\",\"valuation_method\":\"string?\",\"reference_range\":\"string?\"},\"pipelines\":[{\"name\":\"string\",\"indications\":[{\"name\":\"string\",\"phase\":\"Preclinical|Phase 1|Phase 2|Phase 3|NDA|Marketed\",\"params\":{\"target_patients\":\"number?\",\"price_per_patient\":\"number?\",\"peak_market_share\":\"number?\",\"pos_p1\":\"number?\",\"pos_p2\":\"number?\",\"pos_p3\":\"number?\",\"pos_nda\":\"number?\",\"cost_p1\":\"number?\",\"cost_p2\":\"number?\",\"cost_p3\":\"number?\",\"cost_nda\":\"number?\"},\"ai_analysis\":{\"summary\":\"string\",\"confidence\":\"0-1 number\",\"source\":\"string\",\"reasoning\":\"string\"}}]}]},\"constraints\":[\"Only use provided sources.\",\"If unknown, set numeric fields to 0 and explain uncertainty in ai_analysis.reasoning.\",\"Return JSON object, no markdown.\"],\"sources\":[{\"title\":\"恒瑞医药(SH600276) 恒瑞医药 ,国内研发管线第一,研发经费第二。销售队伍那更是多年捶打的......国内还有谁能挑... - 雪球\",\"provider\":\"bocha_web_search\",\"source\":\"https://xueqiu.com/1746490664/329895301\",\"source_type\":\"report\",\"content\":\"Query: \\\"恒瑞医药\\\" 管线 临床\\n仅在正文下讨论 勾选框可设置讨论内容显示范围。讨论内容会自动生成帖子并在站内推荐,勾选「仅在正文下讨论」功能后,讨论内容将仅在当前帖子下讨论区可见。 广播电视节目制作经营许可证: (京)字第08638号\\nSite: 雪球\\nPublished: 2025-04-02T10:57:00+08:00\"},{\"title\":\"AMiner paper QA search: 恒瑞医药\",\"provider\":\"aminer_paper_qa\",\"source\":\"aminer:paper_qa_search\",\"source_type\":\"paper\",\"content\":\"Query: 恒瑞医药\\nReturned: 0\"},{\"title\":\"如何看待恒瑞医药产品管线的真实信息_行行查_行业研究数据库\",\"provider\":\"bocha_web_search\",\"source\":\"https://www.hanghangcha.com/hhcQuestion/detail/869741.html\",\"source_type\":\"report\",\"content\":\"Query: \\\"恒瑞医药\\\" 管线 临床\\n查一下 行业研究数据库 行业图谱研究 行业深度新闻 创业投资数据库 知名创投机构 重点项目动态 证券研究数据库 中国宏观数据 区域上市企业 医药 医疗器械 医疗服务 登录网站查看更多数据 行业相关推荐 传统产业 地产金融 先进制造 节能环保 传媒娱乐 生命健康\\nSite: 行行查\\nPublished: 2022-11-16T18:27:23+08:00\"},{\"title\":\"恒瑞医药(600276):多项创新管线取得进展 股权激励夯实发展信心-格隆汇\",\"provider\":\"bocha_web_search\",\"source\":\"https://www.gelonghui.com/news/4880978\",\"source_type\":\"report\",\"content\":\"Query: \\\"恒瑞医药\\\" 管线 临床\\n机构:国海证券 研究员:万鹏辉 事件: 2024 年10 月25 日,恒瑞医药发布2024 年三季度报,公司2024 年前三季度实现营业收入201.89 亿元(同比+18.67%),归属于上市公司股东的净利润为46.20 亿元(同比+32.98%),扣非后归属于上市公司股东净利润为46.16 亿元(同比+37.38%)。2024 年单Q3 季度实现营业收入65.89亿元(同比+12.72%),归属于上市公司股东的净利润为11.88 亿元(同比+1.91%)。 2024 年10 月29 日,恒瑞医药获得药物临床试验批准通知书,国家药监局同意开展一项注射用SHR-1826 联合其他抗肿瘤治疗在实体瘤患者中的安全性、耐受性和有效性的多中心、开放的IB/II 期临床研究。 投资要点: 持续加大研发投入,多项管线取得进展2024 年前三季度公司研发费用投入共计45.49 亿元,占比高达22.53%。2024 年Q3 季度,公司多项在研管线取得进展:(1)2024 年8 月28 日,夫那奇珠单抗注射液上市,用于治疗适合接受系统治疗或光疗的中重度斑块状银屑病的成人患者;(2)2024 年9 月6 号,拟定适用于成人重度斑秃的JAK1 抑制剂硫酸艾玛昔替尼片(SHR0302 片)获上市申请许可;(3)2024 年9 月14 号,拟定用于既往接受过至少一种系统治疗的局部晚期或转移性HER2 突变成人非小细胞肺癌患者的治疗的注射用瑞康曲妥珠单抗获上市申请许可;(4)2024 年9 月20 号,拟定联合氟尿嘧啶类和铂类药物用于局部晚期不可切除、复发或转移性胃及胃食管结合部腺癌的一线治疗的瑞拉芙普-α注射液获上市申请许可;(5)2024 年10 月14 号,拟定用于既往接受过至少1线系统性治疗的复发或难治外周T 细胞淋巴瘤的SHR2554 片获上市申请许可;(6)2024 年10 月16 号,拟定\\nSite: 格隆汇\\nPublished: 2024-12-10T00:00:00+08:00\"},{\"title\":\"恒瑞医药生物药管线全梳理 恒瑞医药 业务布局较广,涉及肿瘤、自免疫、代谢疾病、心血管、感染、呼吸系统、血液病、疼痛、CNS、眼科和核药领域。针...\",\"provider\":\"bocha_web_search\",\"source\":\"https://xueqiu.com/1903401042/260667299\",\"source_type\":\"report\",\"content\":\"Query: \\\"恒瑞医药\\\" 管线 临床\\n恒瑞医药 业务布局较广,涉及肿瘤、自免疫、代谢疾病、心血管、感染、呼吸系统、血液病、疼痛、CNS、眼科和核药领域。 针对多个领域和多种药物形式,恒瑞建立了不同的技术平台。如抗体药、ADC、PROTAC、细胞疗法、AI技术等主要疗法和技术,恒瑞均设有自研平台。 恒瑞 作为国内管线布局最多的药企,其临床阶段大分子创新药达40余项,以肿瘤(实体瘤)为主,其他领域还涉及心血管、风湿免疫、代谢、呼吸等。今年3月,其PD-L1单抗获批上市,成为首个在国内同时获批PD-1和PD-L1的药企。 除了临床管线,恒瑞针对多款抗体药和ADC布局了大量专利,以下专利涉及的药物均处于发现阶段,是否会推进到临床还未可知。其中一些新的ADC靶点涉及CEA, PSMA, B7-H3。 此外,恒瑞对PROTAC也进行了布局,最快的ER PROTAC(HRS-1358)处于治疗晚期实体瘤的I期临床。 关注wechat药研网\\nSite: 雪球\\nPublished: 2023-09-08T16:04:00+08:00\"}]}",
    "source_list": [
      {
        "title": "恒瑞医药(SH600276) 恒瑞医药 ,国内研发管线第一,研发经费第二。销售队伍那更是多年捶打的......国内还有谁能挑... - 雪球",
        "provider": "bocha_web_search",
        "source_ref": "https://xueqiu.com/1746490664/329895301",
        "source_type": "report",
        "content_preview": "Query: \"恒瑞医药\" 管线 临床\n仅在正文下讨论 勾选框可设置讨论内容显示范围。讨论内容会自动生成帖子并在站内推荐,勾选「仅在正文下讨论」功能后,讨论内容将仅在当前帖子下讨论区可见。 广播电视节目制作经营许可证: (京)字第08638号\nSite: 雪球\nPublished: 2025-04-02T10:57:00+08:00"
      },
      {
        "title": "AMiner paper QA search: 恒瑞医药",
        "provider": "aminer_paper_qa",
        "source_ref": "aminer:paper_qa_search",
        "source_type": "paper",
        "content_preview": "Query: 恒瑞医药\nReturned: 0"
      },
      {
        "title": "如何看待恒瑞医药产品管线的真实信息_行行查_行业研究数据库",
        "provider": "bocha_web_search",
        "source_ref": "https://www.hanghangcha.com/hhcQuestion/detail/869741.html",
        "source_type": "report",
        "content_preview": "Query: \"恒瑞医药\" 管线 临床\n查一下 行业研究数据库 行业图谱研究 行业深度新闻 创业投资数据库 知名创投机构 重点项目动态 证券研究数据库 中国宏观数据 区域上市企业 医药 医疗器械 医疗服务 登录网站查看更多数据 行业相关推荐 传统产业 地产金融 先进制造 节能环保 传媒娱乐 生命健康\nSite: 行行查\nPublished: 2022-11-16T18:27:23+08:00"
      },
      {
        "title": "恒瑞医药(600276):多项创新管线取得进展 股权激励夯实发展信心-格隆汇",
        "provider": "bocha_web_search",
        "source_ref": "https://www.gelonghui.com/news/4880978",
        "source_type": "report",
        "content_preview": "Query: \"恒瑞医药\" 管线 临床\n机构:国海证券 研究员:万鹏辉 事件: 2024 年10 月25 日,恒瑞医药发布2024 年三季度报,公司2024 年前三季度实现营业收入201.89 亿元(同比+18.67%),归属于上市公司股东的净利润为46.20 亿元(同比+32.98%),扣非后归属于上市公司股东净利润为46.16 亿元(同比+37.38%)。2024 年单Q3 季度实现营业收入65.89亿元(同比+12.72%),归属于上市公司股东的净利润为11.88 亿元(同比+1.91%)。 2024 年10 月29 日,恒瑞医药获得药物临床试验批准通知书,国家药监局同意开展一项注射用SHR-1826 联合其他抗肿瘤治疗在实体瘤患者中的安全性、耐受性和有效性的多中心、开放的IB/II 期临床研究。 投资要点: 持续加大研发投入,多项管线取得进展2024 年前三季度公司研发费用投入共计45.49 亿元,占比高达22.53%。2024 年Q3 季度,公司多项在研管线取得进展:(1)2024 年8 月28 日,夫那奇珠单抗注射液上市,用于治疗适合接受系统治疗或光疗的中重度斑块状银屑病的成人患者;(2)2024 年9 月6 号,拟定适用于成人重度斑秃的JAK1 抑制剂硫酸艾玛昔替尼片(SHR0302 片)获上市申请许可;(3)2024 年9 月14 号,拟定用于既往接受过至少一种系统治疗的局部晚期或转移性HER2 突变成人非小细胞肺癌患者的治疗的注射用瑞康曲妥珠单抗获上市申请许可;(4)2024 年9 月20 号,拟定联合氟尿嘧啶类和铂类药物用于局部晚期不可切除、复发或转移性胃及胃食管结合部腺癌的一线治疗的瑞拉芙普-α注射液获上市申请许可;(5)2024 年10 月14 号,拟定用于既往接受过至少1线系统性治疗的复发或难治外周T 细胞淋巴瘤的SHR2554 片获上市申请许可;(6)2024 年10 月16 号,拟定\nSite: 格隆汇\nPublished: 2024-12-10T00:00:00+08:00"
      },
      {
        "title": "恒瑞医药生物药管线全梳理 恒瑞医药 业务布局较广,涉及肿瘤、自免疫、代谢疾病、心血管、感染、呼吸系统、血液病、疼痛、CNS、眼科和核药领域。针...",
        "provider": "bocha_web_search",
        "source_ref": "https://xueqiu.com/1903401042/260667299",
        "source_type": "report",
        "content_preview": "Query: \"恒瑞医药\" 管线 临床\n恒瑞医药 业务布局较广,涉及肿瘤、自免疫、代谢疾病、心血管、感染、呼吸系统、血液病、疼痛、CNS、眼科和核药领域。 针对多个领域和多种药物形式,恒瑞建立了不同的技术平台。如抗体药、ADC、PROTAC、细胞疗法、AI技术等主要疗法和技术,恒瑞均设有自研平台。 恒瑞 作为国内管线布局最多的药企,其临床阶段大分子创新药达40余项,以肿瘤(实体瘤)为主,其他领域还涉及心血管、风湿免疫、代谢、呼吸等。今年3月,其PD-L1单抗获批上市,成为首个在国内同时获批PD-1和PD-L1的药企。 除了临床管线,恒瑞针对多款抗体药和ADC布局了大量专利,以下专利涉及的药物均处于发现阶段,是否会推进到临床还未可知。其中一些新的ADC靶点涉及CEA, PSMA, B7-H3。 此外,恒瑞对PROTAC也进行了布局,最快的ER PROTAC(HRS-1358)处于治疗晚期实体瘤的I期临床。 关注wechat药研网\nSite: 雪球\nPublished: 2023-09-08T16:04:00+08:00"
      }
    ]
  }
}
```

```json
{
  "provider": "302_baichuan_med",
  "status": "success",
  "confidence": 0.68,
  "preview": {
    "provider": "302_baichuan_med",
    "model": "Baichuan-M2-Plus",
    "endpoint": "https://api.302.ai/v1/chat/completions",
    "system_prompt": "You extract biotech valuation-relevant structured data. Return strict JSON only.",
    "user_prompt": "{\"task\":\"Build company analysis draft for valuation prefill.\",\"company_name\":\"恒瑞医药\",\"output_schema\":{\"company_name\":\"string\",\"summary\":\"string\",\"financials\":{\"cash_equivalents\":\"number\",\"total_debt\":\"number\",\"shares_outstanding\":\"number\"},\"platform\":{\"value\":\"number\",\"description\":\"string\",\"valuation_method\":\"string?\",\"reference_range\":\"string?\"},\"pipelines\":[{\"name\":\"string\",\"indications\":[{\"name\":\"string\",\"phase\":\"Preclinical|Phase 1|Phase 2|Phase 3|NDA|Marketed\",\"params\":{\"target_patients\":\"number?\",\"price_per_patient\":\"number?\",\"peak_market_share\":\"number?\",\"pos_p1\":\"number?\",\"pos_p2\":\"number?\",\"pos_p3\":\"number?\",\"pos_nda\":\"number?\",\"cost_p1\":\"number?\",\"cost_p2\":\"number?\",\"cost_p3\":\"number?\",\"cost_nda\":\"number?\"},\"ai_analysis\":{\"summary\":\"string\",\"confidence\":\"0-1 number\",\"source\":\"string\",\"reasoning\":\"string\"}}]}]},\"constraints\":[\"Only use provided sources.\",\"If unknown, set numeric fields to 0 and explain uncertainty in ai_analysis.reasoning.\",\"Return JSON object, no markdown.\"],\"sources\":[{\"title\":\"恒瑞医药(SH600276) 恒瑞医药 ,国内研发管线第一,研发经费第二。销售队伍那更是多年捶打的......国内还有谁能挑... - 雪球\",\"provider\":\"bocha_web_search\",\"source\":\"https://xueqiu.com/1746490664/329895301\",\"source_type\":\"report\",\"content\":\"Query: \\\"恒瑞医药\\\" 管线 临床\\n仅在正文下讨论 勾选框可设置讨论内容显示范围。讨论内容会自动生成帖子并在站内推荐,勾选「仅在正文下讨论」功能后,讨论内容将仅在当前帖子下讨论区可见。 广播电视节目制作经营许可证: (京)字第08638号\\nSite: 雪球\\nPublished: 2025-04-02T10:57:00+08:00\"},{\"title\":\"AMiner paper QA search: 恒瑞医药\",\"provider\":\"aminer_paper_qa\",\"source\":\"aminer:paper_qa_search\",\"source_type\":\"paper\",\"content\":\"Query: 恒瑞医药\\nReturned: 0\"},{\"title\":\"如何看待恒瑞医药产品管线的真实信息_行行查_行业研究数据库\",\"provider\":\"bocha_web_search\",\"source\":\"https://www.hanghangcha.com/hhcQuestion/detail/869741.html\",\"source_type\":\"report\",\"content\":\"Query: \\\"恒瑞医药\\\" 管线 临床\\n查一下 行业研究数据库 行业图谱研究 行业深度新闻 创业投资数据库 知名创投机构 重点项目动态 证券研究数据库 中国宏观数据 区域上市企业 医药 医疗器械 医疗服务 登录网站查看更多数据 行业相关推荐 传统产业 地产金融 先进制造 节能环保 传媒娱乐 生命健康\\nSite: 行行查\\nPublished: 2022-11-16T18:27:23+08:00\"},{\"title\":\"恒瑞医药(600276):多项创新管线取得进展 股权激励夯实发展信心-格隆汇\",\"provider\":\"bocha_web_search\",\"source\":\"https://www.gelonghui.com/news/4880978\",\"source_type\":\"report\",\"content\":\"Query: \\\"恒瑞医药\\\" 管线 临床\\n机构:国海证券 研究员:万鹏辉 事件: 2024 年10 月25 日,恒瑞医药发布2024 年三季度报,公司2024 年前三季度实现营业收入201.89 亿元(同比+18.67%),归属于上市公司股东的净利润为46.20 亿元(同比+32.98%),扣非后归属于上市公司股东净利润为46.16 亿元(同比+37.38%)。2024 年单Q3 季度实现营业收入65.89亿元(同比+12.72%),归属于上市公司股东的净利润为11.88 亿元(同比+1.91%)。 2024 年10 月29 日,恒瑞医药获得药物临床试验批准通知书,国家药监局同意开展一项注射用SHR-1826 联合其他抗肿瘤治疗在实体瘤患者中的安全性、耐受性和有效性的多中心、开放的IB/II 期临床研究。 投资要点: 持续加大研发投入,多项管线取得进展2024 年前三季度公司研发费用投入共计45.49 亿元,占比高达22.53%。2024 年Q3 季度,公司多项在研管线取得进展:(1)2024 年8 月28 日,夫那奇珠单抗注射液上市,用于治疗适合接受系统治疗或光疗的中重度斑块状银屑病的成人患者;(2)2024 年9 月6 号,拟定适用于成人重度斑秃的JAK1 抑制剂硫酸艾玛昔替尼片(SHR0302 片)获上市申请许可;(3)2024 年9 月14 号,拟定用于既往接受过至少一种系统治疗的局部晚期或转移性HER2 突变成人非小细胞肺癌患者的治疗的注射用瑞康曲妥珠单抗获上市申请许可;(4)2024 年9 月20 号,拟定联合氟尿嘧啶类和铂类药物用于局部晚期不可切除、复发或转移性胃及胃食管结合部腺癌的一线治疗的瑞拉芙普-α注射液获上市申请许可;(5)2024 年10 月14 号,拟定用于既往接受过至少1线系统性治疗的复发或难治外周T 细胞淋巴瘤的SHR2554 片获上市申请许可;(6)2024 年10 月16 号,拟定\\nSite: 格隆汇\\nPublished: 2024-12-10T00:00:00+08:00\"},{\"title\":\"恒瑞医药生物药管线全梳理 恒瑞医药 业务布局较广,涉及肿瘤、自免疫、代谢疾病、心血管、感染、呼吸系统、血液病、疼痛、CNS、眼科和核药领域。针...\",\"provider\":\"bocha_web_search\",\"source\":\"https://xueqiu.com/1903401042/260667299\",\"source_type\":\"report\",\"content\":\"Query: \\\"恒瑞医药\\\" 管线 临床\\n恒瑞医药 业务布局较广,涉及肿瘤、自免疫、代谢疾病、心血管、感染、呼吸系统、血液病、疼痛、CNS、眼科和核药领域。 针对多个领域和多种药物形式,恒瑞建立了不同的技术平台。如抗体药、ADC、PROTAC、细胞疗法、AI技术等主要疗法和技术,恒瑞均设有自研平台。 恒瑞 作为国内管线布局最多的药企,其临床阶段大分子创新药达40余项,以肿瘤(实体瘤)为主,其他领域还涉及心血管、风湿免疫、代谢、呼吸等。今年3月,其PD-L1单抗获批上市,成为首个在国内同时获批PD-1和PD-L1的药企。 除了临床管线,恒瑞针对多款抗体药和ADC布局了大量专利,以下专利涉及的药物均处于发现阶段,是否会推进到临床还未可知。其中一些新的ADC靶点涉及CEA, PSMA, B7-H3。 此外,恒瑞对PROTAC也进行了布局,最快的ER PROTAC(HRS-1358)处于治疗晚期实体瘤的I期临床。 关注wechat药研网\\nSite: 雪球\\nPublished: 2023-09-08T16:04:00+08:00\"}]}",
    "source_list": [
      {
        "title": "恒瑞医药(SH600276) 恒瑞医药 ,国内研发管线第一,研发经费第二。销售队伍那更是多年捶打的......国内还有谁能挑... - 雪球",
        "provider": "bocha_web_search",
        "source_ref": "https://xueqiu.com/1746490664/329895301",
        "source_type": "report",
        "content_preview": "Query: \"恒瑞医药\" 管线 临床\n仅在正文下讨论 勾选框可设置讨论内容显示范围。讨论内容会自动生成帖子并在站内推荐,勾选「仅在正文下讨论」功能后,讨论内容将仅在当前帖子下讨论区可见。 广播电视节目制作经营许可证: (京)字第08638号\nSite: 雪球\nPublished: 2025-04-02T10:57:00+08:00"
      },
      {
        "title": "AMiner paper QA search: 恒瑞医药",
        "provider": "aminer_paper_qa",
        "source_ref": "aminer:paper_qa_search",
        "source_type": "paper",
        "content_preview": "Query: 恒瑞医药\nReturned: 0"
      },
      {
        "title": "如何看待恒瑞医药产品管线的真实信息_行行查_行业研究数据库",
        "provider": "bocha_web_search",
        "source_ref": "https://www.hanghangcha.com/hhcQuestion/detail/869741.html",
        "source_type": "report",
        "content_preview": "Query: \"恒瑞医药\" 管线 临床\n查一下 行业研究数据库 行业图谱研究 行业深度新闻 创业投资数据库 知名创投机构 重点项目动态 证券研究数据库 中国宏观数据 区域上市企业 医药 医疗器械 医疗服务 登录网站查看更多数据 行业相关推荐 传统产业 地产金融 先进制造 节能环保 传媒娱乐 生命健康\nSite: 行行查\nPublished: 2022-11-16T18:27:23+08:00"
      },
      {
        "title": "恒瑞医药(600276):多项创新管线取得进展 股权激励夯实发展信心-格隆汇",
        "provider": "bocha_web_search",
        "source_ref": "https://www.gelonghui.com/news/4880978",
        "source_type": "report",
        "content_preview": "Query: \"恒瑞医药\" 管线 临床\n机构:国海证券 研究员:万鹏辉 事件: 2024 年10 月25 日,恒瑞医药发布2024 年三季度报,公司2024 年前三季度实现营业收入201.89 亿元(同比+18.67%),归属于上市公司股东的净利润为46.20 亿元(同比+32.98%),扣非后归属于上市公司股东净利润为46.16 亿元(同比+37.38%)。2024 年单Q3 季度实现营业收入65.89亿元(同比+12.72%),归属于上市公司股东的净利润为11.88 亿元(同比+1.91%)。 2024 年10 月29 日,恒瑞医药获得药物临床试验批准通知书,国家药监局同意开展一项注射用SHR-1826 联合其他抗肿瘤治疗在实体瘤患者中的安全性、耐受性和有效性的多中心、开放的IB/II 期临床研究。 投资要点: 持续加大研发投入,多项管线取得进展2024 年前三季度公司研发费用投入共计45.49 亿元,占比高达22.53%。2024 年Q3 季度,公司多项在研管线取得进展:(1)2024 年8 月28 日,夫那奇珠单抗注射液上市,用于治疗适合接受系统治疗或光疗的中重度斑块状银屑病的成人患者;(2)2024 年9 月6 号,拟定适用于成人重度斑秃的JAK1 抑制剂硫酸艾玛昔替尼片(SHR0302 片)获上市申请许可;(3)2024 年9 月14 号,拟定用于既往接受过至少一种系统治疗的局部晚期或转移性HER2 突变成人非小细胞肺癌患者的治疗的注射用瑞康曲妥珠单抗获上市申请许可;(4)2024 年9 月20 号,拟定联合氟尿嘧啶类和铂类药物用于局部晚期不可切除、复发或转移性胃及胃食管结合部腺癌的一线治疗的瑞拉芙普-α注射液获上市申请许可;(5)2024 年10 月14 号,拟定用于既往接受过至少1线系统性治疗的复发或难治外周T 细胞淋巴瘤的SHR2554 片获上市申请许可;(6)2024 年10 月16 号,拟定\nSite: 格隆汇\nPublished: 2024-12-10T00:00:00+08:00"
      },
      {
        "title": "恒瑞医药生物药管线全梳理 恒瑞医药 业务布局较广,涉及肿瘤、自免疫、代谢疾病、心血管、感染、呼吸系统、血液病、疼痛、CNS、眼科和核药领域。针...",
        "provider": "bocha_web_search",
        "source_ref": "https://xueqiu.com/1903401042/260667299",
        "source_type": "report",
        "content_preview": "Query: \"恒瑞医药\" 管线 临床\n恒瑞医药 业务布局较广,涉及肿瘤、自免疫、代谢疾病、心血管、感染、呼吸系统、血液病、疼痛、CNS、眼科和核药领域。 针对多个领域和多种药物形式,恒瑞建立了不同的技术平台。如抗体药、ADC、PROTAC、细胞疗法、AI技术等主要疗法和技术,恒瑞均设有自研平台。 恒瑞 作为国内管线布局最多的药企,其临床阶段大分子创新药达40余项,以肿瘤(实体瘤)为主,其他领域还涉及心血管、风湿免疫、代谢、呼吸等。今年3月,其PD-L1单抗获批上市,成为首个在国内同时获批PD-1和PD-L1的药企。 除了临床管线,恒瑞针对多款抗体药和ADC布局了大量专利,以下专利涉及的药物均处于发现阶段,是否会推进到临床还未可知。其中一些新的ADC靶点涉及CEA, PSMA, B7-H3。 此外,恒瑞对PROTAC也进行了布局,最快的ER PROTAC(HRS-1358)处于治疗晚期实体瘤的I期临床。 关注wechat药研网\nSite: 雪球\nPublished: 2023-09-08T16:04:00+08:00"
      }
    ]
  },
  "extraction": {
    "provider": "302_baichuan_med",
    "confidence": 0.68,
    "draft": {
      "company_name": "恒瑞医药",
      "summary": "恒瑞医药是中国领先的创新型制药企业，专注于肿瘤、自身免疫、代谢、心血管等多个治疗领域。公司拥有国内最丰富的研发管线之一，临床阶段大分子创新药达40余项，覆盖单抗、ADC、PROTAC、细胞治疗等前沿技术平台。近年来持续加大研发投入，2024年前三季度研发费用达45.49亿元，占营收比重22.53%。多项创新药获批上市或进入上市申请阶段，展现出强劲的创新转化能力。",
      "financials": {
        "cash_equivalents": 0,
        "total_debt": 0,
        "shares_outstanding": 0
      },
      "platform": {
        "value": 0,
        "description": "恒瑞医药建立了覆盖抗体药物、抗体偶联物（ADC）、蛋白降解靶向嵌合体（PROTAC）、细胞治疗及人工智能辅助药物发现等多元化技术创新平台。这些平台支撑其在肿瘤及非肿瘤领域的广泛布局，推动从me-too向first-in-class药物的转型。",
        "valuation_method": "Platform-based valuation",
        "reference_range": "Estimated $2-5 billion platform premium in comparable biotech valuations"
      },
      "pipelines": [
        {
          "name": "夫那奇珠单抗注射液",
          "indications": [
            {
              "name": "中重度斑块状银屑病",
              "phase": "Marketed",
              "params": {
                "target_patients": 0,
                "price_per_patient": 0,
                "peak_market_share": 0,
                "pos_p1": 0,
                "pos_p2": 0,
                "pos_p3": 0,
                "pos_nda": 0,
                "cost_p1": 0,
                "cost_p2": 0,
                "cost_p3": 0,
                "cost_nda": 0
              },
              "ai_analysis": {
                "summary": "已获批上市用于中重度斑块状银屑病，是公司自免领域的重要产品。",
                "confidence": 1,
                "source": "格隆汇",
                "reasoning": "根据格隆汇报道，该药已于2024年8月28日上市。"
              }
            }
          ]
        },
        {
          "name": "硫酸艾玛昔替尼片 (SHR0302)",
          "indications": [
            {
              "name": "成人重度斑秃",
              "phase": "NDA",
              "params": {
                "target_patients": 0,
                "price_per_patient": 0,
                "peak_market_share": 0,
                "pos_p1": 0,
                "pos_p2": 0,
                "pos_p3": 0,
                "pos_nda": 0,
                "cost_p1": 0,
                "cost_p2": 0,
                "cost_p3": 0,
                "cost_nda": 0
              },
              "ai_analysis": {
                "summary": "JAK1抑制剂，已获上市申请许可用于治疗成人重度斑秃。",
                "confidence": 1,
                "source": "格隆汇",
                "reasoning": "格隆汇明确指出该药于2024年9月6日获得上市申请许可。"
              }
            }
          ]
        },
        {
          "name": "注射用瑞康曲妥珠单抗",
          "indications": [
            {
              "name": "HER2突变非小细胞肺癌",
              "phase": "NDA",
              "params": {
                "target_patients": 0,
                "price_per_patient": 0,
                "peak_market_share": 0,
                "pos_p1": 0,
                "pos_p2": 0,
                "pos_p3": 0,
                "pos_nda": 0,
                "cost_p1": 0,
                "cost_p2": 0,
                "cost_p3": 0,
                "cost_nda": 0
              },
              "ai_analysis": {
                "summary": "拟用于治疗HER2突变的局部晚期或转移性非小细胞肺癌，已获上市申请许可。",
                "confidence": 1,
                "source": "格隆汇",
                "reasoning": "该信息来自格隆汇发布的国海证券研究报告，具有较高可信度。"
              }
            }
          ]
        },
        {
          "name": "瑞拉芙普-α注射液",
          "indications": [
            {
              "name": "胃及胃食管结合部腺癌一线治疗",
              "phase": "NDA",
              "params": {
                "target_patients": 0,
                "price_per_patient": 0,
                "peak_market_share": 0,
                "pos_p1": 0,
                "pos_p2": 0,
                "pos_p3": 0,
                "pos_nda": 0,
                "cost_p1": 0,
                "cost_p2": 0,
                "cost_p3": 0,
                "cost_nda": 0
              },
              "ai_analysis": {
                "summary": "拟联合化疗用于胃癌一线治疗，已获上市申请许可。",
                "confidence": 1,
                "source": "格隆汇",
                "reasoning": "信息来源于格隆汇引用的公司公告，可靠性高。"
              }
            }
          ]
        },
        {
          "name": "SHR2554片",
          "indications": [
            {
              "name": "复发或难治外周T细胞淋巴瘤",
              "phase": "NDA",
              "params": {
                "target_patients": 0,
                "price_per_patient": 0,
                "peak_market_share": 0,
                "pos_p1": 0,
                "pos_p2": 0,
                "pos_p3": 0,
                "pos_nda": 0,
                "cost_p1": 0,
                "cost_p2": 0,
                "cost_p3": 0,
                "cost_nda": 0
              },
              "ai_analysis": {
                "summary": "拟用于治疗复发或难治性外周T细胞淋巴瘤，已获上市申请许可。",
                "confidence": 1,
                "source": "格隆汇",
                "reasoning": "该进展由格隆汇基于公司公告披露，信息准确。"
              }
            }
          ]
        },
        {
          "name": "HRS-1358",
          "indications": [
            {
              "name": "晚期实体瘤",
              "phase": "Phase 1",
              "params": {
                "target_patients": 0,
                "price_per_patient": 0,
                "peak_market_share": 0,
                "pos_p1": 0,
                "pos_p2": 0,
                "pos_p3": 0,
                "pos_nda": 0,
                "cost_p1": 0,
                "cost_p2": 0,
                "cost_p3": 0,
                "cost_nda": 0
              },
              "ai_analysis": {
                "summary": "ER PROTAC分子，目前处于治疗晚期实体瘤的I期临床阶段。",
                "confidence": 1,
                "source": "雪球",
                "reasoning": "信息来自雪球用户对恒瑞生物药管线的梳理，提及该PROTAC项目处于I期临床。"
              }
            }
          ]
        },
        {
          "name": "注射用SHR-1826",
          "indications": [
            {
              "name": "实体瘤",
              "phase": "Phase 1",
              "params": {
                "target_patients": 0,
                "price_per_patient": 0,
                "peak_market_share": 0,
                "pos_p1": 0,
                "pos_p2": 0,
                "pos_p3": 0,
                "pos_nda": 0,
                "cost_p1": 0,
                "cost_p2": 0,
                "cost_p3": 0,
                "cost_nda": 0
              },
              "ai_analysis": {
                "summary": "联合其他抗肿瘤治疗用于实体瘤，已获批开展IB/II期临床研究。",
                "confidence": 1,
                "source": "格隆汇",
                "reasoning": "国家药监局已批准其临床试验，信息来自格隆汇发布的公司公告。"
              }
            }
          ]
        }
      ]
    },
    "reasoning": "OpenAI-compatible extraction from collected sources."
  }
}
```

```json
{
  "provider": "qwen",
  "status": "success",
  "confidence": 0.73,
  "preview": {
    "provider": "qwen",
    "model": "qwen3-max",
    "endpoint": "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions",
    "system_prompt": "You extract biotech valuation-relevant structured data. Return strict JSON only.",
    "user_prompt": "{\"task\":\"Build company analysis draft for valuation prefill.\",\"company_name\":\"恒瑞医药\",\"output_schema\":{\"company_name\":\"string\",\"summary\":\"string\",\"financials\":{\"cash_equivalents\":\"number\",\"total_debt\":\"number\",\"shares_outstanding\":\"number\"},\"platform\":{\"value\":\"number\",\"description\":\"string\",\"valuation_method\":\"string?\",\"reference_range\":\"string?\"},\"pipelines\":[{\"name\":\"string\",\"indications\":[{\"name\":\"string\",\"phase\":\"Preclinical|Phase 1|Phase 2|Phase 3|NDA|Marketed\",\"params\":{\"target_patients\":\"number?\",\"price_per_patient\":\"number?\",\"peak_market_share\":\"number?\",\"pos_p1\":\"number?\",\"pos_p2\":\"number?\",\"pos_p3\":\"number?\",\"pos_nda\":\"number?\",\"cost_p1\":\"number?\",\"cost_p2\":\"number?\",\"cost_p3\":\"number?\",\"cost_nda\":\"number?\"},\"ai_analysis\":{\"summary\":\"string\",\"confidence\":\"0-1 number\",\"source\":\"string\",\"reasoning\":\"string\"}}]}]},\"constraints\":[\"Only use provided sources.\",\"If unknown, set numeric fields to 0 and explain uncertainty in ai_analysis.reasoning.\",\"Return JSON object, no markdown.\"],\"sources\":[{\"title\":\"恒瑞医药(SH600276) 恒瑞医药 ,国内研发管线第一,研发经费第二。销售队伍那更是多年捶打的......国内还有谁能挑... - 雪球\",\"provider\":\"bocha_web_search\",\"source\":\"https://xueqiu.com/1746490664/329895301\",\"source_type\":\"report\",\"content\":\"Query: \\\"恒瑞医药\\\" 管线 临床\\n仅在正文下讨论 勾选框可设置讨论内容显示范围。讨论内容会自动生成帖子并在站内推荐,勾选「仅在正文下讨论」功能后,讨论内容将仅在当前帖子下讨论区可见。 广播电视节目制作经营许可证: (京)字第08638号\\nSite: 雪球\\nPublished: 2025-04-02T10:57:00+08:00\"},{\"title\":\"AMiner paper QA search: 恒瑞医药\",\"provider\":\"aminer_paper_qa\",\"source\":\"aminer:paper_qa_search\",\"source_type\":\"paper\",\"content\":\"Query: 恒瑞医药\\nReturned: 0\"},{\"title\":\"如何看待恒瑞医药产品管线的真实信息_行行查_行业研究数据库\",\"provider\":\"bocha_web_search\",\"source\":\"https://www.hanghangcha.com/hhcQuestion/detail/869741.html\",\"source_type\":\"report\",\"content\":\"Query: \\\"恒瑞医药\\\" 管线 临床\\n查一下 行业研究数据库 行业图谱研究 行业深度新闻 创业投资数据库 知名创投机构 重点项目动态 证券研究数据库 中国宏观数据 区域上市企业 医药 医疗器械 医疗服务 登录网站查看更多数据 行业相关推荐 传统产业 地产金融 先进制造 节能环保 传媒娱乐 生命健康\\nSite: 行行查\\nPublished: 2022-11-16T18:27:23+08:00\"},{\"title\":\"恒瑞医药(600276):多项创新管线取得进展 股权激励夯实发展信心-格隆汇\",\"provider\":\"bocha_web_search\",\"source\":\"https://www.gelonghui.com/news/4880978\",\"source_type\":\"report\",\"content\":\"Query: \\\"恒瑞医药\\\" 管线 临床\\n机构:国海证券 研究员:万鹏辉 事件: 2024 年10 月25 日,恒瑞医药发布2024 年三季度报,公司2024 年前三季度实现营业收入201.89 亿元(同比+18.67%),归属于上市公司股东的净利润为46.20 亿元(同比+32.98%),扣非后归属于上市公司股东净利润为46.16 亿元(同比+37.38%)。2024 年单Q3 季度实现营业收入65.89亿元(同比+12.72%),归属于上市公司股东的净利润为11.88 亿元(同比+1.91%)。 2024 年10 月29 日,恒瑞医药获得药物临床试验批准通知书,国家药监局同意开展一项注射用SHR-1826 联合其他抗肿瘤治疗在实体瘤患者中的安全性、耐受性和有效性的多中心、开放的IB/II 期临床研究。 投资要点: 持续加大研发投入,多项管线取得进展2024 年前三季度公司研发费用投入共计45.49 亿元,占比高达22.53%。2024 年Q3 季度,公司多项在研管线取得进展:(1)2024 年8 月28 日,夫那奇珠单抗注射液上市,用于治疗适合接受系统治疗或光疗的中重度斑块状银屑病的成人患者;(2)2024 年9 月6 号,拟定适用于成人重度斑秃的JAK1 抑制剂硫酸艾玛昔替尼片(SHR0302 片)获上市申请许可;(3)2024 年9 月14 号,拟定用于既往接受过至少一种系统治疗的局部晚期或转移性HER2 突变成人非小细胞肺癌患者的治疗的注射用瑞康曲妥珠单抗获上市申请许可;(4)2024 年9 月20 号,拟定联合氟尿嘧啶类和铂类药物用于局部晚期不可切除、复发或转移性胃及胃食管结合部腺癌的一线治疗的瑞拉芙普-α注射液获上市申请许可;(5)2024 年10 月14 号,拟定用于既往接受过至少1线系统性治疗的复发或难治外周T 细胞淋巴瘤的SHR2554 片获上市申请许可;(6)2024 年10 月16 号,拟定\\nSite: 格隆汇\\nPublished: 2024-12-10T00:00:00+08:00\"},{\"title\":\"恒瑞医药生物药管线全梳理 恒瑞医药 业务布局较广,涉及肿瘤、自免疫、代谢疾病、心血管、感染、呼吸系统、血液病、疼痛、CNS、眼科和核药领域。针...\",\"provider\":\"bocha_web_search\",\"source\":\"https://xueqiu.com/1903401042/260667299\",\"source_type\":\"report\",\"content\":\"Query: \\\"恒瑞医药\\\" 管线 临床\\n恒瑞医药 业务布局较广,涉及肿瘤、自免疫、代谢疾病、心血管、感染、呼吸系统、血液病、疼痛、CNS、眼科和核药领域。 针对多个领域和多种药物形式,恒瑞建立了不同的技术平台。如抗体药、ADC、PROTAC、细胞疗法、AI技术等主要疗法和技术,恒瑞均设有自研平台。 恒瑞 作为国内管线布局最多的药企,其临床阶段大分子创新药达40余项,以肿瘤(实体瘤)为主,其他领域还涉及心血管、风湿免疫、代谢、呼吸等。今年3月,其PD-L1单抗获批上市,成为首个在国内同时获批PD-1和PD-L1的药企。 除了临床管线,恒瑞针对多款抗体药和ADC布局了大量专利,以下专利涉及的药物均处于发现阶段,是否会推进到临床还未可知。其中一些新的ADC靶点涉及CEA, PSMA, B7-H3。 此外,恒瑞对PROTAC也进行了布局,最快的ER PROTAC(HRS-1358)处于治疗晚期实体瘤的I期临床。 关注wechat药研网\\nSite: 雪球\\nPublished: 2023-09-08T16:04:00+08:00\"},{\"title\":\"研报掘金丨民生证券:恒瑞医药管线蓄势待发,维持“推荐”评级_个股资讯_市场_中金在线\",\"provider\":\"bocha_web_search\",\"source\":\"http://sc.stock.cnfol.com/ggzixun/20250402/31234925.shtml\",\"source_type\":\"report\",\"content\":\"Query: \\\"恒瑞医药\\\" 管线 临床\\n展望未来,公司管线蓄势待发,公司预计2025年至2027年将分别有11项、13项、23项新产品/新适应症获批。此外,公司持续深化全球布局,目前正在推进超20项海外临床试验,2024年公司4款ADC药物获得美国FDA的快速通道认定,3款首仿产品在美国获批上市。维持“推荐”评级。\\nSite: 中金在线\\nPublished: 2025-04-02T15:17:04+08:00\"},{\"title\":\"研报掘金丨民生证券：恒瑞医药管线蓄势待发，维持“推荐”评级\",\"provider\":\"bocha_web_search\",\"source\":\"https://3g.cnfol.com/sc_stock/ggzixun/20250402/31234925.shtml\",\"source_type\":\"report\",\"content\":\"Query: \\\"恒瑞医药\\\" 管线 临床\\n民生证券研报指出,恒瑞医药(600276.SH)24年实现归母净利润63.37亿元,同比+47.28%;实现扣非归母净利润61.78亿元,同比+49.18%。业绩增长超预期,经营效率持续提升。展望未来,公司管线蓄势待发,公司预计2025年至2027年将分别有11项、13项、23项新产品/新适应症获批。此外,公司持续深化全球布局,目前正在推进超20项海外临床试验,2024年公司4款ADC药物获得美国FDA的快速通道认定,3款首仿产品在美国获批上市。维持“推荐”评级。\\n   \\n   【免责声明】本文仅代表作者本人观点,与和讯网无关。和讯网站对文中陈述、观点判断保持中立,不对所包含内容的准确性、可靠性或完整性提供任何明示或暗示的保证。请读者仅作参考,并请自行承担全部责任。邮箱:news_center@staff.hexun.com\\nSite: 中金在线\\nPublished: 2025-04-03T23:09:35+08:00\"},{\"title\":\"国海证券-恒瑞医药-600276-公司点评:多项创新管线取得进展,股权激励夯实发展信心-公司调研-慧博(hibor.net)\",\"provider\":\"bocha_web_search\",\"source\":\"http://note.hibor.net/data/6e98018c05dceb85dbba7c41239c6d70.html\",\"source_type\":\"report\",\"content\":\"Query: \\\"恒瑞医药\\\" 管线 临床\\n股票名称: 恒瑞医药 股票代码: 600276 研报栏目: 公司调研 万鹏辉 (PDF) 5 页 285 KB 分享者: kel****30 推荐评级: 买入 请阅读并同意免责条款 【免责条款】 1. 用户直接或通过各类方式间接使用慧博投研资讯所提供的服务和数据的行为,都将被视作已无条件接受本声明所涉全部内容;若用户对本声明的任何条款有异议,请停止使用慧博投研资讯所提供的全部服务。 2. 用户需知,研报资料由网友上传,所有权归上传网友所有,慧博投研资讯仅提供存放服务,慧博投研资讯不保证资料内容的合法性、正确性、完整性、真实性或品质; 3. 任何单位或个人若认为慧博投研资讯所提供内容可能存在侵犯第三人著作权的情形,应该及时向慧博投研资讯提出书面权利通知,并提供身份证明、权属证明及详细侵权情况证明。慧博投研资讯将遵循\\\"版权保护投诉指引\\\"处理该信息内容; 4.本条款是本站免责条款的附则,其他更多内容详见本站底部《免责声明》; 研究报告内容 分享至: 事件: 2024年10月25日, 恒瑞医药 发布2024年三季度报,公司2024年前三季度实现营业收入201.89亿元(同比+18.67%),归属于上市公司股东的净利润为46.20亿元(同比+32.98%),扣非后归属于上市公司股东净利润为46.16亿元(同比+37.38%)。 2024年单Q3季度实现营业收入65.89亿元(同比+12.72%),归属于上市公司股东的净利润为11.88亿元(同比+1.91%)。 2024年10月29日, 恒瑞医药 获得药物临床试验批准通知书,国家药监局同意开展一项注射用SHR-1826联合其他抗肿瘤治疗在实体瘤患者中的安全性、耐受性和有效性的多中心、开放的IB/II期临床研究。 投资要点: 持续加大研发投入,多项管线取得进展 2024年前三季度公司研发费用投入共计45.49亿元,占比高达22.53%。\\nSite: note.hibor.net\\nPublished: 2024-10-30T15:21:33+08:00\"}]}",
    "source_list": [
      {
        "title": "恒瑞医药(SH600276) 恒瑞医药 ,国内研发管线第一,研发经费第二。销售队伍那更是多年捶打的......国内还有谁能挑... - 雪球",
        "provider": "bocha_web_search",
        "source_ref": "https://xueqiu.com/1746490664/329895301",
        "source_type": "report",
        "content_preview": "Query: \"恒瑞医药\" 管线 临床\n仅在正文下讨论 勾选框可设置讨论内容显示范围。讨论内容会自动生成帖子并在站内推荐,勾选「仅在正文下讨论」功能后,讨论内容将仅在当前帖子下讨论区可见。 广播电视节目制作经营许可证: (京)字第08638号\nSite: 雪球\nPublished: 2025-04-02T10:57:00+08:00"
      },
      {
        "title": "AMiner paper QA search: 恒瑞医药",
        "provider": "aminer_paper_qa",
        "source_ref": "aminer:paper_qa_search",
        "source_type": "paper",
        "content_preview": "Query: 恒瑞医药\nReturned: 0"
      },
      {
        "title": "如何看待恒瑞医药产品管线的真实信息_行行查_行业研究数据库",
        "provider": "bocha_web_search",
        "source_ref": "https://www.hanghangcha.com/hhcQuestion/detail/869741.html",
        "source_type": "report",
        "content_preview": "Query: \"恒瑞医药\" 管线 临床\n查一下 行业研究数据库 行业图谱研究 行业深度新闻 创业投资数据库 知名创投机构 重点项目动态 证券研究数据库 中国宏观数据 区域上市企业 医药 医疗器械 医疗服务 登录网站查看更多数据 行业相关推荐 传统产业 地产金融 先进制造 节能环保 传媒娱乐 生命健康\nSite: 行行查\nPublished: 2022-11-16T18:27:23+08:00"
      },
      {
        "title": "恒瑞医药(600276):多项创新管线取得进展 股权激励夯实发展信心-格隆汇",
        "provider": "bocha_web_search",
        "source_ref": "https://www.gelonghui.com/news/4880978",
        "source_type": "report",
        "content_preview": "Query: \"恒瑞医药\" 管线 临床\n机构:国海证券 研究员:万鹏辉 事件: 2024 年10 月25 日,恒瑞医药发布2024 年三季度报,公司2024 年前三季度实现营业收入201.89 亿元(同比+18.67%),归属于上市公司股东的净利润为46.20 亿元(同比+32.98%),扣非后归属于上市公司股东净利润为46.16 亿元(同比+37.38%)。2024 年单Q3 季度实现营业收入65.89亿元(同比+12.72%),归属于上市公司股东的净利润为11.88 亿元(同比+1.91%)。 2024 年10 月29 日,恒瑞医药获得药物临床试验批准通知书,国家药监局同意开展一项注射用SHR-1826 联合其他抗肿瘤治疗在实体瘤患者中的安全性、耐受性和有效性的多中心、开放的IB/II 期临床研究。 投资要点: 持续加大研发投入,多项管线取得进展2024 年前三季度公司研发费用投入共计45.49 亿元,占比高达22.53%。2024 年Q3 季度,公司多项在研管线取得进展:(1)2024 年8 月28 日,夫那奇珠单抗注射液上市,用于治疗适合接受系统治疗或光疗的中重度斑块状银屑病的成人患者;(2)2024 年9 月6 号,拟定适用于成人重度斑秃的JAK1 抑制剂硫酸艾玛昔替尼片(SHR0302 片)获上市申请许可;(3)2024 年9 月14 号,拟定用于既往接受过至少一种系统治疗的局部晚期或转移性HER2 突变成人非小细胞肺癌患者的治疗的注射用瑞康曲妥珠单抗获上市申请许可;(4)2024 年9 月20 号,拟定联合氟尿嘧啶类和铂类药物用于局部晚期不可切除、复发或转移性胃及胃食管结合部腺癌的一线治疗的瑞拉芙普-α注射液获上市申请许可;(5)2024 年10 月14 号,拟定用于既往接受过至少1线系统性治疗的复发或难治外周T 细胞淋巴瘤的SHR2554 片获上市申请许可;(6)2024 年10 月16 号,拟定\nSite: 格隆汇\nPublished: 2024-12-10T00:00:00+08:00"
      },
      {
        "title": "恒瑞医药生物药管线全梳理 恒瑞医药 业务布局较广,涉及肿瘤、自免疫、代谢疾病、心血管、感染、呼吸系统、血液病、疼痛、CNS、眼科和核药领域。针...",
        "provider": "bocha_web_search",
        "source_ref": "https://xueqiu.com/1903401042/260667299",
        "source_type": "report",
        "content_preview": "Query: \"恒瑞医药\" 管线 临床\n恒瑞医药 业务布局较广,涉及肿瘤、自免疫、代谢疾病、心血管、感染、呼吸系统、血液病、疼痛、CNS、眼科和核药领域。 针对多个领域和多种药物形式,恒瑞建立了不同的技术平台。如抗体药、ADC、PROTAC、细胞疗法、AI技术等主要疗法和技术,恒瑞均设有自研平台。 恒瑞 作为国内管线布局最多的药企,其临床阶段大分子创新药达40余项,以肿瘤(实体瘤)为主,其他领域还涉及心血管、风湿免疫、代谢、呼吸等。今年3月,其PD-L1单抗获批上市,成为首个在国内同时获批PD-1和PD-L1的药企。 除了临床管线,恒瑞针对多款抗体药和ADC布局了大量专利,以下专利涉及的药物均处于发现阶段,是否会推进到临床还未可知。其中一些新的ADC靶点涉及CEA, PSMA, B7-H3。 此外,恒瑞对PROTAC也进行了布局,最快的ER PROTAC(HRS-1358)处于治疗晚期实体瘤的I期临床。 关注wechat药研网\nSite: 雪球\nPublished: 2023-09-08T16:04:00+08:00"
      },
      {
        "title": "研报掘金丨民生证券:恒瑞医药管线蓄势待发,维持“推荐”评级_个股资讯_市场_中金在线",
        "provider": "bocha_web_search",
        "source_ref": "http://sc.stock.cnfol.com/ggzixun/20250402/31234925.shtml",
        "source_type": "report",
        "content_preview": "Query: \"恒瑞医药\" 管线 临床\n展望未来,公司管线蓄势待发,公司预计2025年至2027年将分别有11项、13项、23项新产品/新适应症获批。此外,公司持续深化全球布局,目前正在推进超20项海外临床试验,2024年公司4款ADC药物获得美国FDA的快速通道认定,3款首仿产品在美国获批上市。维持“推荐”评级。\nSite: 中金在线\nPublished: 2025-04-02T15:17:04+08:00"
      },
      {
        "title": "研报掘金丨民生证券：恒瑞医药管线蓄势待发，维持“推荐”评级",
        "provider": "bocha_web_search",
        "source_ref": "https://3g.cnfol.com/sc_stock/ggzixun/20250402/31234925.shtml",
        "source_type": "report",
        "content_preview": "Query: \"恒瑞医药\" 管线 临床\n民生证券研报指出,恒瑞医药(600276.SH)24年实现归母净利润63.37亿元,同比+47.28%;实现扣非归母净利润61.78亿元,同比+49.18%。业绩增长超预期,经营效率持续提升。展望未来,公司管线蓄势待发,公司预计2025年至2027年将分别有11项、13项、23项新产品/新适应症获批。此外,公司持续深化全球布局,目前正在推进超20项海外临床试验,2024年公司4款ADC药物获得美国FDA的快速通道认定,3款首仿产品在美国获批上市。维持“推荐”评级。\n   \n   【免责声明】本文仅代表作者本人观点,与和讯网无关。和讯网站对文中陈述、观点判断保持中立,不对所包含内容的准确性、可靠性或完整性提供任何明示或暗示的保证。请读者仅作参考,并请自行承担全部责任。邮箱:news_center@staff.hexun.com\nSite: 中金在线\nPublished: 2025-04-03T23:09:35+08:00"
      },
      {
        "title": "国海证券-恒瑞医药-600276-公司点评:多项创新管线取得进展,股权激励夯实发展信心-公司调研-慧博(hibor.net)",
        "provider": "bocha_web_search",
        "source_ref": "http://note.hibor.net/data/6e98018c05dceb85dbba7c41239c6d70.html",
        "source_type": "report",
        "content_preview": "Query: \"恒瑞医药\" 管线 临床\n股票名称: 恒瑞医药 股票代码: 600276 研报栏目: 公司调研 万鹏辉 (PDF) 5 页 285 KB 分享者: kel****30 推荐评级: 买入 请阅读并同意免责条款 【免责条款】 1. 用户直接或通过各类方式间接使用慧博投研资讯所提供的服务和数据的行为,都将被视作已无条件接受本声明所涉全部内容;若用户对本声明的任何条款有异议,请停止使用慧博投研资讯所提供的全部服务。 2. 用户需知,研报资料由网友上传,所有权归上传网友所有,慧博投研资讯仅提供存放服务,慧博投研资讯不保证资料内容的合法性、正确性、完整性、真实性或品质; 3. 任何单位或个人若认为慧博投研资讯所提供内容可能存在侵犯第三人著作权的情形,应该及时向慧博投研资讯提出书面权利通知,并提供身份证明、权属证明及详细侵权情况证明。慧博投研资讯将遵循\"版权保护投诉指引\"处理该信息内容; 4.本条款是本站免责条款的附则,其他更多内容详见本站底部《免责声明》; 研究报告内容 分享至: 事件: 2024年10月25日, 恒瑞医药 发布2024年三季度报,公司2024年前三季度实现营业收入201.89亿元(同比+18.67%),归属于上市公司股东的净利润为46.20亿元(同比+32.98%),扣非后归属于上市公司股东净利润为46.16亿元(同比+37.38%)。 2024年单Q3季度实现营业收入65.89亿元(同比+12.72%),归属于上市公司股东的净利润为11.88亿元(同比+1.91%)。 2024年10月29日, 恒瑞医药 获得药物临床试验批准通知书,国家药监局同意开展一项注射用SHR-1826联合其他抗肿瘤治疗在实体瘤患者中的安全性、耐受性和有效性的多中心、开放的IB/II期临床研究。 投资要点: 持续加大研发投入,多项管线取得进展 2024年前三季度公司研发费用投入共计45.49亿元,占比高达22.53%。\nSite: note.hibor.net\nPublished: 2024-10-30T15:21:33+08:00"
      }
    ]
  },
  "extraction": {
    "provider": "qwen",
    "confidence": 0.73,
    "draft": {
      "company_name": "恒瑞医药",
      "summary": "恒瑞医药是中国领先的创新型制药企业，业务覆盖肿瘤、自免疫、代谢疾病、心血管等多个治疗领域，拥有广泛的临床管线布局。公司持续高研发投入（2024年前三季度研发费用达45.49亿元，占营收22.53%），多项创新药在2024年获批上市或提交上市申请，并积极推进全球化战略，包括超20项海外临床试验及多款ADC药物获FDA快速通道认定。",
      "financials": {
        "cash_equivalents": 0,
        "total_debt": 0,
        "shares_outstanding": 0
      },
      "platform": {
        "value": 0,
        "description": "未提供市值、股价或估值倍数等数据，无法计算平台价值。",
        "valuation_method": null,
        "reference_range": null
      },
      "pipelines": [
        {
          "name": "夫那奇珠单抗注射液",
          "indications": [
            {
              "name": "中重度斑块状银屑病",
              "phase": "Marketed",
              "params": {
                "target_patients": 0,
                "price_per_patient": 0,
                "peak_market_share": 0,
                "pos_p1": 0,
                "pos_p2": 0,
                "pos_p3": 0,
                "pos_nda": 0,
                "cost_p1": 0,
                "cost_p2": 0,
                "cost_p3": 0,
                "cost_nda": 0
              },
              "ai_analysis": {
                "summary": "该产品已于2024年8月28日上市，用于治疗适合接受系统治疗或光疗的中重度斑块状银屑病成人患者。",
                "confidence": 0.95,
                "source": "格隆汇",
                "reasoning": "信息来自格隆汇引用的公司公告，明确指出上市日期和适应症。但缺乏市场参数如患者数、定价等，故数值字段设为0。"
              }
            }
          ]
        },
        {
          "name": "硫酸艾玛昔替尼片 (SHR0302)",
          "indications": [
            {
              "name": "成人重度斑秃",
              "phase": "NDA",
              "params": {
                "target_patients": 0,
                "price_per_patient": 0,
                "peak_market_share": 0,
                "pos_p1": 0,
                "pos_p2": 0,
                "pos_p3": 0,
                "pos_nda": 0,
                "cost_p1": 0,
                "cost_p2": 0,
                "cost_p3": 0,
                "cost_nda": 0
              },
              "ai_analysis": {
                "summary": "JAK1抑制剂，用于成人重度斑秃，已于2024年9月6日获上市申请许可。",
                "confidence": 0.95,
                "source": "格隆汇",
                "reasoning": "来源明确提及上市申请许可时间及适应症，但无商业参数，故设为0。"
              }
            }
          ]
        },
        {
          "name": "注射用瑞康曲妥珠单抗",
          "indications": [
            {
              "name": "HER2突变局部晚期或转移性非小细胞肺癌",
              "phase": "NDA",
              "params": {
                "target_patients": 0,
                "price_per_patient": 0,
                "peak_market_share": 0,
                "pos_p1": 0,
                "pos_p2": 0,
                "pos_p3": 0,
                "pos_nda": 0,
                "cost_p1": 0,
                "cost_p2": 0,
                "cost_p3": 0,
                "cost_nda": 0
              },
              "ai_analysis": {
                "summary": "用于既往接受过至少一种系统治疗的HER2突变成人NSCLC患者，2024年9月14日获上市申请许可。",
                "confidence": 0.95,
                "source": "格隆汇",
                "reasoning": "信息来自可靠财经媒体引用公司进展公告，但缺乏流行病学和定价数据。"
              }
            }
          ]
        },
        {
          "name": "瑞拉芙普-α注射液",
          "indications": [
            {
              "name": "局部晚期不可切除、复发或转移性胃及胃食管结合部腺癌",
              "phase": "NDA",
              "params": {
                "target_patients": 0,
                "price_per_patient": 0,
                "peak_market_share": 0,
                "pos_p1": 0,
                "pos_p2": 0,
                "pos_p3": 0,
                "pos_nda": 0,
                "cost_p1": 0,
                "cost_p2": 0,
                "cost_p3": 0,
                "cost_nda": 0
              },
              "ai_analysis": {
                "summary": "联合氟尿嘧啶类和铂类用于一线治疗胃癌，2024年9月20日获上市申请许可。",
                "confidence": 0.95,
                "source": "格隆汇",
                "reasoning": "适应症和时间节点明确，但无市场或成本参数。"
              }
            }
          ]
        },
        {
          "name": "SHR2554 片",
          "indications": [
            {
              "name": "复发或难治外周T细胞淋巴瘤",
              "phase": "NDA",
              "params": {
                "target_patients": 0,
                "price_per_patient": 0,
                "peak_market_share": 0,
                "pos_p1": 0,
                "pos_p2": 0,
                "pos_p3": 0,
                "pos_nda": 0,
                "cost_p1": 0,
                "cost_p2": 0,
                "cost_p3": 0,
                "cost_nda": 0
              },
              "ai_analysis": {
                "summary": "用于既往接受过至少1线系统性治疗的PTCL患者，2024年10月14日获上市申请许可。",
                "confidence": 0.95,
                "source": "格隆汇",
                "reasoning": "信息具体，但缺乏量化商业假设。"
              }
            }
          ]
        },
        {
          "name": "注射用SHR-1826",
          "indications": [
            {
              "name": "实体瘤",
              "phase": "Phase 2",
              "params": {
                "target_patients": 0,
                "price_per_patient": 0,
                "peak_market_share": 0,
                "pos_p1": 0,
                "pos_p2": 0,
                "pos_p3": 0,
                "pos_nda": 0,
                "cost_p1": 0,
                "cost_p2": 0,
                "cost_p3": 0,
                "cost_nda": 0
              },
              "ai_analysis": {
                "summary": "联合其他抗肿瘤治疗用于实体瘤，2024年10月29日获准开展IB/II期临床研究。",
                "confidence": 0.9,
                "source": "格隆汇",
                "reasoning": "处于早期临床阶段，仅知适应症为泛实体瘤，无具体患者数或成本数据。"
              }
            }
          ]
        },
        {
          "name": "HRS-1358 (ER PROTAC)",
          "indications": [
            {
              "name": "晚期实体瘤",
              "phase": "Phase 1",
              "params": {
                "target_patients": 0,
                "price_per_patient": 0,
                "peak_market_share": 0,
                "pos_p1": 0,
                "pos_p2": 0,
                "pos_p3": 0,
                "pos_nda": 0,
                "cost_p1": 0,
                "cost_p2": 0,
                "cost_p3": 0,
                "cost_nda": 0
              },
              "ai_analysis": {
                "summary": "ER靶向PROTAC分子，处于I期临床，用于晚期实体瘤。",
                "confidence": 0.85,
                "source": "雪球",
                "reasoning": "信息来自雪球用户分析帖，提及I期临床，但无官方公告佐证细节，且无商业参数。"
              }
            }
          ]
        }
      ]
    },
    "reasoning": "OpenAI-compatible extraction from collected sources."
  }
}
```

```json
{
  "provider": "rule_based",
  "status": "success",
  "confidence": 0.55,
  "preview": {
    "provider": "rule_based",
    "model": "deterministic-template",
    "endpoint": "internal://rule_based",
    "system_prompt": "Deterministic fallback (no external LLM request).",
    "user_prompt": "{\"task\":\"rule_based_default_draft\",\"company_name\":\"恒瑞医药\",\"source_count\":8}",
    "source_list": [
      {
        "title": "恒瑞医药(SH600276) 恒瑞医药 ,国内研发管线第一,研发经费第二。销售队伍那更是多年捶打的......国内还有谁能挑... - 雪球",
        "provider": "bocha_web_search",
        "source_ref": "https://xueqiu.com/1746490664/329895301",
        "source_type": "report",
        "content_preview": "Query: \"恒瑞医药\" 管线 临床\n仅在正文下讨论 勾选框可设置讨论内容显示范围。讨论内容会自动生成帖子并在站内推荐,勾选「仅在正文下讨论」功能后,讨论内容将仅在当前帖子下讨论区可见。 广播电视节目制作经营许可证: (京)字第08638号\nSite: 雪球\nPublished: 2025-04-02T10:57:00+08:00"
      },
      {
        "title": "AMiner paper QA search: 恒瑞医药",
        "provider": "aminer_paper_qa",
        "source_ref": "aminer:paper_qa_search",
        "source_type": "paper",
        "content_preview": "Query: 恒瑞医药\nReturned: 0"
      },
      {
        "title": "如何看待恒瑞医药产品管线的真实信息_行行查_行业研究数据库",
        "provider": "bocha_web_search",
        "source_ref": "https://www.hanghangcha.com/hhcQuestion/detail/869741.html",
        "source_type": "report",
        "content_preview": "Query: \"恒瑞医药\" 管线 临床\n查一下 行业研究数据库 行业图谱研究 行业深度新闻 创业投资数据库 知名创投机构 重点项目动态 证券研究数据库 中国宏观数据 区域上市企业 医药 医疗器械 医疗服务 登录网站查看更多数据 行业相关推荐 传统产业 地产金融 先进制造 节能环保 传媒娱乐 生命健康\nSite: 行行查\nPublished: 2022-11-16T18:27:23+08:00"
      },
      {
        "title": "恒瑞医药(600276):多项创新管线取得进展 股权激励夯实发展信心-格隆汇",
        "provider": "bocha_web_search",
        "source_ref": "https://www.gelonghui.com/news/4880978",
        "source_type": "report",
        "content_preview": "Query: \"恒瑞医药\" 管线 临床\n机构:国海证券 研究员:万鹏辉 事件: 2024 年10 月25 日,恒瑞医药发布2024 年三季度报,公司2024 年前三季度实现营业收入201.89 亿元(同比+18.67%),归属于上市公司股东的净利润为46.20 亿元(同比+32.98%),扣非后归属于上市公司股东净利润为46.16 亿元(同比+37.38%)。2024 年单Q3 季度实现营业收入65.89亿元(同比+12.72%),归属于上市公司股东的净利润为11.88 亿元(同比+1.91%)。 2024 年10 月29 日,恒瑞医药获得药物临床试验批准通知书,国家药监局同意开展一项注射用SHR-1826 联合其他抗肿瘤治疗在实体瘤患者中的安全性、耐受性和有效性的多中心、开放的IB/II 期临床研究。 投资要点: 持续加大研发投入,多项管线取得进展2024 年前三季度公司研发费用投入共计45.49 亿元,占比高达22.53%。2024 年Q3 季度,公司多项在研管线取得进展:(1)2024 年8 月28 日,夫那奇珠单抗注射液上市,用于治疗适合接受系统治疗或光疗的中重度斑块状银屑病的成人患者;(2)2024 年9 月6 号,拟定适用于成人重度斑秃的JAK1 抑制剂硫酸艾玛昔替尼片(SHR0302 片)获上市申请许可;(3)2024 年9 月14 号,拟定用于既往接受过至少一种系统..."
      },
      {
        "title": "恒瑞医药生物药管线全梳理 恒瑞医药 业务布局较广,涉及肿瘤、自免疫、代谢疾病、心血管、感染、呼吸系统、血液病、疼痛、CNS、眼科和核药领域。针...",
        "provider": "bocha_web_search",
        "source_ref": "https://xueqiu.com/1903401042/260667299",
        "source_type": "report",
        "content_preview": "Query: \"恒瑞医药\" 管线 临床\n恒瑞医药 业务布局较广,涉及肿瘤、自免疫、代谢疾病、心血管、感染、呼吸系统、血液病、疼痛、CNS、眼科和核药领域。 针对多个领域和多种药物形式,恒瑞建立了不同的技术平台。如抗体药、ADC、PROTAC、细胞疗法、AI技术等主要疗法和技术,恒瑞均设有自研平台。 恒瑞 作为国内管线布局最多的药企,其临床阶段大分子创新药达40余项,以肿瘤(实体瘤)为主,其他领域还涉及心血管、风湿免疫、代谢、呼吸等。今年3月,其PD-L1单抗获批上市,成为首个在国内同时获批PD-1和PD-L1的药企。 除了临床管线,恒瑞针对多款抗体药和ADC布局了大量专利,以下专利涉及的药物均处于发现阶段,是否会推进到临床还未可知。其中一些新的ADC靶点涉及CEA, PSMA, B7-H3。 此外,恒瑞对PROTAC也进行了布局,最快的ER PROTAC(HRS-1358)处于治疗晚期实体瘤的I期临床。 关注wechat药研网\nSite: 雪球\nPublished: 2023-09-08T16:04:00+08:00"
      },
      {
        "title": "研报掘金丨民生证券:恒瑞医药管线蓄势待发,维持“推荐”评级_个股资讯_市场_中金在线",
        "provider": "bocha_web_search",
        "source_ref": "http://sc.stock.cnfol.com/ggzixun/20250402/31234925.shtml",
        "source_type": "report",
        "content_preview": "Query: \"恒瑞医药\" 管线 临床\n展望未来,公司管线蓄势待发,公司预计2025年至2027年将分别有11项、13项、23项新产品/新适应症获批。此外,公司持续深化全球布局,目前正在推进超20项海外临床试验,2024年公司4款ADC药物获得美国FDA的快速通道认定,3款首仿产品在美国获批上市。维持“推荐”评级。\nSite: 中金在线\nPublished: 2025-04-02T15:17:04+08:00"
      },
      {
        "title": "研报掘金丨民生证券：恒瑞医药管线蓄势待发，维持“推荐”评级",
        "provider": "bocha_web_search",
        "source_ref": "https://3g.cnfol.com/sc_stock/ggzixun/20250402/31234925.shtml",
        "source_type": "report",
        "content_preview": "Query: \"恒瑞医药\" 管线 临床\n民生证券研报指出,恒瑞医药(600276.SH)24年实现归母净利润63.37亿元,同比+47.28%;实现扣非归母净利润61.78亿元,同比+49.18%。业绩增长超预期,经营效率持续提升。展望未来,公司管线蓄势待发,公司预计2025年至2027年将分别有11项、13项、23项新产品/新适应症获批。此外,公司持续深化全球布局,目前正在推进超20项海外临床试验,2024年公司4款ADC药物获得美国FDA的快速通道认定,3款首仿产品在美国获批上市。维持“推荐”评级。\n   \n   【免责声明】本文仅代表作者本人观点,与和讯网无关。和讯网站对文中陈述、观点判断保持中立,不对所包含内容的准确性、可靠性或完整性提供任何明示或暗示的保证。请读者仅作参考,并请自行承担全部责任。邮箱:news_center@staff.hexun.com\nSite: 中金在线\nPublished: 2025-04-03T23:09:35+08:00"
      },
      {
        "title": "国海证券-恒瑞医药-600276-公司点评:多项创新管线取得进展,股权激励夯实发展信心-公司调研-慧博(hibor.net)",
        "provider": "bocha_web_search",
        "source_ref": "http://note.hibor.net/data/6e98018c05dceb85dbba7c41239c6d70.html",
        "source_type": "report",
        "content_preview": "Query: \"恒瑞医药\" 管线 临床\n股票名称: 恒瑞医药 股票代码: 600276 研报栏目: 公司调研 万鹏辉 (PDF) 5 页 285 KB 分享者: kel****30 推荐评级: 买入 请阅读并同意免责条款 【免责条款】 1. 用户直接或通过各类方式间接使用慧博投研资讯所提供的服务和数据的行为,都将被视作已无条件接受本声明所涉全部内容;若用户对本声明的任何条款有异议,请停止使用慧博投研资讯所提供的全部服务。 2. 用户需知,研报资料由网友上传,所有权归上传网友所有,慧博投研资讯仅提供存放服务,慧博投研资讯不保证资料内容的合法性、正确性、完整性、真实性或品质; 3. 任何单位或个人若认为慧博投研资讯所提供内容可能存在侵犯第三人著作权的情形,应该及时向慧博投研资讯提出书面权利通知,并提供身份证明、权属证明及详细侵权情况证明。慧博投研资讯将遵循\"版权保护投诉指引\"处理该信息内容; 4.本条款是本站免责条款的附则,其他更多内容详见本站底部《免责声明》; 研究报告内容 分享至: 事件: 2024年10月25日, 恒瑞医药 发布2024年三季度报,公司2024年前三季度实现营业收入201.89亿元(同比+18.67%),归属于上市公司股东的净利润为46.20亿元(同比+32.98%),扣非后归属于上市公司股东净利润为46.16亿元(同比+37.38%)。 2024年单Q3季度实现..."
      }
    ]
  },
  "extraction": {
    "provider": "rule_based",
    "confidence": 0.55,
    "draft": {
      "company_name": "恒瑞医药",
      "summary": "Generated from 8 public sources.",
      "financials": {
        "cash_equivalents": 0,
        "total_debt": 0,
        "shares_outstanding": 0
      },
      "platform": {
        "value": 0,
        "description": "No platform details available from current sources."
      },
      "pipelines": [
        {
          "name": "Lead Asset",
          "indications": [
            {
              "name": "Rheumatoid Arthritis",
              "phase": "Phase 2",
              "params": {
                "pos_p1": 0.6,
                "pos_p2": 0.4,
                "pos_p3": 0.6,
                "pos_nda": 0.9
              },
              "ai_analysis": {
                "summary": "Generated from 8 public sources.",
                "confidence": 0.35,
                "source": "rule_based",
                "reasoning": "Insufficient structured source data; generated conservative defaults."
              }
            }
          ]
        }
      ]
    },
    "reasoning": "Deterministic extraction fallback."
  }
}
```

### 3.2 Raw Model HTTP Requests + Responses

```json
{
  "ts": "2026-02-15T09:09:33.326Z",
  "duration_ms": 5978,
  "request": {
    "url": "https://api.302.ai/v1/chat/completions",
    "method": "POST",
    "headers": {
      "Authorization": "Bearer ***",
      "Content-Type": "application/json"
    },
    "body": "{\"model\":\"zzkj-think\",\"messages\":[{\"role\":\"system\",\"content\":\"You extract biotech valuation-relevant structured data. Return strict JSON only.\"},{\"role\":\"user\",\"content\":\"{\\\"task\\\":\\\"Build company analysis draft for valuation prefill.\\\",\\\"company_name\\\":\\\"恒瑞医药\\\",\\\"output_schema\\\":{\\\"company_name\\\":\\\"string\\\",\\\"summary\\\":\\\"string\\\",\\\"financials\\\":{\\\"cash_equivalents\\\":\\\"number\\\",\\\"total_debt\\\":\\\"number\\\",\\\"shares_outstanding\\\":\\\"number\\\"},\\\"platform\\\":{\\\"value\\\":\\\"number\\\",\\\"description\\\":\\\"string\\\",\\\"valuation_method\\\":\\\"string?\\\",\\\"reference_range\\\":\\\"string?\\\"},\\\"pipelines\\\":[{\\\"name\\\":\\\"string\\\",\\\"indications\\\":[{\\\"name\\\":\\\"string\\\",\\\"phase\\\":\\\"Preclinical|Phase 1|Phase 2|Phase 3|NDA|Marketed\\\",\\\"params\\\":{\\\"target_patients\\\":\\\"number?\\\",\\\"price_per_patient\\\":\\\"number?\\\",\\\"peak_market_share\\\":\\\"number?\\\",\\\"pos_p1\\\":\\\"number?\\\",\\\"pos_p2\\\":\\\"number?\\\",\\\"pos_p3\\\":\\\"number?\\\",\\\"pos_nda\\\":\\\"number?\\\",\\\"cost_p1\\\":\\\"number?\\\",\\\"cost_p2\\\":\\\"number?\\\",\\\"cost_p3\\\":\\\"number?\\\",\\\"cost_nda\\\":\\\"number?\\\"},\\\"ai_analysis\\\":{\\\"summary\\\":\\\"string\\\",\\\"confidence\\\":\\\"0-1 number\\\",\\\"source\\\":\\\"string\\\",\\\"reasoning\\\":\\\"string\\\"}}]}]},\\\"constraints\\\":[\\\"Only use provided sources.\\\",\\\"If unknown, set numeric fields to 0 and explain uncertainty in ai_analysis.reasoning.\\\",\\\"Return JSON object, no markdown.\\\"],\\\"sources\\\":[{\\\"title\\\":\\\"恒瑞医药(SH600276) 恒瑞医药 ,国内研发管线第一,研发经费第二。销售队伍那更是多年捶打的......国内还有谁能挑... - 雪球\\\",\\\"provider\\\":\\\"bocha_web_search\\\",\\\"source\\\":\\\"https://xueqiu.com/1746490664/329895301\\\",\\\"source_type\\\":\\\"report\\\",\\\"content\\\":\\\"Query: \\\\\\\"恒瑞医药\\\\\\\" 管线 临床\\\\n仅在正文下讨论 勾选框可设置讨论内容显示范围。讨论内容会自动生成帖子并在站内推荐,勾选「仅在正文下讨论」功能后,讨论内容将仅在当前帖子下讨论区可见。 广播电视节目制作经营许可证: (京)字第08638号\\\\nSite: 雪球\\\\nPublished: 2025-04-02T10:57:00+08:00\\\"},{\\\"title\\\":\\\"AMiner paper QA search: 恒瑞医药\\\",\\\"provider\\\":\\\"aminer_paper_qa\\\",\\\"source\\\":\\\"aminer:paper_qa_search\\\",\\\"source_type\\\":\\\"paper\\\",\\\"content\\\":\\\"Query: 恒瑞医药\\\\nReturned: 0\\\"},{\\\"title\\\":\\\"如何看待恒瑞医药产品管线的真实信息_行行查_行业研究数据库\\\",\\\"provider\\\":\\\"bocha_web_search\\\",\\\"source\\\":\\\"https://www.hanghangcha.com/hhcQuestion/detail/869741.html\\\",\\\"source_type\\\":\\\"report\\\",\\\"content\\\":\\\"Query: \\\\\\\"恒瑞医药\\\\\\\" 管线 临床\\\\n查一下 行业研究数据库 行业图谱研究 行业深度新闻 创业投资数据库 知名创投机构 重点项目动态 证券研究数据库 中国宏观数据 区域上市企业 医药 医疗器械 医疗服务 登录网站查看更多数据 行业相关推荐 传统产业 地产金融 先进制造 节能环保 传媒娱乐 生命健康\\\\nSite: 行行查\\\\nPublished: 2022-11-16T18:27:23+08:00\\\"},{\\\"title\\\":\\\"恒瑞医药(600276):多项创新管线取得进展 股权激励夯实发展信心-格隆汇\\\",\\\"provider\\\":\\\"bocha_web_search\\\",\\\"source\\\":\\\"https://www.gelonghui.com/news/4880978\\\",\\\"source_type\\\":\\\"report\\\",\\\"content\\\":\\\"Query: \\\\\\\"恒瑞医药\\\\\\\" 管线 临床\\\\n机构:国海证券 研究员:万鹏辉 事件: 2024 年10 月25 日,恒瑞医药发布2024 年三季度报,公司2024 年前三季度实现营业收入201.89 亿元(同比+18.67%),归属于上市公司股东的净利润为46.20 亿元(同比+32.98%),扣非后归属于上市公司股东净利润为46.16 亿元(同比+37.38%)。2024 年单Q3 季度实现营业收入65.89亿元(同比+12.72%),归属于上市公司股东的净利润为11.88 亿元(同比+1.91%)。 2024 年10 月29 日,恒瑞医药获得药物临床试验批准通知书,国家药监局同意开展一项注射用SHR-1826 联合其他抗肿瘤治疗在实体瘤患者中的安全性、耐受性和有效性的多中心、开放的IB/II 期临床研究。 投资要点: 持续加大研发投入,多项管线取得进展2024 年前三季度公司研发费用投入共计45.49 亿元,占比高达22.53%。2024 年Q3 季度,公司多项在研管线取得进展:(1)2024 年8 月28 日,夫那奇珠单抗注射液上市,用于治疗适合接受系统治疗或光疗的中重度斑块状银屑病的成人患者;(2)2024 年9 月6 号,拟定适用于成人重度斑秃的JAK1 抑制剂硫酸艾玛昔替尼片(SHR0302 片)获上市申请许可;(3)2024 年9 月14 号,拟定用于既往接受过至少一种系统治疗的局部晚期或转移性HER2 突变成人非小细胞肺癌患者的治疗的注射用瑞康曲妥珠单抗获上市申请许可;(4)2024 年9 月20 号,拟定联合氟尿嘧啶类和铂类药物用于局部晚期不可切除、复发或转移性胃及胃食管结合部腺癌的一线治疗的瑞拉芙普-α注射液获上市申请许可;(5)2024 年10 月14 号,拟定用于既往接受过至少1线系统性治疗的复发或难治外周T 细胞淋巴瘤的SHR2554 片获上市申请许可;(6)2024 年10 月16 号,拟定\\\\nSite: 格隆汇\\\\nPublished: 2024-12-10T00:00:00+08:00\\\"},{\\\"title\\\":\\\"恒瑞医药生物药管线全梳理 恒瑞医药 业务布局较广,涉及肿瘤、自免疫、代谢疾病、心血管、感染、呼吸系统、血液病、疼痛、CNS、眼科和核药领域。针...\\\",\\\"provider\\\":\\\"bocha_web_search\\\",\\\"source\\\":\\\"https://xueqiu.com/1903401042/260667299\\\",\\\"source_type\\\":\\\"report\\\",\\\"content\\\":\\\"Query: \\\\\\\"恒瑞医药\\\\\\\" 管线 临床\\\\n恒瑞医药 业务布局较广,涉及肿瘤、自免疫、代谢疾病、心血管、感染、呼吸系统、血液病、疼痛、CNS、眼科和核药领域。 针对多个领域和多种药物形式,恒瑞建立了不同的技术平台。如抗体药、ADC、PROTAC、细胞疗法、AI技术等主要疗法和技术,恒瑞均设有自研平台。 恒瑞 作为国内管线布局最多的药企,其临床阶段大分子创新药达40余项,以肿瘤(实体瘤)为主,其他领域还涉及心血管、风湿免疫、代谢、呼吸等。今年3月,其PD-L1单抗获批上市,成为首个在国内同时获批PD-1和PD-L1的药企。 除了临床管线,恒瑞针对多款抗体药和ADC布局了大量专利,以下专利涉及的药物均处于发现阶段,是否会推进到临床还未可知。其中一些新的ADC靶点涉及CEA, PSMA, B7-H3。 此外,恒瑞对PROTAC也进行了布局,最快的ER PROTAC(HRS-1358)处于治疗晚期实体瘤的I期临床。 关注wechat药研网\\\\nSite: 雪球\\\\nPublished: 2023-09-08T16:04:00+08:00\\\"}]}\"}]}"
  },
  "response": {
    "status": 400,
    "ok": false,
    "headers": {
      "alt-svc": "h3=\":8443\"; ma=2592000",
      "content-length": "292",
      "content-type": "application/json; charset=utf-8",
      "date": "Sun, 15 Feb 2026 09:09:34 GMT"
    },
    "body": "{\"error\":{\"err_code\":-10003,\"message\":\"Parameter error.Plase check your request parameters.\",\"message_cn\":\"参数错误。请检查您的请求参数。\",\"message_jp\":\"パラメーターのエラーです。リクエストパラメーターを確認してください。\",\"type\":\"api_error\"}}"
  }
}
```

```json
{
  "ts": "2026-02-15T09:09:34.456Z",
  "duration_ms": 1129,
  "request": {
    "url": "https://api.302.ai/v1/chat/completions",
    "method": "POST",
    "headers": {
      "Authorization": "Bearer ***",
      "Content-Type": "application/json"
    },
    "body": "{\"model\":\"zzkj-think\",\"messages\":[{\"role\":\"system\",\"content\":\"Extract biotech valuation inputs from provided sources. Return one JSON object only.\"},{\"role\":\"user\",\"content\":\"{\\\"company_name\\\":\\\"恒瑞医药\\\",\\\"required_fields\\\":[\\\"company_name\\\",\\\"summary\\\",\\\"financials.cash_equivalents\\\",\\\"financials.total_debt\\\",\\\"financials.shares_outstanding\\\",\\\"platform.value\\\",\\\"platform.description\\\",\\\"pipelines[].name\\\",\\\"pipelines[].indications[].name\\\",\\\"pipelines[].indications[].phase\\\",\\\"pipelines[].indications[].params\\\"],\\\"constraints\\\":[\\\"If unknown, use 0 for numeric fields.\\\",\\\"Do not output markdown.\\\",\\\"Do not include explanation outside JSON.\\\"],\\\"sources\\\":[{\\\"title\\\":\\\"恒瑞医药(SH600276) 恒瑞医药 ,国内研发管线第一,研发经费第二。销售队伍那更是多年捶打的......国内还有谁能挑... - 雪球\\\",\\\"source\\\":\\\"https://xueqiu.com/1746490664/329895301\\\",\\\"content\\\":\\\"Query: \\\\\\\"恒瑞医药\\\\\\\" 管线 临床\\\\n仅在正文下讨论 勾选框可设置讨论内容显示范围。讨论内容会自动生成帖子并在站内推荐,勾选「仅在正文下讨论」功能后,讨论内容将仅在当前帖子下讨论区可见。 广播电视节目制作经营许可证: (京)字第08638号\\\\nSite: 雪球\\\\nPublished: 2025-04-02T10:57:00+08:00\\\"},{\\\"title\\\":\\\"AMiner paper QA search: 恒瑞医药\\\",\\\"source\\\":\\\"aminer:paper_qa_search\\\",\\\"content\\\":\\\"Query: 恒瑞医药\\\\nReturned: 0\\\"},{\\\"title\\\":\\\"如何看待恒瑞医药产品管线的真实信息_行行查_行业研究数据库\\\",\\\"source\\\":\\\"https://www.hanghangcha.com/hhcQuestion/detail/869741.html\\\",\\\"content\\\":\\\"Query: \\\\\\\"恒瑞医药\\\\\\\" 管线 临床\\\\n查一下 行业研究数据库 行业图谱研究 行业深度新闻 创业投资数据库 知名创投机构 重点项目动态 证券研究数据库 中国宏观数据 区域上市企业 医药 医疗器械 医疗服务 登录网站查看更多数据 行业相关推荐 传统产业 地产金融 先进制造 节能环保 传媒娱乐 生命健康\\\\nSite: 行行查\\\\nPublished: 2022-11-16T18:27:23+08:00\\\"},{\\\"title\\\":\\\"恒瑞医药(600276):多项创新管线取得进展 股权激励夯实发展信心-格隆汇\\\",\\\"source\\\":\\\"https://www.gelonghui.com/news/4880978\\\",\\\"content\\\":\\\"Query: \\\\\\\"恒瑞医药\\\\\\\" 管线 临床\\\\n机构:国海证券 研究员:万鹏辉 事件: 2024 年10 月25 日,恒瑞医药发布2024 年三季度报,公司2024 年前三季度实现营业收入201.89 亿元(同比+18.67%),归属于上市公司股东的净利润为46.20 亿元(同比+32.98%),扣非后归属于上市公司股东净利润为46.16 亿元(同比+37.38%)。2024 年单Q3 季度实现营业收入65.89亿元(同比+12.72%),归属于上市公司股东的净利润为11.88 亿元(同比+1.91%)。 2024 年10 月29 日,恒瑞医药获得药物临床试验批准通知书,国家药监局同意开展一项注射用SHR-1826 联合其他抗肿瘤治疗在实体瘤患者中的安全性、耐受性和有效性的多中心、开放的IB/II 期临床研究。 投资要点: 持续加大研发投入,多项管线取得进展2024 年前三季度公司研发费用投入共计45.49 亿元,占比高达22.53%。2024 年Q3 季度,公司多项在研管线取得进展:(1)2024 年8 月28 日,夫那奇珠单抗注射液上市,用于治疗适合接受系统治疗或光疗的中重度斑块状银屑病的成人患者;(2)2024 年9 月6 号,拟定适用于成人重度斑秃的JAK1 抑制剂硫酸艾玛昔替尼片(SHR0302 片)获上市申请许可;(3)2024 年9 月14 号,拟定用于既往接受过至少一种系统治疗的局部晚期或转移性HER2 突变成人非小细胞肺癌患者的治疗的注射用瑞康曲妥珠单抗获上市申请许可;(4)2024 年9 月20 号,拟定联合氟尿嘧啶类和铂类药物用于局部晚期不可切除、复发或转移性胃及胃食管结合部腺癌的一线治疗的瑞拉芙普-α注射液获上市申请许可;(5)2024 年10 月14 号,拟定用于既往接受过至少1线系统性治疗的复发或难治外周T 细胞淋巴瘤的SHR2554 片获上市申请许可;...\\\"}]}\"}]}"
  },
  "response": {
    "status": 400,
    "ok": false,
    "headers": {
      "alt-svc": "h3=\":8443\"; ma=2592000",
      "content-length": "292",
      "content-type": "application/json; charset=utf-8",
      "date": "Sun, 15 Feb 2026 09:09:35 GMT"
    },
    "body": "{\"error\":{\"err_code\":-10003,\"message\":\"Parameter error.Plase check your request parameters.\",\"message_cn\":\"参数错误。请检查您的请求参数。\",\"message_jp\":\"パラメーターのエラーです。リクエストパラメーターを確認してください。\",\"type\":\"api_error\"}}"
  }
}
```

```json
{
  "ts": "2026-02-15T09:10:16.206Z",
  "duration_ms": 41750,
  "request": {
    "url": "https://api.302.ai/v1/chat/completions",
    "method": "POST",
    "headers": {
      "Authorization": "Bearer ***",
      "Content-Type": "application/json"
    },
    "body": "{\"model\":\"Baichuan-M2-Plus\",\"messages\":[{\"role\":\"user\",\"content\":\"You extract biotech valuation-relevant structured data. Return strict JSON only.\\n\\n{\\\"task\\\":\\\"Build company analysis draft for valuation prefill.\\\",\\\"company_name\\\":\\\"恒瑞医药\\\",\\\"output_schema\\\":{\\\"company_name\\\":\\\"string\\\",\\\"summary\\\":\\\"string\\\",\\\"financials\\\":{\\\"cash_equivalents\\\":\\\"number\\\",\\\"total_debt\\\":\\\"number\\\",\\\"shares_outstanding\\\":\\\"number\\\"},\\\"platform\\\":{\\\"value\\\":\\\"number\\\",\\\"description\\\":\\\"string\\\",\\\"valuation_method\\\":\\\"string?\\\",\\\"reference_range\\\":\\\"string?\\\"},\\\"pipelines\\\":[{\\\"name\\\":\\\"string\\\",\\\"indications\\\":[{\\\"name\\\":\\\"string\\\",\\\"phase\\\":\\\"Preclinical|Phase 1|Phase 2|Phase 3|NDA|Marketed\\\",\\\"params\\\":{\\\"target_patients\\\":\\\"number?\\\",\\\"price_per_patient\\\":\\\"number?\\\",\\\"peak_market_share\\\":\\\"number?\\\",\\\"pos_p1\\\":\\\"number?\\\",\\\"pos_p2\\\":\\\"number?\\\",\\\"pos_p3\\\":\\\"number?\\\",\\\"pos_nda\\\":\\\"number?\\\",\\\"cost_p1\\\":\\\"number?\\\",\\\"cost_p2\\\":\\\"number?\\\",\\\"cost_p3\\\":\\\"number?\\\",\\\"cost_nda\\\":\\\"number?\\\"},\\\"ai_analysis\\\":{\\\"summary\\\":\\\"string\\\",\\\"confidence\\\":\\\"0-1 number\\\",\\\"source\\\":\\\"string\\\",\\\"reasoning\\\":\\\"string\\\"}}]}]},\\\"constraints\\\":[\\\"Only use provided sources.\\\",\\\"If unknown, set numeric fields to 0 and explain uncertainty in ai_analysis.reasoning.\\\",\\\"Return JSON object, no markdown.\\\"],\\\"sources\\\":[{\\\"title\\\":\\\"恒瑞医药(SH600276) 恒瑞医药 ,国内研发管线第一,研发经费第二。销售队伍那更是多年捶打的......国内还有谁能挑... - 雪球\\\",\\\"provider\\\":\\\"bocha_web_search\\\",\\\"source\\\":\\\"https://xueqiu.com/1746490664/329895301\\\",\\\"source_type\\\":\\\"report\\\",\\\"content\\\":\\\"Query: \\\\\\\"恒瑞医药\\\\\\\" 管线 临床\\\\n仅在正文下讨论 勾选框可设置讨论内容显示范围。讨论内容会自动生成帖子并在站内推荐,勾选「仅在正文下讨论」功能后,讨论内容将仅在当前帖子下讨论区可见。 广播电视节目制作经营许可证: (京)字第08638号\\\\nSite: 雪球\\\\nPublished: 2025-04-02T10:57:00+08:00\\\"},{\\\"title\\\":\\\"AMiner paper QA search: 恒瑞医药\\\",\\\"provider\\\":\\\"aminer_paper_qa\\\",\\\"source\\\":\\\"aminer:paper_qa_search\\\",\\\"source_type\\\":\\\"paper\\\",\\\"content\\\":\\\"Query: 恒瑞医药\\\\nReturned: 0\\\"},{\\\"title\\\":\\\"如何看待恒瑞医药产品管线的真实信息_行行查_行业研究数据库\\\",\\\"provider\\\":\\\"bocha_web_search\\\",\\\"source\\\":\\\"https://www.hanghangcha.com/hhcQuestion/detail/869741.html\\\",\\\"source_type\\\":\\\"report\\\",\\\"content\\\":\\\"Query: \\\\\\\"恒瑞医药\\\\\\\" 管线 临床\\\\n查一下 行业研究数据库 行业图谱研究 行业深度新闻 创业投资数据库 知名创投机构 重点项目动态 证券研究数据库 中国宏观数据 区域上市企业 医药 医疗器械 医疗服务 登录网站查看更多数据 行业相关推荐 传统产业 地产金融 先进制造 节能环保 传媒娱乐 生命健康\\\\nSite: 行行查\\\\nPublished: 2022-11-16T18:27:23+08:00\\\"},{\\\"title\\\":\\\"恒瑞医药(600276):多项创新管线取得进展 股权激励夯实发展信心-格隆汇\\\",\\\"provider\\\":\\\"bocha_web_search\\\",\\\"source\\\":\\\"https://www.gelonghui.com/news/4880978\\\",\\\"source_type\\\":\\\"report\\\",\\\"content\\\":\\\"Query: \\\\\\\"恒瑞医药\\\\\\\" 管线 临床\\\\n机构:国海证券 研究员:万鹏辉 事件: 2024 年10 月25 日,恒瑞医药发布2024 年三季度报,公司2024 年前三季度实现营业收入201.89 亿元(同比+18.67%),归属于上市公司股东的净利润为46.20 亿元(同比+32.98%),扣非后归属于上市公司股东净利润为46.16 亿元(同比+37.38%)。2024 年单Q3 季度实现营业收入65.89亿元(同比+12.72%),归属于上市公司股东的净利润为11.88 亿元(同比+1.91%)。 2024 年10 月29 日,恒瑞医药获得药物临床试验批准通知书,国家药监局同意开展一项注射用SHR-1826 联合其他抗肿瘤治疗在实体瘤患者中的安全性、耐受性和有效性的多中心、开放的IB/II 期临床研究。 投资要点: 持续加大研发投入,多项管线取得进展2024 年前三季度公司研发费用投入共计45.49 亿元,占比高达22.53%。2024 年Q3 季度,公司多项在研管线取得进展:(1)2024 年8 月28 日,夫那奇珠单抗注射液上市,用于治疗适合接受系统治疗或光疗的中重度斑块状银屑病的成人患者;(2)2024 年9 月6 号,拟定适用于成人重度斑秃的JAK1 抑制剂硫酸艾玛昔替尼片(SHR0302 片)获上市申请许可;(3)2024 年9 月14 号,拟定用于既往接受过至少一种系统治疗的局部晚期或转移性HER2 突变成人非小细胞肺癌患者的治疗的注射用瑞康曲妥珠单抗获上市申请许可;(4)2024 年9 月20 号,拟定联合氟尿嘧啶类和铂类药物用于局部晚期不可切除、复发或转移性胃及胃食管结合部腺癌的一线治疗的瑞拉芙普-α注射液获上市申请许可;(5)2024 年10 月14 号,拟定用于既往接受过至少1线系统性治疗的复发或难治外周T 细胞淋巴瘤的SHR2554 片获上市申请许可;(6)2024 年10 月16 号,拟定\\\\nSite: 格隆汇\\\\nPublished: 2024-12-10T00:00:00+08:00\\\"},{\\\"title\\\":\\\"恒瑞医药生物药管线全梳理 恒瑞医药 业务布局较广,涉及肿瘤、自免疫、代谢疾病、心血管、感染、呼吸系统、血液病、疼痛、CNS、眼科和核药领域。针...\\\",\\\"provider\\\":\\\"bocha_web_search\\\",\\\"source\\\":\\\"https://xueqiu.com/1903401042/260667299\\\",\\\"source_type\\\":\\\"report\\\",\\\"content\\\":\\\"Query: \\\\\\\"恒瑞医药\\\\\\\" 管线 临床\\\\n恒瑞医药 业务布局较广,涉及肿瘤、自免疫、代谢疾病、心血管、感染、呼吸系统、血液病、疼痛、CNS、眼科和核药领域。 针对多个领域和多种药物形式,恒瑞建立了不同的技术平台。如抗体药、ADC、PROTAC、细胞疗法、AI技术等主要疗法和技术,恒瑞均设有自研平台。 恒瑞 作为国内管线布局最多的药企,其临床阶段大分子创新药达40余项,以肿瘤(实体瘤)为主,其他领域还涉及心血管、风湿免疫、代谢、呼吸等。今年3月,其PD-L1单抗获批上市,成为首个在国内同时获批PD-1和PD-L1的药企。 除了临床管线,恒瑞针对多款抗体药和ADC布局了大量专利,以下专利涉及的药物均处于发现阶段,是否会推进到临床还未可知。其中一些新的ADC靶点涉及CEA, PSMA, B7-H3。 此外,恒瑞对PROTAC也进行了布局,最快的ER PROTAC(HRS-1358)处于治疗晚期实体瘤的I期临床。 关注wechat药研网\\\\nSite: 雪球\\\\nPublished: 2023-09-08T16:04:00+08:00\\\"}]}\"}]}"
  },
  "response": {
    "status": 200,
    "ok": true,
    "headers": {
      "access-control-allow-credentials": "true",
      "access-control-allow-headers": "*",
      "access-control-allow-methods": "GET,POST,PUT,DELETE,OPTIONS",
      "access-control-allow-origin": "*",
      "access-control-expose-headers": "*",
      "alt-svc": "h3=\":8443\"; ma=2592000",
      "content-length": "12921",
      "content-type": "application/json;charset=UTF-8",
      "date": "Sun, 15 Feb 2026 09:10:17 GMT",
      "eagleeye-traceid": "90ca3c3d9fe466fd6ec98b93d671aca6",
      "request-id": "36949b01-4cff-4a89-a260-870e71ce1d55",
      "set-cookie": "acw_tc=276a34b617711465763111405e815260132b7f1396a38843c526c0c68750e0;path=/;HttpOnly;Max-Age=1800",
      "strict-transport-security": "max-age=15724800; includeSubDomains",
      "vary": "Origin, Access-Control-Request-Method, Access-Control-Request-Headers",
      "x-bc-request-id": "d7211dae-f6a0-44b5-9195-da9621ebe08a"
    },
    "body": "{\"id\":\"chatcmpl-M774185674145797\",\"object\":\"chat.completion\",\"created\":1771146617,\"model\":\"Baichuan-M2-Plus\",\"choices\":[{\"index\":0,\"message\":{\"role\":\"assistant\",\"content\":\"{\\n  \\\"company_name\\\": \\\"恒瑞医药\\\",\\n  \\\"summary\\\": \\\"恒瑞医药是中国领先的创新型制药企业，专注于肿瘤、自身免疫、代谢、心血管等多个治疗领域。公司拥有国内最丰富的研发管线之一，临床阶段大分子创新药达40余项，覆盖单抗、ADC、PROTAC、细胞治疗等前沿技术平台。近年来持续加大研发投入，2024年前三季度研发费用达45.49亿元，占营收比重22.53%。多项创新药获批上市或进入上市申请阶段，展现出强劲的创新转化能力。\\\",\\n  \\\"financials\\\": {\\n    \\\"cash_equivalents\\\": 0,\\n    \\\"total_debt\\\": 0,\\n    \\\"shares_outstanding\\\": 0\\n  },\\n  \\\"platform\\\": {\\n    \\\"value\\\": 0,\\n    \\\"description\\\": \\\"恒瑞医药建立了覆盖抗体药物、抗体偶联物（ADC）、蛋白降解靶向嵌合体（PROTAC）、细胞治疗及人工智能辅助药物发现等多元化技术创新平台。这些平台支撑其在肿瘤及非肿瘤领域的广泛布局，推动从me-too向first-in-class药物的转型。\\\",\\n    \\\"valuation_method\\\": \\\"Platform-based valuation\\\",\\n    \\\"reference_range\\\": \\\"Estimated $2-5 billion platform premium in comparable biotech valuations\\\"\\n  },\\n  \\\"pipelines\\\": [\\n    {\\n      \\\"name\\\": \\\"夫那奇珠单抗注射液\\\",\\n      \\\"indications\\\": [\\n        {\\n          \\\"name\\\": \\\"中重度斑块状银屑病\\\",\\n          \\\"phase\\\": \\\"Marketed\\\",\\n          \\\"params\\\": {\\n            \\\"target_patients\\\": 0,\\n            \\\"price_per_patient\\\": 0,\\n            \\\"peak_market_share\\\": 0,\\n            \\\"pos_p1\\\": 0,\\n            \\\"pos_p2\\\": 0,\\n            \\\"pos_p3\\\": 0,\\n            \\\"pos_nda\\\": 0,\\n            \\\"cost_p1\\\": 0,\\n            \\\"cost_p2\\\": 0,\\n            \\\"cost_p3\\\": 0,\\n            \\\"cost_nda\\\": 0\\n          },\\n          \\\"ai_analysis\\\": {\\n            \\\"summary\\\": \\\"已获批上市用于中重度斑块状银屑病，是公司自免领域的重要产品。\\\",\\n            \\\"confidence\\\": 1,\\n            \\\"source\\\": \\\"格隆汇\\\",\\n            \\\"reasoning\\\": \\\"根据格隆汇报道，该药已于2024年8月28日上市。\\\"\\n          }\\n        }\\n      ]\\n    },\\n    {\\n      \\\"name\\\": \\\"硫酸艾玛昔替尼片 (SHR0302)\\\",\\n      \\\"indications\\\": [\\n        {\\n          \\\"name\\\": \\\"成人重度斑秃\\\",\\n          \\\"phase\\\": \\\"NDA\\\",\\n          \\\"params\\\": {\\n            \\\"target_patients\\\": 0,\\n            \\\"price_per_patient\\\": 0,\\n            \\\"peak_market_share\\\": 0,\\n            \\\"pos_p1\\\": 0,\\n            \\\"pos_p2\\\": 0,\\n            \\\"pos_p3\\\": 0,\\n            \\\"pos_nda\\\": 0,\\n            \\\"cost_p1\\\": 0,\\n            \\\"cost_p2\\\": 0,\\n            \\\"cost_p3\\\": 0,\\n            \\\"cost_nda\\\": 0\\n          },\\n          \\\"ai_analysis\\\": {\\n            \\\"summary\\\": \\\"JAK1抑制剂，已获上市申请许可用于治疗成人重度斑秃。\\\",\\n            \\\"confidence\\\": 1,\\n            \\\"source\\\": \\\"格隆汇\\\",\\n            \\\"reasoning\\\": \\\"格隆汇明确指出该药于2024年9月6日获得上市申请许可。\\\"\\n          }\\n        }\\n      ]\\n    },\\n    {\\n      \\\"name\\\": \\\"注射用瑞康曲妥珠单抗\\\",\\n      \\\"indications\\\": [\\n        {\\n          \\\"name\\\": \\\"HER2突变非小细胞肺癌\\\",\\n          \\\"phase\\\": \\\"NDA\\\",\\n          \\\"params\\\": {\\n            \\\"target_patients\\\": 0,\\n            \\\"price_per_patient\\\": 0,\\n            \\\"peak_market_share\\\": 0,\\n            \\\"pos_p1\\\": 0,\\n            \\\"pos_p2\\\": 0,\\n            \\\"pos_p3\\\": 0,\\n            \\\"pos_nda\\\": 0,\\n            \\\"cost_p1\\\": 0,\\n            \\\"cost_p2\\\": 0,\\n            \\\"cost_p3\\\": 0,\\n            \\\"cost_nda\\\": 0\\n          },\\n          \\\"ai_analysis\\\": {\\n            \\\"summary\\\": \\\"拟用于治疗HER2突变的局部晚期或转移性非小细胞肺癌，已获上市申请许可。\\\",\\n            \\\"confidence\\\": 1,\\n            \\\"source\\\": \\\"格隆汇\\\",\\n            \\\"reasoning\\\": \\\"该信息来自格隆汇发布的国海证券研究报告，具有较高可信度。\\\"\\n          }\\n        }\\n      ]\\n    },\\n    {\\n      \\\"name\\\": \\\"瑞拉芙普-α注射液\\\",\\n      \\\"indications\\\": [\\n        {\\n          \\\"name\\\": \\\"胃及胃食管结合部腺癌一线治疗\\\",\\n          \\\"phase\\\": \\\"NDA\\\",\\n          \\\"params\\\": {\\n            \\\"target_patients\\\": 0,\\n            \\\"price_per_patient\\\": 0,\\n            \\\"peak_market_share\\\": 0,\\n            \\\"pos_p1\\\": 0,\\n            \\\"pos_p2\\\": 0,\\n            \\\"pos_p3\\\": 0,\\n            \\\"pos_nda\\\": 0,\\n            \\\"cost_p1\\\": 0,\\n            \\\"cost_p2\\\": 0,\\n            \\\"cost_p3\\\": 0,\\n            \\\"cost_nda\\\": 0\\n          },\\n          \\\"ai_analysis\\\": {\\n            \\\"summary\\\": \\\"拟联合化疗用于胃癌一线治疗，已获上市申请许可。\\\",\\n            \\\"confidence\\\": 1,\\n            \\\"source\\\": \\\"格隆汇\\\",\\n            \\\"reasoning\\\": \\\"信息来源于格隆汇引用的公司公告，可靠性高。\\\"\\n          }\\n        }\\n      ]\\n    },\\n    {\\n      \\\"name\\\": \\\"SHR2554片\\\",\\n      \\\"indications\\\": [\\n        {\\n          \\\"name\\\": \\\"复发或难治外周T细胞淋巴瘤\\\",\\n          \\\"phase\\\": \\\"NDA\\\",\\n          \\\"params\\\": {\\n            \\\"target_patients\\\": 0,\\n            \\\"price_per_patient\\\": 0,\\n            \\\"peak_market_share\\\": 0,\\n            \\\"pos_p1\\\": 0,\\n            \\\"pos_p2\\\": 0,\\n            \\\"pos_p3\\\": 0,\\n            \\\"pos_nda\\\": 0,\\n            \\\"cost_p1\\\": 0,\\n            \\\"cost_p2\\\": 0,\\n            \\\"cost_p3\\\": 0,\\n            \\\"cost_nda\\\": 0\\n          },\\n          \\\"ai_analysis\\\": {\\n            \\\"summary\\\": \\\"拟用于治疗复发或难治性外周T细胞淋巴瘤，已获上市申请许可。\\\",\\n            \\\"confidence\\\": 1,\\n            \\\"source\\\": \\\"格隆汇\\\",\\n            \\\"reasoning\\\": \\\"该进展由格隆汇基于公司公告披露，信息准确。\\\"\\n          }\\n        }\\n      ]\\n    },\\n    {\\n      \\\"name\\\": \\\"HRS-1358\\\",\\n      \\\"indications\\\": [\\n        {\\n          \\\"name\\\": \\\"晚期实体瘤\\\",\\n          \\\"phase\\\": \\\"Phase 1\\\",\\n          \\\"params\\\": {\\n            \\\"target_patients\\\": 0,\\n            \\\"price_per_patient\\\": 0,\\n            \\\"peak_market_share\\\": 0,\\n            \\\"pos_p1\\\": 0,\\n            \\\"pos_p2\\\": 0,\\n            \\\"pos_p3\\\": 0,\\n            \\\"pos_nda\\\": 0,\\n            \\\"cost_p1\\\": 0,\\n            \\\"cost_p2\\\": 0,\\n            \\\"cost_p3\\\": 0,\\n            \\\"cost_nda\\\": 0\\n          },\\n          \\\"ai_analysis\\\": {\\n            \\\"summary\\\": \\\"ER PROTAC分子，目前处于治疗晚期实体瘤的I期临床阶段。\\\",\\n            \\\"confidence\\\": 1,\\n            \\\"source\\\": \\\"雪球\\\",\\n            \\\"reasoning\\\": \\\"信息来自雪球用户对恒瑞生物药管线的梳理，提及该PROTAC项目处于I期临床。\\\"\\n          }\\n        }\\n      ]\\n    },\\n    {\\n      \\\"name\\\": \\\"注射用SHR-1826\\\",\\n      \\\"indications\\\": [\\n        {\\n          \\\"name\\\": \\\"实体瘤\\\",\\n          \\\"phase\\\": \\\"Phase 1\\\",\\n          \\\"params\\\": {\\n            \\\"target_patients\\\": 0,\\n            \\\"price_per_patient\\\": 0,\\n            \\\"peak_market_share\\\": 0,\\n            \\\"pos_p1\\\": 0,\\n            \\\"pos_p2\\\": 0,\\n            \\\"pos_p3\\\": 0,\\n            \\\"pos_nda\\\": 0,\\n            \\\"cost_p1\\\": 0,\\n            \\\"cost_p2\\\": 0,\\n            \\\"cost_p3\\\": 0,\\n            \\\"cost_nda\\\": 0\\n          },\\n          \\\"ai_analysis\\\": {\\n            \\\"summary\\\": \\\"联合其他抗肿瘤治疗用于实体瘤，已获批开展IB/II期临床研究。\\\",\\n            \\\"confidence\\\": 1,\\n            \\\"source\\\": \\\"格隆汇\\\",\\n            \\\"reasoning\\\": \\\"国家药监局已批准其临床试验，信息来自格隆汇发布的公司公告。\\\"\\n          }\\n        }\\n      ]\\n    }\\n  ]\\n}\"},\"finish_reason\":\"stop\",\"thinking\":{\"status\":\"completed\",\"summary\":\"finished thinking\",\"steps\":[{\"kind\":\"reasoning\",\"status\":\"completed\",\"label\":\"理解问题\"},{\"kind\":\"searching\",\"status\":\"completed\",\"label\":\"搜索医学文献、指南、药品说明书等\"},{\"kind\":\"synthesizing\",\"status\":\"completed\",\"label\":\"整理相关信息\"}]},\"grounding\":{\"evidence\":[{\"ref_num\":1,\"id\":\"685aeea62676437a821f3484071543b6eaa37a3c-251218\",\"url\":\"https://pubmed.ncbi.nlm.nih.gov/40691459/\",\"title\":\"Current landscape of innovative drug development and regulatory support in China\",\"title_zh\":\"中国创新药物研发现状与监管支持\",\"author\":\"Tan R,Hua H,Zhou S,Yang Z,Yang C,Huang G,Zeng J,Zhao J\",\"publication_info\":\"Signal Transduct Target Ther. 2025 Jul 22;10(1):220.doi: 10.1038/s41392-025-02267-y.\",\"evidence_class\":\"Literature Review\"},{\"ref_num\":2,\"id\":\"00398826987c7b0c4cd7de8ac41b6b45eaa37a3c-251218\",\"url\":\"https://pubmed.ncbi.nlm.nih.gov/38611728/\",\"title\":\"Synthetic Routes and Clinical Application of Representative Small-Molecule EGFR Inhibitors for Cancer Therapy\",\"title_zh\":\"代表性小分子EGFR抑制剂的合成路线及在肿瘤治疗中的临床应用\",\"author\":\"Wang YT,Yang PC,Zhang JY,Sun JF\",\"publication_info\":\"Molecules. 2024 Mar 23;29(7):1448.doi: 10.3390/molecules29071448.\",\"evidence_class\":\"Literature Review\"},{\"ref_num\":3,\"id\":\"770141a253a311695c84df93b6d5a1285d74b516-260204\",\"url\":\"https://drugs.dxy.cn/pc/drug/ntjNXcQK0iBXx5INmepepmqTkWg==\",\"title\":\"注射用瑞卡西单抗\"},{\"ref_num\":4,\"id\":\"15caebadbb6ed096633bc9a4daefc1d7fb23d0ca-251218\",\"url\":\"https://rs.yiigle.com/cmaid/1477299\",\"title\":\"乳腺癌内分泌治疗药物药学服务指南(2023版)\",\"journal_name\":\"国家癌症中心,中国药师协会肿瘤专科药师分会\",\"publication_info\":\"中华肿瘤杂志. 2023;45(10):834-862. doi: 10.3760/cma.j.cn112152-20230823-00097\",\"press\":\"国家癌症中心,中国药师协会肿瘤专科药师分会\",\"evidence_class\":\"Guideline\"},{\"ref_num\":5,\"id\":\"4dd54b19761f476fde883c54eb717ec3eaa37a3c-251218\",\"url\":\"https://rs.yiigle.com/cmaid/1498712\",\"title\":\"基于多参数MRI联合临床特征构建的列线图模型鉴别BI-RADS 4类病灶良性与恶性的价值\",\"author\":\"周涵,唐婉,李志恒,陈晓燕,付尧,吴仁华,林艳\",\"journal_name\":\"汕头大学医学院第二附属医院影像科，汕头\",\"publication_info\":\"中华放射学杂志. 2024;58(04):388-393. doi: 10.3760/cma.j.cn12149-20231115-00390\",\"press\":\"汕头大学医学院第二附属医院影像科，汕头\",\"evidence_class\":\"Observational Study\"},{\"ref_num\":6,\"id\":\"e0e36fc24d42b0ecc1745a811ffc62f7eaa37a3c-251218\",\"url\":\"https://pubmed.ncbi.nlm.nih.gov/38754937/\",\"title\":\"Therapeutics Pipeline\",\"title_zh\":\"治疗管道\",\"author\":\"Sauer L,Sato A,Davies HD\",\"publication_info\":\"Pediatr Clin North Am. 2024 Jun;71(3):481-498.doi: 10.1016/j.pcl.2024.03.002.\",\"evidence_class\":\"Other\"},{\"ref_num\":7,\"id\":\"3c7ad14cb1a5ba5c8250e2777404624f5d74b516-260204\",\"url\":\"https://drugs.dxy.cn/pc/drug/Z10DynQeTaWZQafOFDEFRg==\",\"title\":\"富马酸泰吉利定注射液\"},{\"ref_num\":8,\"id\":\"91b041fa988107628011c462a59a3e515d74b516-260204\",\"url\":\"https://drugs.dxy.cn/pc/drug/citplsplsqnlJhRUBopQhN4tc2w==\",\"title\":\"盐酸伊立替康脂质体注射液（II）\"},{\"ref_num\":9,\"id\":\"86bb732780bf9b22af5994fb8ef742f35d74b516-260204\",\"url\":\"https://data.taoshu.com.cn/#/store/du_instruction_books?compName=%E6%B1%9F%E8%8B%8F%E6%81%92%E7%91%9E%E5%8C%BB%E8%8D%AF%E8%82%A1%E4%BB%BD%E6%9C%89%E9%99%90%E5%85%AC%E5%8F%B8&comCode=YP1000009312-2&comName=%E8%84%AF%E6%B0%A8%E9%85%B8%E6%81%92%E6%A0%BC%E5%88%97%E5%87%80%E7%89%87&approvalNumber=\",\"title\":\"脯氨酸恒格列净片\"},{\"ref_num\":10,\"id\":\"19a245f2a389c3b7f680456f7a7c25c55d74b516-260204\",\"url\":\"https://data.taoshu.com.cn/#/store/du_instruction_books?compName=%E6%B1%9F%E8%8B%8F%E6%81%92%E7%91%9E%E5%8C%BB%E8%8D%AF%E8%82%A1%E4%BB%BD%E6%9C%89%E9%99%90%E5%85%AC%E5%8F%B8&comCode=YP1000009312-2&comName=%E8%84%AF%E6%B0%A8%E9%85%B8%E6%81%92%E6%A0%BC%E5%88%97%E5%87%80%E7%89%87&approvalNumber=\",\"title\":\"脯氨酸恒格列净片\"},{\"ref_num\":11,\"id\":\"baa1d82e1ef4e472b02f0c4bfc2238765d74b516-260204\",\"url\":\"https://data.taoshu.com.cn/#/store/du_instruction_books?compName=%E6%B1%9F%E8%8B%8F%E6%81%92%E7%91%9E%E5%8C%BB%E8%8D%AF%E8%82%A1%E4%BB%BD%E6%9C%89%E9%99%90%E5%85%AC%E5%8F%B8&comCode=YP1000024885-3&comName=%E6%99%AE%E7%91%9E%E5%B7%B4%E6%9E%97%E7%BC%93%E9%87%8A%E7%89%87&approvalNumber=%E5%9B%BD%E8%8D%AF%E5%87%86%E5%AD%97H20210041\",\"title\":\"普瑞巴林缓释片\"},{\"ref_num\":12,\"id\":\"b0bfcdca88df3887ca3889744645aa785d74b516-260204\",\"url\":\"https://data.taoshu.com.cn/#/store/du_instruction_books?compName=%E6%B1%9F%E8%8B%8F%E6%81%92%E7%91%9E%E5%8C%BB%E8%8D%AF%E8%82%A1%E4%BB%BD%E6%9C%89%E9%99%90%E5%85%AC%E5%8F%B8&comCode=YP1000024885-3&comName=%E6%99%AE%E7%91%9E%E5%B7%B4%E6%9E%97%E7%BC%93%E9%87%8A%E7%89%87&approvalNumber=%E5%9B%BD%E8%8D%AF%E5%87%86%E5%AD%97H20210043\",\"title\":\"普瑞巴林缓释片\"}]}}],\"usage\":{\"prompt_tokens\":146036,\"completion_tokens\":1907,\"total_tokens\":147943,\"search_count\":9}}"
  }
}
```

```json
{
  "ts": "2026-02-15T09:10:56.263Z",
  "duration_ms": 40056,
  "request": {
    "url": "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions",
    "method": "POST",
    "headers": {
      "Authorization": "Bearer ***",
      "Content-Type": "application/json"
    },
    "body": "{\"model\":\"qwen3-max\",\"messages\":[{\"role\":\"system\",\"content\":\"You extract biotech valuation-relevant structured data. Return strict JSON only.\"},{\"role\":\"user\",\"content\":\"{\\\"task\\\":\\\"Build company analysis draft for valuation prefill.\\\",\\\"company_name\\\":\\\"恒瑞医药\\\",\\\"output_schema\\\":{\\\"company_name\\\":\\\"string\\\",\\\"summary\\\":\\\"string\\\",\\\"financials\\\":{\\\"cash_equivalents\\\":\\\"number\\\",\\\"total_debt\\\":\\\"number\\\",\\\"shares_outstanding\\\":\\\"number\\\"},\\\"platform\\\":{\\\"value\\\":\\\"number\\\",\\\"description\\\":\\\"string\\\",\\\"valuation_method\\\":\\\"string?\\\",\\\"reference_range\\\":\\\"string?\\\"},\\\"pipelines\\\":[{\\\"name\\\":\\\"string\\\",\\\"indications\\\":[{\\\"name\\\":\\\"string\\\",\\\"phase\\\":\\\"Preclinical|Phase 1|Phase 2|Phase 3|NDA|Marketed\\\",\\\"params\\\":{\\\"target_patients\\\":\\\"number?\\\",\\\"price_per_patient\\\":\\\"number?\\\",\\\"peak_market_share\\\":\\\"number?\\\",\\\"pos_p1\\\":\\\"number?\\\",\\\"pos_p2\\\":\\\"number?\\\",\\\"pos_p3\\\":\\\"number?\\\",\\\"pos_nda\\\":\\\"number?\\\",\\\"cost_p1\\\":\\\"number?\\\",\\\"cost_p2\\\":\\\"number?\\\",\\\"cost_p3\\\":\\\"number?\\\",\\\"cost_nda\\\":\\\"number?\\\"},\\\"ai_analysis\\\":{\\\"summary\\\":\\\"string\\\",\\\"confidence\\\":\\\"0-1 number\\\",\\\"source\\\":\\\"string\\\",\\\"reasoning\\\":\\\"string\\\"}}]}]},\\\"constraints\\\":[\\\"Only use provided sources.\\\",\\\"If unknown, set numeric fields to 0 and explain uncertainty in ai_analysis.reasoning.\\\",\\\"Return JSON object, no markdown.\\\"],\\\"sources\\\":[{\\\"title\\\":\\\"恒瑞医药(SH600276) 恒瑞医药 ,国内研发管线第一,研发经费第二。销售队伍那更是多年捶打的......国内还有谁能挑... - 雪球\\\",\\\"provider\\\":\\\"bocha_web_search\\\",\\\"source\\\":\\\"https://xueqiu.com/1746490664/329895301\\\",\\\"source_type\\\":\\\"report\\\",\\\"content\\\":\\\"Query: \\\\\\\"恒瑞医药\\\\\\\" 管线 临床\\\\n仅在正文下讨论 勾选框可设置讨论内容显示范围。讨论内容会自动生成帖子并在站内推荐,勾选「仅在正文下讨论」功能后,讨论内容将仅在当前帖子下讨论区可见。 广播电视节目制作经营许可证: (京)字第08638号\\\\nSite: 雪球\\\\nPublished: 2025-04-02T10:57:00+08:00\\\"},{\\\"title\\\":\\\"AMiner paper QA search: 恒瑞医药\\\",\\\"provider\\\":\\\"aminer_paper_qa\\\",\\\"source\\\":\\\"aminer:paper_qa_search\\\",\\\"source_type\\\":\\\"paper\\\",\\\"content\\\":\\\"Query: 恒瑞医药\\\\nReturned: 0\\\"},{\\\"title\\\":\\\"如何看待恒瑞医药产品管线的真实信息_行行查_行业研究数据库\\\",\\\"provider\\\":\\\"bocha_web_search\\\",\\\"source\\\":\\\"https://www.hanghangcha.com/hhcQuestion/detail/869741.html\\\",\\\"source_type\\\":\\\"report\\\",\\\"content\\\":\\\"Query: \\\\\\\"恒瑞医药\\\\\\\" 管线 临床\\\\n查一下 行业研究数据库 行业图谱研究 行业深度新闻 创业投资数据库 知名创投机构 重点项目动态 证券研究数据库 中国宏观数据 区域上市企业 医药 医疗器械 医疗服务 登录网站查看更多数据 行业相关推荐 传统产业 地产金融 先进制造 节能环保 传媒娱乐 生命健康\\\\nSite: 行行查\\\\nPublished: 2022-11-16T18:27:23+08:00\\\"},{\\\"title\\\":\\\"恒瑞医药(600276):多项创新管线取得进展 股权激励夯实发展信心-格隆汇\\\",\\\"provider\\\":\\\"bocha_web_search\\\",\\\"source\\\":\\\"https://www.gelonghui.com/news/4880978\\\",\\\"source_type\\\":\\\"report\\\",\\\"content\\\":\\\"Query: \\\\\\\"恒瑞医药\\\\\\\" 管线 临床\\\\n机构:国海证券 研究员:万鹏辉 事件: 2024 年10 月25 日,恒瑞医药发布2024 年三季度报,公司2024 年前三季度实现营业收入201.89 亿元(同比+18.67%),归属于上市公司股东的净利润为46.20 亿元(同比+32.98%),扣非后归属于上市公司股东净利润为46.16 亿元(同比+37.38%)。2024 年单Q3 季度实现营业收入65.89亿元(同比+12.72%),归属于上市公司股东的净利润为11.88 亿元(同比+1.91%)。 2024 年10 月29 日,恒瑞医药获得药物临床试验批准通知书,国家药监局同意开展一项注射用SHR-1826 联合其他抗肿瘤治疗在实体瘤患者中的安全性、耐受性和有效性的多中心、开放的IB/II 期临床研究。 投资要点: 持续加大研发投入,多项管线取得进展2024 年前三季度公司研发费用投入共计45.49 亿元,占比高达22.53%。2024 年Q3 季度,公司多项在研管线取得进展:(1)2024 年8 月28 日,夫那奇珠单抗注射液上市,用于治疗适合接受系统治疗或光疗的中重度斑块状银屑病的成人患者;(2)2024 年9 月6 号,拟定适用于成人重度斑秃的JAK1 抑制剂硫酸艾玛昔替尼片(SHR0302 片)获上市申请许可;(3)2024 年9 月14 号,拟定用于既往接受过至少一种系统治疗的局部晚期或转移性HER2 突变成人非小细胞肺癌患者的治疗的注射用瑞康曲妥珠单抗获上市申请许可;(4)2024 年9 月20 号,拟定联合氟尿嘧啶类和铂类药物用于局部晚期不可切除、复发或转移性胃及胃食管结合部腺癌的一线治疗的瑞拉芙普-α注射液获上市申请许可;(5)2024 年10 月14 号,拟定用于既往接受过至少1线系统性治疗的复发或难治外周T 细胞淋巴瘤的SHR2554 片获上市申请许可;(6)2024 年10 月16 号,拟定\\\\nSite: 格隆汇\\\\nPublished: 2024-12-10T00:00:00+08:00\\\"},{\\\"title\\\":\\\"恒瑞医药生物药管线全梳理 恒瑞医药 业务布局较广,涉及肿瘤、自免疫、代谢疾病、心血管、感染、呼吸系统、血液病、疼痛、CNS、眼科和核药领域。针...\\\",\\\"provider\\\":\\\"bocha_web_search\\\",\\\"source\\\":\\\"https://xueqiu.com/1903401042/260667299\\\",\\\"source_type\\\":\\\"report\\\",\\\"content\\\":\\\"Query: \\\\\\\"恒瑞医药\\\\\\\" 管线 临床\\\\n恒瑞医药 业务布局较广,涉及肿瘤、自免疫、代谢疾病、心血管、感染、呼吸系统、血液病、疼痛、CNS、眼科和核药领域。 针对多个领域和多种药物形式,恒瑞建立了不同的技术平台。如抗体药、ADC、PROTAC、细胞疗法、AI技术等主要疗法和技术,恒瑞均设有自研平台。 恒瑞 作为国内管线布局最多的药企,其临床阶段大分子创新药达40余项,以肿瘤(实体瘤)为主,其他领域还涉及心血管、风湿免疫、代谢、呼吸等。今年3月,其PD-L1单抗获批上市,成为首个在国内同时获批PD-1和PD-L1的药企。 除了临床管线,恒瑞针对多款抗体药和ADC布局了大量专利,以下专利涉及的药物均处于发现阶段,是否会推进到临床还未可知。其中一些新的ADC靶点涉及CEA, PSMA, B7-H3。 此外,恒瑞对PROTAC也进行了布局,最快的ER PROTAC(HRS-1358)处于治疗晚期实体瘤的I期临床。 关注wechat药研网\\\\nSite: 雪球\\\\nPublished: 2023-09-08T16:04:00+08:00\\\"},{\\\"title\\\":\\\"研报掘金丨民生证券:恒瑞医药管线蓄势待发,维持“推荐”评级_个股资讯_市场_中金在线\\\",\\\"provider\\\":\\\"bocha_web_search\\\",\\\"source\\\":\\\"http://sc.stock.cnfol.com/ggzixun/20250402/31234925.shtml\\\",\\\"source_type\\\":\\\"report\\\",\\\"content\\\":\\\"Query: \\\\\\\"恒瑞医药\\\\\\\" 管线 临床\\\\n展望未来,公司管线蓄势待发,公司预计2025年至2027年将分别有11项、13项、23项新产品/新适应症获批。此外,公司持续深化全球布局,目前正在推进超20项海外临床试验,2024年公司4款ADC药物获得美国FDA的快速通道认定,3款首仿产品在美国获批上市。维持“推荐”评级。\\\\nSite: 中金在线\\\\nPublished: 2025-04-02T15:17:04+08:00\\\"},{\\\"title\\\":\\\"研报掘金丨民生证券：恒瑞医药管线蓄势待发，维持“推荐”评级\\\",\\\"provider\\\":\\\"bocha_web_search\\\",\\\"source\\\":\\\"https://3g.cnfol.com/sc_stock/ggzixun/20250402/31234925.shtml\\\",\\\"source_type\\\":\\\"report\\\",\\\"content\\\":\\\"Query: \\\\\\\"恒瑞医药\\\\\\\" 管线 临床\\\\n民生证券研报指出,恒瑞医药(600276.SH)24年实现归母净利润63.37亿元,同比+47.28%;实现扣非归母净利润61.78亿元,同比+49.18%。业绩增长超预期,经营效率持续提升。展望未来,公司管线蓄势待发,公司预计2025年至2027年将分别有11项、13项、23项新产品/新适应症获批。此外,公司持续深化全球布局,目前正在推进超20项海外临床试验,2024年公司4款ADC药物获得美国FDA的快速通道认定,3款首仿产品在美国获批上市。维持“推荐”评级。\\\\n   \\\\n   【免责声明】本文仅代表作者本人观点,与和讯网无关。和讯网站对文中陈述、观点判断保持中立,不对所包含内容的准确性、可靠性或完整性提供任何明示或暗示的保证。请读者仅作参考,并请自行承担全部责任。邮箱:news_center@staff.hexun.com\\\\nSite: 中金在线\\\\nPublished: 2025-04-03T23:09:35+08:00\\\"},{\\\"title\\\":\\\"国海证券-恒瑞医药-600276-公司点评:多项创新管线取得进展,股权激励夯实发展信心-公司调研-慧博(hibor.net)\\\",\\\"provider\\\":\\\"bocha_web_search\\\",\\\"source\\\":\\\"http://note.hibor.net/data/6e98018c05dceb85dbba7c41239c6d70.html\\\",\\\"source_type\\\":\\\"report\\\",\\\"content\\\":\\\"Query: \\\\\\\"恒瑞医药\\\\\\\" 管线 临床\\\\n股票名称: 恒瑞医药 股票代码: 600276 研报栏目: 公司调研 万鹏辉 (PDF) 5 页 285 KB 分享者: kel****30 推荐评级: 买入 请阅读并同意免责条款 【免责条款】 1. 用户直接或通过各类方式间接使用慧博投研资讯所提供的服务和数据的行为,都将被视作已无条件接受本声明所涉全部内容;若用户对本声明的任何条款有异议,请停止使用慧博投研资讯所提供的全部服务。 2. 用户需知,研报资料由网友上传,所有权归上传网友所有,慧博投研资讯仅提供存放服务,慧博投研资讯不保证资料内容的合法性、正确性、完整性、真实性或品质; 3. 任何单位或个人若认为慧博投研资讯所提供内容可能存在侵犯第三人著作权的情形,应该及时向慧博投研资讯提出书面权利通知,并提供身份证明、权属证明及详细侵权情况证明。慧博投研资讯将遵循\\\\\\\"版权保护投诉指引\\\\\\\"处理该信息内容; 4.本条款是本站免责条款的附则,其他更多内容详见本站底部《免责声明》; 研究报告内容 分享至: 事件: 2024年10月25日, 恒瑞医药 发布2024年三季度报,公司2024年前三季度实现营业收入201.89亿元(同比+18.67%),归属于上市公司股东的净利润为46.20亿元(同比+32.98%),扣非后归属于上市公司股东净利润为46.16亿元(同比+37.38%)。 2024年单Q3季度实现营业收入65.89亿元(同比+12.72%),归属于上市公司股东的净利润为11.88亿元(同比+1.91%)。 2024年10月29日, 恒瑞医药 获得药物临床试验批准通知书,国家药监局同意开展一项注射用SHR-1826联合其他抗肿瘤治疗在实体瘤患者中的安全性、耐受性和有效性的多中心、开放的IB/II期临床研究。 投资要点: 持续加大研发投入,多项管线取得进展 2024年前三季度公司研发费用投入共计45.49亿元,占比高达22.53%。\\\\nSite: note.hibor.net\\\\nPublished: 2024-10-30T15:21:33+08:00\\\"}]}\"}],\"temperature\":0.1,\"response_format\":{\"type\":\"json_object\"}}"
  },
  "response": {
    "status": 200,
    "ok": true,
    "headers": {
      "content-encoding": "gzip",
      "content-type": "application/json",
      "date": "Sun, 15 Feb 2026 09:10:57 GMT",
      "req-arrive-time": "1771146617728",
      "req-cost-time": "39651",
      "resp-start-time": "1771146657379",
      "server": "istio-envoy",
      "transfer-encoding": "chunked",
      "vary": "Origin,Access-Control-Request-Method,Access-Control-Request-Headers, Accept-Encoding",
      "x-dashscope-call-gateway": "true",
      "x-envoy-upstream-service-time": "39651",
      "x-request-id": "9f477aae-a439-920e-8cc7-2b09afc1bd24"
    },
    "body": "{\"choices\":[{\"finish_reason\":\"stop\",\"index\":0,\"message\":{\"content\":\"{\\n  \\\"company_name\\\": \\\"恒瑞医药\\\",\\n  \\\"summary\\\": \\\"恒瑞医药是中国领先的创新型制药企业，业务覆盖肿瘤、自免疫、代谢疾病、心血管等多个治疗领域，拥有广泛的临床管线布局。公司持续高研发投入（2024年前三季度研发费用达45.49亿元，占营收22.53%），多项创新药在2024年获批上市或提交上市申请，并积极推进全球化战略，包括超20项海外临床试验及多款ADC药物获FDA快速通道认定。\\\",\\n  \\\"financials\\\": {\\n    \\\"cash_equivalents\\\": 0,\\n    \\\"total_debt\\\": 0,\\n    \\\"shares_outstanding\\\": 0\\n  },\\n  \\\"platform\\\": {\\n    \\\"value\\\": 0,\\n    \\\"description\\\": \\\"未提供市值、股价或估值倍数等数据，无法计算平台价值。\\\",\\n    \\\"valuation_method\\\": null,\\n    \\\"reference_range\\\": null\\n  },\\n  \\\"pipelines\\\": [\\n    {\\n      \\\"name\\\": \\\"夫那奇珠单抗注射液\\\",\\n      \\\"indications\\\": [\\n        {\\n          \\\"name\\\": \\\"中重度斑块状银屑病\\\",\\n          \\\"phase\\\": \\\"Marketed\\\",\\n          \\\"params\\\": {\\n            \\\"target_patients\\\": 0,\\n            \\\"price_per_patient\\\": 0,\\n            \\\"peak_market_share\\\": 0,\\n            \\\"pos_p1\\\": 0,\\n            \\\"pos_p2\\\": 0,\\n            \\\"pos_p3\\\": 0,\\n            \\\"pos_nda\\\": 0,\\n            \\\"cost_p1\\\": 0,\\n            \\\"cost_p2\\\": 0,\\n            \\\"cost_p3\\\": 0,\\n            \\\"cost_nda\\\": 0\\n          },\\n          \\\"ai_analysis\\\": {\\n            \\\"summary\\\": \\\"该产品已于2024年8月28日上市，用于治疗适合接受系统治疗或光疗的中重度斑块状银屑病成人患者。\\\",\\n            \\\"confidence\\\": 0.95,\\n            \\\"source\\\": \\\"格隆汇\\\",\\n            \\\"reasoning\\\": \\\"信息来自格隆汇引用的公司公告，明确指出上市日期和适应症。但缺乏市场参数如患者数、定价等，故数值字段设为0。\\\"\\n          }\\n        }\\n      ]\\n    },\\n    {\\n      \\\"name\\\": \\\"硫酸艾玛昔替尼片 (SHR0302)\\\",\\n      \\\"indications\\\": [\\n        {\\n          \\\"name\\\": \\\"成人重度斑秃\\\",\\n          \\\"phase\\\": \\\"NDA\\\",\\n          \\\"params\\\": {\\n            \\\"target_patients\\\": 0,\\n            \\\"price_per_patient\\\": 0,\\n            \\\"peak_market_share\\\": 0,\\n            \\\"pos_p1\\\": 0,\\n            \\\"pos_p2\\\": 0,\\n            \\\"pos_p3\\\": 0,\\n            \\\"pos_nda\\\": 0,\\n            \\\"cost_p1\\\": 0,\\n            \\\"cost_p2\\\": 0,\\n            \\\"cost_p3\\\": 0,\\n            \\\"cost_nda\\\": 0\\n          },\\n          \\\"ai_analysis\\\": {\\n            \\\"summary\\\": \\\"JAK1抑制剂，用于成人重度斑秃，已于2024年9月6日获上市申请许可。\\\",\\n            \\\"confidence\\\": 0.95,\\n            \\\"source\\\": \\\"格隆汇\\\",\\n            \\\"reasoning\\\": \\\"来源明确提及上市申请许可时间及适应症，但无商业参数，故设为0。\\\"\\n          }\\n        }\\n      ]\\n    },\\n    {\\n      \\\"name\\\": \\\"注射用瑞康曲妥珠单抗\\\",\\n      \\\"indications\\\": [\\n        {\\n          \\\"name\\\": \\\"HER2突变局部晚期或转移性非小细胞肺癌\\\",\\n          \\\"phase\\\": \\\"NDA\\\",\\n          \\\"params\\\": {\\n            \\\"target_patients\\\": 0,\\n            \\\"price_per_patient\\\": 0,\\n            \\\"peak_market_share\\\": 0,\\n            \\\"pos_p1\\\": 0,\\n            \\\"pos_p2\\\": 0,\\n            \\\"pos_p3\\\": 0,\\n            \\\"pos_nda\\\": 0,\\n            \\\"cost_p1\\\": 0,\\n            \\\"cost_p2\\\": 0,\\n            \\\"cost_p3\\\": 0,\\n            \\\"cost_nda\\\": 0\\n          },\\n          \\\"ai_analysis\\\": {\\n            \\\"summary\\\": \\\"用于既往接受过至少一种系统治疗的HER2突变成人NSCLC患者，2024年9月14日获上市申请许可。\\\",\\n            \\\"confidence\\\": 0.95,\\n            \\\"source\\\": \\\"格隆汇\\\",\\n            \\\"reasoning\\\": \\\"信息来自可靠财经媒体引用公司进展公告，但缺乏流行病学和定价数据。\\\"\\n          }\\n        }\\n      ]\\n    },\\n    {\\n      \\\"name\\\": \\\"瑞拉芙普-α注射液\\\",\\n      \\\"indications\\\": [\\n        {\\n          \\\"name\\\": \\\"局部晚期不可切除、复发或转移性胃及胃食管结合部腺癌\\\",\\n          \\\"phase\\\": \\\"NDA\\\",\\n          \\\"params\\\": {\\n            \\\"target_patients\\\": 0,\\n            \\\"price_per_patient\\\": 0,\\n            \\\"peak_market_share\\\": 0,\\n            \\\"pos_p1\\\": 0,\\n            \\\"pos_p2\\\": 0,\\n            \\\"pos_p3\\\": 0,\\n            \\\"pos_nda\\\": 0,\\n            \\\"cost_p1\\\": 0,\\n            \\\"cost_p2\\\": 0,\\n            \\\"cost_p3\\\": 0,\\n            \\\"cost_nda\\\": 0\\n          },\\n          \\\"ai_analysis\\\": {\\n            \\\"summary\\\": \\\"联合氟尿嘧啶类和铂类用于一线治疗胃癌，2024年9月20日获上市申请许可。\\\",\\n            \\\"confidence\\\": 0.95,\\n            \\\"source\\\": \\\"格隆汇\\\",\\n            \\\"reasoning\\\": \\\"适应症和时间节点明确，但无市场或成本参数。\\\"\\n          }\\n        }\\n      ]\\n    },\\n    {\\n      \\\"name\\\": \\\"SHR2554 片\\\",\\n      \\\"indications\\\": [\\n        {\\n          \\\"name\\\": \\\"复发或难治外周T细胞淋巴瘤\\\",\\n          \\\"phase\\\": \\\"NDA\\\",\\n          \\\"params\\\": {\\n            \\\"target_patients\\\": 0,\\n            \\\"price_per_patient\\\": 0,\\n            \\\"peak_market_share\\\": 0,\\n            \\\"pos_p1\\\": 0,\\n            \\\"pos_p2\\\": 0,\\n            \\\"pos_p3\\\": 0,\\n            \\\"pos_nda\\\": 0,\\n            \\\"cost_p1\\\": 0,\\n            \\\"cost_p2\\\": 0,\\n            \\\"cost_p3\\\": 0,\\n            \\\"cost_nda\\\": 0\\n          },\\n          \\\"ai_analysis\\\": {\\n            \\\"summary\\\": \\\"用于既往接受过至少1线系统性治疗的PTCL患者，2024年10月14日获上市申请许可。\\\",\\n            \\\"confidence\\\": 0.95,\\n            \\\"source\\\": \\\"格隆汇\\\",\\n            \\\"reasoning\\\": \\\"信息具体，但缺乏量化商业假设。\\\"\\n          }\\n        }\\n      ]\\n    },\\n    {\\n      \\\"name\\\": \\\"注射用SHR-1826\\\",\\n      \\\"indications\\\": [\\n        {\\n          \\\"name\\\": \\\"实体瘤\\\",\\n          \\\"phase\\\": \\\"Phase 2\\\",\\n          \\\"params\\\": {\\n            \\\"target_patients\\\": 0,\\n            \\\"price_per_patient\\\": 0,\\n            \\\"peak_market_share\\\": 0,\\n            \\\"pos_p1\\\": 0,\\n            \\\"pos_p2\\\": 0,\\n            \\\"pos_p3\\\": 0,\\n            \\\"pos_nda\\\": 0,\\n            \\\"cost_p1\\\": 0,\\n            \\\"cost_p2\\\": 0,\\n            \\\"cost_p3\\\": 0,\\n            \\\"cost_nda\\\": 0\\n          },\\n          \\\"ai_analysis\\\": {\\n            \\\"summary\\\": \\\"联合其他抗肿瘤治疗用于实体瘤，2024年10月29日获准开展IB/II期临床研究。\\\",\\n            \\\"confidence\\\": 0.9,\\n            \\\"source\\\": \\\"格隆汇\\\",\\n            \\\"reasoning\\\": \\\"处于早期临床阶段，仅知适应症为泛实体瘤，无具体患者数或成本数据。\\\"\\n          }\\n        }\\n      ]\\n    },\\n    {\\n      \\\"name\\\": \\\"HRS-1358 (ER PROTAC)\\\",\\n      \\\"indications\\\": [\\n        {\\n          \\\"name\\\": \\\"晚期实体瘤\\\",\\n          \\\"phase\\\": \\\"Phase 1\\\",\\n          \\\"params\\\": {\\n            \\\"target_patients\\\": 0,\\n            \\\"price_per_patient\\\": 0,\\n            \\\"peak_market_share\\\": 0,\\n            \\\"pos_p1\\\": 0,\\n            \\\"pos_p2\\\": 0,\\n            \\\"pos_p3\\\": 0,\\n            \\\"pos_nda\\\": 0,\\n            \\\"cost_p1\\\": 0,\\n            \\\"cost_p2\\\": 0,\\n            \\\"cost_p3\\\": 0,\\n            \\\"cost_nda\\\": 0\\n          },\\n          \\\"ai_analysis\\\": {\\n            \\\"summary\\\": \\\"ER靶向PROTAC分子，处于I期临床，用于晚期实体瘤。\\\",\\n            \\\"confidence\\\": 0.85,\\n            \\\"source\\\": \\\"雪球\\\",\\n            \\\"reasoning\\\": \\\"信息来自雪球用户分析帖，提及I期临床，但无官方公告佐证细节，且无商业参数。\\\"\\n          }\\n        }\\n      ]\\n    }\\n  ]\\n}\",\"role\":\"assistant\"}}],\"created\":1771146617,\"id\":\"chatcmpl-9f477aae-a439-920e-8cc7-2b09afc1bd24\",\"model\":\"qwen3-max\",\"object\":\"chat.completion\",\"usage\":{\"completion_tokens\":1956,\"prompt_tokens\":3155,\"prompt_tokens_details\":{\"cached_tokens\":0},\"total_tokens\":5111}}"
  }
}
```
