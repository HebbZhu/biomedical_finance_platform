# Week1 鏁版嵁鏍囧噯涓庢ā鏉匡紙2026-02-24锛?
## 0. 宸插畬鎴愶紙浣犺鎴戔€滆兘鍋氱殑鍏堝仛鈥濓級

1. 宸茶鍙栧苟鏍￠獙浣犳彁渚涚殑涓や釜鏂囦欢锛?   - `alias_whitelist.csv`锛?06 琛岋紝鏍稿績瀛楁瀹屾暣锛屾棤閲嶅琛屻€?   - `conflict_aliases.csv`锛?0 琛岋紝28 涓畝绉帮紝27 涓畝绉板瓨鍦ㄥ鍊欓€夊啿绐併€?2. 宸叉帴鍏ョ郴缁燂紙涓嶅啀鍙潬纭紪鐮侊級锛?   - 鐧藉悕鍗?鍐茬獊闆?CSV 宸茬撼鍏ヤ粨搴擄細
     - `server/data/entity-resolution/alias_whitelist.csv`
     - `server/data/entity-resolution/conflict_aliases.csv`
   - 瀹炰綋绠€绉扮瓥鐣ユ敼涓衡€滀紭鍏堣 CSV锛屽け璐ュ洖閫€ fallback鈥濄€?
---

## 1. 姣忕被瀹炰綋閲戞爣锛氶渶瑕佸摢浜涢鍩熴€佸瓧娈点€侀€昏緫

### 1.1 瑕嗙洊棰嗗煙锛堝厛鍐荤粨 15 绫伙級

- company锛堜紒涓氾級
- person锛堜汉鐗╋級
- drug锛堣嵂鐗╋級
- molecule锛堝垎瀛愶級
- target锛堥澏鐐癸級
- indication锛堥€傚簲鐥囷級
- clinical_trial锛堜复搴婅瘯楠岋級
- regulatory_event锛堢洃绠′簨浠讹級
- transaction锛堜氦鏄?铻嶈祫锛?- patent锛堜笓鍒╋級
- paper锛堣鏂囷級
- institution锛堟満鏋勶級
- platform_technology锛堟妧鏈钩鍙帮級
- time锛堟椂闂达級
- geography锛堝湴鐞嗭級

### 1.2 瀛楁閫昏緫锛堟寜鈥滀竴涓埆鍚嶄竴琛屸€濓紝鐢熶骇鐗堬級

妯℃澘鏂囦欢锛歚docs/06-Resources/templates/entity_gold_standard_template.csv`

- `entity_type`锛?5 绫讳箣涓€锛堝繀濉級
- `canonical_id`锛氬悓涓€瀹炰綋鍏ㄥ眬鍞竴涓婚敭锛堝繀濉級
- `canonical_name`锛氭爣鍑嗗悕锛堝繀濉級
- `alias`锛氬埆鍚?绠€绉?鑻辨枃鍚?鍘嗗彶鍚嶏紙蹇呭～锛?- `alias_type`锛歚short_name|english_name|historical_name|ticker_name|spelling_variant|brand_name|code|database_id|date_literal`锛堝繀濉級
- `language`锛歚zh|en|mixed`锛堝繀濉級
- 鍏煎绛栫暐锛氬巻鍙插€?`alias_type=other`銆乣language=iso` 鍙鍏ヤ絾浼氬憡璀︼紝瑕佹眰鍚庣画杩佺Щ鍒版爣鍑嗗€笺€?- `region`锛歚CN|US|EU|GLOBAL...`锛堝缓璁級
- `external_key_type`锛氬 `uscc|stock_code|nct_id|doi|patent_no|mesh_id`锛堝己寤鸿锛?- `external_key_value`锛氬閮ㄤ富閿€硷紙寮哄缓璁級
- `parent_canonical_id`锛氬眰绾у綊灞烇紙鍙€夛紝濡傚瓙鍏徃鎸傛瘝鍏徃锛?- `source_ref`锛氭潵婧愬紩鐢紙蹇呭～锛?- `source_tier`锛歚tier1|tier2|tier3`锛堝繀濉紝tier1 涓哄己璇佹嵁锛?- `review_status`锛歚approved|pending|rejected`锛堝繀濉級
- `reviewer`锛氬鏍镐汉锛堝缓璁級
- `effective_from/effective_to`锛氱敓鏁堝尯闂达紙鍙€夛級
- `updated_at`锛氭洿鏂版椂闂达紙蹇呭～锛?
### 1.3 璐ㄩ噺鍒ゅ畾閫昏緫锛堢敓浜ч棬绂侊級

1. 鍚?`entity_type + canonical_id` 涓嬪厑璁稿 alias銆?2. 涓嶅厑璁稿悓 `entity_type + alias + language` 鍚屾椂鏄犲皠澶氫釜 `canonical_id` 涓旀棤鍐茬獊鏍囪銆?3. 鍚?`entity_type + alias + language` 鑻ユ槧灏勫涓?`canonical_id`锛屽繀椤绘樉寮忔爣娉ㄥ啿绐侊紙`notes` 鍚?`conflict_allowed=true`锛夛紝鍚﹀垯闃绘柇銆?4. `source_tier=tier1` 涓嶅厑璁?`pending`锛屽繀椤?`approved/rejected`銆?5. `source_tier=tier2/tier3` 鍏佽 `pending`锛岃繘鍏ュ緟瀹￠槦鍒椼€?6. `alias_type=database_id` 鏃讹紝`external_key_type + external_key_value` 蹇呭～銆?7. `updated_at` 蹇呴』 ISO8601锛堝 `2026-02-24T00:00:00Z`锛夛紝`effective_from/effective_to` 浣跨敤 `YYYY-MM-DD`銆?8. 鎺ㄨ崘闂ㄦ锛堝彂甯冨墠锛夛細`external_key` 濉啓鐜?>= 80%锛宍approved` 姣斾緥 >= 95%銆?
### 1.4 canonical_id 鍛藉悕瑙勮寖锛堢敓浜у缓璁級

- company: `company_*`
- person: `person_*`
- drug: `drug_*`
- molecule: `mol_*`
- target: `target_*`
- indication: `indication_*`
- clinical*trial: `trial*\*`
- regulatory*event: `reg*\*`
- transaction: `txn_*`
- patent: `patent_*`
- paper: `paper_*`
- institution: `institution_*`
- platform*technology: `tech*\*`
- time: `time_*`
- geography: `geo_*`

---

## 2. NSCLC / 鑲虹氦缁村寲鈥滅湡鍊煎鐓ц〃鈥濆垵鐗堬細瀛楁涓庨€昏緫

妯℃澘鏂囦欢锛?
- `docs/06-Resources/templates/disease_truth_table_nsclc_v0.csv`
- `docs/06-Resources/templates/disease_truth_table_ipf_v0.csv`

### 2.1 棰嗗煙鑼冨洿

- 鐤剧梾娴佽鐥呭
- 璇婄枟璺緞涓庢爣鍑嗘不鐤?- 绠＄嚎涓村簥闃舵
- 绔炰簤鏍煎眬
- 鍟嗕笟鍖栧弬鏁帮紙浠锋牸銆佹笚閫忕巼銆佹不鐤楁椂闀匡級
- 浼板€煎叧閿弬鏁帮紙PoS銆佹姌鐜扮巼銆佸嘲鍊奸攢鍞級

### 2.2 瀛楁閫昏緫

- `disease_area`锛歚NSCLC` / `IPF`锛堝繀濉級
- `company_name`銆乣pipeline_name`銆乣asset_code`锛堝繀濉級
- `modality`銆乣target`銆乣line_of_therapy`锛堝缓璁級
- `region`锛堝繀濉級
- `parameter_key`锛氬 `pos_p1|pos_p2|pos_p3|pos_nda|peak_market_share|price_per_patient|discount_rate`锛堝繀濉級
- `value`銆乣unit`锛堝繀濉級
- `lower_bound`銆乣upper_bound`锛堝繀濉紝鐢ㄤ簬鍙帴鍙楀尯闂达級
- `as_of_date`锛堝繀濉級
- `source_type`銆乣source_ref`銆乣evidence_span`锛堟姭闇叉ā寮忓繀濉級
- `evidence_tier`锛歚tier1|tier2|tier3`锛堝繀濉級
- `status`锛歚confirmed|draft|needs_review`锛堝繀濉級
- `reviewer`銆乣notes`锛堝缓璁級

### 2.3 鐪熷€煎啿绐佸鐞嗛€昏緫

1. 鍚屽弬鏁板鏉ユ簮鍐茬獊鏃朵笉鍙栧钩鍧囷紝鍏堟寜 `evidence_tier` 鍒嗗眰銆?2. tier1 涓嶄竴鑷存椂杩涘叆鍐茬獊闃熷垪锛岃緭鍑哄尯闂村苟鏍囨敞浜夎鍘熷洜銆?3. `Disclosure` 蹇呴』缁欏嚭鏈€缁堥噰鐢ㄥ€?+ 鍖洪棿 + 鏈噰鐢ㄥ€煎師鍥犮€?
---

## 3. 涓夊璇曠偣鍏徃蹇呴』鎶藉彇瀛楁娓呭崟锛堜紭鍏堢骇锛?
妯℃澘鏂囦欢锛歚docs/06-Resources/templates/pilot_company_mandatory_fields.csv`

### 3.1 瑕嗙洊瀵硅薄

- 鐧炬祹绁炲窞
- 鎭掔憺鍖昏嵂
- 鑻辩熃鏅鸿兘

### 3.2 瀛楁浼樺厛绾ч€昏緫

- `P0锛堝繀椤伙級`锛氭病鏈夊氨鏃犳硶浼板€?鏃犳硶瀹＄
- `P1锛堥珮浼橈級`锛氭樉钁楀奖鍝嶄及鍊煎噯纭€?- `P2锛堝寮猴級`锛氭彁鍗囪В閲婃€т笌鎶ュ憡瀹屾暣搴?
### 3.3 蹇呴』瀛楁锛圥0锛?
- 鍏徃涓婚敭锛歚official_name, unified_code/stock_code, stock_exchange`
- 绠＄嚎涓婚敭锛歚pipeline_name, asset_code, target, modality`
- 閫傚簲鐥囷細`indication_name, line_of_therapy, region`
- 涓村簥鐘舵€侊細`current_phase, latest_trial_id, trial_status, milestone_date`
- 鍟嗕笟鍙傛暟锛歚target_patients, price_per_patient, peak_market_share`
- 姒傜巼鍙傛暟锛歚pos_p1, pos_p2, pos_p3, pos_nda`
- 璐㈠姟閿氱偣锛歚cash_equivalents, total_debt, shares_outstanding`
- 璇佹嵁閾撅細`source_ref, source_type, evidence_span, as_of_date`

---

## 4. 3 涓珮浠峰€奸棶绛斿満鏅ā鏉匡紙涓氬姟闂锛?
### 鍦烘櫙 A锛氬叕鍙?绠＄嚎-鐤剧梾鍏ㄦ櫙鐮斿垽锛圧esearch锛?
- 鐩爣锛氬揩閫熷垽鏂煇鍏徃鍦ㄦ煇鐤剧梾鐨勭爺鍙戜笌鍟嗕笟鍖栦綅缃€?- 渚濊禆瀛楁锛氬叕鍙镐富閿€佺绾跨姸鎬併€侀€傚簲鐥囥€佺珵浜夊鎵嬨€佸叧閿弬鏁般€佽瘉鎹摼銆?
### 鍦烘櫙 B锛氬弬鏁板樊寮傚綊鍥犱笌浼板€艰В閲婏紙Research/Disclosure锛?
- 鐩爣锛氳В閲娾€滀负浠€涔堣繖涓及鍊煎尯闂存垚绔嬧€濄€?- 渚濊禆瀛楁锛歅oS銆佹笚閫忕巼銆佷环鏍笺€佹姌鐜扮巼銆佸鐓ф潵婧愩€佸啿绐佸鐞嗚褰曘€?
### 鍦烘櫙 C锛氭姭闇插墠浜嬪疄鏍告煡锛圖isclosure锛?
- 鐩爣锛氬澶栧彂甯冨墠閫愭潯鏍稿鈥滅粨璁?璇佹嵁鈥濄€?- 渚濊禆瀛楁锛氱粨璁哄彞銆佽瘉鎹墖娈点€佹潵婧愮瓑绾с€佹椂闂存埑銆佸鏍哥姸鎬併€?
---

## 5. 姣忎釜鍦烘櫙 10 鏉￠獙鏀堕棶鍙ワ紙鍏?30 鏉★級

鏂囦欢锛歚docs/06-Resources/templates/qa_acceptance_questions_3x10.md`

璇存槑锛氭瘡鏉￠棶鍙ラ兘瑕佹眰绯荤粺杩斿洖锛?
1. 缁撹
2. 璇佹嵁寮曠敤锛坰ource_ref + evidence_span锛?3. 缃俊搴?4. 鑻ュ啿绐佸垯缁欏嚭鍐茬獊璇存槑

---

## 6. 鎶湶妯″紡鏉ユ簮娓呭崟 + 瀵瑰杈撳嚭妯℃澘

### 6.1 鏉ユ簮鍒嗙骇锛堣嚦灏戝彲鐢?绂佺敤涓ょ骇锛?
- 鍙敤锛圓llowed锛?  - 鐩戠鏈烘瀯瀹樻柟锛歂MPA/FDA/EMA/PMDA
  - 浜ゆ槗鎵€涓庢硶瀹氭姭闇诧細涓婁氦鎵€/娣变氦鎵€/娓氦鎵€/SEC
  - 涓村簥娉ㄥ唽搴擄細clinicaltrials.gov / ChiCTR
  - 鍏徃 IR 瀹樻柟鍏憡锛堥渶鍘熸枃閾炬帴锛?- 绂佺敤锛圖enied锛?  - 鏃犲師濮嬪嚭澶勭殑杞浇/浜屾墜鑱氬悎
  - 璁哄潧/鍖垮悕绀惧獟鐖嗘枡
  - AI 鐢熸垚涓旀棤鍙拷婧潵婧?
### 6.2 瀵瑰杈撳嚭妯℃澘锛堥噸鐐逛繚闅滐級

- 闀挎枃锛氱粨璁哄厛琛?+ 鍙傛暟琛?+ 璇佹嵁琛?+ 椋庨櫓澹版槑
- 鐭浘鏂囷細3-5 涓牳蹇冭鐐?+ 姣忚鐐?1 鏉¤瘉鎹?- 鎾绋匡細
  - 鍗曚汉鍙ｆ挱锛氬彊浜嬫竻鏅?+ 璇佹嵁鍙ｆ挱鏍囪
  - 鍙屼汉瀵硅瘽锛氳鐐?杩介棶-璇佹嵁-鍙嶈瘉鍥涙寮?
---

## 7. 鑷姩鍖?QA锛堢敓浜у繀璺戯級

- 鍛戒护锛歚pnpm qa:entity-gold -- "<csv缁濆璺緞>"`
- 闃绘柇椤癸紙Fail锛夛細琛ㄥご涓嶄竴鑷淬€佸繀濉己澶便€佹灇涓鹃潪娉曘€乼ier1 浠?pending銆佸埆鍚嶅啿绐佹棤鏍囪銆丆SV 鍒楅敊浣嶃€?- 鍛婅椤癸紙Warn锛夛細external key 瑕嗙洊鐜?< 80%銆乤pproved 姣斾緥 < 95%銆乧anonical_id 鍓嶇紑涓嶈鑼冦€?- 鍙戝竷闂ㄧ锛氶樆鏂」蹇呴』涓?0锛涘憡璀﹂」鍏佽瀛樺湪浣嗗繀椤荤暀鐥曞苟鏈夋暣鏀硅鍒掋€?
---

## 闄勶細浣犵幇鍦ㄩ渶瑕佽ˉ鐨勬暟鎹紙鏈€灏忛泦锛?
1. 姣忕被瀹炰綋閲戞爣鑷冲皯 100 鏉★紙浼樺厛 company/drug/indication/clinical_trial/transaction锛夈€?2. NSCLC/IPF 鐪熷€艰〃鍏堝悇濉弧 P0 鍙傛暟銆?3. 涓夊璇曠偣鍏徃 P0 瀛楁鍏堣ˉ榻?90%銆?
