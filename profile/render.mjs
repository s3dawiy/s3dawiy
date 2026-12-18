import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import * as si from "simple-icons";
import subsetFont from "subset-font";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const CONFIG_PATH = path.join(__dirname, "config.json");
const DATA_PATH = path.join(__dirname, "data", "github.json");
const CARDS_DIR = path.join(__dirname, "cards");
const FONT_DIR = path.join(ROOT, "node_modules", "@fontsource", "jetbrains-mono", "files");

const FONT_400_PATH = path.join(FONT_DIR, "jetbrains-mono-latin-400-normal.woff2");
const FONT_700_PATH = path.join(FONT_DIR, "jetbrains-mono-latin-700-normal.woff2");

// Crisp 5x7 bitmap pixel font for header name (supports A-Z, 0-9, space, -, _)
const PIXEL_FONT_5X7 = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01110"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["01110", "10000", "11110", "10001", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  " ": ["000", "000", "000", "000", "000", "000", "000"],
};

const CUSTOM_ICONS = {
  "custom:linkedin": {
    path: "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z",
    hex: "0A66C2",
  },
};

function esc(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function shortHash(text) {
  return crypto.createHash("sha256").update(text).digest("hex").slice(0, 7);
}

function seededRandom(seed) {
  let h = 2166136261 ^ seed;
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

function getIcon(key) {
  if (CUSTOM_ICONS[key]) return CUSTOM_ICONS[key];
  const found = si[key];
  if (found) return { path: found.path, hex: found.hex };
  return {
    path: "M4 4h16v16H4V4zm2 2v12h12V6H6zm2 2h8v2H8V8zm0 4h6v2H8v-2z",
    hex: "E1141A",
  };
}

let font400Buf;
let font700Buf;

async function buildFontFaceCss(chars) {
  const uniqueChars = [...new Set(chars.split(""))].join("") || "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 ";
  const [sub400, sub700] = await Promise.all([
    subsetFont(font400Buf, uniqueChars, { targetFormat: "woff2" }),
    subsetFont(font700Buf, uniqueChars, { targetFormat: "woff2" }),
  ]);
  return `
    @font-face {
      font-family: 'JBMono';
      font-style: normal;
      font-weight: 400;
      src: url(data:font/woff2;base64,${sub400.toString("base64")}) format('woff2');
    }
    @font-face {
      font-family: 'JBMono';
      font-style: normal;
      font-weight: 700;
      src: url(data:font/woff2;base64,${sub700.toString("base64")}) format('woff2');
    }
  `;
}

function wrapCardSvg({ width, height, palette, fontCss, extraCss, body, title }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">
  <title>${esc(title)}</title>
  <style>
    ${fontCss}
    svg { font-family: 'JBMono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
    .bg { fill: ${palette.card}; stroke: ${palette.border}; stroke-width: 1.5; }
    .t-main { fill: ${palette.text}; }
    .t-sec { fill: ${palette.secondary}; }
    .t-acc { fill: ${palette.squares[3]}; }
    ${extraCss}
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation: none !important;
        transition: none !important;
      }
    }
  </style>
  <rect class="bg" x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="16"/>
  ${body}
</svg>`;
}

function sampleBadge(x, y, palette) {
  return `
    <g transform="translate(${x}, ${y})">
      <rect x="0" y="0" width="96" height="22" rx="6" fill="${palette.squares[0]}" stroke="${palette.border}" stroke-width="1"/>
      <text x="48" y="15" text-anchor="middle" font-size="10.5" font-weight="700" fill="${palette.secondary}">Sample data</text>
    </g>`;
}

function formatDateShort(iso) {
  if (!iso) return "";
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

function buildSampleData() {
  const weeks = [];
  const rand = seededRandom(42069);
  const end = new Date("2026-12-18T00:00:00Z");
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 363);
  const cur = new Date(start);
  let total = 0;
  for (let w = 0; w < 52; w++) {
    const contributionDays = [];
    for (let d = 0; d < 7; d++) {
      const iso = cur.toISOString().slice(0, 10);
      const isStreak = w >= 41 && w <= 43;
      const r = rand();
      let count = 0;
      let level = "NONE";
      if (isStreak) {
        count = 3 + Math.floor(r * 7);
        level = count > 6 ? "FOURTH_QUARTILE" : "THIRD_QUARTILE";
      } else if (r > 0.58) {
        count = 1 + Math.floor(r * 5);
        level = count >= 5 ? "FOURTH_QUARTILE" : count >= 3 ? "SECOND_QUARTILE" : "FIRST_QUARTILE";
      }
      total += count;
      contributionDays.push({ date: iso, contributionCount: count, contributionLevel: level });
      cur.setUTCDate(cur.getUTCDate() + 1);
    }
    weeks.push({ contributionDays });
  }
  const streakDates = weeks.slice(41, 44).flatMap((w) => w.contributionDays.map((d) => d.date));
  return {
    isSample: true,
    username: "s3dawiy",
    followers: 18,
    stats: { commits: 312, prs: 24, issues: 15, stars: 19, repos: 20 },
    languages: [
      { name: "TypeScript", color: "#3178C6", percent: 38 },
      { name: "PHP", color: "#777BB4", percent: 26 },
      { name: "Python", color: "#3572A5", percent: 18 },
      { name: "Kotlin", color: "#A97BFF", percent: 10 },
      { name: "JavaScript", color: "#F1E05A", percent: 8 },
    ],
    calendar: {
      totalContributions: total,
      weeks,
      currentStreak: 5,
      currentStart: "2026-12-14",
      currentEnd: "2026-12-18",
      longestStreak: streakDates.length,
      longestStart: streakDates[0],
      longestEnd: streakDates[streakDates.length - 1],
      longestDates: streakDates,
    },
  };
}

// 1. HEADER CARD (1280x420): 40x40 pixel portrait + 5x7 pixel-font name + sweep
async function renderHeader(config, mode, portraitPixels) {
  const p = config.colors[mode];
  const isDark = mode === "dark";
  const shades = p.portraitShades; // 7 shades: 0=empty bg, 1..6=intensity

  // Left 40x40 portrait grid
  const pCols = 40;
  const pRows = 40;
  const pCell = 7.4;
  const pPitch = 8.9;
  const pOffX = 42;
  const pOffY = 32;

  const portraitRects = [];
  for (let r = 0; r < pRows; r++) {
    for (let c = 0; c < pCols; c++) {
      const lum = portraitPixels[r * pCols + c]; // 0=black, 255=white
      // Detect outer background boundary pixels (bordering >=1 pure-white pixel) so anti-aliased hair edges don't glow bright in dark mode
      let touchesBg = false;
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < pRows && nc >= 0 && nc < pCols && portraitPixels[nr * pCols + nc] >= 242) {
          touchesBg = true;
          break;
        }
      }
      let shadeIdx = 0;
      if (lum < 232) {
        const norm = Math.max(0, Math.min(1, (lum - 20) / 208));
        if (isDark) {
          // Dark mode: suppress bright anti-aliased edge halo along dark hair/collar
          if (touchesBg && lum > 115) {
            shadeIdx = 1;
          } else {
            shadeIdx = 1 + Math.round(Math.pow(norm, 1.12) * 5);
          }
        } else {
          shadeIdx = 1 + Math.round((1 - norm) * 5);
        }
      }
      const x = (pOffX + c * pPitch).toFixed(1);
      const y = (pOffY + r * pPitch).toFixed(1);
      const fill = shades[shadeIdx];
      if (shadeIdx === 0) {
        portraitRects.push(`<rect x="${x}" y="${y}" width="${pCell}" height="${pCell}" rx="1.6" fill="${fill}" opacity="0.65"/>`);
      } else {
        const wave = ((r + c) / (pRows + pCols - 2));
        const delay = (wave * 1.45).toFixed(2);
        portraitRects.push(
          `<rect class="px" x="${x}" y="${y}" width="${pCell}" height="${pCell}" rx="1.7" fill="${fill}" style="animation-delay:${delay}s"/>`
        );
      }
    }
  }

  // Right 5x7 Pixel-Font Name Grid
  const rawName = (config.headerName || config.username).toUpperCase().slice(0, 8);
  const letters = rawName.split("").map((ch) => PIXEL_FONT_5X7[ch] || PIXEL_FONT_5X7[" "]);
  const letterCols = letters.reduce((sum, g, i) => sum + g[0].length + (i > 0 ? 1 : 0), 0);
  const gridCols = letterCols + 2; // 1 col margin each side
  const gridRows = 9; // 1 row margin top/bottom
  const availW = 758;
  const pitch = Math.min(20.5, Math.floor((availW / gridCols) * 10) / 10);
  const cell = +(pitch - 3.2).toFixed(1);
  const nameGridW = gridCols * pitch;
  const nameOffX = Math.round(472 + (availW - nameGridW) / 2);
  const nameOffY = 54;

  // Build bitmap lookup
  const activeSet = new Set();
  let cursorCol = 1;
  for (const glyph of letters) {
    const gw = glyph[0].length;
    for (let gr = 0; gr < 7; gr++) {
      for (let gc = 0; gc < gw; gc++) {
        if (glyph[gr][gc] === "1") {
          activeSet.add(`${gr + 1},${cursorCol + gc}`);
        }
      }
    }
    cursorCol += gw + 1;
  }

  const rand = seededRandom(1337);
  const nameCells = [];
  const bgColorBase = p.squares[0];
  const litColor = isDark ? p.squares[3] : p.squares[3];
  const litHighlight = isDark ? p.squares[4] : p.squares[4];

  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < gridCols; c++) {
      const x = (nameOffX + c * pitch).toFixed(1);
      const y = (nameOffY + r * pitch).toFixed(1);
      const key = `${r},${c}`;
      const isLit = activeSet.has(key);
      const rndLevel = rand() > 0.72 ? (rand() > 0.55 ? 2 : 1) : 0;

      if (isLit) {
        const dCol = (c / gridCols) * 1.4;
        const fill = r <= 1 && isDark ? litHighlight : litColor;
        nameCells.push(
          `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3.2" fill="${bgColorBase}"/>` +
          `<rect class="nm" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3.2" fill="${fill}" style="animation-delay:${dCol.toFixed(2)}s"/>`
        );
      } else {
        const bgFill = rndLevel > 0 ? p.squares[rndLevel] : bgColorBase;
        const flickerClass = rndLevel > 0 ? ' class="bg-noise"' : "";
        const dNoise = (rand() * 1.2).toFixed(2);
        const styleAttr = rndLevel > 0 ? ` style="animation-delay:${dNoise}s"` : "";
        nameCells.push(
          `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3.2" fill="${bgColorBase}"/>` +
          (rndLevel > 0
            ? `<rect${flickerClass} x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3.2" fill="${bgFill}"${styleAttr}/>`
            : "")
        );
      }
    }
  }

  const roleText = config.role;
  const locText = `${config.location}  ·  @${config.username}`;
  const fontCss = await buildFontFaceCss(roleText + locText + rawName);

  const sweepXStart = nameOffX - 180;
  const sweepXEnd = nameOffX + nameGridW + 140;

  const extraCss = `
    @keyframes pxBuild {
      0%, 4% { opacity: 0.08; }
      18%, 82% { opacity: 1; }
      92%, 100% { opacity: 0.08; }
    }
    @keyframes nameLight {
      0%, 6% { opacity: 0; }
      20%, 82% { opacity: 1; }
      92%, 100% { opacity: 0; }
    }
    @keyframes noiseFade {
      0%, 10% { opacity: 0.85; }
      22%, 82% { opacity: 0.14; }
      92%, 100% { opacity: 0.85; }
    }
    @keyframes sweepGlide {
      0%, 24% { transform: translateX(${sweepXStart}px); opacity: 0; }
      28% { opacity: 0.55; }
      46% { transform: translateX(${sweepXEnd}px); opacity: 0.55; }
      50%, 100% { transform: translateX(${sweepXEnd}px); opacity: 0; }
    }
    .px { opacity: 1; animation: pxBuild 12s ease-in-out infinite; }
    .nm { opacity: 1; animation: nameLight 12s ease-in-out infinite; }
    .bg-noise { opacity: 0.14; animation: noiseFade 12s ease-in-out infinite; }
    .sweep { opacity: 0; animation: sweepGlide 12s ease-in-out infinite; }
  `;

  const body = `
    <defs>
      <linearGradient id="sweepG_${mode}" x1="0" y1="0" x2="1" y2="0.25">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0"/>
        <stop offset="50%" stop-color="#FFFFFF" stop-opacity="${isDark ? "0.42" : "0.68"}"/>
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
      </linearGradient>
      <clipPath id="nameClip_${mode}">
        <rect x="${nameOffX}" y="${nameOffY}" width="${nameGridW}" height="${gridRows * pitch}" rx="8"/>
      </clipPath>
    </defs>

    <!-- Portrait container -->
    <rect x="34" y="24" width="372" height="372" rx="12" fill="${p.cardInner}" stroke="${p.border}" stroke-width="1"/>
    <g>${portraitRects.join("")}</g>

    <!-- Pixel name contribution grid -->
    <g>${nameCells.join("")}</g>
    <g clip-path="url(#nameClip_${mode})">
      <rect class="sweep" x="0" y="${nameOffY - 10}" width="150" height="${gridRows * pitch + 20}" fill="url(#sweepG_${mode})"/>
    </g>

    <!-- Role & Location -->
    <text class="t-main" x="${nameOffX + 2}" y="314" font-size="18.5" font-weight="700">${esc(roleText)}</text>
    <rect x="${nameOffX + 2}" y="337" width="11" height="11" rx="2.5" fill="${p.squares[3]}"/>
    <text class="t-sec" x="${nameOffX + 22}" y="347" font-size="14.5" font-weight="400">${esc(locText)}</text>
  `;

  return wrapCardSvg({
    width: 1280,
    height: 420,
    palette: p,
    fontCss,
    extraCss,
    body,
    title: `${config.headerName} — ${config.role}`,
  });
}

// 2. ABOUT CARD (1280x328): git log --graph
async function renderAbout(config, mode) {
  const p = config.colors[mode];
  const rows = config.about;
  const startY = 92;
  const rowGap = 38;
  const height = startY + rows.length * rowGap + 26;
  const lineLen = (rows.length - 1) * rowGap;

  let allChars = "about git log --graph (HEAD -> main)";
  const rowSvgs = [];

  rows.forEach((item, i) => {
    const y = startY + i * rowGap;
    const hash = shortHash(item.message);
    const delay = (0.2 + i * 0.28).toFixed(2);
    allChars += hash + item.message + item.date;

    const headSpan = i === 0 ? `<tspan fill="${p.squares[3]}" font-weight="700">(HEAD -&gt; main) </tspan>` : "";
    rowSvgs.push(`
      <g class="c-row" style="animation-delay:${delay}s">
        <circle cx="52" cy="${y - 5}" r="5.5" fill="${i === 0 ? p.squares[3] : p.card}" stroke="${p.squares[3]}" stroke-width="2.5"/>
        <text x="76" y="${y}" font-size="14.5" font-weight="700" fill="${p.squares[mode === "dark" ? 4 : 3]}">${hash}</text>
        <text x="156" y="${y}" font-size="14.5" font-weight="400" class="t-main">${headSpan}${esc(item.message)}</text>
        <text x="1234" y="${y}" text-anchor="end" font-size="13" font-weight="400" class="t-sec">${esc(item.date)}</text>
      </g>
    `);
  });

  const fontCss = await buildFontFaceCss(allChars);
  const extraCss = `
    @keyframes drawBranch {
      0%, 4% { stroke-dashoffset: ${lineLen}; }
      24%, 84% { stroke-dashoffset: 0; }
      94%, 100% { stroke-dashoffset: ${lineLen}; }
    }
    @keyframes commitIn {
      0%, 5% { opacity: 0; transform: translateX(-10px); }
      18%, 84% { opacity: 1; transform: translateX(0); }
      94%, 100% { opacity: 0; transform: translateX(-10px); }
    }
    .branch-line {
      stroke-dasharray: ${lineLen};
      stroke-dashoffset: 0;
      animation: drawBranch 12s ease-in-out infinite;
    }
    .c-row {
      opacity: 1;
      animation: commitIn 12s ease-in-out infinite;
    }
  `;

  const body = `
    <rect x="44" y="34" width="11" height="11" rx="2.5" fill="${p.squares[3]}"/>
    <text x="64" y="44" font-size="14.5" font-weight="700" class="t-main">about</text>
    <text x="124" y="44" font-size="13.5" font-weight="400" class="t-sec">git log --graph</text>

    <line class="branch-line" x1="52" y1="${startY - 5}" x2="52" y2="${startY - 5 + lineLen}" stroke="${p.squares[3]}" stroke-width="2.6" stroke-linecap="round"/>
    ${rowSvgs.join("")}
  `;

  return wrapCardSvg({
    width: 1280,
    height,
    palette: p,
    fontCss,
    extraCss,
    body,
    title: "About — git log",
  });
}

// 3. STACK CARD (1280x316): 8 tiles per row x 2 rows = 16 tools flipping in
async function renderStack(config, mode) {
  const p = config.colors[mode];
  const items = config.stack.slice(0, 16);
  const cols = 8;
  const tileW = 136;
  const tileH = 104;
  const gapX = 15;
  const gapY = 16;
  const startX = 44;
  const startY = 74;
  const rows = Math.ceil(items.length / cols);
  const height = startY + rows * tileH + (rows - 1) * gapY + 34;

  let allChars = `stack ls ~/stack | wc -l ${items.length}`;
  const tiles = [];

  items.forEach((item, i) => {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const x = startX + c * (tileW + gapX);
    const y = startY + r * (tileH + gapY);
    const icon = getIcon(item.icon);
    const fill = item.color === "auto" ? p.text : (item.color || `#${icon.hex}`);
    const delay = (0.1 + i * 0.11).toFixed(2);
    allChars += item.name;

    tiles.push(`
      <g class="s-tile" style="animation-delay:${delay}s; transform-origin:${x + tileW / 2}px ${y + tileH / 2}px">
        <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="12" fill="${p.cardInner}" stroke="${p.border}" stroke-width="1.2"/>
        <g transform="translate(${x + tileW / 2 - 19}, ${y + 20}) scale(1.58)">
          <path d="${icon.path}" fill="${fill}"/>
        </g>
        <text x="${x + tileW / 2}" y="${y + 84}" text-anchor="middle" font-size="12.5" font-weight="700" class="t-main">${esc(item.name)}</text>
      </g>
    `);
  });

  const fontCss = await buildFontFaceCss(allChars);
  const extraCss = `
    @keyframes tileFlip {
      0%, 4% { opacity: 0; transform: scaleY(0.15); }
      14%, 84% { opacity: 1; transform: scaleY(1); }
      94%, 100% { opacity: 0; transform: scaleY(0.15); }
    }
    .s-tile {
      opacity: 1;
      animation: tileFlip 13s ease-in-out infinite;
    }
  `;

  const body = `
    <rect x="44" y="32" width="11" height="11" rx="2.5" fill="${p.squares[3]}"/>
    <text x="64" y="42" font-size="14.5" font-weight="700" class="t-main">stack</text>
    <text x="122" y="42" font-size="13.5" font-weight="400" class="t-sec">ls ~/stack | wc -l  ${items.length}</text>
    ${tiles.join("")}
  `;

  return wrapCardSvg({
    width: 1280,
    height,
    palette: p,
    fontCss,
    extraCss,
    body,
    title: "Technical Stack",
  });
}

// 4. STATS CARD (630x330, half width): 5 stacked-block towers dropping in with log scale
async function renderStats(config, data, mode) {
  const p = config.colors[mode];
  const st = data.stats;
  const metrics = [
    { label: "Commits", value: st.commits },
    { label: "PRs", value: st.prs },
    { label: "Issues", value: st.issues },
    { label: "Stars", value: st.stars },
    { label: "Repos", value: st.repos },
  ];

  const maxBlocks = 8;
  const blockW = 54;
  const blockH = 16;
  const blockGap = 5;
  const baseY = 258;
  const colSpacing = 108;
  const startX = 64;

  let allChars = "stats github overview Sample data 0123456789";
  const colsSvg = [];

  metrics.forEach((m, ci) => {
    allChars += m.label + String(m.value);
    const cx = startX + ci * colSpacing;
    // Log scale so small non-zero numbers still clearly show 1-4 blocks while large numbers reach 8
    const blocks = m.value <= 0 ? 0 : Math.min(maxBlocks, Math.max(1, Math.round(Math.log10(m.value + 1) * 3.1)));

    // Faint placeholder stack slots
    for (let b = 0; b < maxBlocks; b++) {
      const y = baseY - (b + 1) * (blockH + blockGap);
      colsSvg.push(`<rect x="${cx}" y="${y}" width="${blockW}" height="${blockH}" rx="4" fill="${p.squares[0]}" opacity="0.55"/>`);
    }

    // Active dropping blocks
    for (let b = 0; b < blocks; b++) {
      const y = baseY - (b + 1) * (blockH + blockGap);
      const shadeIdx = Math.min(4, 1 + Math.floor((b / maxBlocks) * 4));
      const delay = (0.12 + ci * 0.2 + b * 0.08).toFixed(2);
      colsSvg.push(
        `<rect class="blk" x="${cx}" y="${y}" width="${blockW}" height="${blockH}" rx="4" fill="${p.squares[shadeIdx]}" style="animation-delay:${delay}s"/>`
      );
    }

    const numY = baseY - Math.max(blocks, 0) * (blockH + blockGap) - 10;
    const numDelay = (0.25 + ci * 0.2 + blocks * 0.08).toFixed(2);
    colsSvg.push(`
      <text class="num-lbl t-main" x="${cx + blockW / 2}" y="${numY}" text-anchor="middle" font-size="16" font-weight="700" fill="${p.text}" style="animation-delay:${numDelay}s">${m.value}</text>
      <text x="${cx + blockW / 2}" y="${baseY + 26}" text-anchor="middle" font-size="12.5" font-weight="700" class="t-sec">${m.label}</text>
    `);
  });

  const fontCss = await buildFontFaceCss(allChars);
  const extraCss = `
    @keyframes dropBlock {
      0%, 5% { opacity: 0; transform: translateY(-28px); }
      16%, 84% { opacity: 1; transform: translateY(0); }
      94%, 100% { opacity: 0; transform: translateY(-28px); }
    }
    @keyframes fadeNum {
      0%, 10% { opacity: 0; }
      20%, 84% { opacity: 1; }
      94%, 100% { opacity: 0; }
    }
    .blk { opacity: 1; animation: dropBlock 11s ease-out infinite; }
    .num-lbl { opacity: 1; animation: fadeNum 11s ease-in-out infinite; }
  `;

  const body = `
    <rect x="30" y="30" width="11" height="11" rx="2.5" fill="${p.squares[3]}"/>
    <text x="50" y="40" font-size="14.5" font-weight="700" class="t-main">stats</text>
    <text x="108" y="40" font-size="13" font-weight="400" class="t-sec">github overview</text>
    ${data.isSample ? sampleBadge(504, 24, p) : ""}
    ${colsSvg.join("")}
  `;

  return wrapCardSvg({
    width: 630,
    height: 330,
    palette: p,
    fontCss,
    extraCss,
    body,
    title: "GitHub Stats",
  });
}

// 5. LANGUAGES CARD (630x330, half width): 10x10 grid = 100 squares (1 square = 1%)
async function renderLanguages(config, data, mode) {
  const p = config.colors[mode];
  const rawLangs = (data.languages || []).slice(0, 6);
  const totalPct = rawLangs.reduce((s, l) => s + (l.percent || 0), 0) || 100;

  // Largest-remainder normalization to exactly 100 squares
  const exact = rawLangs.map((l) => ({ ...l, exact: ((l.percent || 0) / totalPct) * 100 }));
  const floored = exact.map((l) => ({ ...l, count: Math.floor(l.exact), rem: l.exact - Math.floor(l.exact) }));
  let assigned = floored.reduce((s, l) => s + l.count, 0);
  const byRem = [...floored].sort((a, b) => b.rem - a.rem);
  for (let i = 0; i < 100 - assigned && i < byRem.length; i++) {
    byRem[i].count += 1;
  }

  // Distinct high-contrast tones anchored to the card palette + language hues
  const langPalette = mode === "dark"
    ? ["#FF5A5E", "#E1141A", "#F59E0B", "#38BDF8", "#A78BFA", "#34D399"]
    : ["#9A0B10", "#E1141A", "#D97706", "#0284C7", "#7C3AED", "#059669"];

  const squaresColors = [];
  floored.forEach((l, li) => {
    const col = langPalette[li % langPalette.length];
    l.displayColor = col;
    for (let k = 0; k < l.count; k++) squaresColors.push(col);
  });
  while (squaresColors.length < 100) squaresColors.push(p.squares[0]);

  const gOffX = 36;
  const gOffY = 74;
  const cell = 19;
  const pitch = 23;
  const gridSvg = [];

  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    const x = gOffX + c * pitch;
    const y = gOffY + r * pitch;
    const delay = (0.08 + i * 0.022).toFixed(2);
    gridSvg.push(
      `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="4" fill="${p.squares[0]}"/>` +
      `<rect class="lg-sq" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="4" fill="${squaresColors[i]}" style="animation-delay:${delay}s"/>`
    );
  }

  let allChars = "languages 1 square = 1% Sample data 0123456789%";
  const legendSvg = [];
  floored.forEach((l, li) => {
    const y = 96 + li * 34;
    allChars += l.name + String(l.count);
    legendSvg.push(`
      <g>
        <rect x="296" y="${y - 12}" width="14" height="14" rx="3.5" fill="${l.displayColor}"/>
        <text x="320" y="${y}" font-size="14" font-weight="700" class="t-main">${esc(l.name)}</text>
        <text x="594" y="${y}" text-anchor="end" font-size="14" font-weight="700" class="t-sec">${l.count}%</text>
      </g>
    `);
  });

  const fontCss = await buildFontFaceCss(allChars);
  const extraCss = `
    @keyframes fillSq {
      0%, 5% { opacity: 0; transform: scale(0.4); }
      14%, 84% { opacity: 1; transform: scale(1); }
      94%, 100% { opacity: 0; transform: scale(0.4); }
    }
    .lg-sq { opacity: 1; transform-box: fill-box; transform-origin: center; animation: fillSq 12s ease-in-out infinite; }
  `;

  const body = `
    <rect x="30" y="30" width="11" height="11" rx="2.5" fill="${p.squares[3]}"/>
    <text x="50" y="40" font-size="14.5" font-weight="700" class="t-main">languages</text>
    <text x="142" y="40" font-size="13" font-weight="400" class="t-sec">1 square = 1%</text>
    ${data.isSample ? sampleBadge(504, 24, p) : ""}
    ${gridSvg.join("")}
    ${legendSvg.join("")}
  `;

  return wrapCardSvg({
    width: 630,
    height: 330,
    palette: p,
    fontCss,
    extraCss,
    body,
    title: "Languages Breakdown",
  });
}

// 6. STREAK CARD (1280x268): 52-week contribution calendar + longest streak highlight + stats
async function renderStreak(config, data, mode) {
  const p = config.colors[mode];
  const cal = data.calendar;
  const weeks = (cal.weeks || []).slice(-52);
  const longestSet = new Set(cal.longestDates || []);
  const longestIdxMap = new Map((cal.longestDates || []).map((d, i) => [d, i]));

  const levelMap = {
    NONE: 0,
    FIRST_QUARTILE: 1,
    SECOND_QUARTILE: 2,
    THIRD_QUARTILE: 3,
    FOURTH_QUARTILE: 4,
  };

  const offX = 44;
  const offY = 82;
  const cell = 13.5;
  const pitch = 16.4;
  const cellsSvg = [];

  weeks.forEach((week, wi) => {
    (week.contributionDays || []).forEach((day, di) => {
      const x = (offX + wi * pitch).toFixed(1);
      const y = (offY + di * pitch).toFixed(1);
      const lvl = levelMap[day.contributionLevel] ?? (day.contributionCount > 0 ? 2 : 0);
      const fill = p.squares[lvl];
      const isLongest = longestSet.has(day.date);

      if (isLongest) {
        const sIdx = longestIdxMap.get(day.date) || 0;
        const delay = (0.35 + sIdx * 0.14).toFixed(2);
        cellsSvg.push(
          `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${p.squares[1]}"/>` +
          `<rect class="st-lit" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${p.squares[4]}" stroke="${p.squares[3]}" stroke-width="1" style="animation-delay:${delay}s"/>`
        );
      } else {
        const dBase = ((wi / 52) * 0.9).toFixed(2);
        cellsSvg.push(
          `<rect class="st-day" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${fill}" style="animation-delay:${dBase}s"/>`
        );
      }
    });
  });

  const firstDate = weeks[0]?.contributionDays?.[0]?.date || "";
  const lastW = weeks[weeks.length - 1]?.contributionDays || [];
  const lastDate = lastW[lastW.length - 1]?.date || "";

  const totalRange = firstDate && lastDate ? `${formatDateShort(firstDate)} – ${formatDateShort(lastDate)}` : "Last 12 months";
  const longestRange =
    cal.longestStart && cal.longestEnd
      ? `${formatDateShort(cal.longestStart)} – ${formatDateShort(cal.longestEnd)}`
      : "—";
  const currentRange =
    cal.currentStart && cal.currentEnd
      ? `${formatDateShort(cal.currentStart)} – ${formatDateShort(cal.currentEnd)}`
      : "Active";

  const fmtDays = (n) => `${n} ${n === 1 ? "day" : "days"}`;
  const kpis = [
    { label: "TOTAL CONTRIBUTIONS", value: String(cal.totalContributions || 0), sub: totalRange },
    { label: "LONGEST STREAK", value: fmtDays(cal.longestStreak || 0), sub: longestRange },
    { label: "CURRENT STREAK", value: fmtDays(cal.currentStreak || 0), sub: currentRange },
  ];

  let allChars = "streak 52 weeks of contributions Sample data Less More";
  const kpiSvg = [];
  kpis.forEach((k, i) => {
    const y = 70 + i * 62;
    allChars += k.label + k.value + k.sub;
    kpiSvg.push(`
      <g transform="translate(932, ${y})">
        <rect x="0" y="0" width="304" height="52" rx="10" fill="${p.cardInner}" stroke="${p.border}" stroke-width="1"/>
        <text x="16" y="21" font-size="10.5" font-weight="700" class="t-sec">${esc(k.label)}</text>
        <text x="16" y="40" font-size="11.5" font-weight="400" class="t-sec">${esc(k.sub)}</text>
        <text x="288" y="34" text-anchor="end" font-size="20" font-weight="700" fill="${i === 1 ? p.squares[3] : p.text}">${esc(k.value)}</text>
      </g>
    `);
  });

  const fontCss = await buildFontFaceCss(allChars);
  const extraCss = `
    @keyframes dayWave {
      0%, 4% { opacity: 0.15; }
      14%, 86% { opacity: 1; }
      95%, 100% { opacity: 0.15; }
    }
    @keyframes streakLit {
      0%, 10% { opacity: 0; }
      22%, 86% { opacity: 1; }
      95%, 100% { opacity: 0; }
    }
    .st-day { opacity: 1; animation: dayWave 13s ease-in-out infinite; }
    .st-lit { opacity: 1; animation: streakLit 13s ease-in-out infinite; }
  `;

  const legendX = 740;
  const legendY = 216;
  const legendSquares = p.squares
    .map((c, i) => `<rect x="${legendX + 42 + i * 16}" y="${legendY - 10}" width="12" height="12" rx="2.5" fill="${c}"/>`)
    .join("");

  const body = `
    <rect x="44" y="32" width="11" height="11" rx="2.5" fill="${p.squares[3]}"/>
    <text x="64" y="42" font-size="14.5" font-weight="700" class="t-main">streak</text>
    <text x="130" y="42" font-size="13.5" font-weight="400" class="t-sec">52 weeks of contributions</text>
    ${data.isSample ? sampleBadge(1140, 26, p) : ""}
    ${cellsSvg.join("")}
    <text x="${legendX}" y="${legendY}" font-size="11.5" class="t-sec">Less</text>
    ${legendSquares}
    <text x="${legendX + 128}" y="${legendY}" font-size="11.5" class="t-sec">More</text>
    ${kpiSvg.join("")}
  `;

  return wrapCardSvg({
    width: 1280,
    height: 268,
    palette: p,
    fontCss,
    extraCss,
    body,
    title: "Contribution Streak",
  });
}

// 7A. PROJECTS HEADING CARD (1280x66)
async function renderProjectsHeading(config, mode) {
  const p = config.colors[mode];
  const txt = `projects live production platforms · ${config.projects.length} featured`;
  const fontCss = await buildFontFaceCss(txt);
  const squares = Array.from({ length: 6 }, (_, i) => {
    const delay = (i * 0.15).toFixed(2);
    return `<rect class="ph-sq" x="${1120 + i * 19}" y="27" width="13" height="13" rx="3" fill="${p.squares[Math.min(4, 1 + (i % 4))]}" style="animation-delay:${delay}s"/>`;
  }).join("");

  const extraCss = `
    @keyframes phPop {
      0%, 5% { opacity: 0.2; }
      18%, 84% { opacity: 1; }
      94%, 100% { opacity: 0.2; }
    }
    .ph-sq { opacity: 1; animation: phPop 11s ease-in-out infinite; }
  `;

  const body = `
    <rect x="44" y="27" width="11" height="11" rx="2.5" fill="${p.squares[3]}"/>
    <text x="64" y="38" font-size="15" font-weight="700" class="t-main">projects</text>
    <text x="150" y="38" font-size="13.5" font-weight="400" class="t-sec">live production platforms · ${config.projects.length} featured</text>
    ${squares}
  `;

  return wrapCardSvg({
    width: 1280,
    height: 66,
    palette: p,
    fontCss,
    extraCss,
    body,
    title: "Featured Projects",
  });
}

// 7B. INDIVIDUAL CLICKABLE PROJECT CARD (630x192, half width)
function wrapLines(text, maxChars = 56) {
  const words = text.split(" ");
  const lines = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length <= maxChars) {
      cur = (cur + " " + w).trim();
    } else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 2);
}

async function renderProjectCard(proj, idx, config, mode) {
  const p = config.colors[mode];
  const lines = wrapLines(proj.description, 56);
  const tags = (proj.tags || []).slice(0, 3);
  let allChars = proj.name + proj.description + proj.language + tags.join("") + "↗";

  const topSquares = Array.from({ length: 12 }, (_, i) => {
    const delay = (0.1 + idx * 0.15 + i * 0.06).toFixed(2);
    return `<rect class="pr-sq" x="${30 + i * 14}" y="18" width="9" height="4" rx="1.5" fill="${p.squares[Math.min(4, 1 + (i % 4))]}" style="animation-delay:${delay}s"/>`;
  }).join("");

  let tagX = 188;
  const tagSvgs = tags.map((tg) => {
    const w = Math.max(58, tg.length * 8.2 + 22);
    const out = `
      <rect x="${tagX}" y="138" width="${w.toFixed(0)}" height="26" rx="7" fill="${p.cardInner}" stroke="${p.border}" stroke-width="1"/>
      <text x="${(tagX + w / 2).toFixed(1)}" y="155" text-anchor="middle" font-size="11.5" font-weight="700" class="t-sec">${esc(tg)}</text>
    `;
    tagX += w + 10;
    return out;
  });

  const fontCss = await buildFontFaceCss(allChars);
  const extraCss = `
    @keyframes prSq {
      0%, 5% { opacity: 0.12; }
      18%, 84% { opacity: 1; }
      94%, 100% { opacity: 0.12; }
    }
    .pr-sq { opacity: 1; animation: prSq 11s ease-in-out infinite; }
  `;

  const body = `
    ${topSquares}
    <text x="30" y="58" font-size="19" font-weight="700" class="t-main">${esc(proj.name)}</text>
    <text x="600" y="56" text-anchor="end" font-size="18" font-weight="700" fill="${p.squares[3]}">↗</text>

    <text x="30" y="90" font-size="13.5" font-weight="400" class="t-sec">${esc(lines[0] || "")}</text>
    <text x="30" y="112" font-size="13.5" font-weight="400" class="t-sec">${esc(lines[1] || "")}</text>

    <rect x="30" y="145" width="11" height="11" rx="3" fill="${proj.languageColor || p.squares[3]}"/>
    <text x="49" y="155" font-size="13" font-weight="700" class="t-main">${esc(proj.language)}</text>
    ${tagSvgs.join("")}
  `;

  return wrapCardSvg({
    width: 630,
    height: 192,
    palette: p,
    fontCss,
    extraCss,
    body,
    title: `${proj.name} — ${proj.description}`,
  });
}

// 8. INDIVIDUAL CLICKABLE LINK BUTTON (302x104, 23% width)
async function renderLinkCard(link, idx, config, mode) {
  const p = config.colors[mode];
  const icon = getIcon(link.icon);
  const allChars = link.label + link.handle + "↗";
  const fontCss = await buildFontFaceCss(allChars);

  const squares = Array.from({ length: 4 }, (_, i) => {
    const delay = (0.1 + idx * 0.18 + i * 0.08).toFixed(2);
    return `<rect class="lk-sq" x="${234 + i * 12}" y="20" width="8" height="8" rx="2" fill="${p.squares[1 + i]}" style="animation-delay:${delay}s"/>`;
  }).join("");

  const extraCss = `
    @keyframes lkPop {
      0%, 5% { opacity: 0.18; }
      18%, 84% { opacity: 1; }
      94%, 100% { opacity: 0.18; }
    }
    .lk-sq { opacity: 1; animation: lkPop 10s ease-in-out infinite; }
  `;

  const body = `
    <rect x="20" y="24" width="52" height="52" rx="12" fill="${p.cardInner}" stroke="${p.border}" stroke-width="1"/>
    <g transform="translate(34, 38) scale(1.0)">
      <path d="${icon.path}" fill="${p.squares[3]}"/>
    </g>
    ${squares}
    <text x="88" y="47" font-size="15.5" font-weight="700" class="t-main">${esc(link.label)}</text>
    <text x="88" y="69" font-size="12" font-weight="400" class="t-sec">${esc(link.handle)}</text>
  `;

  return wrapCardSvg({
    width: 302,
    height: 104,
    palette: p,
    fontCss,
    extraCss,
    body,
    title: `${link.label} (${link.handle})`,
  });
}

// 9. FOOTER CARD (1280x118): git push origin main + square progress bar + Everything up-to-date
async function renderFooter(config, mode) {
  const p = config.colors[mode];
  const cmd = "$ git push origin main";
  const doneTxt = "Everything up-to-date";
  const fontCss = await buildFontFaceCss(cmd + doneTxt + "✓");

  const barCount = 38;
  const barX = 44;
  const barY = 66;
  const sqW = 18;
  const sqH = 18;
  const pitch = 23;

  const barSquares = Array.from({ length: barCount }, (_, i) => {
    const x = barX + i * pitch;
    const delay = (0.1 + i * 0.065).toFixed(2);
    const shadeIdx = Math.min(4, 1 + Math.floor((i / barCount) * 4));
    return (
      `<rect x="${x}" y="${barY}" width="${sqW}" height="${sqH}" rx="4" fill="${p.squares[0]}"/>` +
      `<rect class="ft-sq" x="${x}" y="${barY}" width="${sqW}" height="${sqH}" rx="4" fill="${p.squares[shadeIdx]}" style="animation-delay:${delay}s"/>`
    );
  }).join("");

  const extraCss = `
    @keyframes ftFill {
      0%, 4% { opacity: 0; }
      14%, 84% { opacity: 1; }
      94%, 100% { opacity: 0; }
    }
    @keyframes ftDone {
      0%, 26% { opacity: 0; }
      34%, 84% { opacity: 1; }
      94%, 100% { opacity: 0; }
    }
    .ft-sq { opacity: 1; animation: ftFill 11s ease-in-out infinite; }
    .ft-done { opacity: 1; animation: ftDone 11s ease-in-out infinite; }
  `;

  const body = `
    <rect x="44" y="28" width="11" height="11" rx="2.5" fill="${p.squares[3]}"/>
    <text x="64" y="39" font-size="14.5" font-weight="700" class="t-main">${esc(cmd)}</text>
    ${barSquares}
    <text class="ft-done" x="1236" y="80" text-anchor="end" font-size="15" font-weight="700" fill="${p.squares[3]}">${esc(doneTxt)} ✓</text>
  `;

  return wrapCardSvg({
    width: 1280,
    height: 118,
    palette: p,
    fontCss,
    extraCss,
    body,
    title: "git push origin main — Everything up-to-date",
  });
}

function pic(name, alt, widthAttr) {
  return `<picture>
    <source media="(prefers-color-scheme: dark)" srcset="./profile/cards/${name}-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="./profile/cards/${name}-light.svg" />
    <img src="./profile/cards/${name}-dark.svg" alt="${esc(alt)}" width="${widthAttr}" />
  </picture>`;
}

function buildReadme(config) {
  const projPairs = config.projects
    .map(
      (proj, i) =>
        `<a href="${proj.url}" target="_blank">\n  ${pic(`project-${i + 1}`, `${proj.name}: ${proj.description}`, "49%")}\n</a>`
    )
    .join("\n");

  const linkRow = config.links
    .map(
      (lk, i) =>
        `<a href="${lk.url}" target="_blank">\n  ${pic(`link-${i + 1}`, `${lk.label} — ${lk.handle}`, "23%")}\n</a>`
    )
    .join("\n");

  return `<div align="center">

${pic("header", `${config.headerName} — ${config.role}`, "100%")}

${pic("about", "About Ziad Sadawy as git log", "100%")}

${pic("stack", "Technical Stack — 16 Core Technologies", "100%")}

${pic("stats", "GitHub Activity Stats", "49%")}
${pic("languages", "Programming Languages Breakdown", "49%")}

${pic("streak", "52-Week Contribution Calendar & Streak", "100%")}

${pic("projects-heading", "Featured Projects", "100%")}

${projPairs}

${linkRow}

${pic("footer", "git push origin main — Everything up-to-date", "100%")}

</div>

<details>
<summary><strong>Explore Full Portfolio Index (Live Production Platforms &amp; 10 Open-Source Code Samples)</strong></summary>

<br/>

| Live Platform / Showcase | Live URL | Architecture &amp; Stack |
| :--- | :---: | :--- |
| [**\`2z-vip-platform\`**](https://github.com/s3dawiy/2z-vip-platform) | [2z-vip.vercel.app](https://2z-vip.vercel.app) | Cross-platform desktop suite (Win/macOS/Linux), Ed25519 signed updates &amp; Supabase RLS licensing. |
| [**\`taqdeer\`**](https://github.com/s3dawiy/taqdeer) | *Showcase* | Geospatial Real Estate Valuation ML (\`R²=0.98\`, SHAP) &amp; Egyptian Property Tax Law 196/2008 Engine. |
| [**\`tajeer-station\`**](https://github.com/s3dawiy/tajeer-station) | [tajeerstation.com](https://tajeerstation.com) | Saudi multi-portal vehicle rental ecosystem (3 synced React 19 + TS portals, Maps, FCM). |
| [**\`write-cv\`**](https://github.com/s3dawiy/write-cv) | [write-cv.vercel.app](https://write-cv.vercel.app) | Live bilingual RTL/LTR AI-assisted ATS resume builder (React 19 + Gemini AI + PDF). |
| [**\`s3dawy-portfolio\`**](https://github.com/s3dawiy/s3dawy-portfolio) | [s3dawy.vercel.app](https://s3dawy.vercel.app) | Chiaroscuro interactive developer portfolio (React 19, GSAP, Three.js, Lenis, D3). |
| [**\`lemarche-shop\`**](https://github.com/s3dawiy/lemarche-shop) | [lemarche-shop.com](https://lemarche-shop.com) | Live multi-currency Arabic RTL e-commerce store (Laravel, Botble CMS, Vue 2, Paymob, S3). |
| **Njzaabi Law Firm (UAE)** | [njzaabi.com](https://njzaabi.com) | Live UAE bilingual legal consultation &amp; booking portal (PHP 8 OOP, MySQL PDO, FPDF). |
| **S3dawy Digital Store** | [s3dawy-store.vercel.app](https://s3dawy-store.vercel.app) | Zero-leak Node.js / Express 5 API-proxied RTL storefront hardened with Helmet. |

| Open-Source Code Sample | Stack | Focus |
| :--- | :--- | :--- |
| [**\`memar-ai\`**](https://github.com/s3dawiy/memar-ai) | \`NestJS 10\` \`Next.js 15\` \`PostgreSQL RLS\` | Multi-tenant engineering supervision SaaS + Gemini AI + 112 tests. |
| [**\`black-white-odoo-pos\`**](https://github.com/s3dawiy/black-white-odoo-pos) | \`Next.js 16\` \`Python\` \`Odoo JSON-RPC\` | Table QR restaurant self-ordering app + custom Odoo POS addon. |
| [**\`kind-step\`**](https://github.com/s3dawiy/kind-step) | \`Laravel 12\` \`Stripe Cashier\` \`MySQL\` | Pediatric ADHD &amp; OCD therapy &amp; cognitive gaming SaaS (32 Controllers). |
| [**\`share-hope\`**](https://github.com/s3dawiy/share-hope) | \`Laravel 12\` \`Reverb WebSockets\` \`Paymob\` | Real-time charity fundraising &amp; QR verification receipts. |
| [**\`salla-storefronts\`**](https://github.com/s3dawiy/salla-storefronts) | \`Next.js 16\` \`React 19\` \`Tailwind v4\` | Monorepo of bespoke Arabic RTL Saudi commerce storefronts. |
| [**\`east-tek-pos\`**](https://github.com/s3dawiy/east-tek-pos) | \`Laravel 8\` \`Vue 2\` \`MySQL\` | Multi-branch POS, inventory &amp; barcode reporting (52 Controllers). |
| [**\`offgrid-ai\`**](https://github.com/s3dawiy/offgrid-ai) | \`Kotlin\` \`Jetpack Compose\` \`ONNX\` | 100% offline Android YOLOv8-seg AI image &amp; video editor. |
| [**\`smart-voice-recorder\`**](https://github.com/s3dawiy/smart-voice-recorder) | \`Kotlin\` \`LAME MP3\` \`WorkManager\` | Crash-safe Android background voice recorder with atomic recovery. |
| [**\`fund-tracker\`**](https://github.com/s3dawiy/fund-tracker) | \`React 19\` \`TypeScript\` \`SheetJS\` | Strict TypeScript fund tracking &amp; deterministic \`.xlsx\` exports. |
| [**\`donate-track-qr\`**](https://github.com/s3dawiy/donate-track-qr) | \`PHP 8\` \`MySQL PDO\` \`Endroid QR\` | Dynamic QR generation &amp; camera-scanning RTL web system. |

</details>
`;
}

function buildPreviewHtml(config) {
  const renderSection = (mode, bg, border, title) => `
    <section style="background:${bg};border:1px solid ${border};border-radius:14px;padding:24px;width:896px;margin:20px auto;box-sizing:border-box;">
      <h3 style="margin:0 0 14px 0;font-family:system-ui;color:${mode === "dark" ? "#e6edf3" : "#1f2328"};font-size:14px;">${title}</h3>
      <div style="display:flex;flex-direction:column;gap:10px;align-items:center;">
        <img src="./cards/header-${mode}.svg" style="width:100%"/>
        <img src="./cards/about-${mode}.svg" style="width:100%"/>
        <img src="./cards/stack-${mode}.svg" style="width:100%"/>
        <div style="display:flex;gap:12px;width:100%">
          <img src="./cards/stats-${mode}.svg" style="width:49.2%"/>
          <img src="./cards/languages-${mode}.svg" style="width:49.2%"/>
        </div>
        <img src="./cards/streak-${mode}.svg" style="width:100%"/>
        <img src="./cards/projects-heading-${mode}.svg" style="width:100%"/>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;width:100%">
          ${config.projects.map((_, i) => `<img src="./cards/project-${i + 1}-${mode}.svg" style="width:100%"/>`).join("")}
        </div>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;width:100%">
          ${config.links.map((_, i) => `<img src="./cards/link-${i + 1}-${mode}.svg" style="width:100%"/>`).join("")}
        </div>
        <img src="./cards/footer-${mode}.svg" style="width:100%"/>
      </div>
    </section>
  `;

  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"/><title>@${config.username} — Contribution Squares Preview</title></head>
<body style="margin:0;padding:20px;background:#010409;">
  ${renderSection("dark", "#0d1117", "#30363d", "DARK MODE — GitHub README Width (896px)")}
  ${renderSection("light", "#ffffff", "#d0d7de", "LIGHT MODE — GitHub README Width (896px)")}
</body>
</html>`;
}

async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, "utf8"));
  [font400Buf, font700Buf] = await Promise.all([fs.readFile(FONT_400_PATH), fs.readFile(FONT_700_PATH)]);

  let data;
  try {
    data = JSON.parse(await fs.readFile(DATA_PATH, "utf8"));
    console.log(`[render] Using fetched GitHub data (${data.fetchedAt})`);
  } catch {
    data = buildSampleData();
    console.log("[render] No fetched profile/data/github.json found — using Sample data.");
  }

  // Read & downsample avatar once into 40x40 greyscale pixels (using nearest-like sharp edges to avoid bright white-edge halo in dark mode)
  const avatarPath = path.join(ROOT, config.avatar);
  const portraitRgba = await sharp(avatarPath)
    .resize(40, 40, { fit: "cover", position: "attention", kernel: sharp.kernel.mitchell })
    .greyscale()
    .raw()
    .toBuffer();
  const portraitPixels = portraitRgba;

  await fs.mkdir(CARDS_DIR, { recursive: true });
  const written = [];

  for (const mode of ["dark", "light"]) {
    const files = [
      [`header-${mode}.svg`, await renderHeader(config, mode, portraitPixels)],
      [`about-${mode}.svg`, await renderAbout(config, mode)],
      [`stack-${mode}.svg`, await renderStack(config, mode)],
      [`stats-${mode}.svg`, await renderStats(config, data, mode)],
      [`languages-${mode}.svg`, await renderLanguages(config, data, mode)],
      [`streak-${mode}.svg`, await renderStreak(config, data, mode)],
      [`projects-heading-${mode}.svg`, await renderProjectsHeading(config, mode)],
      [`footer-${mode}.svg`, await renderFooter(config, mode)],
    ];

    for (let i = 0; i < config.projects.length; i++) {
      files.push([`project-${i + 1}-${mode}.svg`, await renderProjectCard(config.projects[i], i, config, mode)]);
    }
    for (let i = 0; i < config.links.length; i++) {
      files.push([`link-${i + 1}-${mode}.svg`, await renderLinkCard(config.links[i], i, config, mode)]);
    }

    for (const [fname, content] of files) {
      await fs.writeFile(path.join(CARDS_DIR, fname), content, "utf8");
      written.push(fname);
    }
  }

  await fs.writeFile(path.join(ROOT, "README.md"), buildReadme(config), "utf8");
  await fs.writeFile(path.join(__dirname, "preview.html"), buildPreviewHtml(config), "utf8");
  console.log(`[render] Rendered ${written.length} dual-theme SVGs into profile/cards/, updated README.md & profile/preview.html.`);
}

main().catch((err) => {
  console.error("[render] Error:", err);
  process.exit(1);
});
