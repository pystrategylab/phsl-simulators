/**
 * PHSL Project 004: The Moat Trap — Pure Client-Side Simulator
 * 1:1 algorithmic parity with `maginot.py` (20x20 Mesa MaginotModel).
 */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  if (/\/p004(\/|$)/i.test(window.location.pathname)) {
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
    randInt(lo, hi) { return lo + Math.floor(this.next() * (hi - lo + 1)); }
    shuffle(arr) {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(this.next() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    }
  }

  class MaginotModel {
    constructor(opts) {
      this.width = 20;
      this.height = 20;
      this.borderX = 10;
      this.gapSize = 5;
      this.maxSteps = 35;

      this.moatInvestment = opts.moatInvestment;
      this.totalUnits = opts.totalUnits;
      this.forestDensity = opts.forestDensity;
      this.reactionSpeed = opts.reactionSpeed;
      this.collapseThreshold = opts.collapseThreshold;
      this.strategy = opts.strategy; // 'Frontal' | 'Blitzkrieg'
      this.rng = new Mulberry32(opts.seed || 1940);

      this.stepCount = 0;
      this.redEscapeCount = 0;
      this.interceptCount = 0;
      this.gameOver = false;
      this.winner = null;

      // Terrain & Forts
      this.fortSet = new Set();
      let fortBudget = Math.floor(this.totalUnits * this.moatInvestment);
      const mobileBudget = this.totalUnits - fortBudget;
      for (let y = this.gapSize; y < this.height && fortBudget > 0; y++) {
        this.fortSet.add(`${this.borderX},${y}`);
        fortBudget--;
      }
      this.fortCount = this.fortSet.size;
      this.mobileCountInit = mobileBudget;

      this.units = [];
      let uid = 1;
      for (let i = 0; i < mobileBudget; i++) {
        this.units.push({
          id: uid++,
          team: "Blue",
          x: this.rng.randInt(this.borderX + 1, this.width - 2),
          y: this.rng.randInt(0, this.height - 1),
          active: true,
        });
      }
      for (let i = 0; i < 10; i++) {
        const y = this.strategy === "Frontal"
          ? this.rng.randInt(this.gapSize, this.height - 1)
          : this.rng.randInt(0, this.height - 1);
        this.units.push({ id: uid++, team: "Red", x: 0, y, active: true });
      }

      this.history = [this.collect()];
    }

    isForest(x, y) {
      return x >= this.borderX - 1 && x <= this.borderX + 1 && y < this.gapSize;
    }

    dist(x1, y1, x2, y2) { return Math.hypot(x1 - x2, y1 - y2); }

    isOccupiedByUnit(x, y, exclude) {
      return this.units.some((u) => u.active && u !== exclude && u.x === x && u.y === y);
    }

    stepBlue(u) {
      if (this.rng.next() > this.reactionSpeed) return;
      const reds = this.units.filter((r) => r.active && r.team === "Red");
      if (reds.length > 0) {
        let target = reds[0], bestD = this.dist(u.x, u.y, reds[0].x, reds[0].y);
        for (const r of reds) {
          const d = this.dist(u.x, u.y, r.x, r.y);
          if (d < bestD) { bestD = d; target = r; }
        }
        if (bestD <= 1.5) {
          target.active = false;
          u.active = false;
          this.interceptCount++;
          return;
        }
        this.moveBlueTowards(u, target.x, target.y);
      } else {
        const rx = this.width - 5, ry = 2;
        if (this.dist(u.x, u.y, rx, ry) > 1) this.moveBlueTowards(u, rx, ry);
      }
    }

    moveBlueTowards(u, tx, ty) {
      let best = null, bestD = Infinity;
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          if (dx === 0 && dy === 0) continue;
          const nx = u.x + dx, ny = u.y + dy;
          if (nx < 0 || nx >= this.width || ny < 0 || ny >= this.height) continue;
          if (this.fortSet.has(`${nx},${ny}`)) continue;
          if (this.isOccupiedByUnit(nx, ny, u)) continue;
          const d = this.dist(nx, ny, tx, ty);
          if (d < bestD) { bestD = d; best = [nx, ny]; }
        }
      }
      if (best) { u.x = best[0]; u.y = best[1]; }
    }

    stepRed(u) {
      if (this.isForest(u.x, u.y) && this.rng.next() < this.forestDensity) return;

      if (u.x >= this.width - 2) {
        this.redEscapeCount++;
        u.active = false;
        if (this.redEscapeCount >= this.collapseThreshold) {
          this.gameOver = true;
          this.winner = "Red";
        }
        return;
      }

      const targetX = this.width;
      const targetY = this.strategy === "Blitzkrieg" ? 2 : u.y;
      const yWeight = this.strategy === "Blitzkrieg" ? 0.8 : 0.1;

      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      let best = [u.x, u.y], minD = 9999;
      for (const [dx, dy] of dirs) {
        const nx = u.x + dx, ny = u.y + dy;
        if (nx < 0 || nx >= this.width || ny < 0 || ny >= this.height) continue;
        const hasFort = this.fortSet.has(`${nx},${ny}`);
        if (this.strategy === "Blitzkrieg" && hasFort) continue;
        const d = Math.abs(nx - targetX) + Math.abs(ny - targetY) * yWeight;
        if (d < minD) { minD = d; best = [nx, ny]; }
      }
      if (!this.fortSet.has(`${best[0]},${best[1]}`)) {
        u.x = best[0]; u.y = best[1];
      }
    }

    step() {
      if (this.gameOver || this.stepCount >= this.maxSteps) return;
      this.stepCount++;
      const order = this.rng.shuffle(this.units.filter((u) => u.active));
      for (const u of order) {
        if (!u.active || this.gameOver) continue;
        if (u.team === "Blue") this.stepBlue(u);
        else this.stepRed(u);
      }
      const activeRed = this.units.filter((u) => u.active && u.team === "Red").length;
      if (!this.gameOver && (activeRed === 0 || this.stepCount >= this.maxSteps)) {
        this.gameOver = true;
        this.winner = "Blue";
      }
      this.history.push(this.collect());
    }

    collect() {
      const infiltrators = this.units.filter((u) => u.active && u.team === "Red" && u.x > this.borderX).length;
      const activeBlue = this.units.filter((u) => u.active && u.team === "Blue").length;
      const activeRed = this.units.filter((u) => u.active && u.team === "Red").length;
      return {
        step: this.stepCount,
        infiltrators,
        escaped: this.redEscapeCount,
        activeBlue,
        activeRed,
      };
    }
  }

  const COPY = {
    history: {
      badge: "PHSL · PROJECT 004 · 历史战略数字风洞",
      title: "马奇诺防线与护城河陷阱",
      subtitle: "1940 阿登森林绕后突破 · 20×20 战术 ABM × 动态能力与灰度生存法则",
      hookTitle: "先看这一句（反直觉核心）",
      hookBody: "法军并不是输在兵力不够，而是把 90% 预算锁死在不会移动的混凝土堡垒里，导致阿登缺口背后的机动预备队稀缺且反应迟缓；而只要把修墙预算压低至 30%、将 OODA 反应速度提到 0.85+，同样总兵力就能动态封堵德军闪电绕后。",
      lblMoat: "护城河投入（静态堡垒占比）",
      hintMoat: "越高则混凝土墙越厚，但剩余机动预备队越少",
      lblUnits: "蓝方总兵力预算",
      hintUnits: "固定总预算在「静态堡垒」与「机动预备队」之间严格互斥",
      lblForest: "阿登森林密度（绕后阻力）",
      hintForest: "红方在森林缺口每回合停滞的概率",
      lblReact: "预备队反应速度（OODA）",
      hintReact: "蓝方机动部队每回合成功响应移动的概率（模拟通讯/官僚延迟）",
      lblThresh: "灰度崩溃阈值（允许突破数）",
      hintThresh: "允许少量渗透不致整体崩盘，反映系统反脆弱容错上限",
      presets: [
        { id: "1940", name: "1940 法国惨败（历史）", tag: "墙 90% · 反应 0.5 · 闪电战", moat: 0.9, units: 40, forest: 0.3, react: 0.5, thresh: 3, strat: "Blitzkrieg" },
        { id: "agile", name: "动态预备队反杀", tag: "墙 30% · 反应 0.9 · 闪电战", moat: 0.3, units: 40, forest: 0.3, react: 0.9, thresh: 3, strat: "Blitzkrieg" },
        { id: "ww1", name: "一战正面绞肉机", tag: "墙 90% · 正面强攻 Frontal", moat: 0.9, units: 40, forest: 0.3, react: 0.5, thresh: 3, strat: "Frontal" },
        { id: "dense", name: "高技术门槛泥潭", tag: "森林密度 0.8 · 闪电战", moat: 0.8, units: 40, forest: 0.8, react: 0.5, thresh: 3, strat: "Blitzkrieg" },
      ],
    },
    mba: {
      badge: "PHSL · PROJECT 004 · MBA 颠覆式创新风洞",
      title: "静态护城河陷阱：诺基亚为何输给苹果？",
      subtitle: "固定壁垒沉没成本、组织敏捷度（OODA）与微软式“灰度生存法则”",
      hookTitle: "先看这一句（商业反直觉核心）",
      hookBody: "诺基亚把 90% 资源锁在传统渠道与耐摔硬件（静态墙），苹果根本不攻墙，直接借触摸屏生态（阿登缺口）绕后；而微软在移动端被击穿后没有追求“零风险死磕”，而是接受灰度失血并把机动资源集结到 Azure 云计算，凭借资源流动性重回巅峰。",
      lblMoat: "传统静态护城河占比（专利/旧渠道）",
      hintMoat: "投入旧壁垒比例越高，可供新赛道机动的研发/现金预算越少",
      lblUnits: "企业总资源池（研发 + 资金）",
      hintUnits: "资源存量决定上限，但资源流动性决定生死",
      lblForest: "新技术路径门槛（森林阻力）",
      hintForest: "颠覆性技术（AI/新交互）在成熟前给挑战者带来的摩擦阻力",
      lblReact: "组织敏捷度 / 决策响应速度",
      hintReact: "越低代表大公司部门墙与官僚审批越严重",
      lblThresh: "企业反脆弱容错上限（灰度生存）",
      hintThresh: "允许对手抢走部分边缘份额而不触发主营崩盘",
      presets: [
        { id: "1940", name: "诺基亚/柯达式溃败", tag: "旧墙 90% · 官僚 0.5 · 颠覆绕后", moat: 0.9, units: 40, forest: 0.3, react: 0.5, thresh: 3, strat: "Blitzkrieg" },
        { id: "agile", name: "敏捷组织动态防御", tag: "旧墙 30% · 敏捷 0.9 · 颠覆绕后", moat: 0.3, units: 40, forest: 0.3, react: 0.9, thresh: 3, strat: "Blitzkrieg" },
        { id: "ww1", name: "同质化 Me-Too 撞墙", tag: "旧墙 90% · 正面硬刚 Frontal", moat: 0.9, units: 40, forest: 0.3, react: 0.5, thresh: 3, strat: "Frontal" },
        { id: "dense", name: "高技术门槛护城河", tag: "路径阻力 0.8 · 颠覆绕后", moat: 0.8, units: 40, forest: 0.8, react: 0.5, thresh: 3, strat: "Blitzkrieg" },
      ],
    },
  };

  let perspective = "history";
  let activePreset = "1940";
  let strategyMode = "Blitzkrieg";
  let model = null;
  let timer = null;
  let speedMult = 1;

  function prepCanvas(canvas, w, h) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  function stopPlay() { if (timer) { clearInterval(timer); timer = null; } updatePlayBtn(); }
  function startPlay() {
    if (model.gameOver) return;
    stopPlay();
    timer = setInterval(() => {
      model.step();
      renderAll();
      if (model.gameOver) stopPlay();
    }, speedMult === 2 ? 70 : 160);
    updatePlayBtn();
  }
  function updatePlayBtn() {
    if (!model) return;
    $("btn-play").disabled = model.gameOver;
    $("btn-step").disabled = model.gameOver;
    $("btn-play").textContent = model.gameOver ? "推演结束" : timer ? "❚❚ 暂停" : "▶ 开始推演";
  }

  function resetModel(ov, presetId) {
    stopPlay();
    activePreset = presetId || null;
    if (ov) {
      $("slider-moat").value = ov.moat;
      $("slider-units").value = ov.units;
      $("slider-forest").value = ov.forest;
      $("slider-react").value = ov.react;
      $("slider-thresh").value = ov.thresh;
      strategyMode = ov.strat;
    }
    const moat = Number($("slider-moat").value);
    const units = Number($("slider-units").value);
    const forest = Number($("slider-forest").value);
    const react = Number($("slider-react").value);
    const thresh = Number($("slider-thresh").value);
    $("val-moat").textContent = `${Math.round(moat * 100)}%`;
    $("val-units").textContent = `${units}`;
    $("val-forest").textContent = forest.toFixed(2);
    $("val-react").textContent = react.toFixed(2);
    $("val-thresh").textContent = `${thresh}`;
    $("btn-strat-frontal").classList.toggle("active", strategyMode === "Frontal");
    $("btn-strat-blitz").classList.toggle("active", strategyMode === "Blitzkrieg");

    model = new MaginotModel({
      moatInvestment: moat,
      totalUnits: units,
      forestDensity: forest,
      reactionSpeed: react,
      collapseThreshold: thresh,
      strategy: strategyMode,
      seed: 1940,
    });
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
    $("lbl-moat").textContent = c.lblMoat; $("hint-moat").textContent = c.hintMoat;
    $("lbl-units").textContent = c.lblUnits; $("hint-units").textContent = c.hintUnits;
    $("lbl-forest").textContent = c.lblForest; $("hint-forest").textContent = c.hintForest;
    $("lbl-react").textContent = c.lblReact; $("hint-react").textContent = c.hintReact;
    $("lbl-thresh").textContent = c.lblThresh; $("hint-thresh").textContent = c.hintThresh;
    $("btn-mode-history").classList.toggle("active", perspective === "history");
    $("btn-mode-mba").classList.toggle("active", perspective === "mba");

    $("ui-preset-grid").innerHTML = c.presets.map((p) => `
      <button type="button" class="preset-btn ${activePreset === p.id ? "active" : ""}" data-id="${p.id}">
        <span class="preset-name">${p.name}</span>
        <span class="preset-tag">${p.tag}</span>
      </button>`).join("");
    $("ui-preset-grid").querySelectorAll(".preset-btn").forEach((b) => {
      b.addEventListener("click", () => {
        const p = COPY[perspective].presets.find((x) => x.id === b.dataset.id);
        resetModel(p, p.id);
        startPlay();
      });
    });

    $("ui-map-legend").innerHTML = [
      ["#1c1915", perspective === "mba" ? "静态壁垒 (旧墙)" : "马奇诺堡垒"],
      ["#245668", perspective === "mba" ? "机动研发/现金" : "蓝方机动预备队"],
      ["#a62626", perspective === "mba" ? "颠覆式挑战者" : "德军装甲群"],
      ["#7fa878", perspective === "mba" ? "新路径缺口" : "阿登森林缺口"],
    ].map(([col, txt]) => `<span class="legend-item"><span class="legend-swatch" style="background:${col}"></span>${txt}</span>`).join("");
  }

  function renderKPIsAndChain() {
    const last = model.history[model.history.length - 1];
    $("ui-turn-badge").textContent = `Step ${model.stepCount} / ${model.maxSteps} · ${strategyMode}`;
    $("ui-progress-fill").style.width = `${(model.stepCount / model.maxSteps) * 100}%`;

    const chain = [
      { l: "静态修墙格数", v: `${model.fortCount}`, cls: model.moatInvestment >= 0.8 ? "warn" : "" },
      { l: "机动预备队初始", v: `${model.mobileCountInit}`, cls: model.mobileCountInit <= 6 ? "danger" : "" },
      { l: "已拦截歼敌", v: `${model.interceptCount}`, cls: "" },
      { l: "突破后方数", v: `${model.redEscapeCount} / ${model.collapseThreshold}`, cls: model.redEscapeCount >= model.collapseThreshold ? "danger" : model.redEscapeCount > 0 ? "warn" : "" },
      { l: "战局判定", v: model.gameOver ? (model.winner === "Blue" ? "防守幸存" : "防线崩溃") : "推演中", cls: model.winner === "Red" ? "danger" : "" },
    ];
    $("ui-causal-chain").innerHTML = chain.map((n) => `
      <div class="chain-node ${n.cls}">
        <div class="chain-node-label">${n.l}</div>
        <div class="chain-node-val">${n.v}</div>
        <span class="chain-arrow">→</span>
      </div>`).join("");

    const kpis = [
      { l: "静态堡垒墙", v: `${model.fortCount}`, s: `锁死 ${Math.round(model.moatInvestment * 100)}% 预算`, c: "" },
      { l: "存活机动部队", v: `${last.activeBlue}`, s: `初始 ${model.mobileCountInit} · 反应 ${model.reactionSpeed.toFixed(2)}`, c: last.activeBlue < 4 ? "warn" : "ok" },
      { l: "存活进攻方", v: `${last.activeRed}`, s: `已拦截 ${model.interceptCount} 支`, c: "" },
      { l: "越线渗透中", v: `${last.infiltrators}`, s: "已越过中心防线", c: last.infiltrators > 0 ? "warn" : "" },
      { l: "后方突破计数", v: `${model.redEscapeCount}`, s: `崩溃红线 ${model.collapseThreshold}`, c: model.redEscapeCount >= model.collapseThreshold ? "danger" : "" },
      { l: "进攻路线", v: strategyMode === "Blitzkrieg" ? "闪电绕后" : "正面强攻", s: `森林阻力 ${model.forestDensity.toFixed(2)}`, c: "" },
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
    const pad = 14, size = W - pad * 2, cell = size / 20;
    ctx.fillStyle = "#fbf8f1"; ctx.fillRect(0, 0, W, H);

    // Terrain cells
    for (let x = 0; x < 20; x++) {
      for (let y = 0; y < 20; y++) {
        const px = pad + x * cell;
        const py = pad + (19 - y) * cell;
        if (model.isForest(x, y)) ctx.fillStyle = "#cfe2c7";
        else if (x === 19) ctx.fillStyle = "#f4dedb";
        else ctx.fillStyle = "#f3ede2";
        ctx.fillRect(px, py, cell - 1, cell - 1);
      }
    }

    // Gap label
    ctx.fillStyle = "#2c6b4f";
    ctx.font = "700 12px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("阿登缺口", pad + 10.5 * cell, pad + (19 - 2) * cell + 4);
    ctx.textAlign = "left";

    // Forts
    ctx.fillStyle = "#1c1915";
    for (const key of model.fortSet) {
      const [fx, fy] = key.split(",").map(Number);
      ctx.fillRect(pad + fx * cell + 2, pad + (19 - fy) * cell + 2, cell - 4, cell - 4);
    }

    // Units
    for (const u of model.units) {
      if (!u.active) continue;
      const cx = pad + (u.x + 0.5) * cell;
      const cy = pad + (19 - u.y + 0.5) * cell;
      if (u.team === "Blue") {
        ctx.beginPath();
        ctx.arc(cx, cy, cell * 0.34, 0, Math.PI * 2);
        ctx.fillStyle = "#245668";
        ctx.fill();
      } else {
        ctx.fillStyle = "#a62626";
        ctx.beginPath();
        ctx.moveTo(cx + cell * 0.36, cy);
        ctx.lineTo(cx - cell * 0.30, cy - cell * 0.30);
        ctx.lineTo(cx - cell * 0.30, cy + cell * 0.30);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  function drawCurve() {
    const canvas = $("canvas-curve"), W = 420, H = 420;
    const ctx = prepCanvas(canvas, W, H);
    ctx.fillStyle = "#fbf8f1"; ctx.fillRect(0, 0, W, H);
    const padL = 38, padR = 14, padT = 32, padB = 30, iW = W - padL - padR, iH = H - padT - padB;
    const hist = model.history;
    const maxV = Math.max(10, model.collapseThreshold + 2);
    const xAt = (s) => padL + (s / model.maxSteps) * iW;
    const yAt = (v) => padT + iH * (1 - v / maxV);

    // Threshold dashed line
    ctx.strokeStyle = "#a62626"; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(padL, yAt(model.collapseThreshold)); ctx.lineTo(W - padR, yAt(model.collapseThreshold)); ctx.stroke();
    ctx.setLineDash([]);

    const lines = [
      ["infiltrators", "#9a6721", "越线渗透单位数"],
      ["escaped", "#a62626", "累计突破后方数"],
    ];
    lines.forEach(([k, col, lbl], idx) => {
      ctx.strokeStyle = col; ctx.lineWidth = 2.4;
      ctx.beginPath();
      hist.forEach((h, i) => {
        const x = xAt(h.step), y = yAt(h[k]);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.fillStyle = col; ctx.fillRect(padL + idx * 145, 12, 12, 3);
      ctx.fillStyle = "#585044"; ctx.font = "500 12px sans-serif";
      ctx.fillText(lbl, padL + idx * 145 + 16, 17);
    });

    ctx.fillStyle = "#7f7566"; ctx.font = "500 11px ui-monospace, monospace";
    ctx.fillText(`${maxV}`, 12, padT + 4);
    ctx.fillText(`红线${model.collapseThreshold}`, 2, yAt(model.collapseThreshold) - 4);
    ctx.fillText("0", 20, padT + iH + 4);
    ctx.fillText("T0", padL, H - 8);
    ctx.fillText(`T${model.maxSteps}`, W - padR - 26, H - 8);
  }

  function renderDebrief() {
    const isRedWin = model.winner === "Red";
    const isBlueWin = model.winner === "Blue";
    $("ui-outcome-banner").className = `outcome-banner ${isBlueWin ? "victory" : isRedWin ? "defeat" : ""}`;
    const title = isRedWin
      ? perspective === "mba" ? "核心市场失守！静态护城河被颠覆式路径绕穿" : "巴黎沦陷！德军闪电战绕过马奇诺防线"
      : isBlueWin
      ? strategyMode === "Frontal"
        ? "静态防线完胜：正面同质化强攻撞得头破血流"
        : perspective === "mba"
        ? "灰度生存胜利：动态预备队成功封堵颠覆缺口！"
        : "动态防御成功：机动预备队及时封堵了阿登缺口！"
      : "实时推演评估（可调整左侧预算与反应速度）";

    const desc = isRedWin
      ? `你把 ${Math.round(model.moatInvestment * 100)}% 预算锁死在了不会动的防线上，红方绕经阿登缺口突破了 ${model.redEscapeCount} 支单位（触及阈值 ${model.collapseThreshold}）。试着降低修墙比例、把 OODA 反应速度拉到 0.85 以上再测一次！`
      : isBlueWin
      ? strategyMode === "Frontal"
        ? "当对手选择同质化正面强攻时，静态护城河确实固若金汤——这说明只有“结构性绕后路径”才能颠覆巨头。"
        : `即便允许少量渗透（本次突破 ${model.redEscapeCount}/${model.collapseThreshold}），足够充沛且响应敏捷的机动预备队依然稳住了大局——资源流动性远胜于资源存量。`
      : "点击「开始推演」或切换预设剧本，对比 90% 静态修墙 vs 30% 动态预备队的惊人反差。";

    $("ui-outcome-banner").innerHTML = `<div class="outcome-top"><div class="outcome-headline"><h3>${title}</h3><p>${desc}</p></div></div>`;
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
  $("btn-strat-frontal").addEventListener("click", () => { strategyMode = "Frontal"; resetModel(); });
  $("btn-strat-blitz").addEventListener("click", () => { strategyMode = "Blitzkrieg"; resetModel(); });
  $("btn-play").addEventListener("click", () => (timer ? stopPlay() : startPlay()));
  $("btn-step").addEventListener("click", () => { stopPlay(); model.step(); renderAll(); });
  $("btn-reset").addEventListener("click", () => resetModel());
  $("btn-speed").addEventListener("click", () => { speedMult = speedMult === 1 ? 2 : 1; $("btn-speed").textContent = `速度 ${speedMult}×`; if (timer) startPlay(); });
  ["slider-moat", "slider-units", "slider-forest", "slider-react", "slider-thresh"].forEach((id) => $(id).addEventListener("input", () => resetModel()));
  document.querySelectorAll(".tab-btn").forEach((b) => {
    b.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach((x) => x.classList.toggle("active", x === b));
      document.querySelectorAll(".tab-pane").forEach((p) => p.classList.toggle("active", p.id === `tab-${b.dataset.tab}`));
    });
  });

  resetModel(COPY.history.presets[0], "1940");
})();
