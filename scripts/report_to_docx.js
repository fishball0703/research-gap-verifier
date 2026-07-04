#!/usr/bin/env node
/*
 * report_to_docx.js — 把《理论空白核查报告》Markdown 渲染成排版规范的 Word。
 * 在 grounded-theory-design/scripts/md_to_docx.js 基础上，增加本地图片嵌入：
 *   Markdown 里写 ![说明](/绝对路径/图.png) 即在该处居中插入图片（等比缩放）。
 * 字体：中文 Heiti TC，西文/数字 Times New Roman。标题蓝 1F4E85 / 绿 2E6B2C。
 *
 * 用法:  node report_to_docx.js 报告.md 输出.docx
 * 依赖:  能 require('docx')（脚本自动把全局 node_modules 加进解析路径）。
 * 后续转换与剥图见 references/docx-export.md。
 */
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
try { require.resolve("docx"); } catch (e) {
  try { module.paths.push(execSync("npm root -g").toString().trim()); } catch (_) {}
}
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  BorderStyle, WidthType, ShadingType, AlignmentType, ExternalHyperlink,
  LevelFormat, ImageRun,
} = require("docx");

const CN = "Heiti TC", EN = "Times New Roman";
const font = { ascii: EN, hAnsi: EN, eastAsia: CN };
const CONTENT_W = 9360;
const MAX_IMG_W = 500; // 图片最大显示宽度(px)

// 读 PNG 真实像素尺寸（IHDR：签名8字节后 4长度+"IHDR"+4宽+4高，大端）
function pngSize(buf) {
  if (buf.length < 24) return { w: MAX_IMG_W, h: MAX_IMG_W };
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

function subParse(seg, bold) {
  const runs = [];
  const re = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(`[^`]+`)|(https?:\/\/[^\s)]+)/g;
  let last = 0, m;
  const pushText = (t) => { if (t) runs.push(new TextRun({ text: t, bold, font, size: 22 })); };
  while ((m = re.exec(seg)) !== null) {
    pushText(seg.slice(last, m.index));
    if (m[1] && m[2]) runs.push(new ExternalHyperlink({ link: m[2], children: [new TextRun({ text: m[1], bold, font, size: 22, style: "Hyperlink" })] }));
    else if (m[3]) runs.push(new TextRun({ text: m[3].slice(1, -1), bold, font, size: 21, color: "B00020" }));
    else if (m[4]) runs.push(new ExternalHyperlink({ link: m[4], children: [new TextRun({ text: m[4], font, size: 20, style: "Hyperlink" })] }));
    last = re.lastIndex;
  }
  pushText(seg.slice(last));
  return runs;
}
function parseInline(text) {
  const parts = text.split("**");
  let runs = [];
  parts.forEach((p, i) => { runs = runs.concat(subParse(p, i % 2 === 1)); });
  return runs.length ? runs : [new TextRun({ text: "", font, size: 22 })];
}
function splitRow(line) {
  let s = line.trim();
  if (s.startsWith("|")) s = s.slice(1);
  if (s.endsWith("|")) s = s.slice(0, -1);
  return s.split("|").map((c) => c.trim());
}
function makeTable(rows) {
  const ncol = rows[0].length, colW = Math.floor(CONTENT_W / ncol);
  const widths = Array(ncol).fill(colW); widths[ncol - 1] = CONTENT_W - colW * (ncol - 1);
  const border = { style: BorderStyle.SINGLE, size: 1, color: "BBBBBB" };
  const borders = { top: border, bottom: border, left: border, right: border };
  const trs = rows.map((cells, ri) => new TableRow({
    children: cells.map((cell, ci) => new TableCell({
      borders, width: { size: widths[ci], type: WidthType.DXA },
      shading: ri === 0 ? { fill: "E7EEF6", type: ShadingType.CLEAR } : undefined,
      margins: { top: 60, bottom: 60, left: 110, right: 110 },
      children: [new Paragraph({ children: parseInline(cell), spacing: { line: 276 } })],
    })),
  }));
  return new Table({ width: { size: CONTENT_W, type: WidthType.DXA }, columnWidths: widths, rows: trs });
}
function imagePara(alt, imgPath, baseDir) {
  const p = path.isAbsolute(imgPath) ? imgPath : path.join(baseDir, imgPath);
  const data = fs.readFileSync(p);
  const { w, h } = pngSize(data);
  const dw = Math.min(w, MAX_IMG_W), dh = Math.round(h * dw / w);
  return [
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 140, after: 40 },
      children: [new ImageRun({ type: "png", data, transformation: { width: dw, height: dh } })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 160 },
      children: [new TextRun({ text: alt, font, size: 18, italics: true, color: "666666" })] }),
  ];
}

function build(mdPath, outPath) {
  const baseDir = path.dirname(path.resolve(mdPath));
  const lines = fs.readFileSync(mdPath, "utf8").replace(/\r\n/g, "\n").split("\n");
  const children = [];
  let i = 0, sawTitle = false;
  const hStyle = { 1: { size: 34, color: "1F4E85" }, 2: { size: 28, color: "1F4E85" }, 3: { size: 24, color: "2E6B2C" }, 4: { size: 22, color: "333333" } };

  while (i < lines.length) {
    const t = lines[i].trim();
    if (t === "") { i++; continue; }

    // 图片 ![alt](path)
    const im = t.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (im) { imagePara(im[1], im[2], baseDir).forEach((p) => children.push(p)); i++; continue; }

    // 表格
    if (t.startsWith("|") && i + 1 < lines.length && /^\|?[\s:-]*\|[\s:|-]*$/.test(lines[i + 1].trim())) {
      const rows = [splitRow(t)]; i += 2;
      while (i < lines.length && lines[i].trim().startsWith("|")) { rows.push(splitRow(lines[i].trim())); i++; }
      children.push(makeTable(rows)); children.push(new Paragraph({ spacing: { after: 120 } })); continue;
    }
    // 水平线
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(t)) {
      children.push(new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "CCCCCC", space: 1 } }, spacing: { after: 120 } })); i++; continue;
    }
    // 标题
    const hm = t.match(/^(#{1,4})\s+(.*)$/);
    if (hm) {
      const lvl = hm[1].length, txt = hm[2].replace(/\s*#+\s*$/, "");
      const isTitle = lvl === 1 && !sawTitle; if (isTitle) sawTitle = true;
      children.push(new Paragraph({
        spacing: { before: isTitle ? 0 : 240, after: isTitle ? 200 : 120 },
        alignment: isTitle ? AlignmentType.CENTER : AlignmentType.LEFT,
        children: [new TextRun({ text: txt, bold: true, font, size: hStyle[lvl].size, color: hStyle[lvl].color })],
      })); i++; continue;
    }
    // 引用
    if (t.startsWith(">")) {
      children.push(new Paragraph({ children: parseInline(t.replace(/^>\s?/, "")), spacing: { line: 312, before: 60, after: 60 }, indent: { left: 360 }, border: { left: { style: BorderStyle.SINGLE, size: 18, color: "C9D6E5", space: 8 } } })); i++; continue;
    }
    // 项目符号 / 数字列表
    const bm = t.match(/^[-*]\s+(.*)$/);
    if (bm) { children.push(new Paragraph({ numbering: { reference: "rgv-bullets", level: 0 }, children: parseInline(bm[1]), spacing: { line: 300 } })); i++; continue; }
    const nm = t.match(/^\d+\.\s+(.*)$/);
    if (nm) { children.push(new Paragraph({ numbering: { reference: "rgv-numbers", level: 0 }, children: parseInline(nm[1]), spacing: { line: 300 } })); i++; continue; }
    // 普通段落
    children.push(new Paragraph({ children: parseInline(t), spacing: { line: 312, after: 80 } })); i++;
  }

  const doc = new Document({
    styles: { default: { document: { run: { font, size: 22 } } } },
    numbering: { config: [
      { reference: "rgv-bullets", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 480, hanging: 240 } } } }] },
      { reference: "rgv-numbers", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 480, hanging: 240 } } } }] },
    ] },
    sections: [{ properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 } } }, children }],
  });
  return Packer.toBuffer(doc).then((buf) => { fs.writeFileSync(outPath, buf); console.log("WROTE", outPath, buf.length); });
}

const [, , inPath, outPath] = process.argv;
if (!inPath || !outPath) { console.error("用法: node report_to_docx.js 报告.md 输出.docx"); process.exit(1); }
build(inPath, outPath).catch((e) => { console.error(e); process.exit(1); });
