/* The film is drawn from one clock. Scrubbing, pausing and resizing preserve the
   same frame. No network requests, video playback permissions or model needed. */
(() => {
  "use strict";
  const id = (key) => document.getElementById(key);
  const media = matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = id("film");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const ink = "#2d3b4e",
    slate = "#53657d",
    line = "#d2dee8";
  const blue = "#4276b4",
    pale = "#e7f3fb";
  const amber = "#c96039",
    peach = "#ffebdd",
    sea = "#227e76";
  const tau = Math.PI * 2;
  const clamp = (u) => Math.min(1, Math.max(0, u));
  const phase = (a, b, t) => clamp((t - a) / (b - a));
  const ease = (u) => u * u * (3 - 2 * u);
  const inTime = (a, b, t) => ease(phase(a, b, t));
  const lerp = (a, b, p) => a + (b - a) * p;
  const columns = ["Wind", "Hum.", "Air", "Read."];
  const sample = ["8", "65%", "20°", "40°"];
  const cut = [0, 4.8, 10.35, 14.8, 19.6];
  const stageOf = (t) => cut.slice(1).findIndex((end) => t < end);
  let compact = false,
    W,
    H,
    dpr;
  function group(x, y, scale, opacity, draw) {
    if (opacity <= 0.001) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.globalAlpha *= opacity;
    draw();
    ctx.restore();
  }
  function text(str, x, y, size = 15, color = ink, weight = 550, align = "center") {
    const fontSize = compact && size <= 18 ? size * (size <= 15 ? 1.15 : 1.09) : size;
    ctx.font = weight + " " + fontSize + "px Inter, Arial, sans-serif";
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.fillText(str, x, y);
  }
  function rule(x, y, u, v, stroke = line, width = 1) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(u, v);
    ctx.lineWidth = width;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
  function box(x, y, w, h, r, fill, stroke, weight = 1) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.lineWidth = weight;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }
  function dot(x, y, r, fill, stroke) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  function halo(x, y, w, h, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(w, h);
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    grad.addColorStop(0, color);
    grad.addColorStop(1, color.slice(0, 7) + "00");
    ctx.fillStyle = grad;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  function light(x, y, color, r = 4) {
    halo(x, y, r * 3.8, r * 3.8, color + "55");
    dot(x, y, r, "#ffffff", color);
    dot(x, y, r * 0.55, color);
  }
  // Points travel on the very curve drawn underneath, including in the compact layout.
  function stream(path, color, head, active = 1, width = 1.6, arrow = false) {
    const [x, y, u, v, w, h, a, b] = path;
    const point = (p) => {
      const q = 1 - p,
        m = q * q * q,
        n = 3 * q * q * p,
        o = 3 * q * p * p,
        s = p * p * p;
      return [x * m + u * n + w * o + a * s, y * m + v * n + h * o + b * s];
    };
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(u, v, w, h, a, b);
    ctx.strokeStyle = active ? color + "60" : "#d6dfe8";
    ctx.lineWidth = width;
    ctx.setLineDash(active ? [] : [3, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
    if (active && arrow) {
      const angle = Math.atan2(b - h, a - w);
      for (const k of [-1, 1]) rule(a, b, a - 7 * Math.cos(angle + 0.5 * k), b - 7 * Math.sin(angle + 0.5 * k), color, 1.6);
    }
    if (!active || head < 0 || head > 1.26) return;
    for (let i = 15; i >= 0; i--) {
      const p = head - i * 0.016;
      if (p >= 0 && p <= 1)
        dot(
          ...point(p),
          width * 1.14,
          color +
            Math.round(228 * (1 - i / 16))
              .toString(16)
              .padStart(2, "0")
        );
    }
    if (head <= 1) light(...point(head), color, 4.1);
  }
  function shape(pts, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(...pts[0]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(...pts[i]);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 0.95;
    ctx.stroke();
  }
  // Three small sheets with a shared grid. The site B instrument is the outlier.
  function dataSheets(t) {
    text("Training tables", 0, -99, 18, ink, 660);
    halo(0, 56, 150, 25, "#354a6d17");
    for (let i = 0; i < 3; i++) {
      const hot = i === 1,
        col = hot ? amber : blue;
      const offset = 3 * Math.sin(t * 1.9 + i);
      const focus = inTime(0.45, 1.8, t);
      group((i - 1) * 81, -8 + offset, 1, 1, () => {
        ctx.transform(1, -0.19, 0, 1, 0, 0);
        for (let k = 2; k >= 0; k--) box(-36 + k * 3, -47 - k * 3, 66, 104, 3, k ? "#f0f7fb" : "#ffffff", "#9db9d5");
        for (let r = 0; r < 9; r++)
          for (let c = 0; c < 4; c++) {
            const value = 0.5 + 0.5 * Math.sin((i + 1) * 45 + r * 26 + c * 34);
            const hit = hot && c === 3;
            const y = -32 + 9.4 * r;
            const swept = inTime(0, 0.9, t - r * 0.07);
            box(
              -30 + c * 14,
              y,
              11,
              6.7,
              1,
              hit ? "rgba(230,123,69," + (0.15 + 0.69 * focus) + ")" : "rgba(98,157,205," + (0.16 + 0.5 * value + 0.13 * swept) + ")"
            );
          }
        for (let c = 0; c < 4; c++) rule(-30 + c * 14, -39, -20 + c * 14, -39, c === 3 ? col : "#99b9d0", 2.5);
        if (t < 2.2) {
          const y = -39 + 94 * ease(phase(0.04, 2.2, t));
          rule(-37, y, 30, y, col, 1.3);
          light(30, y, col, 2.9);
        }
      });
      text("Site " + "ABC"[i], (i - 1) * 81, 73, 15, col, 650);
      text(hot ? "40°C" : "20°C", (i - 1) * 81, 95, 16, hot ? amber : slate, 570);
    }
  }
  function residuals(t) {
    text("Prediction errors", 0, -99, 18, ink, 660);
    const split = inTime(0.55, 2.65, t);
    rule(-114, 45, 114, 45, "#aebfcf", 1.1);
    for (let i = 0; i < 3; i++) {
      const hot = i === 1,
        col = hot ? amber : blue;
      const center = hot ? lerp(-45, 53, split) : -50 + i * 3;
      const spread = [20, 19, 22][i];
      const y = (x) => 45 - (93 - 6 * i) * Math.exp(-0.5 * ((x - center) / spread) ** 2);
      ctx.beginPath();
      ctx.moveTo(-113, 45);
      for (let x = -113; x <= 113; x += 2) ctx.lineTo(x, y(x));
      const grad = ctx.createLinearGradient(0, -49, 0, 45);
      grad.addColorStop(0, col + "66");
      grad.addColorStop(1, col + "08");
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = i === 2 ? 1.25 : 1.9;
      ctx.stroke();
      for (let j = 0; j < 28; j++) {
        const u = Math.sin(j * 900.81 + i) * 0.77 + Math.sin(j * 230.7 + i * 6);
        const x = center + u * spread;
        const v = (Math.sin(j * 19.6 + i) + 1) / 2;
        const dy = lerp(y(x) + 6, 40, v);
        dot(x, dy + 1.3 * Math.sin(j + t * 3), 2.15, col + "aa");
      }
    }
    text("A · C", -48, 65, 15, blue, 650);
    group(0, 0, 1, split, () => text("B", 53, 65, 15, amber, 650));
    text("Compare each site with A", 0, 96, 15, slate);
  }
  function gates(t, mode, col, progress) {
    text(mode ? "Saved gates" : "Learned gates", 0, -99, 18, ink, 670);
    for (let j = 0; j < 4; j++) text(columns[j], -66 + j * 50, -60, 14, mode && j === col ? (col === 3 ? amber : blue) : slate, 600);
    for (let i = 0; i < 3; i++) {
      text("ABC"[i], -109, -22 + i * 35, 16, i === 1 ? ink : slate, 670);
      for (let j = 0; j < 4; j++) {
        const hot = i === 1 && j === 3,
          active = mode && i === 1 && j === col;
        const color = hot ? amber : blue;
        const found = mode ? 1 : inTime(1.42 + j * 0.47 + i * 0.11, 2.12 + j * 0.47 + i * 0.11, t);
        const x = -66 + j * 50,
          y = -22 + i * 35;
        box(x - 21, y - 14, 42, 28, 5, "#f6f8fa", "#dce5ec");
        group(x, y, 1, found, () => {
          box(-21, -14, 42, 28, 5, hot ? peach : pale, hot ? "#e4a482" : "#bcd4e9");
          if (active) {
            halo(0, 0, 38, 31, color + "28");
            box(-22, -15, 44, 30, 6, color, color);
          }
          text(hot ? "1" : "0", 0, 1, 16, active ? "white" : hot ? amber : blue, 670);
        });
        if (active && progress < 0.4) box(x - 24, y - 17, 48, 34, 7, null, color + "80", 1.3);
      }
    }
    if (mode) text("Site B   ·   " + (col === 3 ? "Gate open" : "Gate closed"), 0, 96, 16, col === 3 ? amber : blue, 640);
    else {
      text("0  Shared", -57, 96, 15, blue, 620);
      text("1  Shifted", 54, 96, 15, amber, 620);
    }
  }

  function backbone(t, pulse, hot) {
    const active = hot ? amber : blue;
    const count = 16,
      front = phase(0.25, 0.7, pulse) * (count + 4) - 2;
    halo(0, 65, 145, 19, "#30477422");
    halo(0, -3, 143, 70, hot ? "#f7c09b32" : "#c0def84d");
    for (let i = 0; i < count; i++) {
      const amp = Math.exp(-Math.pow((i - front) / 2.4, 2));
      const x = (i - 7.5) * 12.4;
      const y = 2 * Math.sin(t * 2 + i * 0.4) - amp * 5;
      group(x, y, 1, 1, () => {
        const grad = ctx.createLinearGradient(-20, -40, 22, 40);
        grad.addColorStop(0, amp > 0.32 && hot ? "#fde6d2c9" : "#eef9ffb8");
        grad.addColorStop(1, amp > 0.32 && hot ? "#eca07ac4" : "#b4d7ef8f");
        shape(
          [
            [-18, -32],
            [18, -52],
            [18, 32],
            [-18, 52],
          ],
          grad,
          amp > 0.38 ? active + "cf" : "#759cbeac"
        );
        rule(-17, -32, -17, 51, "#ffffffad", 1);
        for (let r = 0; r < 10; r++)
          for (let c = 0; c < 4; c++) {
            const v = 0.45 + 0.4 * Math.sin(i * 75 + c * 33.2 + r * 3.9);
            const xx = -13 + c * 8.3,
              yy = -29 + r * 8.38 - c * 4.6;
            if (amp > 0.05 && v < 0.48) dot(xx, yy, 1.5, active + "ca");
            else if (v > 0.15) dot(xx, yy, 1.25, "#6797bd74");
          }
      });
    }
    if (front > 0 && front < count) {
      const x = (front - 8) * 12.4;
      halo(x, 0, 50, 60, hot ? "#ffb98960" : "#8ec2f850");
      light(x, -2, active, 4.7);
    }
  }
  function generatedRow(i, p, hot, t) {
    text("Synthetic table", 0, -99, 18, ink, 670);
    for (let j = 0; j < 4; j++) text(columns[j], -72 + j * 54, -60, 14, slate, 590);
    for (let r = 0; r < 3; r++) {
      const y = -22 + r * 35;
      text("ABC"[r], -116, y, 16, r === 1 ? ink : slate, 660);
      for (let j = 0; j < 4; j++) {
        const x = -72 + j * 54,
          on = r === 1 && j === i,
          filled = r === 0 || (r === 1 && j <= i);
        const appear = r === 1 && j === i ? inTime(0.78, 0.93, p) : 1;
        const complete = inTime(13.62 + j * 0.095, 13.96 + j * 0.095, t);
        const color = hot && on ? amber : blue;
        box(x - 25, y - 14, 50, 28, 4, on ? (hot ? peach : pale) : r === 1 ? "#ecf4fc" : "#f2f6f9", on ? color : "#dde6ef", on ? 1.7 : 1);
        if (filled)
          group(x, y, 1, appear, () => {
            const value = r === 0 ? ["6", "70%", "20°", "20°"][j] : sample[j];
            text(value, 0, 1, 16, r === 0 ? slate : color, r === 0 ? 490 : 700);
          });
        else if (r === 2 && complete > 0)
          group(x, y + 4 * (1 - complete), 1, complete, () => {
            text(["7", "60%", "20°", "20°"][j], 0, 1, 16, slate, 490);
          });
        else dot(x, y, 1.7, "#b2c3d1");
        if (r === 1 && j === 2 && hot) {
          const shine = 1 - inTime(0.27, 0.6, p);
          rule(x - 15, y + 10, x + 15, y + 10, blue, 1 + shine);
          if (shine) group(x, y, 1, shine, () => box(-25, -14, 50, 28, 4, null, blue, 2));
        }
        if (on && appear < 0.5) text("?", x, y + 1, 16, color, 700);
        if (on && appear > 0) group(x, y, 1, Math.sin(appear * Math.PI), () => box(-28, -17, 56, 34, 6, null, color + "80", 2));
      }
    }
    text(
      ["Wind speed", "Relative humidity", "Air temperature", "Sensor reading"][i] +
        "   ·   " +
        (p > 0.84 ? ["8 km/h", "65%", "20°C", "40°C"][i] : "…"),
      0,
      96,
      15,
      hot ? amber : blue,
      640
    );
  }
  function train(t, alpha) {
    const mobile = compact;
    const y = mobile ? 88 : 130;
    const s = mobile ? 0.755 : 1;
    const left = mobile ? 104 : 150,
      mid = mobile ? 318 : 503;
    const k = phase(0.7, 2.6, t);
    group(0, 0, 1, alpha, () => {
      const from = left + 110 * s,
        to = mid - 112 * s;
      for (let i = 0; i < 3; i++) {
        const h = y + (i - 1) * 28 * s;
        stream([from, h, from + 22, h, to - 22, h, to, h], i === 1 ? amber : blue, (k * 2.3 + 0.23 * i) % 1.34, 1, 1.2);
      }
      const path = mobile ? [318, 176, 318, 214, 334, 239, 310, 263] : [625, 130, 662, 130, 687, 130, 721, 130];
      stream(path, sea, ((t + 1) * 0.8) % 1.3, 1, 1.8, true);
      group(left, y, s, 1, () => dataSheets(t));
      group(mid, y, s, 1, () => residuals(t));
    });
  }
  function generate(t, i, p, alpha) {
    const hot = i === 3,
      c = hot ? amber : blue;
    group(0, 0, 1, alpha, () => {
      if (compact) {
        stream([97, 178, 45, 185, 19, 247, 113, 259], blue, p / 0.3, !hot);
        stream([121, 178, 142, 211, 26, 265, 113, 286], amber, p / 0.3, hot);
        stream([307, 270, 404, 274, 410, 204, 322, 178], c, (p - 0.67) / 0.19, 1, 1.7, true);
        group(210, 270, 0.86, 1, () => backbone(t, p, hot));
        text(hot ? "Shifted LoRA  ·  Site B" : "Shared LoRA  ·  No site label", 211, 205, 15, c, 680);
        text(hot ? "20°C at B   →   40°C" : "One model  ·  " + columns[i], 211, 343, 16, c, 600);
        group(319, 88, 0.76, 1, () => generatedRow(i, p, hot, t));
      } else {
        const colorA = hot ? "#8b98aa" : blue,
          colorB = hot ? amber : "#8b98aa";
        stream([257, 143, 292, 143, 303, 75, 348, 75], blue, p / 0.16, !hot);
        stream([348, 75, 390, 75, 401, 118, 430, 118], blue, (p - 0.16) / 0.15, !hot);
        stream([257, 143, 302, 143, 302, 200, 348, 200], amber, p / 0.16, hot);
        stream([348, 200, 390, 200, 397, 158, 430, 158], amber, (p - 0.16) / 0.15, hot);
        text("Shared LoRA", 347, 50, 15, colorA, hot ? 500 : 680);
        text("Shifted LoRA", 347, 225, 15, colorB, hot ? 680 : 500);
        group(537, 137, 1, 1, () => backbone(t, p, hot));
        text("One language model", 537, 31, 18, ink, 670);
        if (hot) {
          group(0, 0, 1, 1 - inTime(0.34, 0.68, p), () => {
            stream([894, 159, 887, 224, 683, 220, 611, 184], blue, p / 0.3, 1, 1.5, true);
          });
          text("20°C air", 495, 226, 16, blue, 635);
          text("+", 539, 226, 16, slate, 500);
          group(580, 226, 1, inTime(0.05, 0.25, p), () => text("Site B", 0, 0, 16, amber, 670));
        } else text("No site label", 537, 226, 16, c, 620);
        stream([649, 138, 678, 138, 686, 143, 719, 143], c, (p - 0.65) / 0.18, 1, 1.8, true);
        group(858, 130, 1, 1, () => generatedRow(i, p, hot, t));
        const fly = inTime(0.62, 0.88, p);
        const show = inTime(0.61, 0.68, p) * (1 - inTime(0.83, 0.9, p));
        group(lerp(652, 786 + i * 54, fly), lerp(121, 143, fly) - 76 * Math.sin(fly * Math.PI), 1, show, () => {
          box(-25, -16, 50, 32, 8, "#ffffff", c, 1.5);
          text(sample[i], 0, 0, 17, c, 710);
        });
      }
    });
  }

  // These are schematics, not fitted curves or experimental percentages.
  function checkScene(t, alpha) {
    const s = compact ? 0.79 : 1;
    const centres = compact
      ? [
          [106, 95],
          [318, 95],
          [211, 270],
        ]
      : [
          [161, 130],
          [500, 130],
          [839, 130],
        ];
    group(0, 0, 1, alpha, () => {
      if (!compact) {
        rule(337, 37, 337, 227, line);
        rule(666, 37, 666, 227, line);
      }
      centres.forEach(([x, y], i) =>
        group(x, y, s, 1, () => {
          const p = inTime(14.55 + i * 0.76, 15.95 + i * 0.76, t);
          text(["Within sites", "Shift locations", "Shift strengths"][i], 0, -99, 18, ink, 670);
          if (i === 0) {
            for (let k = 0; k < 2; k++) {
              const left = -111 + 124 * k;
              text(k ? "Synthetic" : "Reference", left + 49, -59, 15, slate, 570);
              rule(left, -37, left, 52, "#98b2c8");
              rule(left, 52, left + 98, 52, "#98b2c8");
              for (let j = 0; j < 21; j++) {
                const frac = j / 20;
                const x = left + 6 + frac * 86;
                dot(x, 44 - 47 * frac + Math.sin(j * 45 + k * 12) * 3, 2.5, blue + "c8");
                dot(x, 14 - 47 * frac + Math.sin(j * 67 + k * 65) * 3, 2.5, amber + "c8");
              }
              rule(left + 4, 44, left + 4 + 90 * p, 44 - 48 * p, blue, 1.6);
              rule(left + 4, 14, left + 4 + 90 * p, 14 - 48 * p, amber, 1.6);
            }
          } else {
            text("Reference", -37, -59, 15, slate, 570);
            text("Synthetic", 67, -59, 15, slate, 570);
            for (let r = 0; r < 3; r++) {
              const y = -22 + r * 34;
              const label = i === 1 ? "ABC"[r] : ["A/B", "A/C", "B/C"][r];
              const hot = i === 1 ? r === 1 : r !== 1;
              text(label, -106, y, 15, ink, 640);
              for (const k of [0, 1]) {
                const x = -37 + 104 * k;
                if (i === 1) {
                  box(x - 35, y - 12, 70, 24, 4, hot ? peach : pale, hot ? "#f4b593" : "#c4daee");
                  text(hot ? "+20°" : "0°", x, y + 1, 15, hot ? amber : blue, 660);
                } else {
                  rule(x - 36, y, x + 36, y, "#e1ebf3", 5);
                  const progress = k ? p : 1;
                  rule(x - 36, y, x - 36 + (hot ? 71 : 0) * progress, y, hot ? amber : blue, 5);
                  dot(x - 36 + (hot ? 71 : 0) * progress, y, 5, hot ? amber : blue);
                }
              }
            }
          }
          group(0, 0, 1, p, () => text(["Same rising trend", "Only B is offset", "A/B and B/C tie"][i], 0, 92, 16, sea, 650));
        })
      );
    });
  }

  const chapters = [...document.querySelectorAll("[data-chapter]")];
  const toggle = id("film-toggle"),
    reset = id("film-reset");
  const overview = id("overview");
  let time = media.matches ? 14.28 : 0,
    playing = !media.matches,
    visible = false;
  let frame = 0,
    previous = 0,
    lastChapter = -1;
  const lines = [
    ["DyMeG", "In this example, one sensor reads 40°C in 20°C air. Its errors reveal a shift at B."],
    ["DyMeG", "Wind, humidity and air temperature use the shared route. The model sees no site label."],
    ["DyMeG", "Only the reading needs a site label. At B, 20°C air gives a reading of 40°C."],
    ["DMF", "Did the table keep the local trends, the shifted sites and the order of shift strengths?"],
  ];
  function paint() {
    if (!W) return;
    const t = time,
      stage = stageOf(t);
    if (lastChapter !== stage) {
      lastChapter = stage;
      id("film-lead").textContent = lines[stage][0];
      id("film-copy").textContent = lines[stage][1];
      chapters.forEach((el, i) => el.setAttribute("aria-pressed", String(i === stage)));
      overview.dataset.step = String(stage);
    }
    chapters.forEach((el, i) => el.style.setProperty("--played", phase(cut[i], cut[i + 1], t).toFixed(4)));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.lineJoin = ctx.lineCap = "round";
    const fly = inTime(4.37, 5.21, t);
    const trainAlpha = 1 - inTime(4.13, 4.65, t);
    const generateAlpha = inTime(4.94, 5.42, t) * (1 - inTime(14.38, 14.92, t));
    const i = t < 6.95 ? 0 : t < 8.65 ? 1 : t < cut[2] ? 2 : 3;
    const p = phase([5.29, 6.95, 8.65, cut[2]][i], [6.9, 8.6, 10.3, 14][i], t);
    if (t < 4.7) train(t, trainAlpha);
    const alpha = 1 - inTime(14.38, 14.92, t);
    if (alpha > 0) {
      const x = compact ? lerp(211, 103, fly) : lerp(852, 140, fly);
      const y = compact ? lerp(270, 88, fly) : 130 - 10 * Math.sin(fly * Math.PI);
      group(x, y, (compact ? 0.76 : 1) + 0.06 * Math.sin(fly * Math.PI), alpha, () => gates(t, fly > 0.63, i, p));
    }
    if (generateAlpha > 0) generate(t, i, p, generateAlpha);
    if (t >= 14.7) checkScene(t, inTime(14.7, 15.22, t) * (1 - inTime(19.21, 19.6, t)));
    if (t > 19.22) {
      const a = inTime(19.22, 19.6, t);
      group(0, 0, 1, a, () => train(0, 1));
      group(compact ? 211 : 852, compact ? 270 : 130, compact ? 0.76 : 1, a, () => gates(0, false, 0, 0));
    }
  }
  function resize() {
    const w = canvas.getBoundingClientRect().width;
    if (!w) return;
    compact = w < 680;
    W = compact ? 422 : 1000;
    H = compact ? 366 : 262;
    const width = Math.round(w * Math.max(1.5, Math.min(devicePixelRatio || 1, 2.5)));
    dpr = width / W;
    if (canvas.width !== width || canvas.height !== Math.round(H * dpr)) {
      canvas.width = width;
      canvas.height = Math.round(H * dpr);
    }
    paint();
  }
  function tick(now) {
    if (previous) time = (time + Math.min(now - previous, 100) / 1000) % cut[4];
    previous = now;
    paint();
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    previous = 0;
    if (playing && visible && !document.hidden) frame = requestAnimationFrame(tick);
    const name = playing ? "Pause animation" : "Play animation";
    toggle.title = name;
    toggle.setAttribute("aria-label", name);
    toggle.querySelector("use").setAttribute("href", playing ? "#i-pause" : "#i-play");
    paint();
  }
  overview.classList.add("has-film");
  resize();
  if ("ResizeObserver" in window) new ResizeObserver(resize).observe(canvas);
  else window.addEventListener("resize", resize);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }).observe(canvas);
  } else {
    visible = true;
    sync();
  }
  if (document.fonts) document.fonts.ready.then(paint);
  document.addEventListener("visibilitychange", sync);
  media.addEventListener("change", () => {
    playing = !media.matches;
    if (!playing) time = 14.22;
    sync();
  });
  toggle.addEventListener("click", () => {
    playing = !playing;
    sync();
  });
  reset.addEventListener("click", () => {
    time = 0;
    playing = true;
    sync();
  });
  chapters.forEach((btn, i) =>
    btn.addEventListener("click", () => {
      time = playing ? [0.05, 5.25, 10.4, 14.9][i] : [4.1, 10.26, 14.18, 18.99][i];
      sync();
    })
  );
  sync();

  // Read the rounded fractions directly from Figure 1. Each cell is one per mille.
  const truth = id("truth-grid"),
    result = id("model-grid");
  let painted = 0,
    selected = Number(result.dataset.count),
    gridFrame = 0;
  const truthCount = Number(truth.dataset.count);
  const methods = [...document.querySelectorAll("[data-detected]")];
  function drawGrid(el, n, base) {
    const g = el.getContext("2d");
    g.clearRect(0, 0, 500, 200);
    for (let j = 0; j < 1000; j++) {
      g.fillStyle = j >= n ? "#e6edf3" : base ? "#5886bf" : "#da8054";
      g.fillRect((j % 50) * 10 + 1, Math.floor(j / 50) * 10 + 1, 8, 8);
    }
  }
  function fill(to) {
    cancelAnimationFrame(gridFrame);
    const start = performance.now(),
      from = painted;
    const frame = (now) => {
      const p = media.matches ? 1 : inTime(0, 1050, now - start);
      painted = Math.round(lerp(from, to, p));
      drawGrid(result, painted, false);
      if (p < 1) gridFrame = requestAnimationFrame(frame);
    };
    frame(start);
  }
  methods.forEach((btn) =>
    btn.addEventListener("click", () => {
      methods.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      selected = Number(btn.dataset.detected);
      id("in-model").textContent = btn.textContent;
      id("in-fraction").textContent = (selected / 10).toFixed(1) + "%";
      id("model-name").textContent = btn.textContent;
      id("model-fraction").textContent = (selected / 10).toFixed(1) + "%";
      fill(selected);
    })
  );
  drawGrid(truth, truthCount, true);
  drawGrid(result, 0, false);
  if ("IntersectionObserver" in window && !media.matches) {
    const gridIO = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        gridIO.disconnect();
        fill(selected);
      },
      { threshold: 0.24 }
    );
    gridIO.observe(result);
  } else fill(selected);
})();
