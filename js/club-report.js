// Club report pieces shared by the Officer Hub (student leaders) and the view-only
// club reports on advisor and admin dashboards. One copy, so both always show the same numbers.
(function () {
  const db = window.MockDB;
  const { el, fmt, tile, badge, columnChart, downloadCsv, tiles, button, table } = UI;
  const ATTENDED = `<svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14"><circle cx="7" cy="7" r="6" fill="currentColor"/></svg>`;
  const MISSED = `<svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14"><circle cx="7" cy="7" r="5.25" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>`;

  /** Stat tiles plus the attendance-by-event chart. */
  function overview(club) {
    const stats = db.clubStats(club.id);
    const parts = [
      tiles(
        tile("Members", String(stats.members), stats.pending ? `${stats.pending} pending approval` : "Registered members"),
        tile("Active members", String(stats.activeMembers), "Last 31 days or last 2 events", "ok"),
        tile("Avg. attendance", fmt.pct(stats.attendanceRate), stats.avgAttendance === null ? "No events this semester" : `${stats.avgAttendance.toFixed(1)} per event`),
        tile("Retention", fmt.pct(stats.retention), "Came back from last semester"),
      ),
    ];
    const perEvent = db.eventAttendance(club.id);
    if (perEvent.length) {
      parts.push(
        columnChart({
          title: `Attendance by event, ${db.currentTerm()?.name ?? "this semester"}`,
          valueName: "checked in",
          data: perEvent.map(({ event, count }) => ({ label: fmt.date.format(event.start), tooltip: `${event.title} · ${fmt.date.format(event.start)}`, value: count })),
        }),
      );
    } else {
      parts.push(el("p", "muted-text", "No events held this semester."));
    }
    return parts;
  }

  /** Roster × last 8 events, 12 rows at a time. */
  function attendance(club) {
    const matrix = db.attendanceMatrix(club.id, 8);
    const box = el("div", "subsection");
    box.append(el("h3", "h3-sub", "Attendance, last 8 events"));
    if (!matrix.rows.length) {
      box.append(el("p", "muted-text", "No registered members yet."));
      return box;
    }
    const LIMIT = 12;
    let showAll = false;
    const holder = el("div", "full-width");
    const toggle = button("", "btn-neutral btn-sm no-print");
    function draw() {
      const rows = showAll ? matrix.rows : matrix.rows.slice(0, LIMIT);
      holder.replaceChildren(
        table(
          [
            { label: "Member", render: (r) => r.user.name },
            { label: "Role", render: (r) => r.roleLabel },
            ...matrix.events.map((e, i) => ({
              label: fmt.date.format(e.start),
              num: true,
              render: (r) => {
                const mark = el("span", r.marks[i] ? "mark mark-yes" : "mark mark-no");
                mark.innerHTML = r.marks[i] ? ATTENDED : MISSED;
                mark.append(el("span", "sr-only", r.marks[i] ? "Attended" : "Missed"));
                return mark;
              },
            })),
            { label: "Status", render: (r) => badge(r.active ? "ok" : "muted", r.active ? "Active" : "Not active") },
          ],
          rows,
          { caption: `Attendance for ${club.name}` },
        ),
      );
      toggle.textContent = showAll ? "Show fewer" : `Show all ${matrix.rows.length} members`;
      toggle.hidden = matrix.rows.length <= LIMIT;
    }
    toggle.addEventListener("click", () => {
      showAll = !showAll;
      draw();
    });
    draw();
    box.append(holder, toggle);
    return box;
  }

  /** Leaders with their officer-training status. */
  function leadership(club) {
    return table(
      [
        { label: "Name", render: (l) => l.user.name },
        { label: "Role", render: (l) => l.roleLabel },
        {
          label: "Officer training",
          render: (l) =>
            l.role === "advisor" ? el("span", "muted-text", "Not required") : l.trainingStatus === "pending" ? badge("warn", `Pending · due ${fmt.date.format(l.trainingDue)}`) : badge("ok", "Complete"),
        },
      ],
      db.clubLeaders(club.id),
      { caption: `Leadership of ${club.name}` },
    );
  }

  function exportAttendance(club) {
    const { events, rows } = db.attendanceMatrix(club.id, 50);
    const header = ["Member", "Email", "Role", "Active", ...events.map((e) => `${fmt.date.format(e.start)} ${e.title}`)];
    const body = rows.map((r) => [r.user.name, r.user.email, r.roleLabel, r.active ? "Yes" : "No", ...r.marks.map((m) => (m ? 1 : 0))]);
    downloadCsv(`${club.name.replace(/[^a-z0-9]+/gi, "-")}-attendance.csv`, [header, ...body]);
  }

  window.ClubReport = { overview, attendance, leadership, exportAttendance };
})();
