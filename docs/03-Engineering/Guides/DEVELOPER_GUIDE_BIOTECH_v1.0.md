# 鐢熺墿鍖昏嵂鎯呮姤骞冲彴 鈥?澧為噺鍔熻兘寮€鍙戞枃妗?
**鐗堟湰**: 1.0
**鏃ユ湡**: 2026-03-01
**鍏宠仈鏂囨。**: [浜у搧闇€姹傛枃妗?PRD v2.0](../../01-Product/PRODUCT_REQUIREMENTS_PRD_v2.0_2026-03-01.md) | [鎴樼暐鏂瑰悜钃濆浘 v2.0](../../02-Architecture/TARGET_ARCHITECTURE_EVOLUTION.md)
**閫傜敤瀵硅薄**: 鍚庣寮€鍙戝伐绋嬪笀銆佹灦鏋勫笀

---

## 鐩綍

1. [鎬讳綋鏋舵瀯涓庡閲忓紑鍙戝師鍒橾(#1-鎬讳綋鏋舵瀯涓庡閲忓紑鍙戝師鍒?
2. [妯″潡A: 鏍稿績闂瓟寮曟搸 (Core Q&A Engine)](#2-妯″潡a-鏍稿績闂瓟寮曟搸)
3. [妯″潡B: 鎯呮姤澶勭悊绯荤粺 (Intelligence Processing System)](#3-妯″潡b-鎯呮姤澶勭悊绯荤粺)
4. [妯″潡C: 涓村簥閫昏緫搴曞骇 (Clinical Logic Foundation)](#4-妯″潡c-涓村簥閫昏緫搴曞骇)
5. [妯″潡D: BD Copilot](#5-妯″潡d-bd-copilot)
6. [妯″潡E: 鏁版嵁鎺ュ叆灞?(Data Ingestion Layer)](#6-妯″潡e-鏁版嵁鎺ュ叆灞?
7. [璺ㄦā鍧楅泦鎴愪笌鏈嶅姟闂撮€氫俊瑙勮寖](#7-璺ㄦā鍧楅泦鎴愪笌鏈嶅姟闂撮€氫俊瑙勮寖)
8. [娴嬭瘯绛栫暐](#8-娴嬭瘯绛栫暐)
9. [閮ㄧ讲涓庨厤缃彉鏇碷(#9-閮ㄧ讲涓庨厤缃彉鏇?

---

## 1. 鎬讳綋鏋舵瀯涓庡閲忓紑鍙戝師鍒?
### 1.1. 澧為噺寮€鍙戝師鍒?
鏈枃妗ｆ弿杩扮殑鎵€鏈夊紑鍙戝伐浣滐紝鍧囬伒寰?*澧為噺寮€鍙?*鍘熷垯锛屽嵆鍦ㄧ幇鏈夊井鏈嶅姟鏋舵瀯鐨勫熀纭€涓婅繘琛屾墿灞曪紝鑰岄潪閲嶅啓銆傚叿浣撳師鍒欏涓嬶細

**鍘熷垯涓€锛氭渶灏忎镜鍏ユ€?*銆傚鐜版湁鏈嶅姟锛坄backend`, `storage-service`, `search-service`锛夌殑鏀瑰姩锛屼粎闄愪簬鏂板鏂囦欢鍜屾墿灞曠幇鏈夋帴鍙ｏ紝涓ョ淇敼宸茬ǔ瀹氳繍琛岀殑鏍稿績閫昏緫銆?
**鍘熷垯浜岋細鏂板姛鑳芥柊鏈嶅姟**銆傚浜庝綋閲忚緝澶х殑鏂板姛鑳斤紙濡侭D Copilot銆佹暟鎹帴鍏ュ眰锛夛紝鍒涘缓鐙珛鐨勬柊寰湇鍔★紙`qna-service`, `data-ingestion-service`锛夛紝閫氳繃API涓庣幇鏈夋湇鍔￠€氫俊锛岄伩鍏嶆薄鏌撶幇鏈夋湇鍔°€?
**鍘熷垯涓夛細鍚戝悗鍏煎**銆傛墍鏈夊鐜版湁API鎺ュ彛鐨勬墿灞曪紝鏂板鍙傛暟蹇呴』鎻愪緵榛樿鍊硷紝纭繚鐜版湁璋冪敤鏂规棤闇€淇敼鍗冲彲姝ｅ父杩愯銆?
### 1.2. 鏁翠綋鏋舵瀯鍙樻洿姒傝

涓嬭〃娓呮櫚鍦板憟鐜颁簡鏈澧為噺寮€鍙戝鏁翠綋鏋舵瀯鐨勫奖鍝嶏細

| 鏈嶅姟 | 鍙樻洿绫诲瀷 | 涓昏鍙樻洿鍐呭 |
| :--- | :--- | :--- |
| `backend` | **鎵╁睍** | 鏂板鐢ㄦ埛鐢诲儚妯″瀷銆佹儏鎶ユ暟鎹ā鍨嬨€丆elery浠诲姟锛涙敼閫燗gent鍩虹被浠ユ敮鎸佺敾鍍忛┍鍔?|
| `storage-service` | **鎵╁睍** | 鍚戦噺妫€绱㈡帴鍙ｆ柊澧炵浉鍏虫€у垎鏁拌繑鍥烇紱鏂板鍥捐氨鎿嶄綔鎺ュ彛锛堟不鐤楁牸灞€銆佸叕鍙稿浘璋憋級 |
| `search-service` | **鎵╁睍** | 鏂板Tavily澶栭儴鎼滅储寮曟搸閫傞厤鍣?|
| `qna-service` | **鏂板缓** | 鎵樼`SmartQnAAgent`鍜孡angGraph闂瓟宸ヤ綔娴?|
| `data-ingestion-service` | **鏂板缓** | 鎵樼鎵€鏈夊閮ㄦ暟鎹紙宸ュ晢API銆佸尰鑽瓟鏂癸級鐨凟TL娴佹按绾?|

### 1.3. 鏂板渚濊禆

鍦ㄥ搴旀湇鍔＄殑`requirements.txt`涓紝闇€鏂板浠ヤ笅渚濊禆锛?
| 鏈嶅姟 | 鏂板渚濊禆 | 鐢ㄩ€?|
| :--- | :--- | :--- |
| `qna-service` | `langgraph`, `langchain-openai`, `tavily-python` | LangGraph宸ヤ綔娴佺紪鎺掋€佸閮ㄦ悳绱?|
| `backend` | `celery[redis]`, `sqlmodel` | 寮傛浠诲姟闃熷垪銆佹暟鎹ā鍨?|
| `data-ingestion-service` | `celery[redis]`, `urllib3`, `neo4j` | ETL浠诲姟闃熷垪銆丄PI璋冪敤銆佸浘鏁版嵁搴撳啓鍏?|

---

## 2. 妯″潡A: 鏍稿績闂瓟寮曟搸

### 2.1. 鏋舵瀯璁捐

鏈ā鍧楀皢褰撳墠鐨勯棶绛旀祦绋嬩粠绠€鍗曠殑"妫€绱?鐢熸垚"鍗囩骇涓洪泦鎴愪簡**CRAG锛堢籂姝ｅ紡RAG锛夈€佷笁灞傝瀺鍚堛€佺敤鎴风敾鍍忛┍鍔ㄣ€佽鐭ユ彁鎷?*鍥涘ぇ鏍稿績鐞嗗康鐨?鎰熺煡鍨?闂瓟寮曟搸銆?
鍏舵牳蹇冭浇浣撴槸涓€涓叏鏂扮殑寰湇鍔qna-service`锛屽唴閮ㄤ娇鐢╜LangGraph`缂栨帓瀹屾暣鐨勯棶绛斿伐浣滄祦銆?
**宸ヤ綔娴佺紪鎺掑浘**:

```
鐢ㄦ埛闂 + 鐢ㄦ埛鐢诲儚
        鈹?        鈻?鈹屸攢鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹?鈹? 1. 骞惰鍚姩      鈹? 鈫?鍚屾椂瑙﹀彂锛氬唴閮ㄥ悜閲忔绱?+ 棰勬祴鎬eb鎼滅储
鈹斺攢鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹?        鈹?        鈻?鈹屸攢鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹?鈹? 2. 鐩稿叧鎬ц瘎浼?   鈹? 鈫?Grader: 鍒ゆ柇鍐呴儴妫€绱㈢粨鏋滄槸鍚︾湡姝ｈ兘鍥炵瓟闂
鈹? (Grader)        鈹?鈹斺攢鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹?        鈹?   鈹屸攢鈹€鈹€鈹€鈹粹攢鈹€鈹€鈹€鈹?   鈹?        鈹?楂樼浉鍏虫€?  浣庣浉鍏虫€?   鈹?        鈹?   鈹?        鈻?   鈹? 鈹屸攢鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹?   鈹? 鈹?3. 鐭ヨ瘑绾犻敊   鈹? 鈫?Corrector: 鍐冲畾鏄惁閲囩敤Web鎼滅储缁撴灉琛ュ厖
   鈹? 鈹?(Corrector)  鈹?   鈹? 鈹斺攢鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹?   鈹?        鈹?   鈹斺攢鈹€鈹€鈹€鈹攢鈹€鈹€鈹€鈹?        鈹?        鈻?鈹屸攢鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹?鈹? 4. 涓夊眰铻嶅悎鐢熸垚  鈹? 鈫?鏍规嵁鐩稿叧鎬у垎鏁伴€夋嫨Prompt妯℃澘
鈹斺攢鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹?        鈹?        鈻?鈹屸攢鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹?鈹? 5. 璁ょ煡鎻愭媺鏍煎紡鍖栤攤  鈫?鏍规嵁鐢ㄦ埛灞傜骇锛屽喅瀹氳緭鍑哄唴瀹圭殑娣卞害鍜岃瑙?鈹斺攢鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹?        鈹?        鈻?   娴佸紡杈撳嚭绛旀
```

### 2.2. 鏂板缓鏈嶅姟: `qna-service`

**鐩綍缁撴瀯**:

```
qna-service/
鈹溾攢鈹€ app/
鈹?  鈹溾攢鈹€ main.py
鈹?  鈹溾攢鈹€ api/
鈹?  鈹?  鈹斺攢鈹€ v1/
鈹?  鈹?      鈹斺攢鈹€ qna.py           # API璺敱
鈹?  鈹溾攢鈹€ agents/
鈹?  鈹?  鈹斺攢鈹€ smart_qna_agent.py   # LangGraph宸ヤ綔娴佸畾涔?鈹?  鈹溾攢鈹€ nodes/                   # LangGraph鍚勮妭鐐圭殑鍏蜂綋瀹炵幇
鈹?  鈹?  鈹溾攢鈹€ retriever.py         # 鍐呴儴妫€绱㈣妭鐐?鈹?  鈹?  鈹溾攢鈹€ grader.py            # 鐩稿叧鎬ц瘎浼拌妭鐐?鈹?  鈹?  鈹溾攢鈹€ corrector.py         # 鐭ヨ瘑绾犻敊鑺傜偣
鈹?  鈹?  鈹斺攢鈹€ generator.py        # 绛旀鐢熸垚鑺傜偣
鈹?  鈹溾攢鈹€ prompts/
鈹?  鈹?  鈹斺攢鈹€ qna_prompts.py       # 鎵€鏈塒rompt妯℃澘闆嗕腑绠＄悊
鈹?  鈹斺攢鈹€ schemas/
鈹?      鈹斺攢鈹€ qna_schemas.py       # 璇锋眰/鍝嶅簲鏁版嵁缁撴瀯
鈹溾攢鈹€ requirements.txt
鈹斺攢鈹€ Dockerfile
```

**API鎺ュ彛瀹氫箟**:

`POST /api/v1/qna/ask`

```json
// 璇锋眰浣?(Request Body)
{
  "query": "浠婂ぉ鐢熺墿鍖昏嵂琛屼笟鏈変粈涔堝ぇ浜嬶紵",
  "user_id": "user_123",
  "session_id": "session_abc",
  "stream": true
}

// 鍝嶅簲 (Response) - 娴佸紡 (SSE)
// Content-Type: text/event-stream
// data: {"type": "token", "content": "浠婂ぉ"}
// data: {"type": "token", "content": "鐢熺墿鍖昏嵂"}
// data: {"type": "source", "content": {"title": "...", "url": "..."}}
// data: {"type": "done", "content": ""}
```

**鍏抽敭浠ｇ爜: `smart_qna_agent.py`**

```python
# In qna-service/app/agents/smart_qna_agent.py

from langgraph.graph import StateGraph, END
from typing import TypedDict, List, Optional
from .nodes import retriever, grader, corrector, generator

class QnAState(TypedDict):
    query: str
    user_profile: dict
    internal_results: List[dict]
    web_results: List[dict]
    max_score: float
    final_context: str
    answer: str
    relevance_tier: str  # 'high', 'medium', 'low'

def build_qna_graph() -> StateGraph:
    workflow = StateGraph(QnAState)

    # 瀹氫箟鑺傜偣
    workflow.add_node("parallel_retrieve", retriever.parallel_retrieve)
    workflow.add_node("grade_relevance", grader.grade_relevance)
    workflow.add_node("correct_knowledge", corrector.correct_knowledge)
    workflow.add_node("generate_answer", generator.generate_answer)

    # 瀹氫箟杈?    workflow.set_entry_point("parallel_retrieve")
    workflow.add_edge("parallel_retrieve", "grade_relevance")
    
    # 鏉′欢杈癸細鏍规嵁鐩稿叧鎬ц瘎鍒嗗喅瀹氭槸鍚﹂渶瑕佺籂閿?    workflow.add_conditional_edges(
        "grade_relevance",
        lambda state: "correct" if state["relevance_tier"] == "low" else "generate",
        {
            "correct": "correct_knowledge",
            "generate": "generate_answer",
        }
    )
    workflow.add_edge("correct_knowledge", "generate_answer")
    workflow.add_edge("generate_answer", END)

    return workflow.compile()
```

**鍏抽敭浠ｇ爜: `grader.py` (鐩稿叧鎬ц瘎浼拌妭鐐?**

```python
# In qna-service/app/nodes/grader.py

HIGH_RELEVANCE_THRESHOLD = 0.75
LOW_RELEVANCE_THRESHOLD = 0.45

async def grade_relevance(state: QnAState) -> QnAState:
    """鏍规嵁鍐呴儴妫€绱㈢殑鏈€楂樺垎锛屽皢鐩稿叧鎬у垎涓轰笁灞?""
    max_score = state.get("max_score", 0.0)
    
    if max_score >= HIGH_RELEVANCE_THRESHOLD:
        state["relevance_tier"] = "high"
    elif max_score >= LOW_RELEVANCE_THRESHOLD:
        state["relevance_tier"] = "medium"
    else:
        state["relevance_tier"] = "low"
        # 璁板綍鐭ヨ瘑缂哄彛锛岀敤浜庡悗缁煡璇嗗簱寤鸿
        await log_knowledge_gap(state["query"], max_score)
    
    return state
```

**鍏抽敭浠ｇ爜: `qna_prompts.py` (Prompt妯℃澘)**

```python
# In qna-service/app/prompts/qna_prompts.py

# --- 涓夊眰铻嶅悎Prompt ---
HIGH_RELEVANCE_SYSTEM = """浣犳槸涓€浣嶄弗璋ㄧ殑鐢熺墿鍖昏嵂涓撲笟鍒嗘瀽甯堛€?璇蜂弗鏍煎熀浜庝互涓嬫彁渚涚殑鍐呴儴鐭ヨ瘑搴撹祫鏂欐潵鍥炵瓟鐢ㄦ埛闂锛屼笉瑕佹坊鍔犺祫鏂欎腑娌℃湁鐨勪俊鎭€?濡傛灉璧勬枡涓嶈冻浠ュ畬鏁村洖绛旓紝璇锋槑纭寚鍑哄摢浜涢儴鍒嗘棤娉曚粠璧勬枡涓緱鍒版敮鎸併€?""

MEDIUM_RELEVANCE_SYSTEM = """浣犳槸涓€浣嶇敓鐗╁尰鑽笓涓氬垎鏋愬笀銆?浠ヤ笅鏄粠鍐呴儴鐭ヨ瘑搴撴绱㈠埌鐨勭浉鍏宠祫鏂欙紝浣嗚祫鏂欏彲鑳戒笉瀹屽叏鍖归厤鐢ㄦ埛闂銆?璇风粨鍚堣繖浜涜祫鏂欏拰浣犺嚜韬殑涓撲笟鐭ヨ瘑鏉ュ洖绛旓紝骞舵槑纭尯鍒嗗摢浜涘唴瀹规潵鑷祫鏂欙紝鍝簺鏉ヨ嚜浣犵殑閫氱敤鐭ヨ瘑銆?""

LOW_RELEVANCE_SYSTEM = """浣犳槸涓€浣嶇敓鐗╁尰鑽笓涓氬垎鏋愬笀銆?鍐呴儴鐭ヨ瘑搴撲腑鏆傛棤鐩存帴鐩稿叧璧勬枡銆傝鍩轰簬浣犵殑涓撲笟鐭ヨ瘑鍥炵瓟锛屽苟鍦ㄥ洖绛斿紑澶存槑纭憡鐭ョ敤鎴?褰撳墠鍐呴儴鐭ヨ瘑搴撴殏鏃犵浉鍏宠褰曪紝浠ヤ笅鍥炵瓟鍩轰簬閫氱敤鐭ヨ瘑"銆?瀵逛簬鍏蜂綋鏁板瓧銆佹渶鏂版暟鎹瓑鏃舵晥鎬у己鐨勪俊鎭紝璇锋槑纭鏄庝笉纭畾鎬с€?""

# --- 璁ょ煡鎻愭媺Prompt鍚庣紑 ---
UPLIFT_TO_TACTICAL = """

---
**鎴樻湳娲炲療锛堥潰鍚戞墽琛屽眰锛?*锛氳鍦ㄤ笂杩板洖绛斿悗锛岃ˉ鍏呰鏄庤繖涓俊鎭褰撳墠椤圭洰鎴栧洟闃熺殑鐩存帴鎴樻湳鎰忎箟锛圫o What锛燂級锛屼互鍙婂缓璁殑涓嬩竴姝ヨ鍔ㄣ€?""

UPLIFT_TO_STRATEGIC = """

---
**鎴樼暐娲炲療锛堥潰鍚戠鐞嗗眰锛?*锛氳鍦ㄤ笂杩板洖绛斿悗锛屼粠鍏徃鎴樼暐鍜岀珵浜夋牸灞€鐨勮搴︼紝鍒嗘瀽姝や簨瀵瑰叕鍙告暣浣撳竷灞€鐨勫奖鍝嶏紝浠ュ強娼滃湪鐨勬満閬囦笌椋庨櫓銆?""

UPLIFT_TO_ECOSYSTEM = """

---
**鐢熸€佹礊瀵燂紙闈㈠悜鍐崇瓥灞傦級**锛氳鍦ㄤ笂杩板洖绛斿悗锛屼粠琛屼笟鐢熸€佸拰璧勬湰甯傚満鐨勫畯瑙傝瑙掞紝缁煎悎鍒嗘瀽姝や簨瀵规暣涓涓氭牸灞€鐨勬綔鍦ㄥ奖鍝嶏紝骞剁粰鍑烘垬鐣ュ缓璁€?""

# 璁ょ煡鎻愭媺鏄犲皠琛?UPLIFT_MAP = {
    "junior": UPLIFT_TO_TACTICAL,
    "mid": UPLIFT_TO_STRATEGIC,
    "senior": UPLIFT_TO_ECOSYSTEM,
}
```

### 2.3. `storage-service` 鏀归€?
**鏀瑰姩鏂囦欢**: `storage-service/app/services/vector_store.py`

鍦ㄧ幇鏈塦search_similar`鏂规硶鐨勫熀纭€涓婏紝鏂板`search_similar_with_score`鏂规硶锛岃繑鍥炴渶楂樼浉鍏虫€у垎鏁般€?
```python
# In storage-service/app/services/vector_store.py

async def search_similar_with_score(
    self,
    query: str,
    top_k: int = 10,
    collection_name: Optional[str] = None,
    filters: Optional[Dict] = None
) -> Tuple[List[Dict], float]:
    """
    鎵ц鍚戦噺鐩镐技搴︽悳绱紝骞惰繑鍥炵粨鏋滃垪琛ㄥ拰鏈€楂樼浉鍏虫€у垎鏁般€?    
    Returns:
        Tuple[List[Dict], float]: (鎼滅储缁撴灉鍒楄〃, 鏈€楂樼浉鍏虫€у垎鏁?
    """
    # 1. 鑾峰彇鏌ヨ鍚戦噺
    query_embedding = await self.vectorizer.embed(query)
    
    # 2. 鍦∕ilvus涓墽琛屾悳绱?    search_params = {"metric_type": "COSINE", "params": {"nprobe": 10}}
    results = self.milvus_client.search(
        collection_name=collection_name or self.default_collection,
        data=[query_embedding],
        limit=top_k,
        output_fields=["id", "content", "metadata"],
        search_params=search_params
    )
    
    if not results or not results[0]:
        return [], 0.0
    
    hits = results[0]
    max_score = float(hits[0].score) if hits else 0.0
    
    formatted_results = [
        {
            "id": hit.id,
            "content": hit.entity.get("content"),
            "metadata": hit.entity.get("metadata"),
            "score": float(hit.score)
        }
        for hit in hits
    ]
    
    return formatted_results, max_score
```

**鏀瑰姩鏂囦欢**: `storage-service/app/api/knowledge_routes.py`

鎵╁睍`/search`鎺ュ彛锛屼娇鍏惰繑鍥瀈max_score`瀛楁銆?
```python
# In storage-service/app/api/knowledge_routes.py

class KnowledgeSearchResponse(BaseModel):
    success: bool
    query: str
    results: List[SearchResult]
    max_score: float = 0.0  # 鏂板瀛楁锛岄粯璁ゅ€肩‘淇濆悜鍚庡吋瀹?    metadata: Optional[Dict] = None

@router.post("/search", response_model=KnowledgeSearchResponse)
async def search_knowledge(request: KnowledgeSearchRequest, ...):
    results, max_score = await vector_store.search_similar_with_score(
        query=request.query,
        top_k=request.top_k,
    )
    return KnowledgeSearchResponse(
        success=True,
        query=request.query,
        results=results,
        max_score=max_score,  # 鏂板
    )
```

### 2.4. `search-service` 鏀归€?
**鏂板鏂囦欢**: `search-service/app/services/engines/tavily_engine.py`

```python
# In search-service/app/services/engines/tavily_engine.py

import asyncio
from typing import List, Optional
from tavily import TavilyClient
from .base_engine import BaseSearchEngine, SearchResultItem

class TavilySearchEngine(BaseSearchEngine):
    """Tavily澶栭儴鎼滅储寮曟搸閫傞厤鍣紝鐢ㄤ簬CRAG鐨勭煡璇嗙籂閿欐楠?""
    
    name = "tavily"
    
    def __init__(self, config: dict):
        super().__init__(config)
        self.api_key = config.get("TAVILY_API_KEY")
        self._client: Optional[TavilyClient] = None

    def is_enabled(self) -> bool:
        return bool(self.api_key)

    @property
    def client(self) -> TavilyClient:
        if not self._client:
            self._client = TavilyClient(api_key=self.api_key)
        return self._client

    async def search(
        self,
        query: str,
        max_results: int = 5,
        search_depth: str = "advanced",
        **kwargs
    ) -> List[SearchResultItem]:
        if not self.is_enabled():
            return []
        
        # TavilyClient鏄悓姝ョ殑锛屼娇鐢╝syncio.to_thread閬垮厤闃诲浜嬩欢寰幆
        response = await asyncio.to_thread(
            self.client.search,
            query=query,
            search_depth=search_depth,
            max_results=max_results,
            include_raw_content=False,
        )
        
        return [
            SearchResultItem(
                title=res.get("title", ""),
                url=res.get("url", ""),
                content=res.get("content", ""),
                score=res.get("score", 0.0),
                source=self.name
            )
            for res in response.get("results", [])
        ]
```

---

## 3. 妯″潡B: 鎯呮姤澶勭悊绯荤粺

### 3.1. 鏋舵瀯璁捐

鏈ā鍧椾綔涓哄悗鍙版暟鎹鐞嗘祦姘寸嚎锛岄€氳繃`Celery`瀹炵幇寮傛浠诲姟澶勭悊锛屾牳蹇冩槸**浜嬩欢鎻愬彇**鍜?*鐑害璁＄畻**涓や釜鐙珛鐨凜elery浠诲姟銆?
```
wechat-collector 淇濆瓨鏂版枃绔?        鈹?        鈻?storage-service 瑙﹀彂Celery浠诲姟
        鈹?        鈻?Celery Worker: process_article_task
  鈹溾攢鈹€ 浠嶥B鑾峰彇鏂囩珷鍐呭
  鈹溾攢鈹€ 璋冪敤LLM鎻愬彇浜嬩欢/涓婚
  鈹斺攢鈹€ 灏嗕簨浠跺瓨鍏vent/Topic琛?        
Celery Beat (姣忔棩瀹氭椂):
  鈹斺攢鈹€ update_hotness_task
        鈹溾攢鈹€ 鑱氬悎杩囧幓24h鍚凾opic鐨勬枃绔犳暟
        鈹溾攢鈹€ 璁＄畻鐑害鍒嗗拰鍙樺寲鐜?Velocity)
        鈹斺攢鈹€ 鏇存柊Topic琛ㄧ殑lifecycle_status
```

### 3.2. 鏁版嵁妯″瀷瀹氫箟

**鏂板鏂囦欢**: `backend/app/models/intelligence.py`

```python
# In backend/app/models/intelligence.py

from typing import Optional, List
from datetime import datetime
from sqlmodel import SQLModel, Field, Column, JSON

class Topic(SQLModel, table=True):
    """鐑偣涓婚"""
    __tablename__ = "intelligence_topics"
    
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str = Field(index=True, unique=True)
    category: str  # 'market', 'research', 'policy', 'regulatory'
    lifecycle_status: str = Field(default='Emerging')  # Emerging, Peaking, Fading, Dormant
    hotness_score: float = Field(default=0.0)
    velocity: float = Field(default=0.0)  # 鐑害鍙樺寲鐜囷紝姝ｅ€艰〃绀哄崌娓╋紝璐熷€艰〃绀洪檷娓?    first_seen_at: datetime = Field(default_factory=datetime.utcnow)
    last_updated_at: datetime = Field(default_factory=datetime.utcnow)

class Event(SQLModel, table=True):
    """浠庢枃绔犱腑鎻愬彇鐨勫叿浣撲簨浠?""
    __tablename__ = "intelligence_events"
    
    id: Optional[int] = Field(default=None, primary_key=True)
    article_id: str = Field(index=True)
    topic_id: int = Field(foreign_key="intelligence_topics.id")
    summary: str  # 浜嬩欢鎽樿
    entities: List[str] = Field(sa_column=Column(JSON), default=[])  # 娑夊強鐨勫叕鍙?鑽墿
    extracted_at: datetime = Field(default_factory=datetime.utcnow)

class KnowledgeGap(SQLModel, table=True):
    """鐭ヨ瘑缂哄彛璁板綍"""
    __tablename__ = "knowledge_gaps"
    
    id: Optional[int] = Field(default=None, primary_key=True)
    query: str
    intent: Optional[str] = None
    max_score: float
    logged_at: datetime = Field(default_factory=datetime.utcnow)
    status: str = Field(default='open')  # open, addressed
```

### 3.3. Celery浠诲姟瀹氫箟

**鏂板鏂囦欢**: `backend/app/tasks/intelligence_tasks.py`

```python
# In backend/app/tasks/intelligence_tasks.py

import json
from datetime import datetime, timedelta
from sqlmodel import select, func
from app.core.celery_app import celery_app
from app.db.session import get_sync_session
from app.models.intelligence import Topic, Event, KnowledgeGap
from app.services.llm import get_llm_service

EVENT_EXTRACTION_PROMPT = """
浣犳槸涓€涓敓鐗╁尰鑽涓氱殑淇℃伅鎻愬彇涓撳銆?璇蜂粠浠ヤ笅鏂囩珷涓彁鍙栨牳蹇冧簨浠讹紝骞朵互JSON鏍煎紡杩斿洖銆?
瑕佹眰锛?1. 姣忎釜浜嬩欢鍖呭惈锛歵opic_name锛堜富棰樺悕绉帮級銆乧ategory锛堝垎绫伙細market/research/policy/regulatory锛夈€乻ummary锛?00瀛椾互鍐呯殑鎽樿锛夈€乪ntities锛堟秹鍙婄殑鍏徃鎴栬嵂鐗╁悕绉板垪琛級
2. 濡傛灉鏂囩珷娌℃湁鏄庢樉鐨勮涓氫簨浠讹紝杩斿洖绌哄垪琛?[]
3. 涓ユ牸杩斿洖JSON鏍煎紡锛屼笉瑕佹湁鍏朵粬鏂囧瓧

鏂囩珷鏍囬锛歿title}
鏂囩珷鍐呭锛歿content}

杩斿洖鏍煎紡绀轰緥锛?[
  {{"topic_name": "杈夌憺鏀惰喘Seagen", "category": "market", "summary": "杈夌憺浠?30浜跨編鍏冩敹璐瑼DC棰嗗煙榫欏ごSeagen锛屽己鍖栬偪鐦ょ绾垮竷灞€銆?, "entities": ["杈夌憺", "Seagen"]}}
]
"""

@celery_app.task(bind=True, max_retries=3)
def process_article_task(self, article_id: str):
    """澶勭悊鍗曠瘒鏂囩珷锛屾彁鍙栦簨浠跺苟鍏宠仈鍒颁富棰?""
    try:
        with get_sync_session() as session:
            # 1. 鑾峰彇鏂囩珷
            article = session.get(Article, article_id)
            if not article:
                return
            
            # 2. 璋冪敤LLM鎻愬彇浜嬩欢
            llm = get_llm_service()
            prompt = EVENT_EXTRACTION_PROMPT.format(
                title=article.title,
                content=article.content[:3000]  # 鎴柇閬垮厤瓒呭嚭token闄愬埗
            )
            raw_result = llm.generate_sync(prompt)
            
            # 3. 瑙ｆ瀽LLM杩斿洖鐨凧SON
            try:
                events_data = json.loads(raw_result)
            except json.JSONDecodeError:
                return
            
            # 4. 瀛樺偍浜嬩欢鍜屼富棰?            for event_data in events_data:
                # 鏌ユ壘鎴栧垱寤篢opic锛堜娇鐢║PSERT閫昏緫锛?                topic = session.exec(
                    select(Topic).where(Topic.name == event_data["topic_name"])
                ).first()
                
                if not topic:
                    topic = Topic(
                        name=event_data["topic_name"],
                        category=event_data["category"]
                    )
                    session.add(topic)
                    session.flush()  # 鑾峰彇topic.id
                
                # 鍒涘缓Event
                event = Event(
                    article_id=article_id,
                    topic_id=topic.id,
                    summary=event_data["summary"],
                    entities=event_data.get("entities", [])
                )
                session.add(event)
            
            session.commit()
    
    except Exception as exc:
        raise self.retry(exc=exc, countdown=60)


@celery_app.task
def update_hotness_task():
    """姣忔棩鏇存柊鎵€鏈変富棰樼殑鐑害鍒嗗拰鐢熷懡鍛ㄦ湡鐘舵€?""
    with get_sync_session() as session:
        cutoff_24h = datetime.utcnow() - timedelta(hours=24)
        cutoff_48h = datetime.utcnow() - timedelta(hours=48)
        
        # 1. 缁熻杩囧幓24h鍚凾opic鐨勬枃绔犳暟鍜屽獟浣撴簮鏁?        stats_24h = session.exec(
            select(
                Event.topic_id,
                func.count(Event.id).label("article_count"),
                func.count(func.distinct(Article.source)).label("source_count")
            )
            .join(Article, Event.article_id == Article.id)
            .where(Article.published_at >= cutoff_24h)
            .group_by(Event.topic_id)
        ).all()
        
        # 2. 缁熻杩囧幓48-24h鐨勬暟鎹紙鐢ㄤ簬璁＄畻鍙樺寲鐜囷級
        stats_48h = session.exec(
            select(Event.topic_id, func.count(Event.id).label("article_count"))
            .join(Article, Event.article_id == Article.id)
            .where(Article.published_at.between(cutoff_48h, cutoff_24h))
            .group_by(Event.topic_id)
        ).all()
        
        stats_48h_map = {s.topic_id: s.article_count for s in stats_48h}
        
        # 3. 鏇存柊姣忎釜Topic
        for stat in stats_24h:
            topic = session.get(Topic, stat.topic_id)
            if not topic:
                continue
            
            # 鐑害鍏紡锛氭枃绔犳暟 * 0.6 + 濯掍綋婧愭暟 * 0.4
            new_hotness = (stat.article_count * 0.6) + (stat.source_count * 0.4)
            old_article_count = stats_48h_map.get(stat.topic_id, 0)
            velocity = stat.article_count - old_article_count
            
            # 鏇存柊鐢熷懡鍛ㄦ湡鐘舵€?            if velocity > 3:
                lifecycle = "Peaking"
            elif velocity > 0:
                lifecycle = "Emerging"
            elif velocity < -3:
                lifecycle = "Fading"
            else:
                lifecycle = "Dormant"
            
            topic.hotness_score = new_hotness
            topic.velocity = float(velocity)
            topic.lifecycle_status = lifecycle
            topic.last_updated_at = datetime.utcnow()
        
        session.commit()


# Celery Beat瀹氭椂浠诲姟閰嶇疆锛堝湪celery_app.py涓敞鍐岋級
INTELLIGENCE_BEAT_SCHEDULE = {
    'update-topic-hotness-daily': {
        'task': 'app.tasks.intelligence_tasks.update_hotness_task',
        'schedule': crontab(hour=3, minute=0),  # 姣忓ぉ鍑屾櫒3鐐?    },
}
```

---

## 4. 妯″潡C: 涓村簥閫昏緫搴曞骇

### 4.1. 鏋舵瀯璁捐

鏈ā鍧楁槸鏁翠釜绯荤粺鐞嗚В涓村簥浠峰€肩殑鏍稿績鍩虹璁炬柦锛屽叾杞戒綋鏄煡璇嗗浘璋憋紙Neo4j锛夈€傛垜浠€氳繃瀹氫箟涓ヨ皑鐨凷chema锛屽皢"娌荤枟鏍煎眬"鍜?鏈婊¤冻鐨勯渶姹?妯″瀷鍖栵紝骞跺紩鍏?*鏁版嵁缃俊搴︽爣绛?*锛岀‘淇濈郴缁熷湪鏁版嵁涓嶅畬鏁存椂涔熻兘浼橀泤杩愯浆銆?
### 4.2. Neo4j Schema 鎵╁睍

**鏁版嵁缃俊搴︽爣绛句綋绯?*

鎵€鏈夋柊澧炵殑鑺傜偣鍜屽叧绯伙紝閮藉繀椤诲寘鍚互涓嬩袱涓睘鎬э細

| 灞炴€?| 绫诲瀷 | 鍙€夊€?| 璇存槑 |
| :--- | :--- | :--- | :--- |
| `confidence` | `string` | `Verified`, `Inferred`, `Sparse`, `Missing` | 鏁版嵁缃俊搴?|
| `source` | `string` | `guideline`, `literature`, `expert`, `inferred` | 鏁版嵁鏉ユ簮 |

**鑺傜偣 (Nodes) 瀹氫箟**:

```cypher
// 鐤剧梾鑺傜偣锛堟墿灞曪級
CREATE CONSTRAINT disease_name IF NOT EXISTS FOR (d:Disease) REQUIRE d.name IS UNIQUE;
// 鏂板灞炴€э細icd_10_code, prevalence_global, prevalence_china

// 娌荤枟绾胯妭鐐癸紙鏂板锛?CREATE CONSTRAINT treatment_line_id IF NOT EXISTS FOR (tl:TreatmentLine) REQUIRE tl.id IS UNIQUE;
// 灞炴€э細id (disease_name + '_L' + line_number), disease_name, line_number, description, confidence, source

// 鏈婊¤冻鐨勯渶姹傝妭鐐癸紙鏂板锛?CREATE CONSTRAINT unmet_need_id IF NOT EXISTS FOR (un:UnmetNeed) REQUIRE un.id IS UNIQUE;
// 灞炴€э細id, dimension (efficacy/safety/compliance/price), description, metric_name, metric_value, confidence, source
```

**鍏崇郴 (Relationships) 瀹氫箟**:

```cypher
// 鐤剧梾 鈫?娌荤枟绾?(d:Disease)-[:HAS_TREATMENT_LINE {confidence: 'Verified', source: 'guideline'}]->(tl:TreatmentLine)

// 娌荤枟绾?鈫?鏍囧噯鐤楁硶锛堝綋鍓峉oC锛?(tl:TreatmentLine)-[:HAS_STANDARD_OF_CARE {confidence: 'Verified', source: 'guideline', approved_year: 2023}]->(drug:Drug)

// 娌荤枟绾?鈫?鏈婊¤冻鐨勯渶姹?(tl:TreatmentLine)-[:HAS_UNMET_NEED {confidence: 'Inferred', source: 'literature'}]->(un:UnmetNeed)

// 鑽墿 鈫?姝ｅ湪鐮旂┒鐨勬不鐤楃嚎
(drug:Drug)-[:IN_TRIAL_FOR {phase: 'Phase 3', status: 'Recruiting', confidence: 'Verified', source: 'clinicaltrials'}]->(tl:TreatmentLine)
```

### 4.3. 鍥捐氨鎿嶄綔鎺ュ彛

**鏂板鏂囦欢**: `storage-service/app/services/graph_store.py`锛堝湪鐜版湁鍥捐氨鏈嶅姟鍩虹涓婃墿灞曪級

```python
# In storage-service/app/services/graph_store.py

class GraphStore:
    # ... (existing neo4j driver setup)

    async def get_treatment_landscape(
        self,
        disease_name: str,
        user_level: str = "junior"
    ) -> Dict:
        """
        鑾峰彇鎸囧畾鐤剧梾鐨勬不鐤楁牸灞€锛屾牴鎹敤鎴峰眰绾ц繘琛屽垎绾ф姭闇层€?        
        鍒嗙骇鎶湶瑙勫垯锛?        - junior: 浠呰繑鍥炴不鐤楃嚎缁撴瀯鍜屾爣鍑嗙枟娉?        - mid: 棰濆杩斿洖鏈婊¤冻鐨勯渶姹傦紙缁撴瀯鍖栨憳瑕侊級
        - senior: 棰濆杩斿洖閲忓寲鐨勯渶姹傜己鍙ｆ暟鎹拰鏁版嵁缃俊搴?        """
        
        # 鍩虹鏌ヨ锛堟墍鏈夊眰绾э級
        base_query = """
        MATCH (d:Disease {name: $disease_name})-[r_tl:HAS_TREATMENT_LINE]->(tl:TreatmentLine)
        OPTIONAL MATCH (tl)-[r_soc:HAS_STANDARD_OF_CARE]->(soc:Drug)
        WITH tl, r_tl, 
             collect({
                 name: soc.name, 
                 modality: soc.modality,
                 confidence: r_soc.confidence
             }) as standard_of_care
        """
        
        # 涓骇鍙婁互涓婏細闄勫姞鏈婊¤冻鐨勯渶姹?        if user_level in ['mid', 'senior']:
            base_query += """
            OPTIONAL MATCH (tl)-[r_need:HAS_UNMET_NEED]->(un:UnmetNeed)
            WITH tl, r_tl, standard_of_care,
                 collect({
                     dimension: un.dimension,
                     description: un.description,
                     metric_name: un.metric_name,
                     metric_value: un.metric_value,
                     confidence: r_need.confidence
                 }) as unmet_needs
            """
        
        # 楂樼骇锛氶檮鍔犵疆淇″害璇存槑
        return_clause = """
        RETURN tl.line_number as line_number,
               tl.description as description,
               r_tl.confidence as landscape_confidence,
               standard_of_care
        """
        
        if user_level in ['mid', 'senior']:
            return_clause = return_clause.replace(
                "standard_of_care",
                "standard_of_care, unmet_needs"
            )
        
        final_query = base_query + return_clause + " ORDER BY line_number"
        
        async with self.driver.session() as session:
            result = await session.run(final_query, disease_name=disease_name)
            records = await result.data()
            
            return {
                "disease": disease_name,
                "user_level": user_level,
                "treatment_lines": records,
                "data_completeness": self._calculate_completeness(records)
            }
    
    def _calculate_completeness(self, records: List[Dict]) -> str:
        """璁＄畻鏁版嵁瀹屾暣鎬х櫨鍒嗘瘮锛岀敤浜庡墠绔睍绀?""
        if not records:
            return "0%"
        verified_count = sum(
            1 for r in records
            if r.get("landscape_confidence") == "Verified"
        )
        return f"{int(verified_count / len(records) * 100)}%"
```

**鏂板API鎺ュ彛**: `storage-service/app/api/graph_routes.py`

```python
# GET /api/v1/graph/treatment-landscape?disease={name}&user_level={level}
@router.get("/treatment-landscape")
async def get_treatment_landscape(
    disease: str,
    user_level: str = "junior",
    graph_store: GraphStore = Depends(get_graph_store)
):
    result = await graph_store.get_treatment_landscape(disease, user_level)
    return result
```

---

## 5. 妯″潡D: BD Copilot

### 5.1. 鏋舵瀯璁捐

BD Copilot浣滀负`backend`鏈嶅姟涓殑涓€涓牳蹇傾gent锛坄BDCopilotAgent`锛夛紝閫氳繃缂栨帓涓€绯诲垪鍥捐氨鏌ヨ鍜孡LM璋冪敤锛屽疄鐜颁拱鏂瑰拰鍗栨柟涓ょ宸ヤ綔娴併€?
**鏂板鏂囦欢缁撴瀯**:

```
backend/app/
鈹溾攢鈹€ agents/
鈹?  鈹斺攢鈹€ bd_copilot/
鈹?      鈹溾攢鈹€ __init__.py
鈹?      鈹溾攢鈹€ agent.py          # BDCopilotAgent涓荤被
鈹?      鈹溾攢鈹€ buyer_workflow.py # 涔版柟宸ヤ綔娴?鈹?      鈹斺攢鈹€ seller_workflow.py # 鍗栨柟宸ヤ綔娴?鈹斺攢鈹€ api/v1/endpoints/
    鈹斺攢鈹€ bd_copilot.py         # BD Copilot API璺敱
```

### 5.2. 涔版柟宸ヤ綔娴?
**鍏抽敭Cypher鏌ヨ**:

```cypher
// 姝ラ1锛氬垎鏋愮洰鏍囧叕鍙哥殑鐜版湁绠＄嚎甯冨眬
MATCH (c:Company {name: $company_name})-[:DEVELOPS]->(d:Drug)
OPTIONAL MATCH (d)-[:TARGETS_DISEASE]->(dis:Disease)
OPTIONAL MATCH (d)<-[:EVALUATES]-(trial:ClinicalTrial)
RETURN d.name as drug_name, d.modality, d.mechanism, 
       dis.name as disease, trial.phase, trial.status
ORDER BY trial.phase DESC

// 姝ラ2锛氳瘑鍒绾跨┖鐧斤紙鐩爣鍏徃娌℃湁甯冨眬鐨勬不鐤楃嚎锛?MATCH (dis:Disease)-[:HAS_TREATMENT_LINE]->(tl:TreatmentLine)
WHERE NOT EXISTS {
    MATCH (c:Company {name: $company_name})-[:DEVELOPS]->(d:Drug)-[:IN_TRIAL_FOR]->(tl)
}
RETURN dis.name, tl.line_number, tl.description

// 姝ラ3锛氬鎵捐兘濉ˉ绌虹櫧鐨勫閮ㄨ祫浜?MATCH (other_co:Company)-[:DEVELOPS]->(asset:Drug)-[:IN_TRIAL_FOR]->(tl:TreatmentLine)
WHERE tl.id IN $gap_treatment_line_ids
  AND other_co.name <> $company_name
MATCH (asset)<-[:EVALUATES]-(trial:ClinicalTrial)
WHERE trial.phase IN ['Phase 2', 'Phase 3']
RETURN asset.name, other_co.name, trial.phase, tl.description
ORDER BY trial.phase DESC
```

### 5.3. 鍗栨柟宸ヤ綔娴侊紙鍚帓浠栨€ц鍒欙級

**鍏抽敭Cypher鏌ヨ**:

```cypher
// 姝ラ1锛氬鎵句笌寰呭敭璧勪骇鍏锋湁鎴樼暐鍗忓悓鐨勬綔鍦ㄤ拱瀹?MATCH (buyer:Company)-[:DEVELOPS]->(existing_drug:Drug)-[:TARGETS_DISEASE]->(dis:Disease)
WHERE dis.name IN $asset_target_diseases
  AND buyer.market_cap > 5000000000  // 鍏峰鏀惰喘鑳藉姏鐨勫ぇ鍨嬭嵂浼?RETURN DISTINCT buyer.name, buyer.market_cap

// 姝ラ2锛氬簲鐢ㄦ帓浠栨€ц鍒欌€斺€旇繃婊よ繎18涓湀鍐呭凡浜ゆ槗鍚岀被璧勪骇鐨勫叕鍙?WITH buyer
OPTIONAL MATCH (buyer)-[:PARTICIPATED_IN]->(recent_deal:Deal)-[:INCLUDES_ASSET]->(similar_asset:Drug)
WHERE recent_deal.date > date() - duration({months: 18})
  AND (similar_asset.target = $asset_target OR similar_asset.modality = $asset_modality)
WITH buyer, count(recent_deal) as recent_similar_deals
// 鎺掍粬鎬ц鍒欙細杩戞湡宸叉湁鍚岀被浜ゆ槗鐨勫叕鍙革紝浼樺厛绾ч檷涓?浣?
RETURN buyer.name,
       CASE WHEN recent_similar_deals > 0 THEN 'low' ELSE 'high' END as priority,
       recent_similar_deals as reason_count
ORDER BY priority DESC, buyer.market_cap DESC
```

### 5.4. API鎺ュ彛瀹氫箟

`POST /api/v1/bd-copilot/buyer-analysis`

```json
// 璇锋眰浣?{
  "company_name": "鎭掔憺鍖昏嵂",
  "analysis_depth": "comprehensive"  // basic | comprehensive
}

// 鍝嶅簲
{
  "company": "鎭掔憺鍖昏嵂",
  "pipeline_overview": { ... },
  "identified_gaps": [ ... ],
  "recommended_targets": [
    {
      "asset_name": "XXX-001",
      "company": "鏌愮敓鐗╃鎶€",
      "phase": "Phase 3",
      "strategic_fit_score": 0.85,
      "rationale": "璇ヨ祫浜ч澏鍚慔ER2锛屽彲濉ˉ鎭掔憺鍦℉ER2闃虫€т钩鑵虹檶涓夌嚎娌荤枟鐨勭┖鐧?.."
    }
  ]
}
```

`POST /api/v1/bd-copilot/seller-analysis`

```json
// 璇锋眰浣?{
  "asset_name": "CMG901",
  "asset_company": "搴疯浜?,
  "asset_target": "Claudin18.2",
  "asset_modality": "ADC"
}

// 鍝嶅簲
{
  "asset": "CMG901",
  "potential_buyers": [
    {
      "company": "闃挎柉鍒╁悍",
      "priority": "high",
      "strategic_rationale": "闃挎柉鍒╁悍鍦ˋDC棰嗗煙甯冨眬绉瀬锛屼笖鍦ㄨ儍鐧岄鍩熷皻鏃燙laudin18.2闈剁偣璧勪骇...",
      "recent_similar_deals": 0
    },
    {
      "company": "杈夌憺",
      "priority": "low",
      "strategic_rationale": "杈夌憺杩戞湡宸插畬鎴怌laudin18.2璧勪骇鐨勫紩杩涳紝鐭湡鍐呭啀娆″嚭鎵嬪彲鑳芥€ц緝浣庛€?,
      "recent_similar_deals": 1
    }
  ]
}
```

---

## 6. 妯″潡E: 鏁版嵁鎺ュ叆灞?
### 6.1. 鏋舵瀯璁捐

鏂板缓鐙珛寰湇鍔data-ingestion-service`锛岃礋璐ｆ墍鏈夊閮ㄦ暟鎹殑ETL娴佺▼锛岄€氳繃Celery瀹炵幇寮傛澶勭悊銆?
**鏂板缓鏈嶅姟鐩綍缁撴瀯**:

```
data-ingestion-service/
鈹溾攢鈹€ app/
鈹?  鈹溾攢鈹€ main.py
鈹?  鈹溾攢鈹€ api/
鈹?  鈹?  鈹斺攢鈹€ v1/
鈹?  鈹?      鈹斺攢鈹€ ingestion.py     # 瑙﹀彂ETL浠诲姟鐨凙PI
鈹?  鈹溾攢鈹€ pipelines/
鈹?  鈹?  鈹溾攢鈹€ base_pipeline.py     # ETL鍩虹被
鈹?  鈹?  鈹溾攢鈹€ aliyun_market_pipeline.py  # 宸ュ晢淇℃伅API
鈹?  鈹?  鈹斺攢鈹€ pharma_transaction_pipeline.py  # 鍖昏嵂榄旀柟浜ゆ槗鏁版嵁
鈹?  鈹溾攢鈹€ tasks/
鈹?  鈹?  鈹斺攢鈹€ ingestion_tasks.py   # Celery浠诲姟瀹氫箟
鈹?  鈹斺攢鈹€ validators/
鈹?      鈹斺攢鈹€ data_quality.py      # 鏁版嵁璐ㄩ噺瑙勫垯寮曟搸
鈹溾攢鈹€ requirements.txt
鈹斺攢鈹€ Dockerfile
```

### 6.2. ETL鍩虹被

**鏂囦欢**: `data-ingestion-service/app/pipelines/base_pipeline.py`

```python
# In data-ingestion-service/app/pipelines/base_pipeline.py

from abc import ABC, abstractmethod
from typing import List, Dict, Any, Tuple
import logging

logger = logging.getLogger(__name__)

class BaseETLPipeline(ABC):
    """ETL娴佹按绾垮熀绫伙紝鎵€鏈夋暟鎹帴鍏ョ閬撳繀椤荤户鎵挎绫?""
    
    source_name: str = "unknown"
    
    @abstractmethod
    async def extract(self, **kwargs) -> List[Dict[str, Any]]:
        """浠庢暟鎹簮鎻愬彇鍘熷鏁版嵁"""
        pass

    @abstractmethod
    def transform(self, raw_item: Dict[str, Any]) -> Tuple[Dict[str, Any], List[str]]:
        """
        灏嗗崟鏉″師濮嬫暟鎹浆鎹负鐩爣Schema銆?        
        Returns:
            Tuple[Dict, List[str]]: (杞崲鍚庣殑鏁版嵁, 鏁版嵁璐ㄩ噺璀﹀憡鍒楄〃)
        """
        pass

    @abstractmethod
    async def load(self, transformed_items: List[Dict[str, Any]]):
        """灏嗚浆鎹㈠悗鐨勬暟鎹箓绛夊湴鍔犺浇鍒扮洰鏍囧瓨鍌?""
        pass

    async def run(self, **kwargs) -> Dict[str, Any]:
        """鎵ц瀹屾暣鐨凟TL娴佺▼锛岃繑鍥炶繍琛岀粺璁?""
        stats = {"extracted": 0, "transformed": 0, "loaded": 0, "errors": 0, "warnings": []}
        
        try:
            raw_items = await self.extract(**kwargs)
            stats["extracted"] = len(raw_items)
            
            transformed_items = []
            for item in raw_items:
                try:
                    transformed, warnings = self.transform(item)
                    transformed_items.append(transformed)
                    stats["warnings"].extend(warnings)
                    stats["transformed"] += 1
                except Exception as e:
                    logger.error(f"[{self.source_name}] Transform error: {e}, item: {item}")
                    stats["errors"] += 1
            
            await self.load(transformed_items)
            stats["loaded"] = len(transformed_items)
        
        except Exception as e:
            logger.error(f"[{self.source_name}] Pipeline run failed: {e}")
            raise
        
        return stats
```

### 6.3. 宸ュ晢淇℃伅API娴佹按绾?
**鏂囦欢**: `data-ingestion-service/app/pipelines/aliyun_market_pipeline.py`

```python
# In data-ingestion-service/app/pipelines/aliyun_market_pipeline.py

import re
import ast
import urllib.parse
import urllib3
from typing import List, Dict, Any, Tuple
from .base_pipeline import BaseETLPipeline

class AliyunMarketPipeline(BaseETLPipeline):
    """
    闃块噷浜戝競鍦哄伐鍟嗕俊鎭疉PI鐨凟TL娴佹按绾裤€?    
    宸茬煡鏁版嵁闂锛圓PI婧愮己闄凤級锛?    1. 鑲′笢鎸佽偂姣斾緥瀛楁灏戜箻100锛屽鐞嗘椂蹇呴』 * 100
    2. 鍙樻洿璁板綍銆佽鏀垮缃氱瓑瀛楁涓虹被JSON瀛楃涓诧紝闇€瑕佺敤ast.literal_eval瑙ｆ瀽
    """
    
    source_name = "aliyun_market_company"
    
    def __init__(self, appcode: str):
        self.appcode = appcode
        self.host = "https://sdcomall.market.alicloudapi.com"
        self.path = "/company_full/query"
        self.http = urllib3.PoolManager()

    async def extract(self, keyword: str) -> List[Dict[str, Any]]:
        """璋冪敤宸ュ晢淇℃伅API鑾峰彇浼佷笟淇℃伅"""
        headers = {
            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
            'Authorization': f'APPCODE {self.appcode}'
        }
        body = urllib.parse.urlencode({'keyword': keyword}).encode('utf-8')
        
        response = self.http.request(
            'POST', self.host + self.path,
            body=body, headers=headers
        )
        data = response.data.decode('utf-8')
        import json
        result = json.loads(data)
        
        if result.get("code") == "0":
            return [result.get("data", {})]
        return []

    def transform(self, raw_item: Dict[str, Any]) -> Tuple[Dict[str, Any], List[str]]:
        """杞崲宸ュ晢淇℃伅鏁版嵁锛屽寘鍚墍鏈夊凡鐭ユ暟鎹棶棰樼殑淇"""
        warnings = []
        
        # --- 鏍稿績淇锛氳偂涓滄寔鑲℃瘮渚?* 100 ---
        shareholders = self._parse_shareholders(
            raw_item.get("shareholders", ""),
            warnings
        )
        
        # --- 瑙ｆ瀽鍙樻洿璁板綍 ---
        change_records = self._parse_change_records(
            raw_item.get("changeRecords", ""),
            warnings
        )
        
        # --- 瑙ｆ瀽琛屾斂澶勭綒 ---
        penalties = self._parse_penalties(
            raw_item.get("penalties", ""),
            warnings
        )
        
        return {
            "credit_code": raw_item.get("creditCode"),
            "company_name": raw_item.get("companyName"),
            "legal_person": raw_item.get("legalPerson"),
            "registered_capital": raw_item.get("registeredCapital"),
            "establishment_date": raw_item.get("establishmentDate"),
            "operating_status": raw_item.get("operatingStatus"),
            "business_scope": raw_item.get("businessScope"),
            "shareholders": shareholders,
            "change_records": change_records,
            "penalties": penalties,
            "_source": self.source_name,
            "_confidence": "Verified",
        }, warnings

    def _parse_shareholders(self, raw: str, warnings: List[str]) -> List[Dict]:
        """
        瑙ｆ瀽鑲′笢淇℃伅锛屽苟淇鎸佽偂姣斾緥锛圓PI婧愮己闄凤細灏戜箻100锛夈€?        
        鈿狅笍 閲嶈锛氭澶勭殑 * 100 鏄慨姝PI鏁版嵁婧愮殑宸茬煡缂洪櫡锛屼笉鍙垹闄ゃ€?        """
        if not raw:
            return []
        
        shareholders = []
        # 鍋囪鏍煎紡涓?"濮撳悕 鐧惧垎姣?" 鎴栫被JSON鏍煎紡
        try:
            items = ast.literal_eval(raw) if raw.startswith('[') else []
        except (ValueError, SyntaxError):
            items = []
        
        total_corrected = 0.0
        for item in items:
            try:
                raw_percentage = float(str(item.get("percentage", "0")).replace('%', ''))
                # 鈿狅笍 鍏抽敭淇锛欰PI杩斿洖鍊煎皯涔?00锛屾澶勮ˉ涔?                corrected_percentage = raw_percentage * 100
                total_corrected += corrected_percentage
                
                shareholders.append({
                    "name": item.get("name"),
                    "percentage": corrected_percentage,
                    "contribution": item.get("contribution"),
                })
            except (ValueError, TypeError) as e:
                warnings.append(f"鑲′笢鎸佽偂姣斾緥瑙ｆ瀽澶辫触: {e}")
        
        # 鏁版嵁璐ㄩ噺鏂█锛氭€绘寔鑲℃瘮渚嬪簲鎺ヨ繎100%
        if shareholders and not (95.0 <= total_corrected <= 105.0):
            warnings.append(
                f"鈿狅笍 鏁版嵁璐ㄩ噺璀﹀憡锛氳偂涓滄寔鑲℃瘮渚嬫€诲拰涓?{total_corrected:.2f}%锛?
                f"鍋忕100%锛岃浜哄伐鏍告煡銆?
            )
        
        return shareholders

    def _parse_change_records(self, raw: str, warnings: List[str]) -> List[Dict]:
        """瑙ｆ瀽鍙樻洿璁板綍瀛楁锛堢被JSON瀛楃涓诧級"""
        if not raw:
            return []
        try:
            return ast.literal_eval(raw) if isinstance(raw, str) else raw
        except (ValueError, SyntaxError) as e:
            warnings.append(f"鍙樻洿璁板綍瑙ｆ瀽澶辫触: {e}")
            return [{"raw": raw}]  # 淇濈暀鍘熷鏁版嵁锛屼笉涓㈠け

    def _parse_penalties(self, raw: str, warnings: List[str]) -> List[Dict]:
        """瑙ｆ瀽琛屾斂澶勭綒瀛楁"""
        return self._parse_change_records(raw, warnings)  # 鍚屾牱鐨勮В鏋愰€昏緫

    async def load(self, transformed_items: List[Dict[str, Any]]):
        """灏嗗叕鍙告暟鎹箓绛夊湴鍐欏叆鍥炬暟鎹簱锛堥€氳繃storage-service API锛?""
        import httpx
        async with httpx.AsyncClient() as client:
            for item in transformed_items:
                # 璋冪敤storage-service鐨勫浘璋卞啓鍏ユ帴鍙?                # 浣跨敤MERGE纭繚骞傜瓑鎬э紙浠redit_code涓哄敮涓€鏍囪瘑锛?                await client.post(
                    f"{STORAGE_SERVICE_URL}/api/v1/graph/company",
                    json=item
                )
```

### 6.4. 鍖昏嵂榄旀柟浜ゆ槗鏁版嵁娴佹按绾?
**鏂囦欢**: `data-ingestion-service/app/pipelines/pharma_transaction_pipeline.py`

```python
# In data-ingestion-service/app/pipelines/pharma_transaction_pipeline.py

import re
from typing import List, Dict, Any, Tuple
from .base_pipeline import BaseETLPipeline

class PharmaTransactionPipeline(BaseETLPipeline):
    """
    鍖昏嵂榄旀柟浜ゆ槗鏁版嵁鐨凟TL娴佹按绾裤€?    
    鏁版嵁鐗圭偣锛?    1. Excel鏍煎紡锛岄渶瑕侀澶勭悊鍚庝紶鍏?    2. 杞鏂?鍙楄鏂瑰瓧娈靛彲鑳藉寘鍚涓疄浣擄紙鍒嗗彿鍒嗛殧锛?    3. 鍙楄鏂规嫭鍙峰唴鏍囨敞浜嗗叕鍙哥被鍨嬶紙濡俒璺ㄥ浗鑽紒]锛?    4. 鏉冪泭淇℃伅瀛楁鍖呭惈鍦板尯鍜屾潈鐩婄被鍨嬶紙闇€瑕佽В鏋愶級
    5. 闈剁偣銆佺柧鐥呴鍩熺瓑瀛楁鍦ㄥ綋鍓嶆暟鎹腑涓虹┖锛岄渶瑕佸悗缁ˉ鍏?    """
    
    source_name = "pharma_magic_transactions"

    def transform(self, raw_item: Dict[str, Any]) -> Tuple[Dict[str, Any], List[str]]:
        warnings = []
        
        # 瑙ｆ瀽杞鏂癸紙鍙兘澶氫釜锛?        sellers = self._parse_multi_entity(raw_item.get("杞鏂?, ""))
        
        # 瑙ｆ瀽鍙楄鏂癸紙鍙兘澶氫釜锛屽惈绫诲瀷鏍囨敞锛?        buyers_raw = self._parse_multi_entity(raw_item.get("鍙楄鏂?, ""))
        buyers = [self._parse_buyer_with_type(b) for b in buyers_raw]
        
        # 瑙ｆ瀽閲戦
        amount_info = self._parse_amount(raw_item.get("閲戦", ""))
        
        # 瑙ｆ瀽鏉冪泭淇℃伅
        rights_info = self._parse_rights(raw_item.get("鏉冪泭", ""))
        
        # 瑙ｆ瀽椤圭洰鍚嶇О锛堝彲鑳藉涓級
        assets = self._parse_multi_entity(raw_item.get("椤圭洰鍚嶇О", ""))
        
        # 鏍囨敞鏁版嵁瀹屾暣鎬?        if not raw_item.get("闈剁偣"):
            warnings.append(f"璧勪骇'{assets}'鐨勯澏鐐逛俊鎭己澶憋紝闇€鍚庣画琛ュ叏")
        
        return {
            "deal_id": self._generate_deal_id(raw_item),
            "deal_date": raw_item.get("鏃ユ湡"),
            "deal_type": raw_item.get("浜ゆ槗绫诲瀷"),
            "sellers": sellers,
            "buyers": buyers,
            "assets": assets,
            "amount": amount_info,
            "rights": rights_info,
            "hot_tags": raw_item.get("鐑棬鏍囩", "").split("銆?) if raw_item.get("鐑棬鏍囩") else [],
            "_data_completeness": "partial" if warnings else "complete",
            "_source": self.source_name,
        }, warnings

    def _parse_multi_entity(self, raw: str) -> List[str]:
        """瑙ｆ瀽鍙兘鍖呭惈澶氫釜瀹炰綋鐨勫瓧娈碉紙鍒嗗彿鎴栭】鍙峰垎闅旓級"""
        if not raw:
            return []
        return [e.strip() for e in re.split(r'[;锛涖€乚', raw) if e.strip()]

    def _parse_buyer_with_type(self, raw: str) -> Dict:
        """瑙ｆ瀽鍙楄鏂癸紝鎻愬彇鎷彿鍐呯殑鍏徃绫诲瀷"""
        match = re.match(r'^(.*?)\[(.+?)\]$', raw.strip())
        if match:
            return {"name": match.group(1).strip(), "type": match.group(2)}
        return {"name": raw.strip(), "type": "unknown"}

    def _parse_amount(self, raw: str) -> Dict:
        """瑙ｆ瀽閲戦瀛楁锛屾彁鍙栨暟鍊煎拰璐у竵鍗曚綅"""
        if not raw:
            return {"raw": "", "value": None, "currency": None, "unit": None}
        
        # 鍖归厤妯″紡濡?"1.2浜跨編鍏? 鎴?"$120M"
        match = re.search(r'(\d+\.?\d*)\s*(浜縷鐧句竾|涓??\s*(缇庡厓|浜烘皯甯亅USD|CNY|RMB)?', raw)
        if match:
            return {
                "raw": raw,
                "value": float(match.group(1)),
                "unit": match.group(2) or "",
                "currency": match.group(3) or "USD"
            }
        return {"raw": raw, "value": None, "currency": None, "unit": None}

    def _parse_rights(self, raw: str) -> Dict:
        """瑙ｆ瀽鏉冪泭淇℃伅锛屾彁鍙栧湴鍖哄拰鏉冪泭绫诲瀷"""
        if not raw:
            return {"raw": "", "regions": [], "right_types": []}
        
        # 甯歌妯″紡锛?涓浗鍖虹嫭瀹惰鍙? 鎴?"鍏ㄧ悆鏉冪泭"
        regions = []
        if "涓浗" in raw:
            regions.append("China")
        if "鍏ㄧ悆" in raw or "global" in raw.lower():
            regions.append("Global")
        
        right_types = []
        if "璁稿彲" in raw or "License" in raw:
            right_types.append("License")
        if "鏀惰喘" in raw or "Acquisition" in raw:
            right_types.append("Acquisition")
        
        return {"raw": raw, "regions": regions, "right_types": right_types}

    def _generate_deal_id(self, raw_item: Dict) -> str:
        """鐢熸垚鍞竴鐨勪氦鏄揑D"""
        import hashlib
        key = f"{raw_item.get('鏃ユ湡', '')}-{raw_item.get('杞鏂?, '')}-{raw_item.get('椤圭洰鍚嶇О', '')}"
        return hashlib.md5(key.encode()).hexdigest()[:16]

    async def load(self, transformed_items: List[Dict[str, Any]]):
        """灏嗕氦鏄撴暟鎹箓绛夊湴鍐欏叆鍥炬暟鎹簱"""
        import httpx
        async with httpx.AsyncClient() as client:
            for item in transformed_items:
                await client.post(
                    f"{STORAGE_SERVICE_URL}/api/v1/graph/deal",
                    json=item
                )
```

---

## 7. 璺ㄦā鍧楅泦鎴愪笌鏈嶅姟闂撮€氫俊瑙勮寖

### 7.1. 鏈嶅姟璋冪敤鍏崇郴

```
鍓嶇/鐢ㄦ埛
    鈹?    鈻?backend (API Gateway)
    鈹溾攢鈹€ 鈫?qna-service          (闂瓟璇锋眰)
    鈹溾攢鈹€ 鈫?storage-service      (鐭ヨ瘑妫€绱€佸浘璋辨煡璇?
    鈹溾攢鈹€ 鈫?search-service       (澶栭儴鎼滅储)
    鈹斺攢鈹€ 鈫?data-ingestion-service (ETL瑙﹀彂)

qna-service
    鈹溾攢鈹€ 鈫?storage-service      (鍐呴儴鍚戦噺妫€绱?
    鈹斺攢鈹€ 鈫?search-service       (澶栭儴Web鎼滅储)

data-ingestion-service
    鈹斺攢鈹€ 鈫?storage-service      (鏁版嵁鍐欏叆)
```

### 7.2. 缁熶竴鍝嶅簲鏍煎紡

鎵€鏈夋柊澧炵殑API鎺ュ彛锛屽繀椤婚伒寰互涓嬬粺涓€鍝嶅簲鏍煎紡锛?
```json
{
  "success": true,
  "data": { ... },
  "error": null,
  "metadata": {
    "request_id": "uuid",
    "timestamp": "2026-03-01T10:00:00Z",
    "version": "1.0"
  }
}
```

### 7.3. 閿欒澶勭悊瑙勮寖

| 閿欒绫诲瀷 | HTTP鐘舵€佺爜 | 澶勭悊鏂瑰紡 |
| :--- | :--- | :--- |
| 鍙傛暟楠岃瘉澶辫触 | 422 | Pydantic鑷姩澶勭悊锛岃繑鍥炲瓧娈电骇閿欒淇℃伅 |
| 澶栭儴鏈嶅姟涓嶅彲鐢?| 503 | 杩斿洖闄嶇骇缁撴灉锛屼笉鎶涘嚭500 |
| LLM璋冪敤瓒呮椂 | 504 | 閲嶈瘯3娆″悗杩斿洖503锛岃褰曟棩蹇?|
| 鍥捐氨鏌ヨ鏃犵粨鏋?| 200 | 杩斿洖绌烘暟缁勶紝闄勫甫`data_completeness`璇存槑 |

---

## 8. 娴嬭瘯绛栫暐

### 8.1. 鍗曞厓娴嬭瘯

姣忎釜鏂板鐨勬牳蹇冨嚱鏁伴兘蹇呴』鏈夊搴旂殑鍗曞厓娴嬭瘯锛岄噸鐐硅鐩栦互涓嬪満鏅細

| 娴嬭瘯瀵硅薄 | 鍏抽敭娴嬭瘯鐢ㄤ緥 |
| :--- | :--- |
| `AliyunMarketPipeline._parse_shareholders` | 鎸佽偂姣斾緥脳100淇鏄惁姝ｇ‘锛涙€诲拰涓嶇瓑浜?00%鏃舵槸鍚﹁Е鍙戣鍛?|
| `grader.grade_relevance` | 涓変釜鍒嗘暟鍖洪棿鐨勫垎绫绘槸鍚︽纭紱鐭ヨ瘑缂哄彛璁板綍鏄惁瑙﹀彂 |
| `GraphStore.get_treatment_landscape` | 涓嶅悓鐢ㄦ埛灞傜骇杩斿洖鐨勫瓧娈垫槸鍚︾鍚堝垎绾ф姭闇茶鍒?|
| `BDCopilotAgent` 鎺掍粬鎬ц鍒?| 杩?8涓湀鏈夊悓绫讳氦鏄撶殑鍏徃鏄惁琚纭檷绾?|

### 8.2. 闆嗘垚娴嬭瘯

閽堝鍏抽敭鐨勮法鏈嶅姟璋冪敤閾撅紝缂栧啓闆嗘垚娴嬭瘯锛?
```python
# tests/integration/test_qna_pipeline.py

async def test_crag_with_low_relevance():
    """娴嬭瘯褰撳唴閮ㄧ煡璇嗗簱鐩稿叧鎬т綆鏃讹紝CRAG鏄惁姝ｇ‘瑙﹀彂澶栭儴鎼滅储"""
    response = await qna_client.ask(
        query="2026骞?鏈堟渶鏂扮殑GLP-1鑽墿涓村簥璇曢獙缁撴灉",  # 鍐呴儴鐭ヨ瘑搴撲笉澶彲鑳芥湁姝ゅ唴瀹?        user_id="test_user"
    )
    assert response["metadata"]["retrieval_path"] == "crag_corrected"
    assert len(response["sources"]) > 0
    assert any(s["source"] == "tavily" for s in response["sources"])
```

---

## 9. 閮ㄧ讲涓庨厤缃彉鏇?
### 9.1. `docker-compose.yml` 鏂板鏈嶅姟

```yaml
# 鍦ㄧ幇鏈塪ocker-compose.yml涓柊澧炰互涓嬫湇鍔?
  qna-service:
    build: ./qna-service
    ports:
      - "8006:8000"
    environment:
      - STORAGE_SERVICE_URL=http://storage-service:8000
      - SEARCH_SERVICE_URL=http://search-service:8000
      - TAVILY_API_KEY=${TAVILY_API_KEY}
      - OPENAI_API_KEY=${OPENAI_API_KEY}
    depends_on:
      - storage-service
      - search-service

  data-ingestion-service:
    build: ./data-ingestion-service
    ports:
      - "8007:8000"
    environment:
      - STORAGE_SERVICE_URL=http://storage-service:8000
      - ALIYUN_APPCODE=${ALIYUN_APPCODE}
      - CELERY_BROKER_URL=redis://redis:6379/2
    depends_on:
      - storage-service
      - redis
```

### 9.2. 鏂板鐜鍙橀噺

鍦╜.env.example`涓柊澧炰互涓嬪彉閲忥細

```bash
# 澶栭儴鎼滅储
TAVILY_API_KEY=your_tavily_api_key

# 宸ュ晢淇℃伅API
ALIYUN_APPCODE=your_aliyun_appcode

# 鐑害闃堝€奸厤缃?HOTNESS_PEAK_THRESHOLD=5.0
HOTNESS_FADING_THRESHOLD=1.0

# 鐩稿叧鎬у垎鏁伴槇鍊?RELEVANCE_HIGH_THRESHOLD=0.75
RELEVANCE_LOW_THRESHOLD=0.45
```

