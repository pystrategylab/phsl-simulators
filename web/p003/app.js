/**
 * PHSL Project 003: Land Power & Infrastructure Moat — Pure Client-Side Simulator
 * 1:1 algorithmic parity with `p003_landpower.py` (30x30 Heartland/Rimland Mesa ABM).
 */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  if (/\/p003(\/|$)/i.test(window.location.pathname)) {
    const backBtn = $("btn-back-hub");
    if (backBtn) backBtn.style.display = "inline-flex";
  }

  class Mulberry32 {
    constructor(seed) { this.s = seed >>> 0; }
    next() {
      this.s = (this.s + 0x6D2B79F5) >>> 0;
      let t = Math.imul(this.s ^ (this.s >>> 15), this.s | 1) >>> 0;
      t = (t ^ ((t + Math.imul(t ^ (t >>> 7), t | 61)) >>> 0)) >>> 0;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    choice(arr) { return arr[Math.floor(this.next() * arr.length)]; }
    shuffle(arr) {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(this.next() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    }
  }

  class LandPowerModel {
    constructor(railTech, capex, maxSteps, seed = 1904) {
      this.width = 30;
      this.height = 30;
      this.railTech = railTech;
      this.capex = capex;
      this.maxSteps = maxSteps;
      this.rng = new Mulberry32(seed);
      this.stepCount = 0;

      const cx = Math.floor(this.width / 2);
      const cy = Math.floor(this.height / 2);
      this.radius = Math.floor(this.width / 2.5);

      this.grid = [];
      for (let x = 0; x < this.width; x++) {
        this.grid[x] = [];
        for (let y = 0; y < this.height; y++) {
          const dist = Math.hypot(x - cx, y - cy);
          this.grid[x][y] = {
            terrain: dist < this.radius ? "Heartland" : "Rimland",
            hasRailway: false,
            owner: null,
          };
        }
      }

      this.agents = [];
      const landSpawns = [[cx, cy], [cx + 1, cy], [cx - 1, cy], [cx, cy + 1]];
      for (const [x, y] of landSpawns) {
        this.agents.push({ type: "Land", x, y, resources: capex * 2 });
      }
      const seaSpawns = [[0, 0], [this.width - 1, this.height - 1], [0, this.height - 1], [this.width - 1, 0]];
      for (const [x, y] of seaSpawns) {
        this.agents.push({ type: "Sea", x, y, resources: capex });
      }

      this.history = [this.collect()];
    }

    neighbors(x, y) {
      const out = [];
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx, ny = y + dy;
          if (nx >= 0 && nx < this.width && ny >= 0 && ny < this.height) out.push([nx, ny]);
        }
      }
      return out;
    }

    stepAgent(agent) {
      const cell = this.grid[agent.x][agent.y];
      if (cell.owner !== agent.type) {
        cell.owner = agent.type;
        agent.resources += 2;
      }

      if (agent.type === "Land") {
        if (!cell.hasRailway) {
          if (agent.resources >= 5) {
            cell.hasRailway = true;
            agent.resources -= 5;
          }
          return;
        }
        const moveCost = this.railTech <= 0.1 ? 9999 : 1 / this.railTech;
        agent.resources -= moveCost;
        this.expand(agent);
      } else {
        const isRim = cell.terrain === "Rimland";
        const moveCost = isRim ? 1 : 10;
        agent.resources -= moveCost;
        if (agent.resources < 10 && !isRim) {
          this.retreatToCoast(agent);
        } else {
          this.expand(agent);
        }
      }
    }

    expand(agent) {
      const nbrs = this.neighbors(agent.x, agent.y);
      const preferred = [];
      for (const [nx, ny] of nbrs) {
        const c = this.grid[nx][ny];
        if (agent.type === "Land") {
          if (!c.hasRailway || c.owner !== "Land") preferred.push([nx, ny]);
        } else {
          if ((c.terrain === "Rimland" && c.owner !== "Sea") || c.owner !== "Sea") preferred.push([nx, ny]);
        }
      }
      const [nx, ny] = this.rng.choice(preferred.length ? preferred : nbrs);
      agent.x = nx; agent.y = ny;
    }

    retreatToCoast(agent) {
      const cx = Math.floor(this.width / 2), cy = Math.floor(this.height / 2);
      let best = [agent.x, agent.y], maxD = -1;
      for (const [nx, ny] of this.neighbors(agent.x, agent.y)) {
        const d = (nx - cx) ** 2 + (ny - cy) ** 2;
        if (d > maxD) { maxD = d; best = [nx, ny]; }
      }
      agent.x = best[0]; agent.y = best[1];
    }

    step() {
      if (this.stepCount >= this.maxSteps) return;
      this.stepCount += 1;
      const order = this.rng.shuffle(this.agents);
      for (const a of order) this.stepAgent(a);

      if (this.stepCount % 10 === 0) {
        const current = this.agents.slice();
        for (const a of current) {
          if (a.resources > 120) {
            a.resources -= 50;
            const [nx, ny] = this.rng.choice(this.neighbors(a.x, a.y));
            this.agents.push({ type: a.type, x: nx, y: ny, resources: a.type === "Land" ? 150 : 100 });
          }
        }
      }
      this.history.push(this.collect());
    }

    collect() {
      let land = 0, sea = 0, rails = 0;
      for (let x = 0; x < this.width; x++) {
        for (let y = 0; y < this.height; y++) {
          const c = this.grid[x][y];
          if (c.owner === "Land") land++;
          else if (c.owner === "Sea") sea++;
          if (c.hasRailway) rails++;
        }
      }
      return {
        step: this.stepCount,
        land,
        sea,
        rails,
        landUnits: this.agents.filter((a) => a.type === "Land").length,
        seaUnits: this.agents.filter((a) => a.type === "Sea").length,
      };
    }
  }

  const COPY = {
    history: {
      badge: "PHSL · PROJECT 003 · 历史战略数字风洞",
      title: "麦金德陆权论与基础设施护城河",
      subtitle: "1904 西伯利亚铁路心脏地带 · 30×30 空间网格 ABM × 内线作战优势",
      hookTitle: "先看这一句（反直觉核心）",
      hookBody: "前 20 步里，红方（陆权）因把资金全砸去修铁路（-5 CAPEX）显得极其迟缓，蓝方（海权）早就横扫边缘海岸；但只要铁路技术效率 > 2.0，陆地边际移动成本跌破海运，红方即可依托「内线半径 < 外线圆周」实现 J 型曲线反超。",
      lblRail: "铁路技术效率 (Rail Tech)",
      hintRail: "0.0 = 马车泥潭；2.0 = 蒸汽铁路临界拐点；5.0 = 高铁/数字中台",
      lblCapex: "基础设施初始投入 (CAPEX)",
      hintCapex: "陆权启动资金 = 2×CAPEX，决定能否熬过修路期“死亡之谷”",
      lblSteps: "模拟步数 (Time)",
      hintSteps: "建议 80–120 步以完整观察 J 型反超拐点",
      presets: [
        { id: "crossover", name: "麦金德拐点（推荐）", tag: "效率 2.5 · CAPEX 150", rail: 2.5, capex: 150, steps: 100 },
        { id: "columbian", name: "前铁路海权霸世", tag: "效率 0.5 · 陆权被困", rail: 0.5, capex: 150, steps: 80 },
        { id: "valley", name: "重资产资金链断裂", tag: "效率 3.0 · CAPEX 30", rail: 3.0, capex: 30, steps: 80 },
        { id: "hsr", name: "高铁/强中台碾压", tag: "效率 4.5 · CAPEX 200", rail: 4.5, capex: 200, steps: 100 },
      ],
    },
    mba: {
      badge: "PHSL · PROJECT 003 · MBA 重资产复利风洞",
      title: "为什么京东亏了 10 年却赢了？重资产与大中台",
      subtitle: "自建仓配护城河、字节跳动“APP 工厂中台”与 J 型曲线量化推演",
      hookTitle: "先看这一句（商业反直觉核心）",
      hookBody: "轻资产流量平台（蓝方）在市场红利期扩张极快，但进入深水区供应链时履约成本暴涨 10 倍；重资产自建仓储/技术中台（红方）虽然前期经历漫长亏损“死亡之谷”，一旦基础设施连成网络，履约边际成本趋近于零，实现对轻资产对手的降维打击。",
      lblRail: "中台与履约网络效率",
      hintRail: "效率 > 2.0 代表自动化仓储/通用推荐中台跨越边际成本拐点",
      lblCapex: "初期重资产融资储备 (CAPEX)",
      hintCapex: "决定企业是否有足够现金流熬过自建基建的亏损期",
      lblSteps: "行业竞争周期",
      hintSteps: "前 30 期拼流量扩张，30 期后拼基础设施复利",
      presets: [
        { id: "crossover", name: "京东/亚马逊 J 型逆袭", tag: "效率 2.5 · 融资 150", rail: 2.5, capex: 150, steps: 100 },
        { id: "columbian", name: "流量平台黄金期", tag: "效率 0.5 · 基建未成", rail: 0.5, capex: 150, steps: 80 },
        { id: "valley", name: "现金流熬不过死亡谷", tag: "效率 3.0 · 融资仅 30", rail: 3.0, capex: 30, steps: 80 },
        { id: "hsr", name: "字节大中台 APP 工厂", tag: "效率 4.5 · 融资 200", rail: 4.5, capex: 200, steps: 100 },
      ],
    },
  };

  let perspective = "history";
  let activePreset = "crossover";
  let model = new LandPowerModel(2.5, 150, 100);
  let timer = null;
  let speedMult = 1;

  function prepCanvas(canvas, w, h) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  function stopPlay() { if (timer) { clearInterval(timer); timer = null; } updatePlayBtn(); }
  function startPlay() {
    if (model.stepCount >= model.maxSteps) return;
    stopPlay();
    timer = setInterval(() => {
      model.step();
      renderAll();
      if (model.stepCount >= model.maxSteps) stopPlay();
    }, speedMult === 2 ? 50 : 120);
    updatePlayBtn();
  }
  function updatePlayBtn() {
    const done = model.stepCount >= model.maxSteps;
    $("btn-play").disabled = done; $("btn-step").disabled = done;
    $("btn-play").textContent = done ? "推演完成" : timer ? "❚❚ 暂停" : "▶ 开始推演";
  }

  function resetModel(rail, capex, steps, presetId) {
    stopPlay();
    activePreset = presetId || null;
    const r = rail !== undefined ? rail : Number($("slider-rail").value);
    const c = capex !== undefined ? capex : Number($("slider-capex").value);
    const s = steps !== undefined ? steps : Number($("slider-steps").value);
    $("slider-rail").value = r; $("val-rail").textContent = r.toFixed(1);
    $("slider-capex").value = c; $("val-capex").textContent = `${c}`;
    $("slider-steps").value = s; $("val-steps").textContent = `${s}`;
    model = new LandPowerModel(r, c, s);
    renderAll();
  }

  function renderCopy() {
    const c = COPY[perspective];
    document.body.dataset.perspective = perspective;
    $("ui-badge").textContent = c.badge;
    $("ui-title").textContent = c.title;
    $("ui-subtitle").textContent = c.subtitle;
    $("ui-hook-title").textContent = c.hookTitle;
    $("ui-hook-body").textContent = c.hookBody;
    $("lbl-rail").textContent = c.lblRail; $("hint-rail").textContent = c.hintRail;
    $("lbl-capex").textContent = c.lblCapex; $("hint-capex").textContent = c.hintCapex;
    $("lbl-steps").textContent = c.lblSteps; $("hint-steps").textContent = c.hintSteps;
    $("btn-mode-history").classList.toggle("active", perspective === "history");
    $("btn-mode-mba").classList.toggle("active", perspective === "mba");

    $("ui-preset-grid").innerHTML = c.presets.map((p) => `
      <button type="button" class="preset-btn ${activePreset === p.id ? "active" : ""}" data-id="${p.id}" data-r="${p.rail}" data-c="${p.capex}" data-s="${p.steps}">
        <span class="preset-name">${p.name}</span>
        <span class="preset-tag">${p.tag}</span>
      </button>`).join("");
    $("ui-preset-grid").querySelectorAll(".preset-btn").forEach((b) => {
      b.addEventListener("click", () => {
        resetModel(Number(b.dataset.r), Number(b.dataset.c), Number(b.dataset.s), b.dataset.id);
        startPlay();
      });
    });

    $("ui-map-legend").innerHTML = [
      ["#d97a73", perspective === "mba" ? "重资产控制区" : "陆权控制区"],
      ["#6aa6c2", perspective === "mba" ? "轻资产边缘区" : "海权控制区"],
      ["#5c3a21", perspective === "mba" ? "自建仓配/中台网" : "已连通铁路网"],
    ].map(([col, txt]) => `<span class="legend-item"><span class="legend-swatch" style="background:${col}"></span>${txt}</span>`).join("");
  }

  function renderKPIsAndChain() {
    const last = model.history[model.history.length - 1];
    const landCost = model.railTech <= 0.1 ? "∞" : (1 / model.railTech).toFixed(2);
    const isMba = perspective === "mba";
    $("ui-turn-badge").textContent = `Step ${model.stepCount} / ${model.maxSteps}`;
    $("ui-progress-fill").style.width = `${(model.stepCount / model.maxSteps) * 100}%`;
    $("ui-map-title").textContent = isMba ? "深水区核心市场 vs 边缘流量区 · 自建网络动态演化（30×30）" : "心脏地带 vs 边缘地带 · 铁路网动态演化（30×30）";
    $("ui-chart-title").textContent = isMba ? "J 型曲线：重资产 / 轻资产版图与基建节点数" : "J 型曲线：陆权 / 海权覆盖率与铁路节点数";

    const chain = [
      { l: "初始投入 CAPEX", v: `${model.capex}`, cls: model.capex < 50 ? "danger" : "" },
      { l: isMba ? "自建基建/中台节点" : "已铺设铁路节点", v: `${last.rails} / 900`, cls: "" },
      { l: isMba ? "重资产边际履约成本" : "陆权边际移动成本", v: `${landCost}`, cls: model.railTech >= 2.0 ? "" : "warn" },
      { l: isMba ? "轻资产深水区阻力" : "海权内陆阻力", v: "10.0×", cls: "danger" },
      { l: isMba ? "版图对比 (重:轻)" : "领土对比 (陆:海)", v: `${last.land} : ${last.sea}`, cls: last.land > last.sea ? "" : "warn" },
    ];
    $("ui-causal-chain").innerHTML = chain.map((n) => `
      <div class="chain-node ${n.cls}">
        <div class="chain-node-label">${n.l}</div>
        <div class="chain-node-val">${n.v}</div>
        <span class="chain-arrow">→</span>
      </div>`).join("");

    const total = model.width * model.height;
    const kpis = [
      { l: perspective === "mba" ? "重资产覆盖率" : "陆权领土格数", v: `${last.land}`, s: `占比 ${((last.land / total) * 100).toFixed(1)}%`, c: last.land >= last.sea ? "ok" : "" },
      { l: perspective === "mba" ? "轻资产覆盖率" : "海权领土格数", v: `${last.sea}`, s: `占比 ${((last.sea / total) * 100).toFixed(1)}%`, c: "" },
      { l: perspective === "mba" ? "基础设施节点" : "铁路铺设里程", v: `${last.rails}`, s: `覆盖 ${((last.rails / total) * 100).toFixed(1)}% 网格`, c: "" },
      { l: "陆权边际成本", v: `${landCost}`, s: model.railTech > 2.0 ? "已低于海运 (1.0)" : "尚未突破拐点", c: model.railTech > 2.0 ? "ok" : "warn" },
      { l: perspective === "mba" ? "重资产分支数" : "陆权活跃部队", v: `${last.landUnits}`, s: "每10步盈利裂变", c: "" },
      { l: perspective === "mba" ? "轻资产分支数" : "海权活跃部队", v: `${last.seaUnits}`, s: "边缘网络扩张", c: "" },
    ];
    $("ui-kpi-grid").innerHTML = kpis.map((k) => `
      <div class="kpi-card">
        <div class="kpi-label">${k.l}</div>
        <div class="kpi-value ${k.c}">${k.v}</div>
        <div class="kpi-sub">${k.s}</div>
      </div>`).join("");
  }

  function drawGrid() {
    const canvas = $("canvas-grid"), W = 420, H = 420;
    const ctx = prepCanvas(canvas, W, H);
    const pad = 12, size = W - pad * 2, cellPx = size / model.width;

    ctx.fillStyle = "#fbf8f1"; ctx.fillRect(0, 0, W, H);

    for (let x = 0; x < model.width; x++) {
      for (let y = 0; y < model.height; y++) {
        const c = model.grid[x][y];
        const px = pad + x * cellPx;
        const py = pad + (model.height - 1 - y) * cellPx;
        ctx.fillStyle = c.owner === "Land" ? "#f2c6c2" : c.owner === "Sea" ? "#c7e1ee" : c.terrain === "Heartland" ? "#efe7d8" : "#f7f3ea";
        ctx.fillRect(px, py, cellPx - 0.5, cellPx - 0.5);
      }
    }

    // Heartland circle boundary
    ctx.strokeStyle = "rgba(154, 103, 33, 0.45)";
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, model.radius * cellPx, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Continuous railway network lines (LineCollection parity)
    ctx.strokeStyle = "#5c3a21";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let x = 0; x < model.width; x++) {
      for (let y = 0; y < model.height; y++) {
        if (!model.grid[x][y].hasRailway) continue;
        const cx = pad + (x + 0.5) * cellPx;
        const cy = pad + (model.height - 0.5 - y) * cellPx;
        if (x + 1 < model.width && model.grid[x + 1][y].hasRailway) {
          ctx.moveTo(cx, cy); ctx.lineTo(cx + cellPx, cy);
        }
        if (y + 1 < model.height && model.grid[x][y + 1].hasRailway) {
          ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - cellPx);
        }
      }
    }
    ctx.stroke();

    // Active agents
    for (const a of model.agents) {
      const cx = pad + (a.x + 0.5) * cellPx;
      const cy = pad + (model.height - 0.5 - a.y) * cellPx;
      ctx.beginPath();
      ctx.arc(cx, cy, cellPx * 0.36, 0, Math.PI * 2);
      ctx.fillStyle = a.type === "Land" ? "#a62626" : "#245668";
      ctx.fill();
    }
  }

  function drawCurve() {
    const canvas = $("canvas-curve"), W = 420, H = 420;
    const ctx = prepCanvas(canvas, W, H);
    ctx.fillStyle = "#fbf8f1"; ctx.fillRect(0, 0, W, H);
    const padL = 44, padR = 14, padT = 32, padB = 30, iW = W - padL - padR, iH = H - padT - padB;
    const hist = model.history;
    const maxV = Math.max(120, ...hist.map((h) => Math.max(h.land, h.sea, h.rails)));
    const xAt = (s) => padL + (s / Math.max(1, model.maxSteps)) * iW;
    const yAt = (v) => padT + iH * (1 - v / (maxV * 1.08));

    ctx.strokeStyle = "#e3d9c6"; ctx.lineWidth = 1;
    [0.25, 0.5, 0.75].forEach((f) => {
      const y = padT + iH * f;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
    });

    const series = [
      ["land", "#a62626", perspective === "mba" ? "重资产版图" : "陆权领土"],
      ["sea", "#245668", perspective === "mba" ? "轻资产版图" : "海权领土"],
      ["rails", "#5c3a21", perspective === "mba" ? "基建/中台网" : "铁路里程"],
    ];
    series.forEach(([k, col, lbl], idx) => {
      ctx.strokeStyle = col; ctx.lineWidth = 2.4;
      ctx.beginPath();
      hist.forEach((h, i) => {
        const x = xAt(h.step), y = yAt(h[k]);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.fillStyle = col; ctx.fillRect(padL + idx * 112, 12, 12, 3);
      ctx.fillStyle = "#585044"; ctx.font = "500 12px sans-serif";
      ctx.fillText(lbl, padL + idx * 112 + 16, 17);
    });

    ctx.fillStyle = "#7f7566"; ctx.font = "500 11px ui-monospace, monospace";
    ctx.fillText(`${Math.round(maxV)}`, 6, padT + 4);
    ctx.fillText("0", 26, padT + iH + 4);
    ctx.fillText("T0", padL, H - 8);
    ctx.fillText(`T${model.maxSteps}`, W - padR - 30, H - 8);
  }

  function renderDebrief() {
    const last = model.history[model.history.length - 1];
    const landWins = last.land >= last.sea;
    $("ui-outcome-banner").className = `outcome-banner ${model.stepCount >= model.maxSteps ? (landWins ? "victory" : "defeat") : ""}`;
    $("ui-outcome-banner").innerHTML = `
      <div class="outcome-top">
        <div class="outcome-headline">
          <h3>${perspective === "mba" ? (landWins ? "重资产 J 型曲线完成反超！" : "轻资产流量平台仍占先机") : (landWins ? "麦金德预言应验：陆权内线完成反超！" : "海权仍主宰外线边缘地带")}</h3>
          <p>${perspective === "mba"
            ? `当前已建基建节点 ${last.rails} 个，重资产版图 ${last.land} vs 轻资产 ${last.sea}。护城河往往是脏活累活堆出来的，但前提是 CAPEX 足以熬过前 25 步的“死亡之谷”。`
            : `当前铁路里程 ${last.rails} 格，陆权领土 ${last.land} vs 海权 ${last.sea}。当铁路效率超过 2.0，从圆心出发的内线半径将彻底击败沿外圈绕行的海权。`}</p>
        </div>
      </div>`;
  }

  function renderAll() {
    renderCopy();
    renderKPIsAndChain();
    drawGrid();
    drawCurve();
    renderDebrief();
    updatePlayBtn();
  }

  $("btn-mode-history").addEventListener("click", () => { perspective = "history"; renderAll(); });
  $("btn-mode-mba").addEventListener("click", () => { perspective = "mba"; renderAll(); });
  $("btn-play").addEventListener("click", () => (timer ? stopPlay() : startPlay()));
  $("btn-step").addEventListener("click", () => { stopPlay(); model.step(); renderAll(); });
  $("btn-reset").addEventListener("click", () => resetModel());
  $("btn-speed").addEventListener("click", () => { speedMult = speedMult === 1 ? 2 : 1; $("btn-speed").textContent = `速度 ${speedMult}×`; if (timer) startPlay(); });
  ["slider-rail", "slider-capex", "slider-steps"].forEach((id) => $(id).addEventListener("input", () => resetModel()));
  document.querySelectorAll(".tab-btn").forEach((b) => {
    b.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach((x) => x.classList.toggle("active", x === b));
      document.querySelectorAll(".tab-pane").forEach((p) => p.classList.toggle("active", p.id === `tab-${b.dataset.tab}`));
    });
  });

  renderAll();
})();
