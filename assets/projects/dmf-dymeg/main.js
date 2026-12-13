/* The page is readable without this file. JavaScript adds the linked views. */
(() => {
  "use strict";

  const one = (selector, parent = document) => parent.querySelector(selector);
  const all = (selector, parent = document) => [...parent.querySelectorAll(selector)];
  const byId = (id) => document.getElementById(id);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const setIcon = (element, name) => one("use", element).setAttribute("href", "#i-" + name);
  const label = (element, text) => {
    one("span", element).textContent = text;
  };
  const pressed = (element, state) => element.setAttribute("aria-pressed", String(state));
  const scene = byId("example");
  const demo = byId("play");
  const next = byId("next-view");
  const swap = byId("swap");
  const rowControls = all("[data-row]", scene);
  const sensorButtons = all("button[data-view]", scene);
  let restored = false;
  let view = "pool";
  let selectedRow = null;
  let running = false,
    previewTimer = 0;
  let timer = 0;
  let step = 0,
    timeLeft = 0,
    endsAt = 0;
  let started = false;
  const stages = [
    ["pool", false, 2800],
    ["split", false, 4100],
    ["pairs", false, 3200],
    ["split", false, 600],
    ["split", true, 2800],
  ];

  // Each location stores a short view name. Native history handles scroll restoration.
  function address(fragment) {
    if (location.hash === "#" + fragment) return;
    try {
      history.replaceState(null, "", "#" + fragment);
    } catch {
      // Some local file viewers disable URL changes. The controls remain functional.
    }
  }

  function sensorText() {
    if (view === "pool")
      return [
        "Pool all three sites",
        "One sensor reads 40°C in 20°C air. The synthetic table keeps every temperature and reading. Which sensor would you repair?",
        "96 identical points · Sites hidden",
        "Split by site",
      ];
    if (view === "pairs")
      return restored
        ? [
            "All three pairs agree",
            "Both tables put the fault at B. A and C follow the same rule, and both differ from B.",
            "3 of 3 comparisons agree",
            "Start again",
          ]
        : [
            "Two comparisons fail",
            "A and B should differ. A and C should agree. Only the difference between B and C survives the swap.",
            "1 of 3 comparisons agrees",
            "Restore labels",
          ];
    const status =
      (restored ? ["A · Normal in both", "B · +20°C in both", "C · Normal in both"] : ["A · Normal in both", "B · Missing +20°C", "C · Extra +20°C"])[
        selectedRow
      ] || "Select a site to compare";
    return restored
      ? [
          "Back to the right site",
          "Restore the labels and both tables send the technician to B. Every temperature and reading stays the same.",
          status,
          "Compare pairs",
        ]
      : [
          "The fault moves to C",
          "At 20°C, B reads 40°C. Swapping the B and C labels sends the technician to C and leaves the faulty sensor at B.",
          status,
          "Compare pairs",
        ];
  }

  function showSensors(mode, corrected, updateAddress = false) {
    restored = corrected;
    view = mode;
    scene.dataset.view = mode;
    scene.classList.toggle("fixed", restored);
    const [heading, description, status, action] = sensorText();
    byId("scene-title").textContent = heading;
    byId("counter").textContent = "0" + (["pool", "split", "pairs"].indexOf(view) + 1) + " / 03";
    byId("scene-text").textContent = description;
    byId("plot-status").textContent = status;
    label(next, action);
    label(swap, restored ? "Swap labels" : mode === "pairs" ? "Check correction" : "Restore labels");
    setIcon(next, mode === "pairs" ? (restored ? "reset" : "swap") : "arrow");
    sensorButtons.forEach((btn) => pressed(btn, btn.dataset.view === mode));
    rowControls.forEach((btn) => {
      const n = Number(btn.dataset.row);
      const readings =
        n === 0
          ? "Both follow the base rule."
          : restored
            ? n === 1
              ? "Both have an offset of 20°C."
              : "Both follow the base rule."
            : n === 1
              ? "The synthetic table misses the offset of 20°C."
              : "The synthetic table adds an offset of 20°C.";
      btn.setAttribute("aria-label", "Site " + "ABC"[n] + ". " + readings);
      pressed(btn, selectedRow === n);
    });
    if (updateAddress) address("example-" + view + (restored ? "-restored" : ""));
  }

  function stop(reset = true) {
    clearTimeout(previewTimer);
    window.clearTimeout(timer);
    running = false;
    timeLeft = reset ? 0 : Math.max(0, endsAt - performance.now());
    previewTimer = 0;
    if (reset) started = false;
    label(demo, started ? "Resume" : "Play demo");
    setIcon(demo, "play");
  }

  function runStage() {
    if (step >= stages.length) {
      showSensors("split", true, true);
      stop();
      label(demo, "Replay");
      return;
    }
    const [mode, corrected, time] = stages[step];
    showSensors(mode, corrected, true);
    const duration = timeLeft || time;
    endsAt = performance.now() + duration;
    timer = window.setTimeout(() => {
      timeLeft = 0;
      step += 1;
      runStage();
    }, duration);
  }

  demo.addEventListener("click", () => {
    clearTimeout(previewTimer);
    if (running) {
      stop(false);
      return;
    }
    if (started && step >= stages.length) started = false;
    if (!started) {
      step = 0;
      selectedRow = null;
    }
    started = true;
    running = true;
    label(demo, "Pause");
    setIcon(demo, "pause");
    runStage();
  });
  function manual(mode, corrected) {
    stop();
    selectedRow = null;
    showSensors(mode, corrected, true);
  }
  sensorButtons.forEach((btn) => btn.addEventListener("click", () => manual(btn.dataset.view, btn.dataset.view !== "pool" && restored)));
  byId("reset-sensors").addEventListener("click", () => manual("pool", false));
  next.addEventListener("click", () => {
    if (view === "pool") manual("split", restored);
    else if (view === "split") manual("pairs", restored);
    else if (!restored) manual("split", true);
    else manual("pool", false);
  });
  swap.addEventListener("click", () => manual(view, !restored));
  rowControls.forEach((btn) =>
    btn.addEventListener("click", () => {
      stop();
      const n = Number(btn.dataset.row);
      selectedRow = selectedRow === n ? null : n;
      showSensors(view, restored, true);
    })
  );
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && running) stop(false);
  });
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting && running) stop(false);
    });
    observer.observe(scene);
  }

  // Inline at build time to share the page's keyboard, history and motion preferences.
  function initPaperMethods() {
    const panel = one(".measure");
    const views = all(".measure-view", panel);
    const tabs = all("[data-choose]", panel);
    const toggle = byId("axis-toggle");
    const reset = byId("axis-reset");
    const dots = all("#dmf-ef figure:last-child circle").map((dot) => ({
      dot,
      trail: dot.previousElementSibling,
      start: +dot.dataset.y,
      end: +dot.getAttribute("cy"),
    }));
    const meters = all("#dmf-bs figure:last-child .instrument").map((el) => ({
      el,
      stem: one(".liquid", el),
      value: one(".meter-value", el),
    }));
    const bars = all("#dmf-pc figure:last-child .offset").map((el) => ({
      el,
      fill: one(".offset-fill", el),
      label: one(".offset-label", el),
    }));
    const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
    const mix = (a, b, t) => Number(a) + (b - a) * t;
    const duration = 6200;
    const movement = 2350;
    let axis = 0,
      elapsed = 0,
      last = 0,
      frame = 0;
    let state = "idle",
      resume = null;
    let visible = !("IntersectionObserver" in window);

    function draw(time) {
      const progress = ease((time - 380) / 1550);
      if (axis === 0) {
        dots.forEach(({ dot, trail, start, end }, i) => {
          const t = ease((time - 310 - (i % 8) * 58) / 1420);
          const y = mix(start, end, t).toFixed(2);
          dot.setAttribute("cy", y);
          trail.setAttribute("y2", y);
          trail.style.opacity = 0.38 * Math.sin(t * Math.PI);
        });
      } else if (axis === 1) {
        meters.forEach(({ el, stem, value }) => {
          const t = mix(el.dataset.start, el.dataset.end, progress);
          el.classList.toggle("hot", t > 30);
          stem.setAttribute("d", "M0 125V" + (160 - 2.6 * t).toFixed(1));
          value.textContent = Math.round(t) + "°";
        });
      } else {
        bars.forEach(({ el, fill, label }) => {
          const t = mix(el.dataset.start, el.dataset.end, progress);
          const rank = ease((time - 1390) / 810);
          const y = mix(el.dataset.y1, el.dataset.y2, rank);
          // Let the two rows trade places without stacking their labels.
          el.style.opacity = Math.min(1, Math.abs(2 * rank - 1) * 1.25);
          el.setAttribute("transform", "translate(0 " + y.toFixed(2) + ")");
          fill.setAttribute("width", ((208 * t) / 30).toFixed(2));
          label.textContent = "+" + Math.round(t) + "°";
        });
      }
    }

    function activate(index) {
      if (axis !== index) draw(movement);
      axis = index;
      panel.dataset.current = views[index].id.slice(4);
      views.forEach((view, i) => {
        view.hidden = i !== index;
        pressed(tabs[i], i === index);
        tabs[i].style.removeProperty("--played");
      });
    }
    function schedule() {
      cancelAnimationFrame(frame);
      last = 0;
      if (visible && !document.hidden && state !== "idle") frame = requestAnimationFrame(animate);
    }
    function controls() {
      const action = state !== "idle" ? "Pause" : resume ? "Resume" : "Play all three examples";
      toggle.title = action;
      toggle.setAttribute("aria-label", action);
      setIcon(toggle, state === "idle" ? "play" : "pause");
    }
    function halt(pause) {
      resume = pause ? state : null;
      state = "idle";
      if (!pause) {
        draw(movement);
        tabs[axis].style.removeProperty("--played");
      }
      controls();
      schedule();
    }
    function start(mode, restart = true) {
      if (mode === "single") tabs[axis].style.removeProperty("--played");
      state = mode;
      resume = null;
      if (restart) elapsed = 0;
      controls();
      if (restart) draw(reduced.matches ? movement : 0);
      schedule();
    }
    function animate(now) {
      elapsed += last ? Math.min(100, now - last) : 0;
      last = now;
      if (elapsed >= (state === "all" ? duration : movement)) {
        if (state === "single" || axis === views.length - 1) {
          halt(false);
          return;
        }
        activate(axis + 1);
        elapsed = 0;
      }
      if (!reduced.matches && elapsed < movement + 101) draw(elapsed);
      if (state === "all") tabs[axis].style.setProperty("--played", elapsed / duration);
      frame = requestAnimationFrame(animate);
    }

    let untouched = !reduced.matches;
    function selectAxis(code, manual) {
      activate(views.findIndex((view) => view.id === "dmf-" + code));
      if (!manual) return;
      untouched = false;
      if (reduced.matches || one("details[open]", views[axis])) halt(false);
      else start("single");
    }
    toggle.addEventListener("click", () => {
      untouched = false;
      if (state !== "idle") {
        halt(true);
        return;
      }
      if (resume) {
        start(resume, false);
        return;
      }
      all("details", panel).forEach((el) => {
        el.open = false;
      });
      activate(0);
      if (location.hash.startsWith("#dmf-")) address("dmf");
      start("all");
    });
    reset.addEventListener("click", () => {
      untouched = false;
      start("single");
    });
    all("details", panel).forEach((el) =>
      el.addEventListener("toggle", () => {
        if (el.open) {
          untouched = false;
          halt(false);
        }
      })
    );
    panel.addEventListener("focusin", (event) => {
      if (event.target.matches("summary") && state === "all") halt(false);
    });
    if ("IntersectionObserver" in window) {
      const monitor = new IntersectionObserver(
        ([entry]) => {
          visible = entry.isIntersecting && entry.intersectionRatio >= 0.18;
          const ready = entry.intersectionRatio >= 0.5 || entry.intersectionRect.height >= 0.55 * innerHeight;
          if (untouched && ready && !document.hidden) {
            untouched = false;
            start("all");
          } else schedule();
        },
        { threshold: [0, 0.18, 0.28, 0.36, 0.42, 0.5], rootMargin: "-48px 0px 0px" }
      );
      monitor.observe(panel);
    }
    document.addEventListener("visibilitychange", () => {
      if (visible && untouched && !document.hidden) {
        untouched = false;
        start("all");
      } else schedule();
    });
    reduced.addEventListener("change", () => {
      if (reduced.matches) {
        untouched = false;
        halt(false);
      }
    });

    const route = one(".routing");
    const air = byId("temperature");
    const trace = byId("trace-reset");
    const values = all(".input-temp", route);
    const numbers = all("[data-number]", route);
    const reading = one('[data-field="reading"]', route);
    function readTemperature() {
      const t = Number(air.value);
      values.forEach((el) => {
        el.textContent = t + "°C";
      });
      numbers.forEach((el) => {
        el.textContent = t;
      });
      const offset = route.dataset.station === "b" ? Number(route.dataset.offset) : 0;
      reading.textContent = t + offset + "°C";
      air.setAttribute("aria-valuetext", t + " degrees Celsius");
    }
    function traceSteps(siteOnly = false) {
      route.classList.remove("routed", "switching");
      if (reduced.matches) return;
      void route.offsetWidth;
      route.classList.add(siteOnly ? "switching" : "routed");
    }
    function selectSite(station, manual) {
      route.dataset.station = station;
      all('[data-field="station"]', route).forEach((el) => {
        el.textContent = station.toUpperCase();
      });
      readTemperature();
      if (manual) traceSteps(true);
    }
    trace.addEventListener("click", () => traceSteps());
    air.addEventListener("input", () => {
      route.classList.remove("routed", "switching");
      readTemperature();
    });
    onSight(
      route,
      () => {
        if (!route.classList.contains("switching") && !route.contains(document.activeElement)) traceSteps();
      },
      0.32
    );
    return { selectAxis, selectSite };
  }
  const walkthrough = initPaperMethods();

  function metric(panel, code) {
    const rows = all("[data-axis]", panel);
    const current = rows.find((row) => row.dataset.axis === code) || rows.find((row) => row.classList.contains("current")) || rows[0];
    rows.forEach((row) => row.classList.toggle("current", row === current));
    all("[data-metric]", panel).forEach((btn) => pressed(btn, btn.dataset.metric === current.dataset.axis));
  }
  all("[data-metric]").forEach((btn) =>
    btn.addEventListener("click", () => {
      const panel = btn.closest(".bench-view");
      metric(panel, btn.dataset.metric);
      address(panel.id + "-" + btn.dataset.metric.toLowerCase());
    })
  );

  function choose(key, manual = true) {
    const [group, code, type, axis] = key.split("-");
    const choice = group + "-" + code;
    if (!one('[data-choose="' + choice + '"]')) return;
    all("[data-choose]", byId(group)).forEach((btn) => pressed(btn, btn.dataset.choose === choice));
    if (group === "dymeg") walkthrough.selectSite(code, manual);
    if (group === "dmf") walkthrough.selectAxis(code, manual);
    if (group === "results") {
      all(".bench-view").forEach((el) => {
        el.hidden = el.id !== choice;
      });
      metric(byId(choice), type && axis ? (type + "-" + axis).toUpperCase() : null);
    }
  }
  all("[data-choose]").forEach((btn) =>
    btn.addEventListener("click", () => {
      choose(btn.dataset.choose);
      address(btn.dataset.choose);
    })
  );

  // Retain ordinary button navigation and add arrow keys for the exclusive choices.
  all("[role=group]").forEach((group) =>
    group.addEventListener("keydown", (event) => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      const buttons = all("button", group);
      if (!buttons.includes(event.target)) return;
      event.preventDefault();
      event.stopPropagation();
      const delta = event.key === "ArrowLeft" ? -1 : 1;
      const pos =
        event.key === "Home"
          ? 0
          : event.key === "End"
            ? buttons.length - 1
            : (buttons.indexOf(event.target) + delta + buttons.length) % buttons.length;
      buttons[pos].focus();
      buttons[pos].click();
    })
  );

  const nav = byId("navigation");
  const navLinks = all('a[href^="#"]', nav);
  const scrollSections = navLinks.map((link) => byId(link.hash.slice(1)));
  const progress = one(".progress");
  let scheduled = false,
    previousWidth = 0;
  function updateScroll() {
    scheduled = false;
    const limit = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const lead = byId("overview").getBoundingClientRect().bottom + window.scrollY;
    const fraction = Math.max(0, Math.min((window.scrollY - lead) / Math.max(1, limit - lead), 1));
    const point = Math.min(window.innerHeight * 0.31, 240);
    let current = 0;
    scrollSections.forEach((section, index) => {
      if (section.getBoundingClientRect().top <= point) current = index;
    });
    if (fraction >= 0.995) current = navLinks.length - 1;
    navLinks.forEach((link, index) => {
      if (index === current) {
        if (!link.hasAttribute("aria-current") || nav.clientWidth !== previousWidth) {
          const left = link.offsetLeft - (nav.clientWidth - link.offsetWidth) / 2;
          nav.scrollTo({ left, behavior: reduced.matches ? "instant" : "smooth" });
        }
        link.setAttribute("aria-current", "location");
      } else link.removeAttribute("aria-current");
    });
    previousWidth = nav.clientWidth;
    progress.style.setProperty("--progress", fraction);
  }
  function reschedule() {
    if (!scheduled) requestAnimationFrame(updateScroll);
    scheduled = true;
  }
  window.addEventListener("scroll", reschedule, { passive: true });
  window.addEventListener("resize", reschedule);
  if ("ResizeObserver" in window) new ResizeObserver(reschedule).observe(document.body);

  function applyLocation(key) {
    if (!/^[a-z0-9-]+$/.test(key)) return null;
    if (/^example-(pool|split|pairs)(-restored)?$/.test(key)) {
      selectedRow = null;
      showSensors(key.split("-")[1], key.endsWith("-restored"));
      return scene;
    }
    if (/^(dmf-(ef|bs|pc)|dymeg-[bc]|results-(cms|rme)(-[op]-(ef|bs|pc))?)$/.test(key)) {
      choose(key);
      return byId(key.split("-")[0]);
    }
    return byId(key);
  }
  all('a[href^="#"]').forEach((link) =>
    link.addEventListener("click", (event) => {
      if (event.button || event.metaKey || event.altKey || event.ctrlKey || event.shiftKey) return;
      const key = link.hasAttribute("data-revisit") ? "example-split" : link.hash.slice(1);
      const target = applyLocation(key);
      if (!target) return;
      event.preventDefault();
      if (running || (previewTimer && target !== scene)) stop();
      if (location.hash !== "#" + key) {
        try {
          history.pushState(null, "", "#" + key);
        } catch {
          location.hash = key;
        }
      }
      if (key !== "top") {
        target.tabIndex = -1;
        target.focus({ preventScroll: true });
      } else {
        byId("paper-title").focus({ preventScroll: true });
      }
      target.scrollIntoView({ behavior: reduced.matches ? "instant" : "smooth", block: "start" });
    })
  );
  window.addEventListener("popstate", () => {
    stop();
    applyLocation(location.hash.slice(1));
  });

  // Fragments for a particular tab or sensor state target their parent section.
  window.addEventListener("hashchange", () => {
    const key = location.hash.slice(1);
    if (!/^(example-|dymeg-|results-|dmf-)/.test(key)) return;
    const section = applyLocation(key);
    if (section) section.scrollIntoView({ block: "start", behavior: "instant" });
  });

  // Start short demonstrations on entry, leaving every manual choice undisturbed.
  function onSight(target, action, threshold = 0.45) {
    if (!("IntersectionObserver" in window)) {
      action();
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || entry.intersectionRatio < threshold) return;
        io.disconnect();
        action();
      },
      { threshold }
    );
    io.observe(target);
  }
  function inView(element) {
    const box = element.getBoundingClientRect();
    return box.bottom > 80 && box.top < innerHeight - 35 && !document.hidden;
  }
  const untouched = (element) => !element.contains(document.activeElement);
  const rankChart = byId("rank-chart");
  const rankButtons = all("[data-rank]");
  const notes = [
    ["Pooled prediction score", "TabSyn leads at 0.81. TabDDPM scores 0.34."],
    ["Within-site structure preserved", "PAFT leads at 66.6%, just above TabSyn at 66.3%."],
    ["Shift locations preserved", "GraDe leads at 60.7%. TabSyn and GReaT tie at 57.1%."],
    ["Shift-strength order preserved", "TabDDPM leads at 72.2%. TabSyn comes second at 58.9%."],
  ];
  let rankedManually = false;
  function rank(index) {
    rankButtons.forEach((b) => pressed(b, Number(b.dataset.rank) === index));
    const score = (el) => Number(el.dataset.values.split(",")[index]);
    const items = all("li", rankChart);
    items.sort((a, b) => score(b) - score(a));
    items.forEach((el, pos) => {
      const val = score(el);
      el.style.setProperty("--row", pos);
      el.style.setProperty("--length", (index ? val : val * 50) + "%");
      one("b", el).textContent = index ? val.toFixed(1) + "%" : val.toFixed(2);
      el.setAttribute("aria-posinset", String(pos + 1));
      el.setAttribute("aria-setsize", String(items.length));
    });
    byId("rank-unit").textContent = notes[index][0];
    byId("rank-limit").textContent = index ? "0 – 100%" : "0 – 2";
    byId("rank-answer").textContent = notes[index][1];
    rankChart.setAttribute("aria-label", "Six generators by " + notes[index][0].toLowerCase());
  }
  rankButtons.forEach((btn) =>
    btn.addEventListener("click", () => {
      rankedManually = true;
      rank(Number(btn.dataset.rank));
    })
  );
  onSight(rankChart, () => {
    if (reduced.matches) return;
    setTimeout(() => {
      if (!rankedManually && !reduced.matches && inView(rankChart) && untouched(one(".rankings"))) rank(3);
    }, 3400);
  });
  all(".validation,.benchmark,.two-panels,.finding-grid").forEach((el) => onSight(el, () => el.classList.add("seen"), 0.12));
  const copy = byId("copy");
  const bib = byId("bib");
  let copyTimer;
  copy.addEventListener("click", async () => {
    window.clearTimeout(copyTimer);
    const status = one(".copy-status");
    try {
      await navigator.clipboard.writeText(bib.textContent);
      label(copy, "Copied");
      setIcon(copy, "check");
      status.textContent = "Citation copied to the clipboard.";
    } catch {
      const range = document.createRange();
      range.selectNodeContents(bib);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = "Citation selected. Use your device’s Copy command or download the .bib file.";
    }
    copyTimer = window.setTimeout(() => {
      label(copy, "Copy BibTeX");
      setIcon(copy, "copy");
      status.textContent = "";
    }, 3400);
  });

  ["dmf-ef", "dymeg-c", "results-cms"].forEach((k) => choose(k, false));
  showSensors("pool", false);
  document.documentElement.classList.add("js");
  const initial = applyLocation(location.hash.slice(1));
  if (initial) {
    const fragment = location.hash;
    window.addEventListener(
      "pageshow",
      () => {
        requestAnimationFrame(() => {
          if (location.hash === fragment) initial.scrollIntoView({ behavior: "instant", block: "start" });
        });
      },
      { once: true }
    );
  }
  // The automatic reveal stops on the error, so the reader can inspect it.
  // Only the explicit Play button goes on to the pair table and the repair.
  if (!location.hash.startsWith("#example-") && !reduced.matches) {
    const panel = one(".sensor-panel");
    let untouchedCase = true;
    ["click", "focusin", "pointerdown"].forEach((name) =>
      scene.addEventListener(name, (e) => {
        if (e.target !== scene) {
          untouchedCase = false;
          clearTimeout(previewTimer);
          previewTimer = 0;
        }
      })
    );
    if ("IntersectionObserver" in window) {
      const reveal = new IntersectionObserver(
        ([entry]) => {
          clearTimeout(previewTimer);
          previewTimer = 0;
          if (entry.intersectionRatio < 0.55 || !untouchedCase || view !== "pool") return;
          previewTimer = setTimeout(() => {
            previewTimer = 0;
            if (untouchedCase && inView(panel) && !reduced.matches && !running && view === "pool") {
              showSensors("split", false);
              reveal.disconnect();
            }
          }, 3900);
        },
        { threshold: 0.55 }
      );
      reveal.observe(panel);
    }
  }
  reduced.addEventListener("change", () => {
    if (reduced.matches) stop();
  });
  updateScroll();
})();
