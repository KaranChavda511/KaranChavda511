/*
 * Draws the pictures of this profile page and refreshes the project list in README.md.
 *
 *   node build.mjs            pictures → dist/, project list → README.md
 *
 * Where the facts come from, so nothing is typed twice:
 *   projects and technologies   my portfolio's own MCP server (list_projects, about_karan)
 *   newest code                 GitHub's public API
 *
 * .github/workflows/update.yml runs it once a day and puts dist/ on the branch `output`. If a source does not answer
 * or looks wrong, the script stops and yesterday's pictures stay.
 */
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import sharp from "sharp";

const SITE = "https://karan-portfolio-six-rosy.vercel.app";
const USER = "KaranChavda511";
const OUT = "dist";

/* The portfolio's colours (Daybreak). */
const C = { ink: "#34251E", brick: "#AF321E", paper: "#FFFCF5", night: "#1B1607", hill: "#2E2719", ground: "#453F2C", star: "#F4EEDC" };
const TONES = ["#FFF1AF", "#F2C7A4", "#D7C9E4", "#CCDCC4"];

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const data = async (file, type) => `data:${type};base64,${(await readFile(new URL(file, import.meta.url))).toString("base64")}`;

/* ---------- Facts ---------- */

async function ask(tool) {
  const res = await fetch(`${SITE}/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: tool, arguments: {} } }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`${tool}: the portfolio answered ${res.status}`);
  const raw = await res.text();
  const line = raw.split("\n").find((l) => l.startsWith("data: "));
  return JSON.parse(line ? line.slice(6) : raw).result.content[0].text;
}

const projects = (await ask("list_projects"))
  .split("\n")
  .map((l) => l.match(/^- (.+?) \(([a-z0-9-]+)\): (.+?) Role: .+? Status: (.+?)\. https?:\/\/\S+$/))
  .filter(Boolean)
  .map(([, title, slug, line, status]) => ({ title, slug, line, status }));
if (projects.length < 4) throw new Error(`only ${projects.length} projects understood`);

const about = await ask("about_karan");
const groups = (about.split("## Technologies")[1]?.split("##")[0] ?? "")
  .split("\n")
  .map((l) => l.match(/^- ([^:]+): (.+)$/))
  .filter(Boolean)
  .map(([, title, items]) => ({ title, items: items.replace(/\s*\([^)]*\)/g, "").split(/,\s*/) }));
if (groups.length < 4) throw new Error(`only ${groups.length} technology groups understood`);

const gh = await fetch(`https://api.github.com/users/${USER}/repos?per_page=100&sort=pushed`, {
  headers: { "user-agent": USER, ...(process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}) },
  signal: AbortSignal.timeout(30_000),
});
if (!gh.ok) throw new Error(`GitHub answered ${gh.status}`);
const titleOf = (r) => projects.find((p) => r.homepage?.endsWith(`/work/${p.slug}`))?.title ?? r.name.replace(/[-_]+/g, " ");
const day = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
const newest = (await gh.json())
  .filter((r) => !r.fork && !r.private && r.name !== USER)
  .slice(0, 3)
  .map((r) => ({ title: titleOf(r), language: r.language ?? "", when: day(r.pushed_at) }));
if (newest.length < 3) throw new Error("fewer than three public projects");

/* ---------- Drawing ---------- */

const fonts = `
  @font-face{font-family:D;src:url(${await data("art/display.woff2", "font/woff2")}) format("woff2");font-weight:200 800;font-stretch:75% 100%}
  @font-face{font-family:B;src:url(${await data("art/body.woff2", "font/woff2")}) format("woff2");font-weight:100 900}
  .d{font-family:D,Arial,sans-serif;font-weight:800;letter-spacing:-.035em}
  .b{font-family:B,Arial,sans-serif;font-weight:500}`;
const svg = (w, h, title, css, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(title)}"><style>${fonts}${css}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>${body}</svg>`;

const peek = Object.fromEntries(await Promise.all(["body", "head", "face", "eyes", "phones", "hand"].map(async (n) => [n, await data(`art/peek-${n}.webp`, "image/webp")])));

/* The character of the portfolio: breathes, blinks, looks around, and waves every 16 seconds. `w` = its width. */
const peekCss = `
  .bob{animation:breathe 4.2s ease-in-out infinite}
  .turn{transform-box:fill-box;transform-origin:50% 68%;animation:turn 16s ease-in-out infinite}
  .face{animation:face 16s ease-in-out infinite}.look{animation:look 16s ease-in-out infinite}
  .blink{transform-box:view-box;animation:blink 5.1s linear infinite}
  .rise{animation:rise 16s cubic-bezier(.3,0,.2,1) infinite}
  .wave{transform-box:fill-box;transform-origin:50% 92%;animation:wave .5s ease-in-out infinite alternate}
  @keyframes breathe{50%{transform:translateY(5px)}}
  @keyframes turn{0%,30%,100%{transform:none}42%,56%{transform:translate(-11px,4px) rotate(-2.4deg)}70%,86%{transform:translate(10px,-3px) rotate(2deg)}}
  @keyframes face{0%,30%,100%{transform:none}42%,56%{transform:translate(-17px,8px)}70%,86%{transform:translate(17px,-6px)}}
  @keyframes look{0%,29%,100%{transform:none}38%,56%{transform:translate(-9px,5px)}66%,86%{transform:translate(9px,-4px)}}
  @keyframes blink{0%,46%,49.5%,90%,93.4%,96%,100%{transform:scaleY(1)}47.7%,91.8%,94.8%{transform:scaleY(.06)}}
  @keyframes rise{0%,3%,30%,100%{transform:translateY(330px)}8%,24%{transform:none}}
  @keyframes wave{from{transform:rotate(-20deg)}to{transform:rotate(12deg)}}`;
const peekAt = (x, y, w) => {
  const h = w * 0.8;
  const layer = (n) => `<image href="${peek[n]}" width="1000" height="800"/>`;
  return `<g transform="translate(${x} ${y}) scale(${w / 1000})">
    <g class="rise"><g class="wave"><image href="${peek.hand}" x="120" y="455" width="145" height="618"/></g></g>
    <g class="bob">${layer("body")}<g class="turn">${layer("head")}<g class="face">${layer("face")}</g>
      <g class="face"><g class="look"><g class="blink" style="transform-origin:500px 324px">${layer("eyes")}</g></g></g>${layer("phones")}</g></g></g>`;
};

/* The red toy car, 232 x 196 units, wheels on y = 132. */
const carHead = await data("art/car-head.webp", "image/webp");
const carCss = `
  .wheel{transform-box:fill-box;transform-origin:center;animation:spin .9s linear infinite}
  .hop{animation:hop .45s ease-in-out infinite alternate}
  @keyframes spin{to{transform:rotate(360deg)}}@keyframes hop{to{transform:translateY(-2.5px)}}`;
const wheel = (x) => `<g transform="translate(${x} 108)"><g class="wheel"><circle r="24" fill="#2B2723"/><circle r="13" fill="#F7ECD3"/><path d="M0-13V13M-13 0H13" stroke="#2B2723" stroke-width="3.5"/></g></g>`;
const car = `<ellipse cx="114" cy="131" rx="102" ry="6" opacity=".3"/><path d="M212 74 560 34V136L212 88Z" fill="#FFF1AF" opacity=".2"/>
  <g class="hop"><path d="M36 62q-6-34 14-36h10v40z" fill="#2B2723"/><image href="${carHead}" x="48" y="-58" width="120" height="120"/><path d="M188 62 172 20" stroke="#2B2723" stroke-width="7" stroke-linecap="round"/>
  <path d="M8 82C8 66 20 60 40 58H164C192 59 214 66 220 82L222 96Q222 108 210 108H18Q8 108 8 96Z" fill="#AF321E"/><path d="M10 84H221" stroke="#FFF1AF" stroke-width="6"/><circle cx="212" cy="80" r="8" fill="#FFF1AF"/></g>${wheel(58)}${wheel(176)}`;

/* 1. The header. */
const name = (x, y, size) =>
  `<text class="d" x="${x}" y="${y}" font-size="${size}" style="font-stretch:80%" fill="${C.ink}">KARAN<tspan x="${x}" dy="${size * 0.86}" fill="${C.brick}">CHAVDA</tspan></text>`;
const words = (x, y, size, lines) => `<text class="b" x="${x}" y="${y}" font-size="${size}" fill="${C.ink}">${lines.map((l, i) => `<tspan x="${x}" dy="${i ? size * 1.32 : 0}">${esc(l)}</tspan>`).join("")}</text>`;
const HELLO = "Karan Chavda, software developer in Ahmedabad, India. Full-stack web products and the AI agents inside them.";
const header = svg(1200, 490, HELLO, peekCss, `<clipPath id="s"><rect width="1200" height="490" rx="44"/></clipPath><g clip-path="url(#s)"><rect width="1200" height="490" fill="${TONES[0]}"/>${peekAt(604, 6, 625)}</g>
  ${name(64, 170, 158)}${words(68, 368, 31, ["Software developer in Ahmedabad.", "Full-stack web products and", "the AI agents inside them."])}`);
const headerPhone = svg(600, 800, HELLO, peekCss, `<clipPath id="s"><rect width="600" height="800" rx="36"/></clipPath><g clip-path="url(#s)"><rect width="600" height="800" fill="${TONES[0]}"/>${peekAt(24, 368, 552)}</g>
  ${name(38, 142, 134)}${words(40, 312, 30, ["Software developer in Ahmedabad.", "Web products and their AI agents."])}`);

/* 2. The night road: three signs with the newest code, and the car driving past under them. */
const sky = (w, h) =>
  Array.from({ length: Math.round(w / 26) }, (_, i) => `<circle class="star" style="animation-delay:${-(i % 9) * 0.6}s" cx="${(i * 733) % w}" cy="${14 + ((i * 97) % Math.round(h * 0.5))}" r="${1.4 + (i % 3) * 0.7}" fill="${C.star}"/>`).join("");
const wavy = (w, h, y, a, p) => {
  let d = `M0 ${y}`;
  for (let x = 0; x <= w; x += 20) d += `L${x} ${(y + a * Math.sin(x / p + 0.4) + a * 0.35 * Math.sin(x / (p / 2.3))).toFixed(1)}`;
  return `${d}V${h}H0Z`;
};
/* Letter widths of the two fonts, measured once in a browser (art/widths.json): there is no browser here. */
const letters = JSON.parse(await readFile(new URL("art/widths.json", import.meta.url), "utf8"));
const wide = (text, size, face) => [...text].reduce((sum, ch) => sum + (letters[face][ch] ?? 0.6) - (face === "d" ? 0.035 : 0), 0) * size;
const fit = (text, size, width) => Math.min(size, Math.floor((size * width) / wide(text, size, "d")));
const sign = (r, i, x, y, w, h) => {
  const size = fit(r.title, 42, w - 56);
  return `<path d="M${x + w * 0.25} ${y + h - 4}V${y + h + 60}M${x + w * 0.75} ${y + h - 4}V${y + h + 60}" stroke="#6B624A" stroke-width="9"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="24" fill="${TONES[i % 4]}"/>
  <text class="d" x="${x + 28}" y="${y + h * 0.42}" font-size="${size}" fill="${C.ink}">${esc(r.title)}</text>
  <text class="b" x="${x + 28}" y="${y + h * 0.65}" font-size="24" fill="${C.ink}">${esc(r.language)}</text><text class="b" x="${x + 28}" y="${y + h * 0.86}" font-size="24" fill="${C.ink}">${esc(r.when)}</text>`;
};
const roadCss = (w) => `${carCss}
  .star{animation:twinkle 4.2s ease-in-out infinite}@keyframes twinkle{50%{opacity:.15}}
  .drive{animation:drive ${w > 700 ? 15 : 10}s linear infinite}@keyframes drive{from{transform:translateX(-640px)}to{transform:translateX(${w + 60}px)}}
  @media (prefers-reduced-motion:reduce){.drive{transform:translateX(${w * 0.42}px)}}`;
const ROAD = `My newest public code: ${newest.map((r) => `${r.title}, ${r.when}`).join("; ")}.`;
const road = (w, h, signs) => {
  const g = h - 92;
  return svg(w, h, ROAD, roadCss(w), `<clipPath id="s"><rect width="${w}" height="${h}" rx="${w > 700 ? 44 : 36}"/></clipPath><g clip-path="url(#s)"><rect width="${w}" height="${h}" fill="${C.night}"/>${sky(w, h)}
    <path d="${wavy(w, h, g - 58, 20, 150)}" fill="${C.hill}"/>${signs}
    <rect y="${g}" width="${w}" height="92" fill="${C.ground}"/><rect y="${g}" width="${w}" height="44" fill="#0F0C05"/><path d="M0 ${g + 22}H${w}" stroke="${C.star}" stroke-width="4" stroke-dasharray="34 26"/>
    <g class="drive"><g transform="translate(0 ${g + 24 - 132 * 0.92}) scale(.92)">${car}</g></g></g>`);
};
const board = road(1200, 460, newest.map((r, i) => sign(r, i, 52 + i * 372, 36, 344, 168)).join(""));
const boardPhone = road(600, 800, newest.map((r, i) => sign(r, i, 60, 44 + i * 176, 480, 152)).join(""));

/* 3. What I work with: one pastel strip per group. The logos hop one after the other, like a wave. */
const { names, icons } = JSON.parse(await readFile(new URL("art/icons.json", import.meta.url), "utf8"));
const techCss = `.logo{animation:logo 14s ease-in-out infinite}@keyframes logo{0%,3.5%,100%{transform:none}1.7%{transform:translateY(-9px)}}`;
function tech(w) {
  const desk = w > 700;
  const size = desk ? 27 : 28;
  const left = desk ? 290 : 32;
  const line = size * 1.75;
  let y = 0;
  let n = 0;
  const strips = groups.map((g, gi) => {
    const top = desk ? 0 : 58;
    let x = left;
    let row = 0;
    const marks = g.items.map((item) => {
      const icon = icons[names[item]];
      const width = (icon ? size * 1.28 : 0) + wide(item, size, "b") + size * 1.15;
      if (x + width - size * 1.15 > w - 28 && x > left) {
        x = left;
        row += 1;
      }
      const at = [x, y + top + 26 + row * line];
      x += width;
      const [, , vw, vh] = (icon?.vb ?? "0 0 24 24").split(" ").map(Number);
      return `${icon ? `<g class="logo" style="animation-delay:${(n++ * 0.11).toFixed(2)}s"><g transform="translate(${at[0]} ${at[1] + 2}) scale(${size / Math.max(vw, vh)})" fill="${C.ink}">${icon.body}</g></g>` : ""}<text class="b" x="${at[0] + (icon ? size * 1.28 : 0)}" y="${at[1] + size * 0.86}" font-size="${size}" fill="${C.ink}">${esc(item)}</text>`;
    });
    const h = top + 52 + row * line + size * 1.05;
    const strip = `<rect y="${y}" width="${w}" height="${h}" rx="24" fill="${TONES[gi % 4]}"/><text class="d" x="32" y="${y + 26 + size * 0.9}" font-size="${desk ? 32 : 36}" fill="${C.ink}">${esc(g.title)}</text>${marks.join("")}`;
    y += h + 12;
    return strip;
  });
  return svg(w, Math.ceil(y - 12), `What I work with. ${groups.map((g) => `${g.title}: ${g.items.join(", ")}`).join(". ")}.`, techCss, strips.join(""));
}

/* ---------- Files ---------- */

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
const files = { header, "header-phone": headerPhone, road: board, "road-phone": boardPhone, tech: tech(1200), "tech-phone": tech(600) };
for (const [n, s] of Object.entries(files)) await writeFile(`${OUT}/${n}.svg`, s);

/* The project cards are the portfolio's own link pictures, with round corners. */
const shown = projects.filter((p) => p.slug !== "this-portfolio");
await Promise.all(
  shown.map(async (p) => {
    const res = await fetch(`${SITE}/og/work-${p.slug}.png`, { signal: AbortSignal.timeout(30_000) });
    if (!res.ok) throw new Error(`the picture of ${p.slug} answered ${res.status}`);
    const mask = Buffer.from(`<svg width="960" height="504"><rect width="960" height="504" rx="36"/></svg>`);
    const flat = await sharp(Buffer.from(await res.arrayBuffer())).resize(960, 504).ensureAlpha().toBuffer();
    await sharp(flat).composite([{ input: mask, blend: "dest-in" }]).webp({ quality: 88 }).toFile(`${OUT}/work-${p.slug}.webp`);
  }),
);

const RAW = `https://raw.githubusercontent.com/${USER}/${USER}/output`;
const cards = shown
  .map((p) => `<a href="${SITE}/work/${p.slug}"><img src="${RAW}/work-${p.slug}.webp" width="418" alt="${esc(`${p.title}: ${p.line}`)}"></a>`)
  .join("\n");
const readme = await readFile("README.md", "utf8");
const [START, END] = ["<!-- projects:start (written by build.mjs) -->", "<!-- projects:end -->"];
if (!readme.includes(START) || !readme.includes(END)) throw new Error("README.md lost its project marks");
const next = `${readme.slice(0, readme.indexOf(START) + START.length)}\n${cards}\n${readme.slice(readme.indexOf(END))}`;
if (next !== readme) await writeFile("README.md", next);
console.log(`${shown.length} projects, ${groups.length} groups, newest: ${newest.map((r) => r.title).join(", ")}${next !== readme ? "; README.md changed" : ""}`);
