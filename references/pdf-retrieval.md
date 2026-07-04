# 尽量把全文 PDF 拉到：多源回退链（诚实版）

第⑤步存证时，`add_items_by_doi` 只走 **Unpaywall** 一个源，命中率约五成，闭源篇拿不到。本文件给一条**多源回退链**，把能合法拿到的 OA 全文尽量都拿到；同时把"拿不到"的边界讲清，不吹"都能拉到"。

## 核心机制

找到一个 PDF 直链 → 用 `mcp__zotero__import_pdf_to_zotero({url, parent_item: <条目key>})` 下载并存进 Zotero（会被全文索引，可 `get_item_fulltext` 读）。**所以问题只剩：去哪找到那个直链。**

## 源阶梯（按此顺序试，命中即停）

1. **Unpaywall**（`add_items_by_doi` 已自动走 / `find_and_attach_pdfs` 也是这个源）。约五成命中。闭源即进下一级。
2. **Semantic Scholar**：`WebFetch("https://api.semanticscholar.org/graph/v1/paper/DOI:<doi>?fields=title,isOpenAccess,openAccessPdf")` → 取 `openAccessPdf.url`。常收录作者自存档/预印本副本，能补 Unpaywall 的漏。
3. **OpenAlex OA 位置**：`WebFetch("https://api.openalex.org/works/doi:<doi>?select=best_oa_location,locations")` → 取 `best_oa_location.pdf_url` 或任一 `locations[].pdf_url`（须 `is_oa:true`）。
4. **CORE**（2.6 亿篇，直接托管仓库全文，最可能有绿色 OA）：`https://api.core.ac.uk/v3/search/works?q=doi:"<doi>"` 取 `downloadUrl`。**需申请免费 API key**（core.ac.uk）；没配 key 就跳过并告诉用户"配了 CORE key 可再多捞一批"。
5. **学科库**：预印本走 arXiv（`https://arxiv.org/abs/<id>`）、生物医学走 Europe PMC / PMC。对社科老经典基本无效。

任一级拿到 `is_oa` 为真的直链，就 `import_pdf_to_zotero`。

## 诚实天花板（务必对用户讲清）

- **真闭源（出版商付费墙 + 无任何绿色 OA 副本）拉不到，别承诺"都能"。** 合法途径只有两条：① 用户所在机构的**图书馆订阅/EZProxy 代理**；② 找作者要 / ResearchGate 请求全文。
- **绝不用、也不推荐 Sci-Hub 或任何盗版镜像**——侵犯版权，不做。用户自己要不要用是他的事，本 skill 不提供、不引导。
- **实测锚点**：本项目 4 篇经典（Mischel&Shoda 1995 CAPS、Scannell 2010、Lewicka 2011、Hidalgo 2001 地方依恋）在 Unpaywall **和** Semantic Scholar 上都 closed / null——这就是天花板的样子。元数据+DOI 已存证，全文须走机构订阅。

## 报告里怎么写 PDF 状态

对每条：`已存全文(源:X)` / `仅元数据·闭源(须机构订阅)` / `仅元数据·未配CORE key`。**不假装拉到了没拉到的**。
