
const byId = id => document.getElementById(id);
const number = new Intl.NumberFormat("ko-KR");
const date = new Intl.DateTimeFormat("ko-KR", { dateStyle: "medium", timeStyle: "short" });
const matches = byId("matches");
const searchInput = byId("nickname");
const outcome = byId("outcome");
const more = byId("more");
const reset = byId("reset");
const metrics = byId("metrics");
let records = null;
let request;
let visibleCount = 8;
let searchNickname = "";

function node(tag, className, content) {
    const result = document.createElement(tag);
    if (className) result.className = className;
    if (content !== undefined) result.textContent = content;
    return result;
}

function formatTime(seconds) {
    return Math.floor(seconds / 60) + "분 " + (seconds % 60) + "초";
}

async function api(path, options) {
    const response = await fetch(path, { cache: "no-store", ...options });
    if (!response.ok) throw new Error("HTTP " + response.status);
    return response.json();
}

function showMessage(text, retry) {
    const message = node("div", "message");
    message.append(node("p", "", text));
    if (retry) {
        const button = node("button", "button outline", "다시 불러오기");
        button.addEventListener("click", retry);
        message.append(button);
    }
    matches.replaceChildren(message);
}

async function load(nickname = searchNickname) {
    const query = nickname;
    searchNickname = query;
    searchInput.value = query;
    request?.abort();
    const pending = new AbortController();
    request = pending;
    records = null;
    visibleCount = 8;
    reset.hidden = !query;
    byId("list-title").textContent = query ? query + "님의 전적" : "최근 경기";
    more.hidden = true;
    metrics.hidden = true;
    matches.setAttribute("aria-busy", "true");
    showMessage("경기 기록을 불러오는 중입니다.");
    const path = query ? "/api/player?" + new URLSearchParams({ nickname: query }) : "/api/match";
    try {
        const result = await api(path, { signal: pending.signal });
        if (pending !== request) return;
        records = result;
        if (result.nickname) byId("list-title").textContent = result.nickname + "님의 전적";
        render();
    } catch (error) {
        if (pending === request && error.name !== "AbortError") {
            showMessage("전적을 불러오지 못했습니다. 서버 연결을 확인하고 다시 시도해 주세요.", () => load(query));
        }
    } finally {
        if (pending === request) matches.setAttribute("aria-busy", "false");
    }
}

function render() {
    if (!records) return;
    const filtered = records.matches.filter(match => !outcome.value || match.cleared === (outcome.value === "clear"));
    metrics.hidden = records.playerId == null || !records.matches.length;
    if (!metrics.hidden) {
        const totals = records.matches.reduce((sum, match) => {
            const self = match.players.find(player => player.playerId === records.playerId);
            sum.cleared += Number(match.cleared);
            sum.kills += self?.zombieKills ?? 0;
            sum.damage += self?.damage ?? 0;
            return sum;
        }, { cleared: 0, kills: 0, damage: 0 });
        metrics.replaceChildren(...[
            ["경기", number.format(records.matches.length)],
            ["클리어율", Math.round(totals.cleared / records.matches.length * 100) + "%"],
            ["좀비 처치", number.format(totals.kills)],
            ["총 피해량", number.format(totals.damage)]
        ].map(([label, value]) => {
            const metric = node("div", "metric");
            metric.append(node("span", "", label), node("strong", "", value));
            return metric;
        }));
    }

    more.hidden = filtered.length <= visibleCount;
    if (!filtered.length) {
        showMessage(records.matches.length ? "선택한 조건에 해당하는 경기가 없습니다." :
            searchNickname ? "이 닉네임으로 저장된 경기 기록이 없습니다." : "아직 저장된 경기가 없습니다.");
        return;
    }
    const existingOpen = new Set([...matches.querySelectorAll("details[open]")].map(item => item.dataset.id));
    matches.replaceChildren(...filtered.slice(0, visibleCount).map(match => matchCard(match, existingOpen)));
}

function matchCard(match, existingOpen) {
    const details = node("details", "match");
    details.dataset.id = match.matchId;
    details.open = existingOpen.has(details.dataset.id);
    const head = node("summary");
    const badge = node("span", match.cleared ? "badge" : "badge fail", match.cleared ? "클리어" : "실패");
    const desc = node("span");
    const label = "SYJ 협동전 #" + match.matchId;
    const metadata = [match.players.length + "인"];
    if (match.recordedAt) metadata.push(date.format(new Date(match.recordedAt)));
    desc.append(node("span", "match-title", label), node("span", "match-meta", metadata.join(" · ")));
    const chevron = node("span", "chevron");
    chevron.setAttribute("aria-hidden", "true");
    head.append(badge, desc, node("span", "match-time", formatTime(match.playTime)), chevron);

    const table = node("table");
    table.setAttribute("aria-label", label + " 참가자 기록");
    const header = table.createTHead().insertRow();
    for (const title of ["플레이어", "처치", "피해량"]) {
        const column = node("th", "", title);
        column.scope = "col";
        header.append(column);
    }
    const body = table.createTBody();
    for (const player of match.players) {
        const row = body.insertRow();
        if (player.playerId === records.playerId) row.classList.add("self");
        const playerLink = node("button", "text-button", player.nickname);
        playerLink.type = "button";
        playerLink.addEventListener("click", () => {
            outcome.value = "";
            byId("records").scrollIntoView();
            searchInput.focus({ preventScroll: true });
            load(player.nickname);
        });
        row.insertCell().append(playerLink);
        row.insertCell().textContent = number.format(player.zombieKills);
        row.insertCell().textContent = number.format(player.damage);
    }
    details.append(head, table);
    return details;
}

byId("search-form").addEventListener("submit", event => {
    event.preventDefault();
    if (!searchInput.value.trim()) {
        searchInput.setCustomValidity("닉네임을 입력해 주세요.");
        searchInput.reportValidity();
        return;
    }
    outcome.value = "";
    load(searchInput.value.trim());
});
searchInput.addEventListener("input", () => searchInput.setCustomValidity(""));
reset.addEventListener("click", () => {
    outcome.value = "";
    load("");
    searchInput.focus();
});
outcome.addEventListener("change", () => {
    visibleCount = 8;
    render();
});
more.addEventListener("click", () => {
    const previous = visibleCount;
    visibleCount += 8;
    render();
    matches.querySelectorAll("summary")[previous]?.focus();
});

byId("refresh").addEventListener("click", () => load());
byId("find-records").addEventListener("click", () => searchInput.focus({ preventScroll: true }));
load();

