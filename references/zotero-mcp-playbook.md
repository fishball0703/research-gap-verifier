# Zotero MCP 调用手册（本流程专用）

这些是**已连好的** `mcp__zotero__*` 工具。本 skill 只编排它们，不建连接。以下参数以真实 schema 为准。

## 角色定位再强调

Zotero 在本流程里主要是**输出仓 + 证据链**，不是发现引擎。发现/证伪靠 `WebSearch`/`WebFetch`（见 openalex-verification.md）。只有当用户库**已同步且非空**时，检索类工具才有意义。

---

## 存证：把核实为真的代表作入库（第⑤步核心）

分两步。

### 1. 建课题分类夹 —— `mcp__zotero__create_collection`
```
mcp__zotero__create_collection({
  name: "数字游民职业认同_理论核查",     // 课题名 + 用途，便于日后追溯
  // parent_collection: "<已有夹的key>"  // 可选，想嵌套时从 get_collections 拿 key
})
```
返回新夹的 **collection key**。记下它，下一步要用。

### 2. 按 DOI 存入代表作 —— `mcp__zotero__add_items_by_doi`
```
mcp__zotero__add_items_by_doi({
  dois: ["10.xxxx/aaa", "10.yyyy/bbb"],   // ②里标✅的代表作 DOI 数组
  collection_key: "<上一步返回的key>",
  tags: ["理论核查", "已核实为真"],
  // auto_attach_pdf 默认 true —— 保持开启，会经 Unpaywall 自动扒 OA 全文 PDF，无额外成本
})
```
- 它自动解析元数据、按正确条目类型建立条目，返回成功列表（含 item_key + title）与失败项。
- **PDF 是有条件的**：只有开放获取（OA）的文献才扒得到全文 PDF；闭源期刊经典（如 Psychological Review、J. Environmental Psychology 的老文章）`oa_status` 为 closed，只存元数据 + DOI，无 PDF。实测存 CAPS(Mischel&Shoda1995) + 三篇地方依恋经典，4/4 元数据入库成功、0/4 有 OA PDF。别向用户承诺"一定带全文"——报告里如实写"元数据已存证，闭源篇无 OA 全文"。
- **只存标✅的**。⚠️存疑 / ❌查无 的一律不入库，但在报告里留名。
- 想给这些条目再取元数据做报告，用返回的 item_keys 一次性调 `get_items_details`。

---

## 检索已有文献（第③步补充，须库已同步）

### `mcp__zotero__search_library`
```
mcp__zotero__search_library({ query: "occupational identity", limit: 25 })
```
- 有 query 就按标题/作者/字段搜；省略 query 则按字段列出（默认按 dateAdded 倒序）。
- 返回 item keys，可接 `get_items_details` / `get_item_fulltext` / `inject_citations`。
- **库为空则返回空**——此时如实告诉用户"你库里还没有相关文献"，不要脑补。

### `mcp__zotero__get_item_fulltext`
```
mcp__zotero__get_item_fulltext({ item_key: "ABCD1234", max_characters: 50000 })
```
- 读某条目 PDF 的全文（走 Zotero 全文索引，须 Zotero 桌面端已同步并索引过该 PDF）。
- 用于深读用户已有的某篇文献判断"这个角度是不是已被它做过"。

### `mcp__zotero__get_collections`
列出所有分类夹（key/名/父子关系）。想把新夹嵌到已有夹下时，先用它拿父夹 key。

---

## 常见坑

- **库为空/未同步**：`search_library`、`get_item_fulltext` 都查不到东西。这不是报错，是用户还没开云端同步（记忆：该用户云端库当前为空需开同步）。如实说明，Zotero 退回只做存证。
- **DOI 缺失**：`add_items_by_doi` 只吃有 DOI 的。核实为真但查不到 DOI 的（如某些书、老文献），走 `add_items`（可手填元数据），不要硬凑一个假 DOI。
- **别把存证当核查**：入库只发生在②已判✅之后。绝不能"先存进去再说"——入库即等于背书为真。
