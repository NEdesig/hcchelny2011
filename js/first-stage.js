(() => {
  "use strict";

  const db = window.supabaseClient;
  const $ = id => document.getElementById(id);

  const awardLabels = {
    top_scorer: "Лучший бомбардир",
    top_goal_scorer: "Лучший снайпер",
    top_assist: "Лучший ассистент",
    plus_minus: "Лучший плюс/минус",
    top_defenseman: "Лучший бомбардир среди защитников"
  };

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  function formatDate(value) {
    if (!value) return "Дата не указана";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return esc(value);
    }

    return new Intl.DateTimeFormat("ru-RU", {
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    }).format(date);
  }

  function renderStandings(rows) {
    const body = $("firstStageStandings");

    if (!rows.length) {
      body.innerHTML =
        '<tr><td colspan="10">Турнирная таблица пока не заполнена</td></tr>';
      return;
    }

    body.innerHTML = rows.map(row => `
      <tr>
        <td>${Number(row.place || 0)}</td>
        <td>${esc(row.team_name)}</td>
        <td>${Number(row.games || 0)}</td>
        <td>${Number(row.wins || 0)}</td>
        <td>${Number(row.wins_ot || 0)}</td>
        <td>${Number(row.wins_so || 0)}</td>
        <td>${Number(row.losses || 0)}</td>
        <td>${Number(row.losses_ot || 0)}</td>
        <td>${Number(row.losses_so || 0)}</td>
        <td><strong>${Number(row.points || 0)}</strong></td>
      </tr>
    `).join("");
  }

  function renderMatches(rows) {
    const container = $("firstStageMatches");

    if (!rows.length) {
      container.innerHTML =
        '<p class="empty-state">Результаты матчей пока не добавлены</p>';
      return;
    }

    container.innerHTML = rows.map(match => {
      const hasScore =
        match.home_score !== null &&
        match.home_score !== undefined &&
        match.away_score !== null &&
        match.away_score !== undefined;

      const score = hasScore
        ? `${esc(match.home_score)} : ${esc(match.away_score)}`
        : "— : —";

      return `
        <article class="first-stage-match">
          <div class="first-stage-match-meta">
            <time>${formatDate(match.match_date)}</time>
            ${match.round
              ? `<span>${esc(match.round)}</span>`
              : ""}
          </div>

          <div class="first-stage-match-scoreline">
            <strong>${esc(match.home_team || "Хозяева")}</strong>
            <span class="first-stage-score">${score}</span>
            <strong>${esc(match.away_team || "Гости")}</strong>
          </div>

          ${match.venue
            ? `<p class="first-stage-match-note">${esc(match.venue)}</p>`
            : ""}

          ${match.notes
            ? `<p class="first-stage-match-note">${esc(match.notes)}</p>`
            : ""}
        </article>
      `;
    }).join("");
  }

  function renderAwards(rows) {
    const container = $("firstStageAwards");

    if (!rows.length) {
      container.innerHTML =
        '<p class="empty-state">Индивидуальные итоги пока не добавлены</p>';
      return;
    }

    const ordered = Object.keys(awardLabels)
      .map(type => rows.find(row => row.award_type === type))
      .filter(Boolean);

    container.innerHTML = ordered.map(award => {
      let valueLabel = "Очки";

      if (award.award_type === "plus_minus") {
        valueLabel = "Показатель";
      } else if (award.award_type === "top_goal_scorer") {
        valueLabel = "Голы";
      } else if (award.award_type === "top_assist") {
        valueLabel = "Передачи";
      }

      const hasValue =
        award.stat_value !== null &&
        award.stat_value !== undefined &&
        award.stat_value !== "";

      const meta = [
        award.player_number !== null &&
        award.player_number !== undefined
          ? `№ ${esc(award.player_number)}`
          : "",
        award.position ? esc(award.position) : "",
        award.team_name ? esc(award.team_name) : ""
      ].filter(Boolean).join(" · ");

      return `
        <article class="first-stage-award">
          <span class="first-stage-award-label">
            ${esc(awardLabels[award.award_type] || "Номинация")}
          </span>

          <h3>${esc(award.player_name || "Игрок не указан")}</h3>

          ${meta ? `<p>${meta}</p>` : ""}

          ${hasValue
            ? `<span class="first-stage-award-value">
                ${valueLabel}: <strong>${esc(award.stat_value)}</strong>
              </span>`
            : ""}
        </article>
      `;
    }).join("");
  }

  async function loadArchive() {
    const loading = $("archiveLoading");
    const unavailable = $("archiveUnavailable");
    const content = $("archiveContent");

    if (!db) {
      loading.hidden = true;
      unavailable.hidden = false;
      unavailable.textContent =
        "Не удалось подключиться к базе данных.";
      return;
    }

    try {
      const { data: archive, error } = await db
        .from("first_stage_archives")
        .select("*")
        .eq("is_published", true)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) throw error;

      loading.hidden = true;

      if (!archive) {
        unavailable.hidden = false;
        return;
      }

      $("archiveTitle").textContent =
        archive.title || "Первый этап";

      $("archiveSubtitle").textContent = [
        archive.competition,
        archive.season
      ].filter(Boolean).join(" · ") || "Архив соревнования";

      if (archive.description) {
        $("archiveDescription").textContent = archive.description;
        $("archiveDescription").hidden = false;
      }

      const [
        standingsResult,
        matchesResult,
        awardsResult
      ] = await Promise.all([
        db.from("first_stage_standings")
          .select("*")
          .eq("archive_id", archive.id)
          .order("place", { ascending: true }),

        db.from("first_stage_matches")
          .select("*")
          .eq("archive_id", archive.id)
          .order("match_date", { ascending: true }),

        db.from("first_stage_awards")
          .select("*")
          .eq("archive_id", archive.id)
      ]);

      if (standingsResult.error) throw standingsResult.error;
      if (matchesResult.error) throw matchesResult.error;
      if (awardsResult.error) throw awardsResult.error;

      renderStandings(standingsResult.data || []);
      renderMatches(matchesResult.data || []);
      renderAwards(awardsResult.data || []);

      content.hidden = false;

    } catch (error) {
      console.error("Ошибка загрузки архива:", error);

      loading.hidden = true;
      unavailable.hidden = false;
      unavailable.textContent =
        "Не удалось загрузить архив. Попробуйте обновить страницу.";
    }
  }

  function setupMenu() {
    const menu = $("mobileMenu");
    const button = $("menuButton");
    const close = $("menuClose");

    function hideMenu() {
      menu.classList.remove("open");
      menu.setAttribute("aria-hidden", "true");
      button.setAttribute("aria-expanded", "false");
      document.body.classList.remove("menu-open");
    }

    button.addEventListener("click", () => {
      menu.classList.add("open");
      menu.setAttribute("aria-hidden", "false");
      button.setAttribute("aria-expanded", "true");
      document.body.classList.add("menu-open");
    });

    close.addEventListener("click", hideMenu);

    menu.addEventListener("click", event => {
      if (event.target === menu) hideMenu();
    });

    menu.querySelectorAll("a").forEach(link => {
      link.addEventListener("click", hideMenu);
    });

    document.addEventListener("keydown", event => {
      if (event.key === "Escape") hideMenu();
    });
  }

  $("footerYear").textContent = new Date().getFullYear();

  setupMenu();
  loadArchive();
})();
