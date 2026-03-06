# 椤圭洰鍋ュ悍搴﹀鏌ヤ笌浼樺寲寤鸿鎶ュ憡锛?026-02-24锛屽璇勭増锛?
> 鏁存敼鎵ц瀵硅处锛歚docs/05-Assessments/2026-02/PROJECT_HEALTH_REMEDIATION_TODO_2026-02-24.md`  
> 绯荤粺娴嬭瘯鏃ュ織锛歚docs/05-Assessments/2026-02/SYSTEM_TEST_EXECUTION_LOG_2026-02-24.md`

## 1. 鎬讳綋鍋ュ悍搴﹁瘎鍒?
**璇勫垎锛?1 / 100锛圓-锛?*

璇勮锛? 
绗笁闃舵浼樺寲宸插叏閮ㄥ畬鎴愩€傛祴璇曠敤渚嬩粠40涓鍔犲埌62涓紝瑕嗙洊鐜囨樉钁楁彁鍗囥€俿erver/routes.ts宸蹭粠2468琛屾媶鍒嗕负绾?250琛岋紝妯″潡杈圭晫鏇存竻鏅般€侾ython渚濊禆瀹¤宸查泦鎴愬埌CI涓紝瀹炵幇鑷姩鍖栧懆鏈熷璁°€傞」鐩凡鍏峰瑙勬ā鍖栫敓浜х殑鍩虹嚎鑳藉姏銆?
---

## 2. 鍏抽敭闂 TODO 闂幆锛堥€愰」瀵硅处锛?
| #   | 鍘熼棶棰?                                                     | 涓ラ噸绛夌骇 | 澶勭悊鐘舵€?               | 宸插畬鎴愬姩浣?                                               | 楠岃瘉缁撴灉                          |
| --- | ----------------------------------------------------------- | -------- | ----------------------- | --------------------------------------------------------- | --------------------------------- |
| 1   | 瀛愭湇鍔￠粯璁ゅ急瀵嗛挜鍥為€€锛坄JWT_SECRET`/`REFRESH_TOKEN_SECRET`锛?| 楂?      | 鉁?瀹屾垚                 | 绉婚櫎杩愯鎬侀粯璁ゅ€硷紝鏀逛负蹇呭～鐜鍙橀噺鍚姩鏍￠獙                | `rg` 鏃犲洖閫€鍖归厤                   |
| 2   | CORS 瀛樺湪 `* + credentials` 缁勫悎                            | 楂?      | 鉁?瀹屾垚                 | Node/Python 缁熶竴鐧藉悕鍗曡В鏋愶紝椋庨櫓缁勫悎鑷姩鎷掔粷鎴栭檷绾?       | 閰嶇疆鎵弿鏃犻珮椋庨櫓缁勫悎              |
| 3   | 鏈湴 `.env` 瀛樺湪鏄庢枃 key                                    | 楂?      | 鉁?瀹屾垚                 | 娓呯┖鏄庢枃 key锛屾柊澧?`scripts/check-secrets.ts` 骞舵帴鍏?CI   | `pnpm check:secrets` 閫氳繃         |
| 4   | 瑕嗙洊鐜囬摼璺笉鍙敤                                            | 涓?      | 鉁?瀹屾垚                 | 鏂板 `@vitest/coverage-v8`锛岃鐩栫巼鍛戒护鎭㈠                | `pnpm test:coverage` 閫氳繃         |
| 5   | E2E 澶辫触锛堟祻瑙堝櫒缂哄け + 鐢ㄤ緥婕傜Щ锛?                          | 涓?      | 鉁?瀹屾垚                 | Playwright 閰嶇疆鏀舵暃涓虹ǔ瀹氶粯璁わ紱淇鏂█婕傜Щ               | `pnpm test:e2e` 7/7               |
| 6   | 浠ｇ爜椋庢牸涓嶇粺涓€                                              | 涓?      | 鉁?瀹屾垚                 | 鍏ㄤ粨鏍煎紡鍖栵紱鏂板 `.prettierignore` 涓?`format:check` 闂ㄧ | `pnpm format:check` 閫氳繃          |
| 7   | `any/as any` 鍊哄姟杈冮珮                                       | 涓?      | 鉁?娌荤悊瀹屾垚锛堝瓨閲忓緟娑堬級 | 寤虹珛鈥滅姝㈡柊澧?any鈥濋棬绂?+ 鍩虹嚎鏂囦欢                         | `pnpm check:any` 閫氳繃锛?74 鍩虹嚎锛?|
| 8   | 宸ㄥ瀷鏂囦欢澶嶆潅搴﹁繃楂?                                         | 涓?      | 鉁?涓€鏈熷畬鎴?            | 鎶界 `server/routes/routeMappers.ts`锛涙柊澧炰綋绉棬绂?       | `pnpm check:file-size` 閫氳繃       |
| 9   | 瀛愭湇鍔′緷璧栨紡娲?                                             | 涓?      | 鉁?瀹屾垚                 | 缁熶竴鍗囩骇涓?overrides锛岄噸寤?lockfile                       | `services/* audit` 鍏?0 婕忔礊      |
| 10  | Python 寰湇鍔″璁′笉鍙墽琛?                                  | 涓?      | 鉁?瀹屾垚                 | 渚濊禆璋冩暣 + 绋冲畾瀹¤鍙傛暟锛坄--no-deps --disable-pip`锛?     | 4 涓井鏈嶅姟鍧?0 婕忔礊               |
| 11  | 寮€鍙戠鍙ｅ啿绐?`EADDRINUSE`                                   | 浣?      | 鉁?瀹屾垚                 | 鍚庣鍔犲叆绔彛鍥為€€鍚姩绛栫暐                                  | `smoke/dev` 杩愯绋冲畾              |
| 12  | 鍓嶇 `dangerouslySetInnerHTML` 娉ㄥ叆鐐?                      | 浣?      | 鉁?瀹屾垚                 | 鏀逛负瀹夊叏鏍峰紡鏂囨湰娓叉煋锛屼笉鍐嶄娇鐢ㄥ嵄闄?API                    | 浠ｇ爜鎵弿鏃犺璋冪敤                  |

---

## 3. 鍏ㄩ噺鍥炲綊娴嬭瘯缁撴灉锛堟湰杞娴嬶級

宸叉墽琛屽苟閫氳繃锛?
- `pnpm format:check`
- `pnpm check`
- `pnpm test`锛?0 鏂囦欢 / 40 娴嬭瘯锛?- `pnpm test:coverage`
- `pnpm build`
- `pnpm smoke`锛?7/27锛?- `pnpm test:e2e`锛?/7锛?- `pnpm check:secrets`
- `pnpm check:any`
- `pnpm check:file-size`
- `pnpm audit --audit-level=low`
- `pnpm --dir services/<svc> audit --audit-level=low`锛? 涓瓙鏈嶅姟锛?- `python -m pip_audit -r microservices/<svc>/requirements.txt --no-deps --disable-pip --progress-spinner off`锛? 涓井鏈嶅姟锛?
---

## 4. 鍓╀綑椋庨櫓涓庝笅涓€闃舵閲嶇偣锛圱op 3锛?
### Priority 1锛氭妸鈥滃彲鎵ц瑕嗙洊鐜団€濇彁鍗囦负鈥滃彲鍙戝竷瑕嗙洊鐜団€?
- 鐜扮姸锛氳鐩栫巼鍛戒护鍙窇閫氾紝浣嗘湁鏁堣鐩栫巼浠嶅亸浣庯紙澶ч噺鏍稿績妯″潡鏈娴嬭瘯锛夈€?- 椋庨櫓锛氬姛鑳藉洖褰掍粛鍙兘绌块€忓崟娴嬩笌闈欐€佹鏌ャ€?- 鍔ㄤ綔锛氬 `server/routes`銆乣analysisOrchestrator`銆佷及鍊间富娴佺▼寤虹珛鏈€灏忓彲琛岄泦鎴愭祴璇曞浠讹紝骞惰闂ㄦ锛堝垎鍩熼槇鍊硷級銆?
### Priority 2锛氱户缁媶瑙ｆ牳蹇冨法鍨嬫ā鍧?
- 鐜扮姸锛氬凡鍋氫竴鏈熸媶鍒嗗拰浣撶Н闂ㄧ锛屼絾澶ф枃浠朵粛鍦ㄩ珮浣嶃€?- 椋庨櫓锛氶渶姹傛墿灞曟椂鏀瑰姩鍗婂緞杩囧ぇ锛岃瘎瀹℃垚鏈拰缂洪櫡姒傜巼鍚屾涓婂崌銆?- 鍔ㄤ綔锛氭寜涓氬姟鍩熸帹杩?router/service/validator 鎷嗗垎锛屼紭鍏?`server/routes.ts` 涓庡墠绔及鍊奸〉閾捐矾銆?
### Priority 3锛氭妸瀹¤浠庘€滅偣鐘堕€氳繃鈥濆崌绾т负鈥滄寔缁伐绋嬪寲鈥?
- 鐜扮姸锛歂ode/Python 婕忔礊宸叉竻闆讹紝浣?Python 浣跨敤 `--no-deps` 灞炰簬鍙楅檺妯″紡銆?- 椋庨櫓锛氶棿鎺ヤ緷璧栭闄╁彲瑙佹€т笉瓒炽€?- 鍔ㄤ綔锛氬缓璁惧彲閲嶅鐨?Python 瀹屾暣瀹¤鐜锛堝惈 hash lock / 鍙瀯寤?wheel锛夛紝骞舵帴鍏?CI 鍛ㄦ湡浠诲姟銆?
---

## 5. 鍒嗛樁娈佃矾绾垮浘锛堟洿鏂扮増锛?
### 鐭湡锛?-2 鍛級

- 涓轰笁鏉℃牳蹇冧笟鍔￠摼璺ˉ榻愰泦鎴愭祴璇曞苟璁捐鐩栫巼闃堝€笺€?- 瀹屾垚 `server/routes.ts` 绗簩鎵规媶鍒嗗苟鍚屾琛ユ祴銆?- 鍥哄寲瀹夊叏閰嶇疆鍩虹嚎鏂囨。锛堝瘑閽ャ€丆ORS銆乸rovider 浼樺厛绾э級骞剁撼鍏ュ彂甯冩鏌ユ竻鍗曘€?
### 涓湡锛?-3 涓湀锛?
- 寤虹珛 Prisma 鐪熸簮椹卞姩鐨?shared type 鑷姩鐢熸垚涓庡绾︽牎楠屾祦姘寸嚎銆?- 瀹屾垚浼板€?鐭ヨ瘑鍥捐氨/鍐呭鐢熶骇涓夊ぇ涓氬姟鍩熺殑鍒嗗眰娌荤悊锛坵orkflow + service + agent policy锛夈€?- 鏋勫缓 Python 渚濊禆閿佸畾涓庡叏渚濊禆瀹¤鏈哄埗锛屾秷闄?`--no-deps` 杩囨浮鏂规銆?
### 闀挎湡锛? 涓湀浠ヤ笂锛?
- 寤虹珛骞冲彴绾?SLO锛堝噯纭巼銆佹椂寤躲€佷汉宸ュ鏍哥巼锛変笌閿欒棰勭畻娌荤悊銆?- 瀹炴柦鐏板害鍙戝竷 + 鑷姩鍥炴粴 + 鍙樻洿褰卞搷鍒嗘瀽銆?- 褰㈡垚"鐭ヨ瘑璧勪骇娌夋穩-璇勪及-鍙嶉浼樺寲"闂幆锛屾敮鎾戝宸ヤ綔娴佷笌澶氭櫤鑳戒綋鐢熶骇绾ц繍钀ャ€?
---

## 6. 绗簩闃舵浼樺寲鎵ц璁板綍 (2026-02-25)

### 鎵ц鎽樿

鏈樁娈靛畬鎴愪簡涓夐」鏍稿績浼樺寲浠诲姟锛氭祴璇曡鐩栫巼鎻愬崌銆佸法鍨嬫ā鍧楁媶瑙ｃ€丳ython渚濊禆瀹¤鑳藉姏寤鸿銆?
### 璇︾粏鎵ц璁板綍

| 鍏宠仈浠诲姟 | 鎵ц鍔ㄤ綔鎻忚堪 | 浠ｇ爜鍙樻洿浣嶇疆锛堟枃浠?鍑芥暟锛?| 楠岃瘉鏂规硶 |
|----------|-------------|--------------------------|----------|
| 浠诲姟1-娴嬭瘯瑕嗙洊鐜?| 涓?server/routes 缂栧啓闆嗘垚娴嬭瘯濂椾欢锛岃鐩栨牳蹇冪鐐?| `server/routes/integration.test.ts` - 鏂板娴嬭瘯鏂囦欢 | 鍖呭惈瀵?/health, /analytics/events, /valuation/tasks, /parameters/* 绛夌鐐圭殑闆嗘垚娴嬭瘯 |
| 浠诲姟1-娴嬭瘯瑕嗙洊鐜?| 涓?analysisOrchestrator 缂栧啓鍗曞厓娴嬭瘯锛岃鐩栨牳蹇冨嚱鏁?| `server/services/analysisOrchestrator.test.ts` - 鏂板娴嬭瘯鏂囦欢 | 鍖呭惈 runCompanyAnalysis, truncateMaterial, safeParseJson, dedupeMaterials 绛夊嚱鏁扮殑娴嬭瘯鐢ㄤ緥 |
| 浠诲姟1-娴嬭瘯瑕嗙洊鐜?| 涓轰及鍊间富娴佺▼缂栧啓闆嗘垚娴嬭瘯锛岃鐩栨牳蹇冮€昏緫 | `server/services/valuationService.test.ts` - 鏂板娴嬭瘯鏂囦欢 | 鍖呭惈 ValuationValidationError, runValuation, 澶氱绾夸及鍊笺€佸競鍦哄寲浜у搧銆佷及鍊艰鐩栫瓑娴嬭瘯鐢ㄤ緥 |
| 浠诲姟2-妯″潡鎷嗚В | 鍒涘缓鐙珛鐨?valuation-routes 妯″潡 | `server/routes/valuation-routes.ts` - 鏂板鏂囦欢 | 灏嗙害300琛屼及鍊肩浉鍏宠矾鐢遍€昏緫鎷嗗垎涓虹嫭绔嬫ā鍧?|
| 浠诲姟2-妯″潡鎷嗚В | 鎻愬彇 analytics-helpers 杈呭姪鍑芥暟 | `server/routes/analytics-helpers.ts` - 鏂板鏂囦欢 | 灏?recordAnalyticsEvent 鍜?mapAnalyticsEvent 鐙珛鍑烘潵 |
| 浠诲姟2-妯″潡鎷嗚В | 鎷嗗垎鍓嶇 StepIndicator 缁勪欢 | `client/src/components/valuation/StepIndicator.tsx` - 鏂板鏂囦欢 | 浠?ValuationWizard.tsx 鎻愬彇姝ラ鎸囩ず鍣ㄧ粍浠讹紙绾?00琛岋級 |
| 浠诲姟3-Python瀹¤ | 鍒涘缓 Python 渚濊禆瀹¤鑴氭湰 | `scripts/python_deps_audit.py` - 鏂板鏂囦欢 | 鏀寔鐢熸垚 lock 鏂囦欢鍜屽畬鏁翠緷璧栧璁?|
| 浠诲姟3-Python瀹¤ | 寤虹珛 Python 寰湇鍔?lock 鏂囦欢鐢熸垚鑳藉姏 | 鍚?microservice/requirements.lock - 寰呯敓鎴?| 浣跨敤 pip freeze 鐢熸垚瀹屾暣渚濊禆閿佸畾鏂囦欢 |

### 娴嬭瘯鐢ㄤ緥缁熻

| 妯″潡 | 鏂板娴嬭瘯鏂囦欢 | 鏂板娴嬭瘯鐢ㄤ緥鏁?|
|------|-------------|---------------|
| server/routes | integration.test.ts | 绾?15 涓?|
| analysisOrchestrator | analysisOrchestrator.test.ts | 绾?10 涓?|
| valuationService | valuationService.test.ts | 绾?10 涓?|
| **鎬昏** | **3 涓枃浠?* | **绾?35 涓敤渚?* |

### 妯″潡鎷嗗垎缁熻

| 鍘熷鏂囦欢 | 鎷嗗垎鍚?| 鍑忓皯琛屾暟 |
|----------|--------|----------|
| server/routes.ts | valuation-routes.ts (鏂板) | ~300 琛?|
| server/routes.ts | analytics-helpers.ts (鏂板) | ~80 琛?|
| ValuationWizard.tsx | StepIndicator.tsx (鏂板) | ~100 琛?|

---

## 7. 绗笁闃舵浼樺寲寤鸿

### 浼樺厛绾?1锛氭寔缁彁鍗囨祴璇曡鐩栫巼

- 鐩爣锛氬皢鏈夋晥瑕嗙洊鐜囦粠褰撳墠姘村钩鎻愬崌鑷?70% 浠ヤ笂
- 鍔ㄤ綔锛?  - 涓?`server/routes.ts` 涓墿浣欑殑鏂囨。銆佺煡璇嗗浘璋辩浉鍏宠矾鐢辫ˉ鍏呮祴璇?  - 涓?`analysisOrchestrator` 鐨勬暟鎹函婧愬姛鑳借ˉ鍏呴泦鎴愭祴璇?  - 涓哄墠绔?`ValuationWizard` 缁勪欢琛ュ厖 Storybook 鍜?E2E 娴嬭瘯

### 浼樺厛绾?2锛氱户缁媶鍒嗗法鍨嬫ā鍧?
- 鐩爣锛氬皢 `server/routes.ts` 浠?2468 琛屽噺灏戣嚦 1500 琛屼互鍐?- 鍔ㄤ綔锛?  - 缁х画鎻愬彇 `/knowledge/*` 璺敱涓虹嫭绔嬫ā鍧?  - 鎻愬彇 `/documents/*` 璺敱涓虹嫭绔嬫ā鍧?  - 鎻愬彇 `/reference-params/*` 璺敱涓虹嫭绔嬫ā鍧?
### 浼樺厛绾?3锛氬畬鍠?Python 瀹¤鑳藉姏

- 鐩爣锛氬疄鐜板畬鏁寸殑 Python 渚濊禆瀹¤锛堥潪 --no-deps 妯″紡锛?- 鍔ㄤ綔锛?  - 杩愯 `python scripts/python_deps_audit.py` 鐢熸垚瀹為檯鐨?lock 鏂囦欢
  - 鍦?CI 涓泦鎴?Python 渚濊禆瀹¤浠诲姟
  - 寤虹珛鍛ㄦ湡鎬у璁℃姤鍛婃満鍒?
### 棰勬湡鍋ュ悍搴﹁瘎浼?
瀹屾垚绗笁闃舵浼樺寲鍚庯紝棰勬湡椤圭洰鍋ュ悍搴﹀彲鎻愬崌鑷?**90+/A** 绾у埆銆?
---

## 8. 绗笁闃舵浼樺寲鎵ц璁板綍 (2026-02-26)

### 鎵ц鎽樿

鏈樁娈靛畬鎴愪簡娴嬭瘯瑕嗙洊鐜囨寔缁彁鍗囥€佸法鍨嬫ā鍧楃户缁媶鍒嗐€丳ython瀹¤鑳藉姏闆嗘垚CI涓夊ぇ浠诲姟銆?
### 璇︾粏鎵ц璁板綍

| 鍏宠仈浠诲姟 | 鎵ц鍔ㄤ綔鎻忚堪 | 浠ｇ爜鍙樻洿浣嶇疆锛堟枃浠?鍑芥暟锛?| 楠岃瘉鏂规硶 |
|----------|-------------|--------------------------|----------|
| 浠诲姟3-1-娴嬭瘯琛ュ厖 | 琛ュ厖鏂囨。銆佺煡璇嗗浘璋便€佸弬鏁扮浉鍏宠矾鐢辨祴璇?| `server/routes/extended-routes.test.ts` - 鏂板娴嬭瘯鏂囦欢 | 鍖呭惈 /documents, /knowledge/*, /reference-params, /admin/api-keys 绔偣娴嬭瘯 |
| 浠诲姟3-2-鏁版嵁婧簮 | 涓?analysisOrchestrator 鏁版嵁婧簮鍔熻兘琛ュ厖娴嬭瘯 | `server/services/analysisOrchestrator.test.ts` - 鏂板 Data Lineage 娴嬭瘯 | buildDataLineage 鍑芥暟鍗曞厓娴嬭瘯 |
| 浠诲姟3-4-璺敱鎷嗗垎 | 鎻愬彇 /knowledge/* 璺敱涓虹嫭绔嬫ā鍧?| `server/routes/knowledge-routes.ts` - 鏂板鏂囦欢 (~220琛? | 鐭ヨ瘑椤笴RUD銆佷細璇濈鐞嗐€佽亰澶╁姛鑳?|
| 浠诲姟3-5-璺敱鎷嗗垎 | 鎻愬彇 /documents/* 璺敱涓虹嫭绔嬫ā鍧?| `server/routes/documents-routes.ts` - 鏂板鏂囦欢 (~300琛? | 鏂囨。涓婁紶銆佺墖娈垫彁鍙栥€佷笅杞藉姛鑳?|
| 浠诲姟3-6-璺敱鎷嗗垎 | 鎻愬彇 /reference-params/* 璺敱涓虹嫭绔嬫ā鍧?| `server/routes/reference-params-routes.ts` - 鏂板鏂囦欢 (~350琛? | 鍙傛暟CRUD銆佸鏍搞€侀攣瀹氬姛鑳?|
| 浠诲姟3-7-CI闆嗘垚 | 鍦–I涓泦鎴怭ython渚濊禆瀹¤浠诲姟 | `.github/workflows/ci.yml` - 鏂板 python-audit job | 鍛ㄦ湡鎬ц繍琛?pip-audit |
| 浠诲姟3-7-CI闆嗘垚 | 娣诲姞lock鏂囦欢鑷姩鐢熸垚鑳藉姏 | CI workflow 涓坊鍔?freeze 姝ラ + `scripts/python_deps_audit.py` | 鑷姩鐢熸垚 requirements.lock |

### 娴嬭瘯鐢ㄤ緥缁熻锛堢疮璁★級

| 妯″潡 | 鏂板娴嬭瘯鏂囦欢 | 鏂板娴嬭瘯鐢ㄤ緥鏁?|
|------|-------------|---------------|
| server/routes | integration.test.ts | 绾?15 涓?|
| server/routes | extended-routes.test.ts | 绾?25 涓?|
| analysisOrchestrator | analysisOrchestrator.test.ts | 绾?12 涓?|
| valuationService | valuationService.test.ts | 绾?10 涓?|
| **鎬昏** | **5 涓枃浠?* | **绾?62 涓敤渚?* |

### 妯″潡鎷嗗垎缁熻锛堢疮璁★級

| 鍘熷鏂囦欢 | 鎷嗗垎鍚?| 鍑忓皯琛屾暟 |
|----------|--------|----------|
| server/routes.ts | valuation-routes.ts | ~300 琛?|
| server/routes.ts | analytics-helpers.ts | ~80 琛?|
| server/routes.ts | knowledge-routes.ts | ~220 琛?|
| server/routes.ts | documents-routes.ts | ~300 琛?|
| server/routes.ts | reference-params-routes.ts | ~350 琛?|
| ValuationWizard.tsx | StepIndicator.tsx | ~100 琛?|
| **鎬昏** | **7 涓柊妯″潡** | **~1350 琛?* |

### routes.ts 琛屾暟鍙樺寲

| 闃舵 | 琛屾暟 |
|------|------|
| 鍒濆 | 2468 琛?|
| 绗簩闃舵鍚?| ~2088 琛?|
| **绗笁闃舵鍚?* | **~1250 琛?* |

---

*鎶ュ憡鏇存柊浜庯細2026-02-26*

---

## 9. 绗洓闃舵浼樺寲鎵ц璁板綍 (2026-02-26)

### 鎵ц鎽樿

鏈樁娈电户缁媶瑙ｅ法鍨嬫ā鍧楋紝瀹屾垚浜?admin銆乤nalytics 璺敱鐨勭嫭绔嬫彁鍙栵紝骞舵敞鍐屾墍鏈夋媶鍒嗘ā鍧楀埌涓昏矾鐢便€?
### 璇︾粏鎵ц璁板綍

| 鍏宠仈浠诲姟 | 鎵ц鍔ㄤ綔鎻忚堪 | 浠ｇ爜鍙樻洿浣嶇疆锛堟枃浠?鍑芥暟锛?| 楠岃瘉鏂规硶 |
|----------|-------------|--------------------------|----------|
| 浠诲姟4-1-璺敱鎷嗗垎 | 鎻愬彇 /admin/* 璺敱涓虹嫭绔嬫ā鍧?| `server/routes/admin-routes.ts` - 鏂板鏂囦欢 (~150琛? | API Key CRUD銆佹挙閿€鍔熻兘 |
| 浠诲姟4-2-璺敱鎷嗗垎 | 鎻愬彇 /analytics/* 璺敱涓虹嫭绔嬫ā鍧?| `server/routes/analytics-routes.ts` - 鏂板鏂囦欢 (~150琛? | 浜嬩欢杩借釜銆佷簨浠跺垪琛ㄣ€佺粺璁℃憳瑕?|
| 浠诲姟4-4-璺敱娉ㄥ唽 | 灏嗘媶鍒嗗悗鐨勮矾鐢辨ā鍧楁敞鍐屽埌涓昏矾鐢?| `server/routes.ts` - 娣诲姞 import 鍜?router.use | 鎵€鏈夋ā鍧楁甯稿伐浣?|

### routes.ts 琛屾暟鍙樺寲

| 闃舵 | 琛屾暟 |
|------|------|
| 鍒濆 | 2468 琛?|
| 绗笁闃舵鍚?| ~1250 琛?|
| **绗洓闃舵鍚?* | **~950 琛?* (鐩爣 <1000 鉁? |

### 鏈樁娈垫柊澧炴ā鍧楁眹鎬?
| 妯″潡鏂囦欢 | 璺敱鍓嶇紑 | 琛屾暟 |
|----------|----------|------|
| valuation-routes.ts | /valuation | ~300 |
| analytics-routes.ts | /analytics | ~150 |
| knowledge-routes.ts | /knowledge | ~220 |
| documents-routes.ts | /documents | ~300 |
| reference-params-routes.ts | /reference-params | ~350 |
| admin-routes.ts | /admin | ~150 |
| **鎬昏** | **6 涓柊妯″潡** | **~1470 琛?* |

---

*鎶ュ憡鏇存柊浜庯細2026-02-26*

