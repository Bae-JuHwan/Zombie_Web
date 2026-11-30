import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";

const source = new URL("../wwwroot/", import.meta.url);
const target = new URL("../dist/demo/", import.meta.url);

function replaceOnce(text, pattern, replacement) {
    const result = text.replace(pattern, replacement);
    if (result === text) throw new Error("Could not apply demo change for " + pattern);
    return result;
}

let html = await readFile(new URL("index.html", source), "utf8");
html = replaceOnce(html, "<title>ZombieStat · SYJ 협동전 전적</title>", "<title>ZombieStat · 전적 조회 데모</title>");
html = replaceOnce(html, "SYJ CO-OP SURVIVAL", "PORTFOLIO DEMO");
html = replaceOnce(html, /<p class="intro">.*?<\/p>/,
    '<p class="intro">가상 경기 데이터로 닉네임 검색, 클리어·실패 필터,<br>팀원별 좀비 처치와 피해량 조회를 체험할 수 있습니다.</p>');
html = replaceOnce(html, 'id="find-records">전적 검색</a>', 'id="find-records">레이븐 전적 보기</a>');
html = replaceOnce(html, 'placeholder="플레이어 닉네임"', 'placeholder="예시 닉네임 · 레이븐"');
html = replaceOnce(html, /<p>SYJ 게임을 끝내면.*?<\/p>/,
    "<p>데모에서는 레이븐, 바이퍼, 문라이트, 아이언의 예시 전적을 조회할 수 있습니다. 실제 서비스에서는 SYJ 게임 서버가 경기 종료 시 결과를 저장합니다.</p>");

let app = await readFile(new URL("app.js", source), "utf8");
app = replaceOnce(app, /async function api\(path, options\) \{[\s\S]*?\n\}/, [
    "async function api(path, options) {",
    "    options.signal.throwIfAborted();",
    '    const query = new URL(path, import.meta.url).searchParams.get("nickname");',
    '    return getDemoRecords(query ?? "");',
    "}"
].join("\n"));
app = replaceOnce(app, 'byId("find-records").addEventListener("click", () => searchInput.focus({ preventScroll: true }));',
    'byId("find-records").addEventListener("click", () => {\n    outcome.value = "";\n    load("레이븐");\n});');
app = 'import { getDemoRecords } from "./demo-records.js";\n' + app;

await mkdir(target, { recursive: true });
await Promise.all([
    writeFile(new URL("index.html", target), html),
    writeFile(new URL("app.js", target), app),
    writeFile(new URL(".nojekyll", target), ""),
    copyFile(new URL("styles.css", source), new URL("styles.css", target)),
    copyFile(new URL("hero.webp", source), new URL("hero.webp", target)),
    copyFile(new URL("records.mjs", import.meta.url), new URL("demo-records.js", target))
]);
console.log("ZombieStat demo generated in dist/demo/");
