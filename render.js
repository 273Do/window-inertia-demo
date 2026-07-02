// レンダリング用

const DIRECTION_SECTORS = [
  { max: 22.5, arrow: "→", text: "右" },
  { max: 67.5, arrow: "↗", text: "右上" },
  { max: 112.5, arrow: "↑", text: "上" },
  { max: 157.5, arrow: "↖", text: "左上" },
  { max: 180.01, arrow: "←", text: "左" },
];

const angleToDirection = (deg) => {
  const magnitude = Math.abs(deg);
  const isUpperHalf = deg >= 0;

  for (const sector of DIRECTION_SECTORS) {
    if (magnitude >= sector.max) continue;
    if (sector.text === "右" || sector.text === "左") return sector;
    if (isUpperHalf) return sector;

    if (sector.text === "右上") return { arrow: "↘", text: "右下" };
    if (sector.text === "上") return { arrow: "↓", text: "下" };
    if (sector.text === "左上") return { arrow: "↙", text: "左下" };
  }
  return { arrow: "←", text: "左" };
};

const formatNumber = (n) => Math.round(n).toLocaleString("en-US");
const axisClass = (v) => (v > 0.02 ? "" : v < -0.02 ? "neg" : "zero");

const queryDom = () => ({
  statusPill: document.getElementById("statusPill"),
  app: document.getElementById("app"),
  unsupported: document.getElementById("unsupported"),
  statPos: document.getElementById("statPos"),
  statVel: document.getElementById("statVel"),
  statAcc: document.getElementById("statAcc"),
  statDist: document.getElementById("statDist"),
  statShakes: document.getElementById("statShakes"),
  logList: document.getElementById("log"),
  thresholdInput: document.getElementById("threshold"),
  thresholdValue: document.getElementById("thresholdValue"),
  flashEl: document.getElementById("shakeFlash"),
  canvas: document.getElementById("scope"),
  compassCanvas: document.getElementById("compass"),
  directionLabel: document.getElementById("directionLabel"),
  directionDeg: document.getElementById("directionDeg"),
  axisX: document.getElementById("axisX"),
  axisY: document.getElementById("axisY"),
});

const createRenderer = () => {
  const dom = queryDom();
  const ctx = dom.canvas.getContext("2d");
  const cctx = dom.compassCanvas.getContext("2d");

  const resizeCanvas = () => {
    const dpr = window.devicePixelRatio || 1;
    const rect = dom.canvas.getBoundingClientRect();
    dom.canvas.width = rect.width * dpr;
    dom.canvas.height = rect.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const resizeCompass = () => {
    const dpr = window.devicePixelRatio || 1;
    const size = 150;
    dom.compassCanvas.width = size * dpr;
    dom.compassCanvas.height = size * dpr;
    dom.compassCanvas.style.width = `${size}px`;
    dom.compassCanvas.style.height = `${size}px`;
    cctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();
  resizeCompass();

  const showUnsupported = () => {
    dom.statusPill.textContent = "disabled (mobile)";
    dom.statusPill.classList.add("off");
    dom.unsupported.classList.remove("hidden");
    dom.app.classList.add("hidden");
  };

  const showTracking = () => {
    dom.statusPill.textContent = "tracking";
    dom.app.classList.remove("hidden");
  };

  const setThresholdLabel = (value) => {
    dom.thresholdValue.textContent = `${value} px/s²`;
  };

  const onThresholdChange = (handler) => {
    dom.thresholdInput.addEventListener("input", () => {
      handler(Number(dom.thresholdInput.value));
    });
  };

  const getInitialThreshold = () => Number(dom.thresholdInput.value);

  const drawCompass = (angleDeg, idle, magnitude) => {
    const w = 150,
      h = 150,
      cx = w / 2,
      cy = h / 2,
      r = 56;
    cctx.clearRect(0, 0, w, h);

    cctx.strokeStyle = "#223028";
    cctx.lineWidth = 1;
    cctx.beginPath();
    cctx.arc(cx, cy, r, 0, Math.PI * 2);
    cctx.stroke();

    for (let a = 0; a < 360; a += 45) {
      const rad = (a * Math.PI) / 180;
      const x1 = cx + Math.cos(rad) * (r - 6);
      const y1 = cy + Math.sin(rad) * (r - 6);
      const x2 = cx + Math.cos(rad) * r;
      const y2 = cy + Math.sin(rad) * r;
      cctx.strokeStyle = "#182420";
      cctx.beginPath();
      cctx.moveTo(x1, y1);
      cctx.lineTo(x2, y2);
      cctx.stroke();
    }

    cctx.fillStyle = "#6f8478";
    cctx.font = '10px "JetBrains Mono", monospace';
    cctx.textAlign = "center";
    cctx.textBaseline = "middle";
    cctx.fillText("上", cx, cy - r - 12);
    cctx.fillText("下", cx, cy + r + 12);
    cctx.fillText("左", cx - r - 14, cy);
    cctx.fillText("右", cx + r + 14, cy);

    const rad2 = (angleDeg * Math.PI) / 180;
    const len = idle ? 0 : Math.min(46, 18 + magnitude / 80);
    const nx = cx + Math.cos(rad2) * len;
    const ny = cy - Math.sin(rad2) * len;

    cctx.strokeStyle = idle ? "#4f8f42" : "#9fef6a";
    cctx.lineWidth = 3;
    cctx.beginPath();
    cctx.moveTo(cx, cy);
    cctx.lineTo(nx, ny);
    cctx.stroke();

    cctx.fillStyle = idle ? "#2c4527" : "#9fef6a";
    cctx.beginPath();
    cctx.arc(cx, cy, 4, 0, Math.PI * 2);
    cctx.fill();
  };

  const drawScope = (history, historyLength, threshold) => {
    const w = dom.canvas.clientWidth,
      h = dom.canvas.clientHeight;
    ctx.clearRect(0, 0, w, h);

    ctx.strokeStyle = "#182420";
    ctx.lineWidth = 1;
    for (let gx = 0; gx < w; gx += 40) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }
    const midY = h / 2;
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(w, midY);
    ctx.strokeStyle = "#223028";
    ctx.stroke();

    const scale = h / 2 / Math.max(threshold * 1.5, 500);

    const drawLine = (key, color) => {
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      history.forEach((point, i) => {
        const x = (i / historyLength) * w;
        const y = midY - point[key] * scale;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    };
    drawLine("ax", "#9fef6a");
    drawLine("ay", "#5ec8ef");
    drawLine("mag", "#ff6b4a");
  };

  const appendShakeLog = (magnitude, directionText) => {
    if (dom.logList.querySelector(".log-empty")) dom.logList.innerHTML = "";
    const li = document.createElement("li");
    const now = new Date();
    const timeStr =
      now.toLocaleTimeString("ja-JP", { hour12: false }) +
      "." +
      String(now.getMilliseconds()).padStart(3, "0");
    li.innerHTML =
      `<span class="t">${timeStr} · ${directionText}</span>` +
      `<span class="mag">${magnitude.toFixed(0)} px/s²</span>`;
    dom.logList.insertBefore(li, dom.logList.firstChild);
    while (dom.logList.children.length > 12) {
      dom.logList.removeChild(dom.logList.lastChild);
    }
  };

  const flashShake = () => {
    dom.flashEl.style.opacity = "1";
    setTimeout(() => {
      dom.flashEl.style.opacity = "0";
    }, 150);
  };

  const render = (state, threshold) => {
    const dir = state.direction.idle
      ? { arrow: "—", text: "静止" }
      : angleToDirection(state.direction.angleDeg);

    dom.directionLabel.className = state.direction.idle
      ? "direction-label idle"
      : "direction-label";
    dom.directionLabel.textContent = `${dir.arrow} ${dir.text}`;
    dom.directionDeg.textContent = state.direction.idle
      ? `velocity ${formatNumber(state.velocity.speed)} px/s`
      : `${Math.round(state.direction.angleDeg)}°  ·  ${formatNumber(state.velocity.speed)} px/s`;

    drawCompass(
      state.direction.angleDeg,
      state.direction.idle,
      state.acceleration.magnitude,
    );

    dom.axisX.textContent = state.direction.unitX.toFixed(2);
    dom.axisX.className = `axis-value ${axisClass(state.direction.unitX)}`;
    dom.axisY.textContent = state.direction.unitY.toFixed(2);
    dom.axisY.className = `axis-value ${axisClass(state.direction.unitY)}`;

    dom.statPos.innerHTML = `${formatNumber(state.position.x)} / ${formatNumber(state.position.y)}<span class="unit">px</span>`;
    dom.statVel.innerHTML = `${formatNumber(state.velocity.speed)}<span class="unit">px/s</span>`;
    dom.statAcc.innerHTML = `${formatNumber(state.acceleration.magnitude)}<span class="unit">px/s²</span>`;
    dom.statDist.innerHTML = `${formatNumber(state.totalDistance)}<span class="unit">px</span>`;
    dom.statShakes.textContent = state.shakeCount;

    drawScope(state.history, state.historyLength, threshold);

    if (state.didShake) {
      appendShakeLog(state.acceleration.magnitude, dir.text);
      flashShake();
    }
  };

  return {
    showUnsupported,
    showTracking,
    setThresholdLabel,
    onThresholdChange,
    getInitialThreshold,
    render,
  };
};
