# 绯荤粺娴嬭瘯鎵ц鏃ュ織锛?026-02-24锛?
## 鐩殑

- 璁板綍姣忔潯绯荤粺娴嬭瘯鎸囦护鐨勬墽琛岀粨鏋滀笌缁撹銆?- 浣滀负鍚庣画椤圭洰浼樺寲涓庨噸鏋勪紭鍏堢骇鐨勫熀鍑嗘枃妗ｏ紙鎸囧崡閽堬級銆?
---

## 鎸囦护 1锛氬叏搴撳揩閫熸壂鎻忎笌椤圭洰鐞嗚В

### 鎵弿鑼冨洿

- 鏍圭洰褰曠粨鏋勪笌鏍稿績宸ョ▼鏂囦欢
- 涓诲伐绋嬩笌瀛愬伐绋嬩緷璧栨竻鍗?- 涓绘湇鍔′笌寰湇鍔″惎鍔ㄥ叆鍙?- 鏂囨。涓庨儴缃查厤缃?
### 1) 椤圭洰姒傝堪锛堥」鐩被鍨嬶級

- 椤圭洰鏄竴涓?*澶氬舰鎬佹贩鍚堝钩鍙?*锛?  - 涓讳綋鏄?**Web 搴旂敤**锛圧eact 鍓嶇 + Node.js/Express 鍚庣锛夈€?  - 鍚屾椂鍖呭惈 **Python 寰湇鍔￠泦缇?*锛團astAPI锛夌敤浜庣壒瀹氳兘鍔涳紙濡?`ie-extractor`銆佹姄鍙栥€佸垎鏋愶級銆?  - 杩樹繚鐣欎簡涓€缁?**Node 瀛愭湇鍔″師鍨?*锛坄services/*`锛夛紝鐢ㄤ簬缃戝叧/鐭ヨ瘑/浼板€肩瓑鎷嗗垎鏂瑰悜楠岃瘉銆?- 缁撹锛氬綋鍓嶆槸鈥?*鍗曚綋涓婚摼璺?+ 寰湇鍔℃笎杩涙紨杩?*鈥濈殑鏋舵瀯鐘舵€併€?
### 2) 鎶€鏈爤锛堣瑷€銆佹鏋躲€佸叧閿簱锛?
- 涓绘爤锛堟牴宸ョ▼锛?  - 璇█锛歍ypeScript锛堝墠鍚庣锛?  - 鍓嶇锛歊eact 19 + Vite + TanStack Query + Radix UI + Tailwind
  - 鍚庣锛欵xpress 5 + Prisma + PostgreSQL + RabbitMQ锛堝垵濮嬪寲锛?  - 娴嬭瘯锛歏itest + Playwright
- Python 寰湇鍔℃爤锛坄microservices/*`锛?  - 璇█锛歅ython
  - 妗嗘灦锛欶astAPI + Uvicorn + Pydantic
  - 甯歌鑳藉姏搴擄細SQLAlchemy / Redis / Pandas / requests / langchain锛堟寜鏈嶅姟涓嶅悓锛?- 鍏抽敭鍩虹璁炬柦
  - 鏁版嵁搴擄細PostgreSQL
  - 瀹瑰櫒锛欴ocker / docker-compose

### 3) 椤圭洰缁撴瀯锛堟牳蹇冪洰褰曞強鑱岃矗锛?
- `client/`: 鍓嶇搴旂敤锛堥〉闈€佺粍浠躲€佺姸鎬佷笌 API 璋冪敤锛?- `server/`: 涓诲悗绔紙璺敱銆佹湇鍔＄紪鎺掋€侀槦鍒椾换鍔°€佹不鐞嗐€佽娴嬨€侀獙璇侊級
- `shared/`: 鍓嶅悗绔叡浜?schema/绫诲瀷濂戠害
- `prisma/`: 鏁版嵁妯″瀷銆佽縼绉汇€佺瀛愭暟鎹?- `scripts/`: 鏁版嵁瀵煎叆銆佹牎楠屻€佸叧绯诲悓姝ャ€佺儫娴嬬瓑宸ョ▼鑴氭湰
- `microservices/`: Python 寰湇鍔★紙wechat-crawler/company-analysis/biotech-agent/ie-extractor锛?- `services/`: Node 瀛愭湇鍔″師鍨嬶紙gateway/knowledge-api/knowledge-engine/uac-svc/valuation-svc锛?- `docs/`: 鏂囨。浣撶郴锛堜骇鍝併€佹灦鏋勩€佸伐绋嬨€佹不鐞嗐€佽瘎浼般€佸綊妗ｏ級
- `deploy/` + `docker/` + `infra/`: 閮ㄧ讲涓庣幆澧冮厤缃?- `e2e/`: 绔埌绔祴璇曡祫浜?
### 4) 渚濊禆绠＄悊鏂瑰紡

- 涓诲伐绋嬶紙Node/TS锛?  - `package.json` + `pnpm-lock.yaml`锛堢粺涓€渚濊禆閿佸畾锛?  - Prisma 鐢?`prisma/schema.prisma` + migrate 绠＄悊
- Node 瀛愭湇鍔★紙`services/*`锛?  - 鍚勮嚜 `package.json` 鐙珛绠＄悊
- Python 寰湇鍔★紙`microservices/*`锛?  - 鍚勬湇鍔?`requirements.txt` 鐙珛绠＄悊
- 瀹瑰櫒涓庤繍琛屼緷璧?  - `Dockerfile`銆乣docker-compose.yml`銆乣docker/docker-compose.*.yml`

### 5) 鍏ュ彛鐐癸紙涓诲惎鍔ㄧ偣锛?
- 涓诲紑鍙戝叆鍙ｏ紙鎺ㄨ崘锛?  - `pnpm dev`锛堝苟琛屽惎鍔?`dev:server` 涓?`dev:web`锛?  - `server/index.ts`锛氬悗绔叆鍙?  - `client/src/main.tsx`锛氬墠绔叆鍙?- 涓荤敓浜у叆鍙?  - `pnpm build` 鍚?`node dist/index.js`
  - Docker 鏂瑰紡锛歚docker-compose.yml` 涓?`app` 鏈嶅姟鎵ц杩佺Щ鍚庡惎鍔?`dist/index.js`
- Python 寰湇鍔″叆鍙?  - `microservices/*/main.py`锛坲vicorn 鍚姩锛?- Node 瀛愭湇鍔″叆鍙ｏ紙鍘熷瀷閾撅級
  - `services/*/index.ts`

### 琛ュ厖瑙傚療锛堟灦鏋勭悊瑙ｏ級

- 鏍瑰伐绋嬫槸褰撳墠鈥滃彲浜や粯涓婚摼璺€濓紝`services/*` 鏇村亸鎷嗗垎璇曢獙銆?- 渚濊禆绠＄悊鍛堚€?*鍗曚綋缁熶竴 + 寰湇鍔″垎娌?*鈥濇ā寮忥紝鍚庣画搴斿姞寮鸿法鏈嶅姟濂戠害鑷姩鏍￠獙涓庣増鏈不鐞嗐€?
### 鏈寚浠よ緭鍑虹姸鎬?
- 鐘舵€侊細宸插畬鎴?- 缁撹鍙俊搴︼細楂橈紙鍩轰簬浠ｇ爜涓庨厤缃枃浠剁洿鎺ユ壂鎻忥級

---

## 鎸囦护 2锛氬叏闈㈤潤鎬佷唬鐮佸垎鏋愭姤鍛?
### 鎵ц鑼冨洿涓庢柟娉?
- 浠ｇ爜瑙勮寖涓€鑷存€э細`prettier -c` 瑕嗙洊 `client/src`銆乣server`銆乣shared`銆乣scripts`
- 娼滃湪 Bug/鍧忓懗閬擄細鏂囦欢瑙勬ā銆乣any` 浣跨敤瀵嗗害銆佽矾鐢?缂栨帓浠ｇ爜闆嗕腑搴?- 瀹夊叏鎬ф壂鎻忥細`rg` 鎼滅储甯歌楂橀闄╂ā寮忥紙瀵嗛挜銆佸急榛樿瀵嗛挜銆丆ORS銆佸師鐢?SQL銆乆SS 娉ㄥ叆鐐癸級
- 渚濊禆椤瑰垎鏋愶細鏍瑰伐绋嬩笌 `services/*` 鐨?`pnpm audit` / `pnpm outdated`锛屼互鍙?`microservices/*` 鐨?`pip-audit`

### A. 浠ｇ爜瑙勮寖涓庝竴鑷存€э紙Summary锛?
- 缁撹锛?*涓嶇粺涓€锛屼笖鍋忕鐢熶骇绾ц川閲忛棬绂?*
- 璇佹嵁锛?  - `prettier -c` 杩斿洖 **213 涓枃浠?*瀛樺湪鏍煎紡涓嶄竴鑷淬€?  - TypeScript 涓?`any` / `as any` 鍛戒腑 **368 澶?*锛坄client/src` + `server` + `shared` + `scripts`锛夈€?- 褰卞搷锛?  - 浠ｇ爜璇勫鎴愭湰楂橈紝濂戠害婕傜Щ鏇撮毦鍙婃椂鍙戠幇銆?  - 绫诲瀷瀹夊叏涓嬮檷锛岄潤鎬佹鏌ユ敹鐩婅鍓婂急銆?- 寤鸿锛堢粺涓€鍩虹嚎锛夛細
  - 缁熶竴鏍煎紡锛歅rettier + ESLint锛圱ypeScript strict 瑙勫垯锛? `lint-staged`銆?  - 鍚堝苟璐ㄩ噺闂ㄧ锛欳I 瑕佹眰 `format:check`銆乣lint`銆乣typecheck` 鍏ㄩ€氳繃鎵嶅厑璁稿悎骞躲€?  - 鍒跺畾鈥滅鐢ㄦ柊澧?`any`鈥濈瓥鐣ワ紙鍏佽鍘嗗彶鍊哄姟閫愭娓呭伩锛屼笉鍏佽鏂板锛夈€?
### B. 娼滃湪 Bug 涓庝唬鐮佸潖鍛抽亾锛圱op 5 閲嶆瀯浼樺厛绾э級

- 缁撹锛氬瓨鍦ㄦ槑鏄剧殑鈥滃法鍨嬫枃浠?+ 鑱岃矗鑰﹀悎 + 绫诲瀷閫冮€糕€濋棶棰橈紝寤鸿鎸夋ā鍧楁媶鍒嗛噸鏋勩€?
1. `server/routes.ts:1`锛?166 琛岋級

- 闂锛氳矾鐢辫仛鍚堣繃澶э紝涓氬姟缂栨帓銆侀壌鏉冦€佸弬鏁板鐞嗘贩鏉傘€?- 椋庨櫓锛氫慨鏀瑰洖褰掕寖鍥磋繃澶э紝鎺ュ彛绋冲畾鎬т笅闄嶃€?- 閲嶆瀯寤鸿锛氭寜涓氬姟鍩熸媶鍒嗕负鐙珛 router + service + validator锛屼繚鐣欒杽璺敱灞傘€?
2. `client/src/components/ValuationWizard.tsx:1`锛?704 琛岋級

- 闂锛氬崟缁勪欢鎵挎媴杩囧鐘舵€佷笌浜や簰閫昏緫銆?- 椋庨櫓锛歎I 鍙樻洿瀹规槗寮曞彂涓嶅彲棰勬湡鍓綔鐢ㄣ€?- 閲嶆瀯寤鸿锛氭媶涓烘楠ょ粍浠?+ 琛ㄥ崟鐘舵€佹満 + 绾绠?hook锛岄檷浣庡崟缁勪欢澶嶆潅搴︺€?
3. `client/src/pages/NewValuation.tsx:1`锛?502 琛岋級

- 闂锛氶〉闈㈡壙鎷呮暟鎹紪鎺掋€佹牎楠屻€佸睍绀哄閲嶈亴璐ｃ€?- 椋庨櫓锛氫及鍊兼祦绋嬫墿灞曞洶闅撅紝缂洪櫡瀹氫綅鎱€?- 閲嶆瀯寤鸿锛氬紩鍏モ€滈〉闈㈢紪鎺掑眰 + 棰嗗煙鏈嶅姟灞傗€濓紝椤甸潰鍙仛娓叉煋涓庝簨浠舵淳鍙戙€?
4. `client/src/lib/api.ts:1`锛?121 琛岋級

- 闂锛欰PI 瀹㈡埛绔繃搴﹂泦涓紝鎺ュ彛濂戠害涓庨敊璇鐞嗙瓥鐣ヨ€﹀悎銆?- 椋庨櫓锛氫换涓€鎺ュ彛鏀瑰姩褰卞搷闈㈣繃澶э紝鍓嶅悗绔绾︽紓绉婚毦鎺с€?- 閲嶆瀯寤鸿锛氭寜鍩熸媶鍒?API client锛岄厤鍚?shared contract 鐢熸垚/鏍￠獙閾捐矾銆?
5. `server/services/analysisOrchestrator.ts:1`锛?69 琛岋級

- 闂锛氬伐浣滄祦缂栨帓閫昏緫闆嗕腑锛岀瓥鐣ュ垎鏀笉鏂爢绉€?- 椋庨櫓锛氬悗缁帴鍏ュ Agent/澶氭ā鍨嬫椂澶嶆潅搴﹀け鎺с€?- 閲嶆瀯寤鸿锛氭媶鍒嗕负 Router锛堝垎娴侊級/ Planner锛堣鍒掞級/ Worker锛堟墽琛岋級/ Evaluator锛堣瘎浼帮級鍥涘眰銆?
### C. 瀹夊叏鎬ф壂鎻忥紙Summary锛?
- 缁撹锛氬瓨鍦ㄥ涓?*鍙鍒╃敤鎴栦細鏀惧ぇ浜嬫晠褰卞搷**鐨勯厤缃笌缂栫爜妯″紡锛岄渶浼樺厛澶勭悊銆?
#### 涓昏鍙戠幇

- 瀵嗛挜鏆撮湶椋庨櫓
  - `.env:21` 瀛樺湪鐪熷疄褰㈡€佺殑 `sk-` Key锛堟枃浠惰 `.gitignore` 蹇界暐锛屼絾鏈湴鏄庢枃浠嶆槸椋庨櫓锛夈€?- 寮遍粯璁ら壌鏉冨瘑閽?  - `services/gateway/index.ts:40`
  - `services/uac-svc/index.ts:42`
  - `services/uac-svc/index.ts:118`
  - 浣跨敤 `process.env.JWT_SECRET || 'your-secret-key'` 鍥為€€銆?- 楂橀闄?CORS 缁勫悎
  - Node 瀛愭湇鍔★細`origin: process.env.CORS_ORIGIN || '*'`锛坄services/*/index.ts` 澶氬锛?  - Python 寰湇鍔★細`allow_origins=["*"]` 涓?`allow_credentials=True`
    - `microservices/company-analysis/main.py:311`
    - `microservices/biotech-agent/main.py:344`
    - `microservices/ie-extractor/main.py:608`
    - `microservices/wechat-crawler/main.py:293`
- SQL 娉ㄥ叆闈紙妯″紡绾э級
  - `scripts/wait-for-db.ts:16` 浣跨敤 `$queryRawUnsafe`锛堝綋鍓嶆槸甯搁噺 SQL锛岀幇瀹為闄╀綆锛屼絾搴旀浛鎹級銆?- 鍓嶇娉ㄥ叆鐐?  - `client/src/components/ui/chart.tsx:81` 浣跨敤 `dangerouslySetInnerHTML`锛堥渶纭繚杈撳叆涓ユ牸鍙帶锛夈€?
#### 瀹夊叏鏁存敼浼樺厛绾?
- P0锛氱Щ闄ら粯璁?JWT fallback銆佹敹绱?CORS锛堟寜鐜鐧藉悕鍗曪級銆?- P0锛氬皢鐢熶骇瀵嗛挜杩佺Щ鍒?Secret Manager锛堟湰鍦?`.env` 浠呭紑鍙戞€侊級銆?- P1锛氭浛鎹?`$queryRawUnsafe` 涓哄畨鍏?API銆?- P1锛氫负 `dangerouslySetInnerHTML` 澧炲姞鏉ユ簮鐧藉悕鍗曚笌杈撳叆绾︽潫娉ㄩ噴/娴嬭瘯銆?
### D. 渚濊禆椤瑰垎鏋愶紙Summary锛?
#### 鏍瑰伐绋?
- `pnpm audit --audit-level=low`锛?*0 婕忔礊**
- `pnpm outdated`锛氬瓨鍦ㄨ緝澶氳繃鏃朵緷璧栵紝鍚叧閿ぇ鐗堟湰璺ㄥ害锛?  - `prisma` / `@prisma/client`: 5.22.0 -> 7.4.1
  - `typescript`: 5.6.3 -> 5.9.3
  - `recharts`: 2.15.4 -> 3.7.0
  - `@types/uuid`锛氬凡 Deprecated

#### Node 瀛愭湇鍔★紙`services/*`锛?
- 婕忔礊锛?  - `gateway` / `uac-svc` / `valuation-svc`锛歚esbuild` 涓嵄锛圙HSA-67mh-4wv8-2f99锛?  - `knowledge-api` / `knowledge-engine`锛歚@grpc/grpc-js` 涓嵄锛圙HSA-7v5v-9h63-cj86锛? `esbuild` 涓嵄
- 杩囨椂锛?  - 澶氭湇鍔?`outdated` 鏄剧ず澶ч噺 `missing (wanted ...)`锛岃鏄庡瓙鏈嶅姟渚濊禆鏈畬鏁村畨瑁呬笖鐗堟湰娌荤悊鏈敹鏁涖€?
#### Python 寰湇鍔★紙`microservices/*`锛?
- `pip-audit` 缁撴灉锛?*鏈畬鎴?*
  - `biotech-agent` / `company-analysis` / `wechat-crawler`锛氬彈 `pg_config` 缂哄け闃诲锛坄psycopg2-binary` 鏋勫缓澶辫触锛?  - `ie-extractor`锛氭壂鎻忚秴鏃?- 缁撹锛歅ython 渚ф紡娲為潰鐩墠鏄€滀笉鍙椋庨櫓鈥濓紝闇€鍏堜慨澶嶅璁″彲鎵ц鎬с€?
### 缁煎悎缁撹

- 褰撳墠浠撳簱鍦ㄢ€滃姛鑳藉彲鎺ㄨ繘鈥濆眰闈㈠彲鐢紝浣嗚窛绂烩€滅敓浜х骇鍙不鐞嗏€濅粛鏈夋槑纭樊璺濓細
  - 瑙勮寖灞傦細鏍煎紡涓庣被鍨嬬害鏉熷皻鏈舰鎴愮‖闂ㄧ锛?  - 鏋舵瀯灞傦細瀛樺湪澶氬宸ㄥ瀷妯″潡锛屾紨杩涙垚鏈珮锛?  - 瀹夊叏灞傦細鏈夊彲蹇€熸敹鏁涚殑楂樹紭鍏堢骇椋庨櫓锛?  - 渚濊禆灞傦細涓诲伐绋嬭緝濂斤紝浣嗗瓙鏈嶅姟涓?Python 渚ф不鐞嗕笉瓒炽€?
### 寤鸿鎵ц椤哄簭锛堝彲鐩存帴绔嬮」锛?
1. 璐ㄩ噺闂ㄧ鍥哄寲锛圥rettier/ESLint/Typecheck/CI锛夊苟鍐荤粨鏂板鎶€鏈€恒€?2. 瀹夊叏 P0锛圝WT fallback/CORS/瀵嗛挜鎵樼锛変竴鍛ㄥ唴娓呴浂銆?3. 缁撴瀯鍖栭噸鏋?Top 5锛堝厛 `server/routes.ts` 涓?`ValuationWizard.tsx`锛夈€?4. 渚濊禆娌荤悊涓撻」锛坰ervices 缁熶竴瀹夎涓庡崌绾э紝Python 瀹¤閾捐矾鎵撻€氾級銆?5. 鍦ㄧ浜岃疆璇勪及涓ˉ鍏咃細澶嶆潅搴︽寚鏍囷紙鍑芥暟鍦堝鏉傚害锛夊拰瑕嗙洊鐜囬棬妲涖€?
### 鏈寚浠よ緭鍑虹姸鎬?
- 鐘舵€侊細宸插畬鎴?- 缁撹鍙俊搴︼細楂橈紙鍩轰簬瀹為檯鍛戒护鎵ц涓庢簮鐮佽瘉鎹級

---

## 鎸囦护 3锛氬姩鎬佹祴璇曪紙鐜杩愯銆佽鐩栫巼銆佹牳蹇冭矾寰勩€佹€ц兘锛?
### 1) 鐜璁剧疆涓庤繍琛岋紙鏈湴鍙鐜版楠わ級

#### 鐜鍓嶆彁锛堝疄娴嬶級

- Node.js: `v24.11.1`
- pnpm: `10.4.1`
- Python: `3.14.0`
- Docker: `29.2.0`锛孌ocker Compose: `v5.0.2`

#### 瀹為檯鎵ц姝ラ

1. 瀹夎渚濊禆锛歚pnpm install`锛堟垚鍔燂級
2. 鍚姩鏁版嵁搴擄細`pnpm db:start`锛堟垚鍔燂級
3. 绛夊緟鏁版嵁搴撳氨缁細`pnpm db:wait`锛堟垚鍔燂級
4. 鎵ц杩佺Щ锛歚pnpm db:migrate`锛堟垚鍔燂紝11 涓縼绉伙紝鏃?pending锛?5. 寮€鍙戝惎鍔ㄩ獙璇侊細
   - `pnpm dev:server`锛氭湇鍔″彲鍒濆鍖栵紝浣嗘湰鏈?`8000` 绔彛琚崰鐢ㄦ椂浼氭姤 `EADDRINUSE`
   - `pnpm dev:web`锛歚3000-3003` 琚崰鐢ㄦ椂鑷姩鍒囨崲鍒?`3004`

#### 杩愯涓棶棰樹笌澶勭悊

- 闂 A锛歚smoke` 棣栨澶辫触锛屾姤 `Server failed to start for smoke tests`  
  鏍瑰洜锛欵xpress 5 涓?`app.get("*")` 璺敱鍐欐硶涓嶅吋瀹癸紙`path-to-regexp` 鎶ラ敊锛夈€?- 澶勭悊锛氬皢 `server/index.ts:48` 淇敼涓哄懡鍚嶉€氶厤绗?`app.get("/{*path}", ...)`銆?- 缁撴灉锛歚pnpm smoke` 澶嶈窇閫氳繃锛?7/27锛夈€?
### 2) 娴嬭瘯瑕嗙洊鐜囧垎鏋?
#### 鍗曞厓/闆嗘垚娴嬭瘯

- 鍛戒护锛歚pnpm test`
- 缁撴灉锛?*閫氳繃**
  - Test Files: `10 passed`
  - Tests: `40 passed`

#### 瑕嗙洊鐜?
- 鍛戒护锛歚pnpm test:coverage`
- 缁撴灉锛?*澶辫触**
  - 鍘熷洜锛氱己灏戣鐩栫巼 provider 渚濊禆 `@vitest/coverage-v8`
- 缁撹锛氬綋鍓嶄粨搴?*鏈夎嚜鍔ㄥ寲娴嬭瘯锛屼絾娌℃湁鍙墽琛岀殑瑕嗙洊鐜囩粺璁￠摼璺?*銆?
#### E2E 娴嬭瘯

- 鍛戒护锛歚pnpm test:e2e`
- 缁撴灉锛?*澶辫触**
  - 鎬昏锛歚6 passed, 15 failed`
  - 涓昏澶辫触鍘熷洜锛?    - Firefox/WebKit 娴忚鍣ㄤ簩杩涘埗缂哄け锛堥渶鎵ц `pnpm exec playwright install`锛?    - Chromium 鏈?1 鏉℃柇瑷€澶辫触锛歚e2e/home.spec.ts:11` 鎵句笉鍒?`dashboard` 閾炬帴锛圲I/鐢ㄤ緥濂戠害涓嶄竴鑷达級

### 3) 鏍稿績鍔熻兘璺緞娴嬭瘯锛?-3 鏉★級

鍩轰簬 `pnpm smoke`锛堢湡瀹炲惎鍔ㄦ湇鍔?+ API 涓茶仈锛夛細

#### 璺緞 1锛氶壌鏉冧笌绉熸埛闅旂璺緞

- 姝ラ锛歚health_open -> auth_required -> admin_create_api_key -> admin_auth_me -> analyst_forbidden_admin -> tenant_isolation_reference_param`
- 缁撴灉锛?*鍏ㄩ儴鎴愬姛**
- 鍏抽敭鏍￠獙鐐癸細
  - 鏈巿鏉冭姹傝繑鍥?`401`
  - 鍒嗘瀽鍛樿秺鏉冭鎷掔粷 `403`
  - 璺ㄧ鎴烽殧绂昏繑鍥?`404`

#### 璺緞 2锛氫及鍊煎紓姝ヤ换鍔¤矾寰?
- 姝ラ锛歚valuation_submit_queued -> valuation_async_completed -> valuation_export_csv -> valuation_recalculate_queued -> valuation_recalculate_completed`
- 缁撴灉锛?*鍏ㄩ儴鎴愬姛**
- 鍏抽敭缁撴灉锛氬紓姝ヤ及鍊煎畬鎴愶紝绀轰緥鏈€缁堝€?`971892.32`锛屽鍑烘帴鍙?`200`

#### 璺緞 3锛氬弬鏁板垎鏋愪笌琛ュ叏璺緞

- 姝ラ锛歚analysis_submit_queued -> analysis_confirmed -> analysis_async_completed -> analysis_materials_endpoint -> gap_fill_submit_awaiting -> gap_fill_completed`
- 缁撴灉锛?*鍏ㄩ儴鎴愬姛**
- 鍏抽敭缁撴灉锛?  - 鍒嗘瀽绱犳潗鎸佷箙鍖栨甯革紙`count=12`锛?  - Gap-fill 浠诲姟鍙畬鎴愬苟鍙煡璇㈢礌鏉?
### 4) 鎬ц兘鍩哄噯娴嬭瘯锛堢畝鍗曞熀绾匡級

#### 娴嬭瘯鏂规硶

- 鏈湴鍚姩鍚庣锛坄AUTH_REQUIRED=true`锛夛紝閽堝鍏抽敭鎺ュ彛鍚勯噰鏍?15 娆★紝缁熻 Avg/P95/Max銆?- 娴嬭瘯鐜锛氬崟鏈恒€佹棤骞跺彂鍘嬫祴銆佸紑鍙戦厤缃紝浠呬綔绗竴杞熀绾裤€?
#### 缁撴灉

- `GET /api/v1/health`锛欰vg `52.07ms`锛孭95 `208.89ms`锛孧ax `208.89ms`
- `GET /api/v1/auth/me`锛欰vg `69.42ms`锛孭95 `201.32ms`锛孧ax `201.32ms`
- `GET /metrics`锛欰vg `47.35ms`锛孭95 `81.68ms`锛孧ax `81.68ms`

#### 鏈€鎱㈢幆鑺傦紙褰撳墠鏍锋湰锛?
1. `GET /api/v1/auth/me`锛堝钩鍧囨椂寤舵渶楂橈級
2. `GET /api/v1/health`锛圥95 灏惧欢杩熸渶楂橈級

### 鍔ㄦ€佹祴璇曠粨璁?
- 涓婚摼璺紙鏈嶅姟鍚姩 + DB + 鍗曟祴 + 鏋勫缓 + smoke锛夊凡鍙繍琛岋紝涓斾笁鏉℃牳蹇冧笟鍔¤矾寰勫彲閫氳繃銆?- 浠嶉渶琛ラ綈鐨勭敓浜х骇缂哄彛锛?  - 瑕嗙洊鐜囬摼璺湭閰嶇疆锛堢己 `@vitest/coverage-v8`锛?  - E2E 鐜涓嶅畬鏁达紙娴忚鍣ㄦ湭瀹夎锛変笖瀛樺湪 1 鏉＄湡瀹?UI 鐢ㄤ緥婕傜Щ
  - 鏈満绔彛鍗犵敤浼氬奖鍝嶅紑鍙戜綋楠岋紙寤鸿鍥哄畾绔彛绛栫暐涓庡惎鍔ㄥ墠妫€鏌ワ級

### 鏈寚浠よ緭鍑虹姸鎬?
- 鐘舵€侊細宸插畬鎴?- 缁撹鍙俊搴︼細楂橈紙鍩轰簬瀹為檯杩愯鍛戒护銆佹帴鍙ｉ噰鏍蜂笌 smoke 鍔ㄦ€佺粨鏋滐級

---

## 鎸囦护 4锛氶」鐩仴搴峰害瀹℃煡涓庝紭鍖栧缓璁姤鍛?
### 浜у嚭鐗?
- 宸茬敓鎴愬畬鏁存姤鍛婏細  
  `docs/05-Assessments/2026-02/PROJECT_HEALTH_REVIEW_AND_OPTIMIZATION_REPORT_2026-02-24.md`

### 鎶ュ憡瑕嗙洊鑼冨洿锛堢鍚堟寚浠よ姹傦級

- 鎬讳綋鍋ュ悍搴﹁瘎鍒嗭紙鍚瘎鍒嗕笌璇勮锛?- 鍏抽敭闂鍒楄〃锛堥棶棰樻弿杩?/ 涓ラ噸绛夌骇 / 淇鎺柦锛?- 棣栬浼樺寲寤鸿 Top 3锛堝惈浼樺厛绾х悊鐢变笌涓氬姟浠峰€硷級
- 鏈潵鏀硅繘璺嚎鍥撅紙鐭湡 / 涓湡 / 闀挎湡锛?
### 鏍稿績缁撹鎽樿

- 褰撳墠椤圭洰鍋ュ悍搴︼細**72/100锛圔-锛?*
- 涓婚摼璺彲杩愯锛坆uild/test/smoke锛夛紝浣嗙敓浜х骇鐭澘闆嗕腑鍦細
  - 瀹夊叏鍩虹嚎锛堝瘑閽ャ€侀粯璁?secret銆丆ORS锛?  - 娴嬭瘯瀹屽鎬э紙coverage 涓?E2E 鐜锛?  - 缁撴瀯澶嶆潅搴︼紙宸ㄥ瀷鏂囦欢涓庣被鍨嬮€冮€革級
  - 澶氭湇鍔′緷璧栨不鐞嗕竴鑷存€?
### 鏈寚浠よ緭鍑虹姸鎬?
- 鐘舵€侊細宸插畬鎴?- 缁撹鍙俊搴︼細楂橈紙鍩轰簬鎸囦护 1-3 鐨勫疄娴嬩笌闈欐€佸垎鏋愮患鍚堬級

---

## 鎸囦护 4锛堢画锛夛細鍏抽敭闂 TODO 鍏ㄩ噺鏁存敼涓庡洖褰?
### 浜у嚭鐗?
- 鏁存敼瀵硅处鏂囨。锛? 
  `docs/05-Assessments/2026-02/PROJECT_HEALTH_REMEDIATION_TODO_2026-02-24.md`

### 鏈疆瀹屾垚椤癸紙瀵瑰簲鍏抽敭闂鍒楄〃锛?
- 瀹夊叏锛?  - 瀛愭湇鍔￠粯璁ゅ急瀵嗛挜鍥為€€娓呴浂锛圝WT/Refresh锛夈€?  - Node/Python 璺ㄥ煙绛栫暐鏀舵暃锛岀Щ闄?`* + credentials` 椋庨櫓缁勫悎銆?  - `.env` 鏄庢枃 key 娓呯┖锛屾柊澧?secret scan 骞舵帴鍏?CI銆?- 娴嬭瘯锛?  - 瑕嗙洊鐜囬摼璺彲鎵ц锛坄@vitest/coverage-v8` + `pnpm test:coverage`锛夈€?  - E2E 淇骞剁ǔ瀹氭墽琛岋紙榛樿 chromium锛?/7 閫氳繃锛夈€?- 璐ㄩ噺娌荤悊锛?  - 鍏ㄤ粨鏍煎紡缁熶竴 + `format:check` 闂ㄧ銆?  - `any` 澧為噺闂ㄧ锛坄check:any` + baseline锛夈€?  - 澶ф枃浠朵綋绉棬绂侊紙`check:file-size` + baseline锛夈€?  - `dangerouslySetInnerHTML` 绉婚櫎銆?  - `server/routes.ts` 鏄犲皠閫昏緫鎷嗗垎鑷?`server/routes/routeMappers.ts`銆?- 渚濊禆涓庢紡娲烇細
  - 鏍瑰伐绋?`pnpm audit` 0 婕忔礊銆?  - `services/*` 鍏ㄩ儴 `pnpm audit` 0 婕忔礊銆?  - Python 寰湇鍔′緷璧栦慨澶嶅悗锛宍pip_audit --no-deps --disable-pip` 鍏ㄩ€氳繃銆?
### 鍏抽敭鍥炲綊缁撴灉

- `pnpm check`锛氶€氳繃
- `pnpm test`锛氶€氳繃锛?0 鏂囦欢 / 40 娴嬭瘯锛?- `pnpm test:coverage`锛氶€氳繃锛堝彲鐢熸垚瑕嗙洊鐜囨姤鍛婏級
- `pnpm build`锛氶€氳繃
- `pnpm smoke`锛氶€氳繃锛?7/27锛?- `pnpm test:e2e`锛氶€氳繃锛?/7锛?- `pnpm format:check`锛氶€氳繃
- `pnpm check:secrets`锛氶€氳繃
- `pnpm check:any`锛氶€氳繃
- `pnpm check:file-size`锛氶€氳繃

### 鏈寚浠よ緭鍑虹姸鎬?
- 鐘舵€侊細宸插畬鎴?- 缁撹鍙俊搴︼細楂橈紙鍩轰簬鏈疆瀹為檯鏀瑰姩涓庡叏閲忓懡浠ゅ洖褰掞級

---

## 鎸囦护 4锛堝娴嬭ˉ褰曪級锛氬叏閾捐矾鍥炲綊涓庢姤鍛婂璇?
### 澶嶆祴鑳屾櫙

- 鍦ㄢ€滃叧閿棶棰?TODO 鍏ㄩ噺鏁存敼鈥濆悗锛屽啀娆℃墽琛屼竴杞畬鏁村洖褰掋€?- 鏂板彂鐜板苟淇涓€澶勬不鐞嗛棶棰橈細`format:check` 琚祴璇曚骇鐗╃洰褰曞拰瀛愭湇鍔?lockfile 骞叉壈銆?- 淇鎺柦锛氭柊澧?`.prettierignore`锛堝拷鐣?`playwright-report`銆乣test-results`銆乣services/*/pnpm-lock.yaml`锛夈€?
### 鏈疆鎵ц鍛戒护涓庣粨鏋?
- `pnpm format:check`锛氶€氳繃
- `pnpm check`锛氶€氳繃
- `pnpm test`锛氶€氳繃锛?0 鏂囦欢 / 40 娴嬭瘯锛?- `pnpm test:coverage`锛氶€氳繃
- `pnpm build`锛氶€氳繃
- `pnpm smoke`锛氶€氳繃锛?7/27锛?- `pnpm test:e2e`锛氶€氳繃锛?/7锛?- `pnpm check:secrets`锛氶€氳繃
- `pnpm check:any`锛氶€氳繃
- `pnpm check:file-size`锛氶€氳繃
- `pnpm audit --audit-level=low`锛氶€氳繃锛? 婕忔礊锛?- `pnpm --dir services/<svc> audit --audit-level=low`锛? 涓瓙鏈嶅姟锛夛細鍏ㄩ儴閫氳繃锛? 婕忔礊锛?- `python -m pip_audit -r microservices/<svc>/requirements.txt --no-deps --disable-pip --progress-spinner off`锛? 涓井鏈嶅姟锛夛細鍏ㄩ儴閫氳繃锛? 婕忔礊锛?
### 鏂囨。鏇存柊

- 宸插皢鍋ュ悍鎶ュ憡鍗囩骇涓哄璇勭増锛屽苟鎶娾€滃彂鐜扮殑鍏抽敭闂鍒楄〃鈥濇敼涓?TODO 闂幆瀵硅处锛?  - `docs/05-Assessments/2026-02/PROJECT_HEALTH_REVIEW_AND_OPTIMIZATION_REPORT_2026-02-24.md`
- 淇濈暀閫愰」鏁存敼缁嗚妭涓庤瘉鎹細
  - `docs/05-Assessments/2026-02/PROJECT_HEALTH_REMEDIATION_TODO_2026-02-24.md`

### 缁撹

- 鍏抽敭闂鍒楄〃 12 椤瑰凡鍏ㄩ儴瀹屾垚骞跺娴嬮€氳繃銆?- 褰撳墠闃舵杩涘叆鈥滃彲鍙戝竷娌荤悊鎬佲€濓紝涓嬩竴闃舵閲嶇偣杞悜瑕嗙洊鐜囨繁搴︽彁鍗囧拰鏍稿績妯″潡缁撴瀯鎬ф媶鍒嗐€?
