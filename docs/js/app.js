// js/app.js

// Ожидается, что перед этим подключён js/config.js,
// который определяет GLOBAL_INDEX_URL, USE_DRIVE, UI_VERSION и REFRESH_INTERVAL_MS.

// ========== DOM ==========
const dom = {
    arenaName: document.getElementById("arenaName"),
    gameDate: document.getElementById("gameDate"),
    gameId: document.getElementById("gameId"),
    gameStatus: document.getElementById("gameStatus"),
    teamRedName: document.getElementById("teamRedName"),
    teamWhiteName: document.getElementById("teamWhiteName"),
    teamRedScore: document.getElementById("teamRedScore"),
    teamWhiteScore: document.getElementById("teamWhiteScore"),
    rosterRedTitle: document.getElementById("rosterRedTitle"),
    rosterWhiteTitle: document.getElementById("rosterWhiteTitle"),
    rosterRed: document.getElementById("rosterRed"),
    rosterWhite: document.getElementById("rosterWhite"),
    eventsList: document.getElementById("eventsList"),
    eventsTitle: document.getElementById("eventsTitle"),
    stateMessage: document.getElementById("stateMessage"),
    uiVersion: document.getElementById("uiVersion"),
    fsToggle: document.getElementById("fsToggle"),

    // нижнее меню
    menuFinished: document.getElementById("menuFinished"),
    menuBombardiers: document.getElementById("menuBombardiers"),
    menuSnipers: document.getElementById("menuSnipers"),
    menuWins: document.getElementById("menuWins"),
    menuRatings: document.getElementById("menuRatings"),
    menuArchive: document.getElementById("menuArchive"),
    menuAllTime: document.getElementById("menuAllTime"),

    // модалка
    modalBackdrop: document.getElementById("modalBackdrop"),
    modalTitle: document.getElementById("modalTitle"),
    modalContent: document.getElementById("modalContent"),
    modalOkButton: document.getElementById("modalOkButton")
};

if (dom.uiVersion) {
    dom.uiVersion.textContent =
        " | Интерфейс " + UI_VERSION +
        " | Источник: " + (USE_DRIVE ? "Raspberry Pi (index.json)" : "локальный index.json");
}

// ========== БАЗОВЫЙ URL ДЛЯ ДАННЫХ ==========

function computeDataBaseUrl(indexUrl) {
    if (!indexUrl) return "";
    try {
        const u = new URL(indexUrl, window.location.href);
        const path = u.pathname.replace(/\/[^/]*$/, "/");
        return u.origin + path;
    } catch (_) {
        const idx = indexUrl.lastIndexOf("/");
        if (idx === -1) return "";
        return indexUrl.slice(0, idx + 1);
    }
}

const DATA_BASE_URL = computeDataBaseUrl(GLOBAL_INDEX_URL);

function buildUrl(pathOrUrl) {
    let url = pathOrUrl;

    if (!/^https?:\/\//i.test(pathOrUrl)) {
        const base = DATA_BASE_URL || "";
        const sep = base.endsWith("/") ? "" : "/";
        url = base + sep + pathOrUrl.replace(/^\/+/, "");
    }

    const separator = url.includes("?") ? "&" : "?";
    return url + separator + "t=" + Date.now();
}

async function fetchJson(pathOrUrl) {
    const url = buildUrl(pathOrUrl);
    const response = await fetch(url, { cache: "no-store" });

    if (!response.ok) {
        throw new Error("HTTP " + response.status + " при загрузке " + url);
    }

    return await response.json();
}

// ========== ГЛОБАЛЬНЫЙ ИНДЕКС ==========

let lastGlobalIndex = null;

async function ensureGlobalIndex() {
    if (lastGlobalIndex) return lastGlobalIndex;
    if (!GLOBAL_INDEX_URL) {
        throw new Error("Не настроен GLOBAL_INDEX_URL до index.json.");
    }
    lastGlobalIndex = await fetchJson(GLOBAL_INDEX_URL);
    return lastGlobalIndex;
}

function getCurrentSeasonEntry(indexData) {
    const seasons = Array.isArray(indexData.seasons) ? indexData.seasons : [];
    if (seasons.length === 0) return null;

    const currentId = indexData.currentSeason;
    let season = getSeasonEntry(indexData, currentId);
    if (!season) {
        season = seasons[0];
    }
    return season;
}

function getSeasonEntry(indexData, seasonId) {
    const seasons = Array.isArray(indexData.seasons) ? indexData.seasons : [];
    return seasons.find(season => season.id === seasonId) || null;
}

function seasonLabel(season) {
    if (!season) return "";
    return season.name || (season.id ? "Сезон " + season.id : "Сезон");
}

// ========== ФОРМАТЫ ДАТ ==========

const MONTHS_RU = [
    "января", "февраля", "марта", "апреля", "мая", "июня",
    "июля", "августа", "сентября", "октября", "ноября", "декабря"
];

function formatDateOnly(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    const day = d.getDate();
    const month = MONTHS_RU[d.getMonth()] || "";
    const year = d.getFullYear();
    return day + " " + month + " " + year + " года";
}

function formatDateTime(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleString("ru-RU", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}

// ========== ВСПОМОГАТЕЛЬНЫЕ ==========

function setStatus(finished, hasStarted) {
    if (!dom.gameStatus) return;
    dom.gameStatus.classList.remove("status-finished", "status-live", "status-scheduled");
    if (finished) {
        dom.gameStatus.classList.add("status-finished");
        dom.gameStatus.textContent = "Матч завершён";
    } else if (hasStarted) {
        dom.gameStatus.classList.add("status-live");
        dom.gameStatus.textContent = "Идёт матч";
    } else {
        dom.gameStatus.classList.add("status-scheduled");
        dom.gameStatus.textContent = "Матч запланирован";
    }
}

function computeScore(data) {
    if (data.finalScore &&
        typeof data.finalScore.RED === "number" &&
        typeof data.finalScore.WHITE === "number") {
        return {
            red: data.finalScore.RED,
            white: data.finalScore.WHITE
        };
    }
    if (Array.isArray(data.goals) && data.goals.length > 0) {
        const last = data.goals[data.goals.length - 1];
        if (last.scoreAfter && typeof last.scoreAfter === "string") {
            const parts = last.scoreAfter.split(":");
            const red = parseInt(parts[0], 10);
            const white = parseInt(parts[1], 10);
            if (!isNaN(red) && !isNaN(white)) {
                return { red, white };
            }
        }
    }
    return { red: 0, white: 0 };
}

function setEventsTitle(title) {
    if (dom.eventsTitle) {
        dom.eventsTitle.textContent = title;
    }
}

function resetEventsListClasses() {
    if (!dom.eventsList) return;
    dom.eventsList.classList.remove("leaders-table", "finished-list");
}

// ========== РЕНДЕР ТАБЛО ==========

function renderScoreboardBase(data) {
    if (dom.arenaName) {
        dom.arenaName.textContent = data.arena || "Хоккейное табло";
    }
    if (dom.gameDate) {
        dom.gameDate.textContent = formatDateOnly(data.date);
    }
    if (dom.gameId) {
        dom.gameId.textContent = "";
    }

    const teams = data.teams || {};
    const red = teams.RED || {};
    const white = teams.WHITE || {};

    const redName = red.name || "Красные";
    const whiteName = white.name || "Белые";

    if (dom.teamRedName) dom.teamRedName.textContent = redName;
    if (dom.teamWhiteName) dom.teamWhiteName.textContent = whiteName;
    if (dom.rosterRedTitle) dom.rosterRedTitle.textContent = redName;
    if (dom.rosterWhiteTitle) dom.rosterWhiteTitle.textContent = whiteName;

    const score = computeScore(data);
    if (dom.teamRedScore) dom.teamRedScore.textContent = score.red;
    if (dom.teamWhiteScore) dom.teamWhiteScore.textContent = score.white;

    if (dom.rosterRed) {
        dom.rosterRed.innerHTML = "";
        (red.players || []).forEach(p => {
            const li = document.createElement("li");
            li.textContent = p;
            dom.rosterRed.appendChild(li);
        });
    }

    if (dom.rosterWhite) {
        dom.rosterWhite.innerHTML = "";
        (white.players || []).forEach(p => {
            const li = document.createElement("li");
            li.textContent = p;
            dom.rosterWhite.appendChild(li);
        });
    }

    // --- Расширенная логика статуса матча ---
    const finished = !!data.finished;

    // Есть ли хотя бы один гол
    const hasGoals = Array.isArray(data.goals) && data.goals.length > 0;

    // Есть ли хотя бы один игрок в любом составе
    const hasLineups =
        (Array.isArray(red.players) && red.players.length > 0) ||
        (Array.isArray(white.players) && white.players.length > 0);

    // Матч считается начавшимся, если есть гол ИЛИ уже появились составы
    const hasStarted = hasGoals || hasLineups;

    setStatus(finished, hasStarted);
    // ----------------------------------------

    return { redName, whiteName };
}

// ========== ПРОТОКОЛ ==========

function buildProtocolEvents(data, redName, whiteName, target) {
    if (!target) return;

    const events = [];

    if (Array.isArray(data.rosterChanges)) {
        data.rosterChanges.forEach(rc => {
            events.push({
                type: "roster",
                order: typeof rc.order === "number" ? rc.order : 0,
                raw: rc
            });
        });
    }

    if (Array.isArray(data.goals)) {
        data.goals.forEach(g => {
            events.push({
                type: "goal",
                order: typeof g.order === "number" ? g.order : 0,
                raw: g
            });
        });
    }

    events.sort((a, b) => a.order - b.order);

    target.innerHTML = "";
    if (events.length === 0) {
        target.textContent = "Событий пока нет.";
        return;
    }

    events.forEach((ev, index) => {
        const row = document.createElement("div");
        row.className = "event-row";

        const orderCell = document.createElement("div");
        orderCell.className = "event-order";
        orderCell.textContent = (index + 1) + ".";

        const scoreCell = document.createElement("div");
        const descCell = document.createElement("div");
        descCell.className = "event-desc";

        if (ev.type === "goal") {
            const g = ev.raw;
            const teamName = g.team === "RED" ? redName :
                g.team === "WHITE" ? whiteName : (g.team || "Команда");

            const tag = document.createElement("span");
            tag.className = "event-tag " +
                (g.team === "RED" ? "goal-red" : "goal-white");
            tag.textContent = "Гол";

            // Собираем ассистов без undefined и пустых значений
            const assists = [];
            if (g.assist1 && g.assist1 !== "undefined") assists.push(g.assist1);
            if (g.assist2 && g.assist2 !== "undefined") assists.push(g.assist2);

            const assistsText = assists.length
                ? " (передачи: " + assists.join(", ") + ")"
                : "";

            const line = document.createElement("span");
            line.innerHTML =
                "<strong>" + teamName + "</strong>: " +
                (g.scorer || "Неизвестный игрок") +
                assistsText;

            descCell.appendChild(tag);
            descCell.appendChild(document.createTextNode(" "));
            descCell.appendChild(line);

            scoreCell.className = "event-score " + (g.team === "RED" ? "red" : "white");
            scoreCell.textContent = g.scoreAfter || "";
        } else if (ev.type === "roster") {
            const rc = ev.raw;
            const tag = document.createElement("span");
            tag.className = "event-tag roster";
            tag.textContent = "Состав";

            const toTeamName = rc.toTeam === "RED" ? redName :
                rc.toTeam === "WHITE" ? whiteName : (rc.toTeam || "команда");

            const line = document.createElement("span");
            line.innerHTML =
                (rc.player || "Игрок") + " перешёл в <strong>" + toTeamName + "</strong>";

            descCell.appendChild(tag);
            descCell.appendChild(document.createTextNode(" "));
            descCell.appendChild(line);

            scoreCell.className = "event-score";
            scoreCell.textContent = "";
        }

        row.appendChild(orderCell);
        row.appendChild(scoreCell);
        row.appendChild(descCell);
        target.appendChild(row);
    });
}

function renderProtocol(data, redName, whiteName) {
    resetEventsListClasses();
    setEventsTitle("Протокол матча");
    buildProtocolEvents(data, redName, whiteName, dom.eventsList);
}

// ========== МОДАЛЬНЫЕ ОКНА ==========

const modalHistory = [];

function updateModalButton() {
    if (!dom.modalOkButton) return;
    dom.modalOkButton.textContent = modalHistory.length > 0 ? "Назад" : "ОК";
}

function prepareModalView() {
    if (!dom.modalBackdrop || !dom.modalContent) return;

    if (!dom.modalBackdrop.classList.contains("visible")) {
        modalHistory.length = 0;
        return;
    }

    const scrollTop = dom.modalContent.scrollTop;
    const content = document.createDocumentFragment();
    while (dom.modalContent.firstChild) {
        content.appendChild(dom.modalContent.firstChild);
    }

    modalHistory.push({
        title: dom.modalTitle ? dom.modalTitle.textContent : "",
        content,
        scrollTop,
    });
}

function openModal(title) {
    if (!dom.modalBackdrop) return;
    if (dom.modalTitle) {
        dom.modalTitle.textContent = title || "";
    }
    dom.modalBackdrop.classList.add("visible");
    if (dom.modalContent) {
        dom.modalContent.scrollTop = 0;
    }
    updateModalButton();
}

function closeModal() {
    if (!dom.modalBackdrop) return;

    if (modalHistory.length > 0 && dom.modalContent) {
        const previous = modalHistory.pop();
        dom.modalContent.innerHTML = "";
        dom.modalContent.appendChild(previous.content);
        if (dom.modalTitle) {
            dom.modalTitle.textContent = previous.title;
        }
        dom.modalContent.scrollTop = previous.scrollTop;
        updateModalButton();
        return;
    }

    dom.modalBackdrop.classList.remove("visible");
    if (dom.modalContent) {
        dom.modalContent.innerHTML = "";
    }
    modalHistory.length = 0;
    updateModalButton();
}

if (dom.modalOkButton) {
    dom.modalOkButton.addEventListener("click", closeModal);
}

if (dom.modalBackdrop) {
    dom.modalBackdrop.addEventListener("click", (e) => {
        if (e.target === dom.modalBackdrop) {
            closeModal();
        }
    });
}

// ========== ЗАВЕРШЁННЫЕ ИГРЫ ==========

function renderFinishedList(indexData, container, onGameClick) {
    const target = container || dom.modalContent;
    if (!target) return;

    target.innerHTML = "";

    const games = Array.isArray(indexData.games) ? indexData.games.slice() : [];

    // от старой к новой
    games.sort((a, b) => {
        const da = new Date(a.date || 0).getTime();
        const db = new Date(b.date || 0).getTime();
        return da - db;
    });

    if (games.length === 0) {
        target.textContent = "Завершённых игр пока нет.";
        return;
    }

    const wrapper = document.createElement("div");
    wrapper.className = "finished-table-wrapper";

    const table = document.createElement("table");
    table.className = "finished-table";

    const thead = document.createElement("thead");
    const headRow = document.createElement("tr");

    function addTh(text) {
        const th = document.createElement("th");
        th.textContent = text;
        headRow.appendChild(th);
    }

    addTh("№");
    addTh("Дата");
    addTh("Команды");
    addTh("Счёт");

    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");

    games.forEach((g, index) => {
        const tr = document.createElement("tr");

        if (typeof onGameClick === "function" && g.file) {
            tr.classList.add("clickable");
            tr.addEventListener("click", () => onGameClick(g));
        }

        const dateStr = formatDateOnly(g.date);
        const arena = g.arena || "";
        const teamRed = g.teamRed || "Красные";
        const teamWhite = g.teamWhite || "Белые";

        const scoreRed = typeof g.scoreRed === "number" ? g.scoreRed : "?";
        const scoreWhite = typeof g.scoreWhite === "number" ? g.scoreWhite : "?";

        function addTd(text) {
            const td = document.createElement("td");
            td.textContent = text;
            tr.appendChild(td);
        }

        addTd(index + 1);
        addTd(dateStr + (arena ? " — " + arena : ""));
        addTd(teamRed + " — " + teamWhite);
        addTd(scoreRed + ":" + scoreWhite);

        tbody.appendChild(tr);
    });

    table.appendChild(tbody);
    wrapper.appendChild(table);
    target.appendChild(wrapper);
}

async function showFinishedGameProtocol(gameEntry) {
    if (!gameEntry || !gameEntry.file) return;

    try {
        if (dom.stateMessage) {
            dom.stateMessage.classList.remove("error");
            dom.stateMessage.classList.add("loading");
            dom.stateMessage.textContent = "Загрузка протокола игры...";
        }

        const gameData = await fetchJson(gameEntry.file);

        const teams = gameData.teams || {};
        const redTeam = teams.RED || {};
        const whiteTeam = teams.WHITE || {};

        const redName = redTeam.name || gameEntry.teamRed || "Красные";
        const whiteName = whiteTeam.name || gameEntry.teamWhite || "Белые";

        const score = computeScore(gameData);

        const container = dom.modalContent;
        if (!container) return;

        prepareModalView();
        container.innerHTML = "";

        // верхний блок: дата + арена
        const meta = document.createElement("div");
        meta.className = "modal-game-meta";
        const dateStr = formatDateTime(gameData.date || gameEntry.date || "");
        const arena = gameData.arena || gameEntry.arena || "";
        meta.textContent = (dateStr ? dateStr + " — " : "") + arena;
        container.appendChild(meta);

        // блок со счётом и названиями / составами
        const summary = document.createElement("div");
        summary.className = "modal-game-summary";

        const scoreLine = document.createElement("div");
        scoreLine.className = "modal-game-scoreline";

        const teamRedBlock = document.createElement("div");
        teamRedBlock.className = "modal-team-block red";

        const teamWhiteBlock = document.createElement("div");
        teamWhiteBlock.className = "modal-team-block white";

        const redNameEl = document.createElement("div");
        redNameEl.className = "modal-team-name";
        redNameEl.textContent = redName;

        const whiteNameEl = document.createElement("div");
        whiteNameEl.className = "modal-team-name";
        whiteNameEl.textContent = whiteName;

        const scoreEl = document.createElement("div");
        scoreEl.className = "modal-big-score";
        scoreEl.textContent = score.red + " : " + score.white;

        teamRedBlock.appendChild(redNameEl);
        teamWhiteBlock.appendChild(whiteNameEl);

        scoreLine.appendChild(teamRedBlock);
        scoreLine.appendChild(scoreEl);
        scoreLine.appendChild(teamWhiteBlock);

        summary.appendChild(scoreLine);

        // составы
        const rostersWrapper = document.createElement("div");
        rostersWrapper.className = "modal-rosters";

        const redRosterCol = document.createElement("div");
        const whiteRosterCol = document.createElement("div");

        const redRosterTitle = document.createElement("div");
        redRosterTitle.className = "modal-roster-title red";
        redRosterTitle.textContent = redName;

        const whiteRosterTitle = document.createElement("div");
        whiteRosterTitle.className = "modal-roster-title white";
        whiteRosterTitle.textContent = whiteName;

        const redList = document.createElement("ul");
        redList.className = "modal-roster-list";
        (redTeam.players || []).forEach(p => {
            const li = document.createElement("li");
            li.textContent = p;
            redList.appendChild(li);
        });

        const whiteList = document.createElement("ul");
        whiteList.className = "modal-roster-list";
        (whiteTeam.players || []).forEach(p => {
            const li = document.createElement("li");
            li.textContent = p;
            whiteList.appendChild(li);
        });

        redRosterCol.appendChild(redRosterTitle);
        redRosterCol.appendChild(redList);

        whiteRosterCol.appendChild(whiteRosterTitle);
        whiteRosterCol.appendChild(whiteList);

        rostersWrapper.appendChild(redRosterCol);
        rostersWrapper.appendChild(whiteRosterCol);

        summary.appendChild(rostersWrapper);

        container.appendChild(summary);

        // протокол
        const list = document.createElement("div");
        list.className = "events-list protocol-list";
        buildProtocolEvents(gameData, redName, whiteName, list);
        container.appendChild(list);

        openModal("Протокол игры");

        if (dom.stateMessage) {
            dom.stateMessage.classList.remove("loading");
            dom.stateMessage.textContent = "";
        }
    } catch (e) {
        console.error(e);
        if (dom.stateMessage) {
            dom.stateMessage.classList.remove("loading");
            dom.stateMessage.classList.add("error");
            dom.stateMessage.textContent =
                "Ошибка загрузки протокола завершённой игры: " + e.message;
        }
    }
}

async function showFinishedGames(seasonOverride) {
    try {
        if (dom.stateMessage) {
            dom.stateMessage.classList.remove("error");
            dom.stateMessage.classList.add("loading");
            dom.stateMessage.textContent = "Загрузка завершённых игр...";
        }

        const indexData = await ensureGlobalIndex();
        const season = seasonOverride || getCurrentSeasonEntry(indexData);
        if (!season || !season.finishedIndex) {
            throw new Error("Для текущего сезона не указан finishedIndex.");
        }

        const finishedData = await fetchJson(season.finishedIndex);

        if (dom.modalContent) {
            prepareModalView();
            dom.modalContent.innerHTML = "";
            renderFinishedList(finishedData, dom.modalContent, (game) => {
                showFinishedGameProtocol(game);
            });
        }

        openModal("Завершённые игры — " + seasonLabel(season));

        if (dom.stateMessage) {
            dom.stateMessage.classList.remove("loading");
            dom.stateMessage.textContent = "";
        }
    } catch (e) {
        console.error(e);
        if (dom.stateMessage) {
            dom.stateMessage.classList.remove("loading");
            dom.stateMessage.classList.add("error");
            dom.stateMessage.textContent =
                "Ошибка загрузки завершённых игр: " + e.message;
        }
    }
}

// ========== ЛИДЕРЫ ==========

const PANEL_MODE = {
    LEADERS_POINTS: "leaders_points",
    LEADERS_GOALS: "leaders_goals",
    LEADERS_WINS: "leaders_wins",
    LEADERS_RATINGS: "leaders_ratings"
};

function renderLeaders(statsData, mode, container) {
    const target = container || dom.modalContent || dom.eventsList;
    if (!target) return;

    const players = Array.isArray(statsData.players) ? statsData.players.slice() : [];

    players.forEach(p => {
        p.games = Number(p.games || 0);
        p.goals = Number(p.goals || 0);
        p.assists = Number(p.assists || 0);
        p.points = Number(p.points || (p.goals + p.assists));
        p.wins = Number(p.wins || 0);
        p.draws = Number(p.draws || 0);   // ничьи
        p.losses = Number(p.losses || 0); // поражения
    });

    if (mode === PANEL_MODE.LEADERS_POINTS) {
        players.sort((a, b) =>
            b.points - a.points ||
            b.goals - a.goals ||
            a.name.localeCompare(b.name, "ru")
        );
    } else if (mode === PANEL_MODE.LEADERS_GOALS) {
        players.sort((a, b) =>
            b.goals - a.goals ||
            b.points - a.points ||
            a.name.localeCompare(b.name, "ru")
        );
    } else {
        // Лидеры по победам:
        // 1) больше побед
        // 2) меньше поражений  (важно: при равенстве побед выше тот, у кого меньше losses)
        // 3) больше ничьих
        // 4) больше матчей
        // 5) имя
        players.sort((a, b) =>
            b.wins - a.wins ||
            a.losses - b.losses ||
            b.draws - a.draws ||
            b.games - a.games ||
            a.name.localeCompare(b.name, "ru")
        );
    }

    target.innerHTML = "";

    if (players.length === 0) {
        target.textContent = "Статистика игроков пока недоступна.";
        return;
    }

    const wrapper = document.createElement("div");
    wrapper.className = "leaders-table-wrapper";

    const table = document.createElement("table");
    table.className = "leaders-table";

    const thead = document.createElement("thead");
    const headRow = document.createElement("tr");

    function addTh(text) {
        const th = document.createElement("th");
        th.textContent = text;
        headRow.appendChild(th);
    }

    if (mode === PANEL_MODE.LEADERS_POINTS) {
        addTh("№");
        addTh("Игрок");
        addTh("Очки");
        addTh("Голы");
        addTh("Передачи");
        addTh("Матчи");
        addTh("Очки/матч");      // НОВОЕ: среднее количество очков за матч
    } else if (mode === PANEL_MODE.LEADERS_GOALS) {
        addTh("№");
        addTh("Игрок");
        addTh("Голы");
        addTh("Матчи");
        addTh("Голы/матч");      // НОВОЕ: среднее количество голов за матч
    } else {
        // Количество побед: с ничьими и поражениями
        addTh("№");
        addTh("Игрок");
        addTh("Матчи");
        addTh("Победы");
        addTh("Ничьи");
        addTh("Поражения");
    }

    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");

    players.forEach((p, index) => {
        const tr = document.createElement("tr");

        function addTd(text) {
            const td = document.createElement("td");
            td.textContent = text;
            tr.appendChild(td);
        }

        if (mode === PANEL_MODE.LEADERS_POINTS) {
            const ptsPerGame = p.games > 0 ? (p.points / p.games).toFixed(2) : "—";

            addTd(index + 1);
            addTd(p.name || "Без имени");
            addTd(p.points);
            addTd(p.goals);
            addTd(p.assists);
            addTd(p.games);
            addTd(ptsPerGame);   // НОВОЕ: вывод очков за матч
        } else if (mode === PANEL_MODE.LEADERS_GOALS) {
            const goalsPerGame = p.games > 0 ? (p.goals / p.games).toFixed(2) : "—";

            addTd(index + 1);
            addTd(p.name || "Без имени");
            addTd(p.goals);
            addTd(p.games);
            addTd(goalsPerGame); // НОВОЕ: вывод голов за матч
        } else {
            addTd(index + 1);
            addTd(p.name || "Без имени");
            addTd(p.games);
            addTd(p.wins);
            addTd(p.draws);
            addTd(p.losses);
        }

        tbody.appendChild(tr);
    });

    table.appendChild(tbody);
    wrapper.appendChild(table);
    target.appendChild(wrapper);
}

function renderRatingsTable(rows, container, options) {
    const target = container || dom.modalContent;
    if (!target) return;

    const opts = options || {};
    const append = !!opts.append;

    if (!append) {
        target.innerHTML = "";
    }

    if (!Array.isArray(rows) || rows.length === 0) {
        if (!append) {
            target.textContent = "Рейтинг игроков пока недоступен.";
        }
        return;
    }

    const wrapper = document.createElement("div");
    wrapper.className = "leaders-table-wrapper";

    const table = document.createElement("table");
    table.className = "leaders-table";

    const thead = document.createElement("thead");
    const headRow = document.createElement("tr");

    function addTh(text) {
        const th = document.createElement("th");
        th.textContent = text;
        headRow.appendChild(th);
    }

    addTh("№");
    addTh("Игрок");
    addTh("Рейтинг");
    addTh("База");
    addTh("Сезон");

    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");

    rows.forEach((r, index) => {
        const tr = document.createElement("tr");

        function addTd(text) {
            const td = document.createElement("td");
            td.textContent = text;
            tr.appendChild(td);
        }

        addTd(index + 1);
        addTd(r.name);
        addTd(r.total);
        addTd(r.base);
        addTd(r.delta);

        tbody.appendChild(tr);
    });

    table.appendChild(tbody);
    wrapper.appendChild(table);
    target.appendChild(wrapper);
}

async function fetchRatingPlayerStatus(seasonId) {
    const url = buildUrl("base_roster/player_status.json");
    const response = await fetch(url, { cache: "no-store" });
    if (response.status === 404) return null;
    if (!response.ok) {
        throw new Error("HTTP " + response.status + " при загрузке статусов игроков");
    }

    const { seasons } = await response.json();
    if (!seasons || typeof seasons !== "object" || Array.isArray(seasons)) {
        throw new Error("Некорректный справочник статусов игроков.");
    }
    const knownSeasons = Object.keys(seasons).filter(id => id <= seasonId).sort();
    const statusSeason = knownSeasons[knownSeasons.length - 1];
    if (statusSeason === undefined) return new Map();
    const players = seasons[statusSeason];
    if (!Array.isArray(players)) {
        throw new Error("Некорректный список статусов сезона.");
    }

    const statusById = new Map();
    for (const player of players) {
        if (!player || !Number.isSafeInteger(player.user_id) || player.user_id <= 0 ||
            typeof player.is_guest !== "boolean" || statusById.has(player.user_id)) {
            throw new Error("Некорректный статус игрока.");
        }
        statusById.set(player.user_id, player.is_guest);
    }
    return statusById;
}


async function showRatings(seasonOverride) {
    try {
        if (dom.stateMessage) {
            dom.stateMessage.classList.remove("error");
            dom.stateMessage.classList.add("loading");
            dom.stateMessage.textContent = "Загрузка рейтинга игроков...";
        }

        const indexData = await ensureGlobalIndex();
        const season = seasonOverride || getCurrentSeasonEntry(indexData);
        if (!season || !season.playersStats) {
            throw new Error("Для текущего сезона не указан playersStats.");
        }

        // 1) Кто играл в сезоне (по статистике)
        const statsData = await fetchJson(season.playersStats);
        const playersStats = Array.isArray(statsData.players) ? statsData.players : [];

        const playedNames = new Set();
        playersStats.forEach(ps => {
            const name = (ps && ps.name) ? String(ps.name) : "";
            if (!name) return;

            const gamesPlayed = Number(ps.games || 0);
            if (gamesPlayed > 0) {
                playedNames.add(name);
            }
        });

        const ratingsPath = season.ratings ||
            (season.id === indexData.currentSeason ? "base_roster/ratings.json" : "");
        if (!ratingsPath) {
            throw new Error("Для выбранного сезона не сохранён рейтинг игроков.");
        }

        // 2) Текущий рейтинг или финальный снимок рейтинга архивного сезона
        const [ratingsData, statusById] = await Promise.all([
            fetchJson(ratingsPath),
            fetchRatingPlayerStatus(season.id)
        ]);
        const ratingPlayers = Array.isArray(ratingsData.players) ? ratingsData.players : [];

        // Собираем карту рейтингов по full_name
        const ratingByName = new Map();
        ratingPlayers.forEach(rp => {
            const name = (rp && rp.full_name) ? String(rp.full_name) : "";
            if (!name) return;

            const base = Number(rp.base_rating || 0);
            const delta = Number(rp.season_delta || 0);
            const total = base + delta;

            const user_id =
                (rp && rp.user_id !== undefined && rp.user_id !== null) ? Number(rp.user_id) : null;
            // До публикации справочника доступна прежняя база со знаковыми ID.
            const isGuest = statusById === null
                ? (user_id ?? 0) < 0
                : statusById.get(user_id) ?? null;

            ratingByName.set(name, { name, base, delta, total, isGuest });
        });

        // 3) В текущем сезоне показываем весь стартовый рейтинг.
        // Для архивных сезонов сохраняем список только сыгравших игроков.
        const rows = [];
        const namesToShow = season.id === indexData.currentSeason
            ? ratingByName.keys()
            : playedNames;
        for (const name of namesToShow) {
            const r = ratingByName.get(name);
            if (!r) continue;
            rows.push(r);
        }

        // 4) Сортировка: total desc -> base desc -> delta desc -> name
        rows.sort((a, b) =>
            (b.total - a.total) ||
            (b.base - a.base) ||
            (b.delta - a.delta) ||
            a.name.localeCompare(b.name, "ru")
        );

        const homeRows = rows.filter(r => r.isGuest === false);
        const guestRows = rows.filter(r => r.isGuest === true);
        const unknownRows = rows.filter(r => r.isGuest === null);

        if (dom.modalContent) {
            prepareModalView();
            dom.modalContent.innerHTML = "";

            renderRatingsTable(homeRows, dom.modalContent, { append: rows.length > 0 });

            for (const [title, group] of [
                ["Гостевые игроки", guestRows],
                ["Статус игрока уточняется", unknownRows]
            ]) {
                if (group.length === 0) continue;
                const h = document.createElement("div");
                h.textContent = title;
                h.style.margin = "12px 0 6px";
                h.style.fontWeight = "700";
                dom.modalContent.appendChild(h);

                renderRatingsTable(group, dom.modalContent, { append: true });
            }
        }

        openModal("Рейтинг игроков — " + seasonLabel(season));

        if (dom.stateMessage) {
            dom.stateMessage.classList.remove("loading");
            dom.stateMessage.textContent = "";
        }
    } catch (e) {
        console.error(e);
        if (dom.stateMessage) {
            dom.stateMessage.classList.remove("loading");
            dom.stateMessage.classList.add("error");
            dom.stateMessage.textContent =
                "Ошибка загрузки рейтинга игроков: " + e.message;
        }
    }
}


async function showLeaders(mode, seasonOverride) {
    const label =
        mode === PANEL_MODE.LEADERS_POINTS ? "Загрузка лучших бомбардиров..." :
        mode === PANEL_MODE.LEADERS_GOALS ? "Загрузка лучших снайперов..." :
        "Загрузка лидеров по победам...";

    try {
        if (dom.stateMessage) {
            dom.stateMessage.classList.remove("error");
            dom.stateMessage.classList.add("loading");
            dom.stateMessage.textContent = label;
        }

        const indexData = await ensureGlobalIndex();
        const season = seasonOverride || getCurrentSeasonEntry(indexData);
        if (!season || !season.playersStats) {
            throw new Error("Для текущего сезона не указан playersStats.");
        }

        const statsData = await fetchJson(season.playersStats);

        if (dom.modalContent) {
            prepareModalView();
            dom.modalContent.innerHTML = "";
            renderLeaders(statsData, mode, dom.modalContent);
        }

        if (mode === PANEL_MODE.LEADERS_POINTS) {
            openModal("Бомбардиры — " + seasonLabel(season));
        } else if (mode === PANEL_MODE.LEADERS_GOALS) {
            openModal("Снайперы — " + seasonLabel(season));
        } else {
            openModal("Победы — " + seasonLabel(season));
        }

        if (dom.stateMessage) {
            dom.stateMessage.classList.remove("loading");
            dom.stateMessage.textContent = "";
        }
    } catch (e) {
        console.error(e);
        if (dom.stateMessage) {
            dom.stateMessage.classList.remove("loading");
            dom.stateMessage.classList.add("error");
            dom.stateMessage.textContent =
                "Ошибка загрузки статистики игроков: " + e.message;
        }
    }
}

// ========== АРХИВ СЕЗОНОВ И СТАТИСТИКА ЗА ВСЁ ВРЕМЯ ==========

function createArchiveAction(label, action) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "archive-action";
    button.textContent = label;
    button.addEventListener("click", action);
    return button;
}

async function showSeasonArchive() {
    try {
        const indexData = await ensureGlobalIndex();
        const seasons = (Array.isArray(indexData.seasons) ? indexData.seasons : [])
            .filter(season => season.id !== indexData.currentSeason)
            .sort((a, b) => String(b.id).localeCompare(String(a.id), "ru"));

        if (!dom.modalContent) return;
        prepareModalView();
        dom.modalContent.innerHTML = "";

        if (seasons.length === 0) {
            dom.modalContent.textContent = "Архивных сезонов пока нет.";
        }

        seasons.forEach(season => {
            const card = document.createElement("section");
            card.className = "archive-season-card";

            const title = document.createElement("h3");
            title.textContent = seasonLabel(season);
            card.appendChild(title);

            const actions = document.createElement("div");
            actions.className = "archive-actions";
            actions.appendChild(createArchiveAction("Матчи", () => showFinishedGames(season)));
            actions.appendChild(createArchiveAction(
                "Бомбардиры",
                () => showLeaders(PANEL_MODE.LEADERS_POINTS, season)
            ));
            actions.appendChild(createArchiveAction(
                "Снайперы",
                () => showLeaders(PANEL_MODE.LEADERS_GOALS, season)
            ));
            actions.appendChild(createArchiveAction(
                "Победы",
                () => showLeaders(PANEL_MODE.LEADERS_WINS, season)
            ));
            if (season.ratings) {
                actions.appendChild(createArchiveAction("Рейтинг", () => showRatings(season)));
            }

            card.appendChild(actions);
            dom.modalContent.appendChild(card);
        });

        openModal("Архив сезонов");
    } catch (error) {
        console.error(error);
        if (dom.stateMessage) {
            dom.stateMessage.classList.add("error");
            dom.stateMessage.textContent = "Ошибка загрузки архива: " + error.message;
        }
    }
}

function renderAllTimeStats(statsData, container) {
    const players = Array.isArray(statsData.players) ? statsData.players.slice() : [];
    players.forEach(player => {
        player.games = Number(player.games || 0);
        player.goals = Number(player.goals || 0);
        player.assists = Number(player.assists || 0);
        player.points = Number(player.points || (player.goals + player.assists));
        player.wins = Number(player.wins || 0);
        player.draws = Number(player.draws || 0);
        player.losses = Number(player.losses || 0);
    });
    players.sort((a, b) =>
        b.points - a.points ||
        b.goals - a.goals ||
        a.name.localeCompare(b.name, "ru")
    );

    container.innerHTML = "";
    if (players.length === 0) {
        container.textContent = "Общая статистика пока недоступна.";
        return;
    }

    const wrapper = document.createElement("div");
    wrapper.className = "leaders-table-wrapper";
    const table = document.createElement("table");
    table.className = "leaders-table all-time-table";

    const thead = document.createElement("thead");
    const headRow = document.createElement("tr");
    ["№", "Игрок", "Матчи", "Голы", "Передачи", "Очки", "Победы", "Ничьи", "Поражения"]
        .forEach(label => {
            const th = document.createElement("th");
            th.textContent = label;
            headRow.appendChild(th);
        });
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");
    players.forEach((player, index) => {
        const row = document.createElement("tr");
        [
            index + 1,
            player.name || "Без имени",
            player.games,
            player.goals,
            player.assists,
            player.points,
            player.wins,
            player.draws,
            player.losses,
        ].forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });
        tbody.appendChild(row);
    });
    table.appendChild(tbody);
    wrapper.appendChild(table);
    container.appendChild(wrapper);
}

async function showAllTimeStats() {
    try {
        const indexData = await ensureGlobalIndex();
        if (!indexData.allTimeStats) {
            throw new Error("В индексе не указан файл общей статистики.");
        }
        const statsData = await fetchJson(indexData.allTimeStats);
        if (dom.modalContent) {
            prepareModalView();
            renderAllTimeStats(statsData, dom.modalContent);
        }
        openModal("Статистика за всё время");
    } catch (error) {
        console.error(error);
        if (dom.stateMessage) {
            dom.stateMessage.classList.add("error");
            dom.stateMessage.textContent = "Ошибка загрузки общей статистики: " + error.message;
        }
    }
}

// ========== АКТИВНАЯ ИГРА ==========

let firstActiveLoad = true;

async function loadAndRenderActiveGame() {
    try {
        if (firstActiveLoad && dom.stateMessage) {
            dom.stateMessage.classList.remove("error");
            dom.stateMessage.classList.add("loading");
            dom.stateMessage.textContent = "Загрузка активной игры...";
        }

        const indexData = await ensureGlobalIndex();
        const season = getCurrentSeasonEntry(indexData);
        if (!season || !season.activeGame) {
            throw new Error("В глобальном индексе не найден текущий сезон или activeGame.");
        }

        const gameData = await fetchJson(season.activeGame);

        const names = renderScoreboardBase(gameData);
        renderProtocol(gameData, names.redName, names.whiteName);

        if (dom.stateMessage) {
            dom.stateMessage.classList.remove("error", "loading");
            dom.stateMessage.textContent = "";
        }

        firstActiveLoad = false;
    } catch (e) {
        console.error(e);
        if (/HTTP 404\b/.test(e.message)) {
            if (dom.stateMessage) {
                dom.stateMessage.classList.remove("error", "loading");
                dom.stateMessage.textContent = "Активный матч пока не создан";
            }
            if (dom.gameStatus) {
                dom.gameStatus.classList.remove("status-finished", "status-live");
                dom.gameStatus.classList.add("status-scheduled");
                dom.gameStatus.textContent = "Матч не начат";
            }
            firstActiveLoad = false;
            return;
        }
        if (dom.stateMessage) {
            dom.stateMessage.classList.remove("loading");
            dom.stateMessage.classList.add("error");
            dom.stateMessage.textContent =
                "Ошибка загрузки активной игры: " + e.message;
        }
    }
}

// ========== ОБРАБОТЧИКИ МЕНЮ ==========

if (dom.menuFinished) {
    dom.menuFinished.addEventListener("click", () => {
        showFinishedGames();
    });
}

if (dom.menuBombardiers) {
    dom.menuBombardiers.addEventListener("click", () => {
        showLeaders(PANEL_MODE.LEADERS_POINTS);
    });
}

if (dom.menuSnipers) {
    dom.menuSnipers.addEventListener("click", () => {
        showLeaders(PANEL_MODE.LEADERS_GOALS);
    });
}

if (dom.menuWins) {
    dom.menuWins.addEventListener("click", () => {
        showLeaders(PANEL_MODE.LEADERS_WINS);
    });
}

if (dom.menuRatings) {
    dom.menuRatings.addEventListener("click", () => {
        showRatings();
    });
}

if (dom.menuArchive) {
    dom.menuArchive.addEventListener("click", () => {
        showSeasonArchive();
    });
}

if (dom.menuAllTime) {
    dom.menuAllTime.addEventListener("click", () => {
        showAllTimeStats();
    });
}

// ========== СТАРТ ЭКРАНА ==========

const scoreboardPreviewEnabled =
    new URLSearchParams(window.location.search).get("preview") === "scoreboard";
const seasonSplashEnabled =
    typeof SEASON_SPLASH_ENABLED !== "undefined" &&
    SEASON_SPLASH_ENABLED &&
    !scoreboardPreviewEnabled;
const seasonSplash = document.getElementById("seasonSplash");
const scoreboardPage = document.getElementById("scoreboardPage");

if (seasonSplashEnabled) {
    document.body.classList.add("season-splash-active");
    if (seasonSplash) seasonSplash.hidden = false;
    if (scoreboardPage) scoreboardPage.hidden = true;
} else {
    if (seasonSplash) seasonSplash.hidden = true;
    if (scoreboardPage) scoreboardPage.hidden = false;

    loadAndRenderActiveGame();
    setInterval(() => {
        loadAndRenderActiveGame();
    }, REFRESH_INTERVAL_MS);
}

// ========== ПОЛНОЭКРАННЫЙ РЕЖИМ ==========

function isFullscreen() {
    return !!document.fullscreenElement;
}

async function enterFullscreen() {
    const el = document.documentElement;
    if (el.requestFullscreen) {
        try { await el.requestFullscreen(); } catch (_) {}
    }
}

async function exitFullscreen() {
    if (document.exitFullscreen && isFullscreen()) {
        try { await document.exitFullscreen(); } catch (_) {}
    }
}

async function toggleFullscreen() {
    if (isFullscreen()) {
        await exitFullscreen();
    } else {
        await enterFullscreen();
    }
}

if (dom.fsToggle) {
    dom.fsToggle.addEventListener("click", toggleFullscreen);
}

// авто-fullscreen не включаем специально
