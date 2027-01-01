/* scripts/steps.mjs writes this file from the step-diagrams library. */
{
function esc(t) {
  return String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function stepStates(steps) {
  const states = [];
  let carried = { texts: {}, lists: {}, tables: {}, failed: [], stopped: [], hidden: [], filled: [] };
  for (const step of steps) {
    carried = {
      texts: { ...carried.texts, ...(step.texts || {}) },
      lists: { ...carried.lists, ...(step.lists || {}) },
      tables: { ...carried.tables, ...(step.tables || {}) },
      failed: step.failed || carried.failed,
      stopped: step.stopped || carried.stopped,
      hidden: step.hidden || carried.hidden,
      filled: step.filled || carried.filled,
    };
    const active = (step.active || []).map(entry => ({ id: entry.replace(/<$/, ""), reverse: entry.endsWith("<") }));
    states.push({ ...step, ...carried, active });
  }
  return states;
}

function partState(state, id, optional) {
  const active = state.active.some(a => a.id === id);
  return {
    active,
    failed: state.failed.includes(id),
    stopped: state.stopped.includes(id),
    filled: state.filled.includes(id),
    hidden: state.hidden.includes(id) || (optional && !active),
  };
}

function listItemsSvg(items, list) {
  if (!items.length) return `<text x="${list.x}" y="${list.y}" class="t-small">${esc(list.empty)}</text>`;
  return items.map((item, i) => {
    const text = typeof item === "string" ? item : item.text;
    const style = typeof item === "string" ? "" : " t-" + item.style;
    return `<text x="${list.x}" y="${list.y + i * list.gap}" class="t-${list.style}${style}">${esc(text)}</text>`;
  }).join("");
}

function tableRowsSvg(rows, table) {
  const top = table.y + 28;
  if (!rows.length) return `<text x="${table.x}" y="${top}" class="t-small">${esc(table.empty)}</text>`;
  return rows.map((row, r) => row.map((cell, c) => {
    const styled = cell !== null && typeof cell === "object";
    const style = styled && cell.style ? " t-" + cell.style : "";
    return `<text x="${table.columns[c].x}" y="${top + r * table.gap}" class="t-${table.columns[c].style}${style}">${esc(styled ? cell.text : cell)}</text>`;
  }).join("")).join("");
}

function badgeSvg(kind, x, y) {
  if (kind === "crash") {
    return `<g class="badge crash"><circle cx="${x}" cy="${y}" r="10"/><path d="M${x + 1.5} ${y - 6.5} L${x - 4} ${y + 1} H${x} L${x - 1.5} ${y + 6.5} L${x + 4} ${y - 1} H${x} Z"/></g>`;
  }
  return `<g class="badge lost"><circle cx="${x}" cy="${y}" r="9"/><path d="M${x - 4} ${y - 4} L${x + 4} ${y + 4} M${x + 4} ${y - 4} L${x - 4} ${y + 4}"/></g>`;
}

function messageSvg(text, x, y) {
  const w = String(text).length * 6 + 12;
  return `<g class="message"><rect x="${x - w / 2}" y="${y - 8}" width="${w}" height="16" rx="8"/><text x="${x}" y="${y + 3.5}" text-anchor="middle">${esc(text)}</text></g>`;
}

function dotSvg(path, reverse, message) {
  const backwards = reverse ? ' keyPoints="1;0" keyTimes="0;1" calcMode="linear"' : "";
  const token = message ? messageSvg(message, 0, 0) : '<circle class="dot" r="4.5"/>';
  return `<g class="moving">${token}<animateMotion dur="1.3s" repeatCount="indefinite" path="${path}"${backwards}/></g>`;
}

function mountDiagram(root, steps) {
  const reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const STEP_MS = 5600;
  const control = key => root.querySelector('[data-control="' + key + '"]');
  const states = stepStates(steps);

  let index = 0, timer = null, shown = null;

  function render(animate) {
    const s = states[index], prev = animate ? shown : null;

    root.querySelectorAll("[data-id]").forEach(el => {
      const part = partState(s, el.dataset.id, el.dataset.optional === "true");
      for (const name of ["active", "failed", "stopped", "filled"]) el.classList.toggle(name, part[name]);
      if (part.hidden) el.setAttribute("hidden", "");
      else el.removeAttribute("hidden");
    });

    root.querySelectorAll("[data-text]").forEach(el => {
      const id = el.dataset.text, value = s.texts[id] ?? el.dataset.value ?? "";
      const before = prev ? prev.texts[id] ?? el.dataset.value ?? "" : value;
      el.textContent = value;
      el.classList.toggle("changed", before !== value);
    });

    root.querySelectorAll("[data-list]").forEach(g => {
      const id = g.dataset.list, items = s.lists[id] || [];
      const list = { x: +g.dataset.x, y: +g.dataset.y, gap: +g.dataset.gap, style: g.dataset.style, empty: g.dataset.empty };
      g.innerHTML = listItemsSvg(items, list);
      g.classList.toggle("changed", !!prev && JSON.stringify(prev.lists[id] || []) !== JSON.stringify(items));
    });

    root.querySelectorAll("[data-table]").forEach(g => {
      const id = g.dataset.table, rows = s.tables[id] || [];
      g.innerHTML = tableRowsSvg(rows, JSON.parse(g.dataset.layout));
      g.classList.toggle("changed", !!prev && JSON.stringify(prev.tables[id] || []) !== JSON.stringify(rows));
    });

    root.querySelectorAll("[data-arrow]").forEach(g => {
      const entry = s.active.find(a => a.id === g.dataset.id);
      const edge = g.querySelector(".edge");
      const message = entry && (s.messages || {})[g.dataset.id];
      const middle = g.dataset.middle.split(" ").map(Number);
      g.querySelector(".dots").innerHTML = !entry ? "" : !reduce ? dotSvg(edge.getAttribute("d"), entry.reverse, message) : message ? messageSvg(message, ...middle) : "";
    });

    root.querySelectorAll("[data-badge]").forEach(g => {
      const id = g.dataset.badge, kind = (s.badges || {})[id];
      const entry = s.active.find(a => a.id === id);
      const place = (entry && entry.reverse ? g.dataset.backward : g.dataset.forward).split(" ").map(Number);
      g.innerHTML = kind && !s.hidden.includes(id) ? badgeSvg(kind, ...place) : "";
    });

    control("step").textContent = `Step ${index + 1} of ${states.length}`;
    control("phase").textContent = s.phase || "";
    control("phase").classList.toggle("warning", !!s.warning);
    control("text").textContent = s.text || "";
    control("status").textContent = s.status || "";
    control("previous").disabled = index === 0;
    control("next").disabled = index === states.length - 1;
    shown = s;
  }

  function go(next) {
    index = Math.max(0, Math.min(states.length - 1, next));
    render(true);
  }

  function setPlaying(on) {
    clearInterval(timer);
    timer = null;
    if (on) timer = setInterval(() => go(index === states.length - 1 ? 0 : index + 1), STEP_MS);
    control("play").textContent = on ? "Pause" : "Play";
  }

  control("play").addEventListener("click", () => {
    if (timer) return setPlaying(false);
    if (index === states.length - 1) go(0);
    setPlaying(true);
  });
  control("next").addEventListener("click", () => { setPlaying(false); go(index + 1); });
  control("previous").addEventListener("click", () => { setPlaying(false); go(index - 1); });
  control("restart").addEventListener("click", () => { setPlaying(false); go(0); });

  render(false);
  return {
    play: () => { if (!reduce) setPlaying(true); },
    pause: () => setPlaying(false),
    reset: () => { setPlaying(false); go(0); },
  };
}

function mountPage() {
  const players = {};
  document.querySelectorAll("[data-diagram]").forEach(root => {
    const steps = JSON.parse(root.querySelector("script[type='application/json']").textContent);
    players[root.id] = mountDiagram(root, steps);
  });
  const panels = [...document.querySelectorAll("[role=tabpanel]")];
  const firstPlayer = scope => {
    const root = scope.querySelector("[data-diagram]:not([hidden])");
    return root ? players[root.id] : null;
  };
  document.querySelectorAll("[data-levels]").forEach(container => mountLevels(container, players));
  if (!panels.length) {
    const player = firstPlayer(document);
    if (player) player.play();
    return;
  }
  const links = document.querySelectorAll("[data-tab]");
  function show() {
    const wanted = location.hash.slice(1);
    const current = panels.find(p => p.id === "tab-" + wanted) || panels[0];
    for (const panel of panels) panel.hidden = panel !== current;
    links.forEach(a => a.setAttribute("aria-selected", String("tab-" + a.dataset.tab === current.id)));
    for (const player of Object.values(players)) player.pause();
    const player = firstPlayer(current);
    if (player) player.play();
  }
  window.addEventListener("hashchange", show);
  show();
}

function mountLevels(container, players) {
  const roots = [...container.querySelectorAll(":scope > [data-diagram]")];
  const crumbs = container.querySelector("[data-crumbs]");
  const titleOf = id => document.getElementById(id).dataset.title;
  let trail = [roots[0].id];

  function show() {
    const current = trail[trail.length - 1];
    for (const root of roots) {
      root.hidden = root.id !== current;
      players[root.id].pause();
    }
    crumbs.hidden = trail.length === 1;
    crumbs.innerHTML = trail
      .map((id, i) => (i === trail.length - 1 ? `<span aria-current="location" tabindex="-1">${esc(titleOf(id))}</span>` : `<button type="button" data-crumb="${i}">${esc(titleOf(id))}</button>`))
      .join('<span class="crumb-sep" aria-hidden="true">›</span>');
  }

  function open(id) {
    trail.push(id);
    show();
    players[id].reset();
    players[id].play();
    crumbs.querySelector("[aria-current]").focus({ preventScroll: true });
    const opened = document.getElementById(id);
    if (opened.getBoundingClientRect().top < 0) opened.scrollIntoView({ block: "start" });
  }

  container.addEventListener("click", event => {
    const crumb = event.target.closest("[data-crumb]");
    if (crumb) {
      const left = trail[Number(crumb.dataset.crumb) + 1];
      trail = trail.slice(0, Number(crumb.dataset.crumb) + 1);
      show();
      const parent = trail[trail.length - 1];
      players[parent].play();
      const opener = document.getElementById(parent).querySelector(`[data-opens="${left}"]`);
      if (opener) opener.focus({ preventScroll: true });
      return;
    }
    const part = event.target.closest("[data-opens]");
    if (part) open(part.dataset.opens);
  });
  container.addEventListener("keydown", event => {
    const part = event.target.closest && event.target.closest("[data-opens]");
    if (part && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      open(part.dataset.opens);
    }
  });
  show();
}

const follow = root => {
  const scroll = root.querySelector('.scroll');
  const parts = [...root.querySelectorAll('[data-id].active:not([hidden])')].map(part => part.getBoundingClientRect());
  if (!parts.length || scroll.scrollWidth <= scroll.clientWidth) return;
  const left = Math.min(...parts.map(part => part.left)), right = Math.max(...parts.map(part => part.right));
  const box = scroll.getBoundingClientRect();
  scroll.scrollLeft += Math.min(left - box.left - 12, (left + right) / 2 - box.left - box.width / 2);
};
for (const root of document.querySelectorAll('[data-diagram]')) {
  mountDiagram(root, JSON.parse(root.querySelector('script[type="application/json"]').textContent));
  new MutationObserver(() => follow(root)).observe(root.querySelector('[data-control="step"]'), { childList: true });
}
}
