# 报告导出：Word 文档 + 图片剥离

核查报告除了在对话里给结论，还要**落成一份 Word 文档**交研究者存档，并能把里面的图**剥离出来**单独用（发小红书、放 Notion、贴进论文）。这条流水线是本 skill 输出环节的固定动作。

## 一、报告写成 Markdown（含图占位）

按 `assets/gap-report-template.md` 的七节结构写成一个 `.md`。要嵌图的地方写本地图片语法：
```
![理论空白核查流程（research-gap-verifier）](/绝对路径/第二讲_理论空白核查流程_mpl.png)
```
表格用标准 Markdown 表格（`report_to_docx.js` 会渲染成带蓝底表头的三线表）。图可放：流程图、真伪核查证明图、与论文对照图。

## 二、Markdown → Word

```
node scripts/report_to_docx.js  报告.md  输出.docx
```
- 字体：中文 Heiti TC、西文数字 Times New Roman；一级标题蓝 1F4E85、三级绿 2E6B2C。
- `![alt](png)` 居中嵌入并等比缩放（最大宽 500px），下附浅灰斜体图注。
- 依赖全局 `docx`（node）。脚本自动把全局 node_modules 加进解析路径。

## 三、Word → PDF

```
soffice --headless --convert-to pdf --outdir <目录> 输出.docx
```
本机 LibreOffice（`/opt/homebrew/bin/soffice`）无界面转换，中文字体正常。

## 四、从 PDF 剥离图片

两种，按用途选：
```
# A. 抽内嵌原图（矢量转的位图，清晰）——发小红书/贴文用
pdfimages -png 报告.pdf <目录>/img

# B. 整页转图（连版式一起，做"报告长这样"的展示图）
pdftoppm -png -r 150 报告.pdf <目录>/page
```
- `pdfimages` 可能连细小边框碎图一起带出（几 KB 的那种），取体积大的那张即正图（实测流程图剥出为 `img-000.png` 约 400KB，另有一张 ~6KB 的边框碎图可忽略）。
- 需要整份报告的"成品截图感"用 B，每页一张 PNG。

## 五、成品去向

- **Word / PDF**：交研究者存档，可直接摘进论文文献与方法部分。
- **剥出的图**：流程图、证明图单独发小红书或放 Notion；整页图用于展示"报告长什么样"。
