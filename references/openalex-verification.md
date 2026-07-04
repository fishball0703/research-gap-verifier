# 用 OpenAlex + 联网核实理论真伪与研究热度

OpenAlex 是免费、开放、无需 key 的学术数据库 API（覆盖两亿多篇文献），用 `WebFetch` 直接打它的 REST 接口即可。它是本 skill 反幻觉的主力：**理论真不真实、某角度做没做透，用它的真实命中数说话，而不是靠模型记忆。**

## ⚠️ 查询构造是命门（实测踩过的两个坑，务必照做）

**坑一：绝不用 `search=词 词` 再叠 `sort=cited_by_count`。** `search=` 是松散全文匹配（近似 OR），叠上按被引排序后，会把含任意常见词的高被引巨无霸捞上来——实测查 "place attachment" 返回的是复杂网络、蛋白质建模；查 CAPS 返回的是 SPSS 中介效应。照这个查，真实理论会被误判成"查无此论"，对反幻觉 skill 是致命假阴性。

**坑二：多词理论名必须加引号做词组匹配。** 用 `filter=title_and_abstract.search:"词组"`（引号 URL 编码为 `%22`）。不加引号，"place attachment" 仍会词级匹配到网络科学的 "preferential attachment"。实测加引号后 meta.count 从 2.97 万降到 7919，头部立刻全是真的地方依恋文献（Scannell 2009、Lewicka 2010、Hidalgo 2001）。

**正确模板（记死）**：
```
https://api.openalex.org/works?filter=title_and_abstract.search:%22<英文词组>%22&sort=cited_by_count:desc&per_page=4
```

## 一、核实一个理论/概念是否真实存在（第②步）

对每个理论名 `T`，用上面的正确模板打一次，看有没有真实文献在用它、代表作是谁、meta.count 多大：

```
WebFetch(
  url: "https://api.openalex.org/works?filter=title_and_abstract.search:%22cognitive-affective%20personality%20system%22&sort=cited_by_count:desc&per_page=4",
  prompt: "列出每篇 title、first author、year、DOI、cited_by_count，并报 meta.count。这是不是一个成型理论、谁提出的？"
)
# 实测返回：Mischel & Shoda 1995《A cognitive-affective system theory of personality》
#           DOI 10.1037/0033-295x.102.2.246，被引 3747，meta.count 2527 → ✅ 真实
```

判档：
- **✅ 真实**：meta.count 可观（几百上千）、头部命中确切相关、能指认提出者/代表作 + DOI → 记 DOI、首次提出者、年份。
- **⚠️ 存疑**：meta.count 很小或头部命中其实是别的意思（同名术语），不能确证成型理论。
- **❌ 查无此论**：加引号词组匹配后仍近乎零命中、或命中全不相关 → 疑似 AI 幻觉，标红点名。

**交叉验证**：拿不准时再用 `WebSearch("<T> theory")` 看有没有权威综述/教科书/维基条目佐证。两路都空才判❌。

小技巧：理论名先转成**学界通用英文名**再查（中文名直接查 OpenAlex 命中率低）。例如"地方依恋"→"place attachment"，"具身认知"→"embodied cognition"，"认知情感系统理论"→"cognitive-affective personality system"。

## 二、评估某个具体角度的研究热度/饱和度（第③步）

不是查"理论存不存在"，而是查"**这个理论用到这个现象上**做了多少"。把现象词 + 理论词一起放进词组匹配（可用多个 `title_and_abstract.search` 逗号相连做 AND），只取 meta.count：

```
WebFetch(
  url: "https://api.openalex.org/works?filter=title_and_abstract.search:%22immersive%20tourism%22%20tourist%20interaction&per_page=1",
  prompt: "返回 meta.count（总命中数）是多少？"
)
# 实测"沉浸式旅游×游客互动"这个具体角度 meta.count 约 306 → 稀薄，可能有空间
```
- `meta.count` 就是这个交叉角度的大致存量。**几百上千**=这块很热、别当空白；**个位数到几十**=稀薄，可能有空间；**接近 0**=候选空白（但看第④步的警告）。

看近五年趋势（是升温还是没人做）：
```
url: "https://api.openalex.org/works?filter=title_and_abstract.search:%22<词组>%22,from_publication_date:2020-01-01&per_page=1"
```
对比全时段 count 与近五年 count，判断这个角度是新兴、饱和、还是冷门。

## 三、诚实边界

- **OpenAlex 对中文文献（尤其知网独家）覆盖不全**。命中少不代表中文没人做。所以第③步必须配 `cnki-search-strings.md` 生成知网检索式交用户手动跑，**不能只凭 OpenAlex 就说"中文也是空白"**。
- **search 是模糊匹配**：命中多不等于都相关，抽看前几条标题确认相关性，别只看数字。
- WebSearch 为美区、偏英文源，对中文学术圈的覆盖同样有限——它是佐证，不是判决。

## 四、把查证结果喂给第⑤步

标✅的理论，它的代表作 DOI 就是第⑤步 `add_items_by_doi` 的输入。查证时顺手把 DOI 收集好，存证一步到位。
