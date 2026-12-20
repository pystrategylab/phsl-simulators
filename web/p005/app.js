/**
 * PHSL Project 005: Fabian Strategy — Pure Client-Side Simulator
 * 1:1 algorithmic parity with `Feibianmethod.py` (100x100 ContinuousSpace ABM).
 */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  if (/\/p005(\/|$)/i.test(window.location.pathname)) {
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
    uniform(lo, hi) { return lo + this.next() * (hi - lo); }
    shuffle(arr) {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(this.next() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    }
  }

  class StrategyModel {
    constructor({ safeDist, decayRate, harassPower, maxSteps, seed = 217 }) {
      this.safeDist = safeDist;
      this.decayRate = decayRate;
      this.harassPower = harassPower;
      this.maxSteps = maxSteps;
      this.rng = new Mulberry32(seed);
      this.stepCount = 0;

      this.aggressor = {
        type: "Aggressor",
        x: this.rng.uniform(0, 20),
        y: this.rng.uniform(0, 20),
        morale: 100.0,
        trail: [],
      };
      this.aggressor.trail.push([this.aggressor.x, this.aggressor.y]);

      this.fabians = [];
      for (let i = 0; i < 3; i++) {
        const f = {
          type: "Fabian",
          x: this.rng.uniform(40, 60),
          y: this.rng.uniform(40, 60),
          trail: [],
        };
        f.trail.push([f.x, f.y]);
        this.fabians.push(f);
      }

      this.history = [{ step: 0, morale: 100.0 }];
    }

    dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

    moveTowards(agent, tx, ty, speed) {
      const dx = tx - agent.x, dy = ty - agent.y;
      const d = Math.hypot(dx, dy);
      if (d > 0) {
        agent.x = Math.max(0, Math.min(99.9, agent.x + (dx / d) * speed));
        agent.y = Math.max(0, Math.min(99.9, agent.y + (dy / d) * speed));
      }
    }

    moveAway(agent, tx, ty, speed) {
      const dx = tx - agent.x, dy = ty - agent.y;
      const d = Math.hypot(dx, dy);
      if (d > 0) {
        agent.x = Math.max(0, Math.min(99.9, agent.x - (dx / d) * speed));
        agent.y = Math.max(0, Math.min(99.9, agent.y - (dy / d) * speed));
      }
    }

    step() {
      if (this.stepCount >= this.maxSteps) return;
      this.stepCount++;
      const all = this.rng.shuffle([this.aggressor, ...this.fabians]);

      for (const ag of all) {
        if (ag.type === "Aggressor") {
          let nearest = this.fabians[0], minD = this.dist(ag, this.fabians[0]);
          for (const f of this.fabians) {
            const d = this.dist(ag, f);
            if (d < minD) { minD = d; nearest = f; }
          }
          this.moveTowards(ag, nearest.x, nearest.y, 1.2);
          ag.morale = Math.max(0, ag.morale - this.decayRate);
        } else {
          const enemy = this.aggressor;
          const d = this.dist(ag, enemy);
          if (enemy.morale < 30) {
            this.moveTowards(ag, enemy.x, enemy.y, 1.5);
            enemy.morale = Math.max(0, enemy.morale - this.harassPower * 2);
          } else if (d < this.safeDist) {
            this.moveAway(ag, enemy.x, enemy.y, 1.5);
          } else if (d > this.safeDist + 5) {
            this.moveTowards(ag, enemy.x, enemy.y, 1.0);
          }
          if (d < this.safeDist * 1.5) {
            enemy.morale = Math.max(0, enemy.morale - this.harassPower);
          }
        }
      }

      this.aggressor.trail.push([this.aggressor.x, this.aggressor.y]);
      if (this.aggressor.trail.length > 50) this.aggressor.trail.shift();
      for (const f of this.fabians) {
        f.trail.push([f.x, f.y]);
        if (f.trail.length > 50) f.trail.shift();
      }
      this.history.push({ step: this.stepCount, morale: Number(this.aggressor.morale.toFixed(2)) });
    }
  }

  const COPY = {
    history: {
      badge: "PHSL · PROJECT 005 · 历史战略数字风洞",
      title: "费边策略：第二次布匿战争非对称消耗",
      subtitle: "公元前 217 年 费边 vs 汉尼拔 · 100×100 连续空间 ABM × 空间换时间",
      hookTitle: "先看这一句（反直觉核心）",
      hookBody: "弱者面对战无不胜的强敌，靠的不是硬碰硬决战，而是用 1.5 vs 1.2 的敏捷速度差保持安全缓冲圈、拒绝决战，让强敌的后勤负担（decay）与侧翼骚扰持续放血；一旦敌军士气跌破 30，三支费边部队立即转为全速合围反杀。",
      lblSafe: "地理缓冲区深度 (safe_dist)",
      hintSafe: "费边部队触发规避撤退的安全距离阈值",
      lblDecay: "远征后勤压力 (decay_rate)",
      hintDecay: "汉尼拔孤军深入每回合承受的固定粮草与士气流失",
      lblHarass: "游击骚扰强度 (harass_power)",
      hintHarass: "进入 1.5×安全圈后的侧翼打击力，敌士气 < 30 时翻倍",
      lblSteps: "模拟周期（回合）",
      hintSteps: "拉长周期可观察完整的“风筝消耗 → 总反攻”两阶段反转",
      aggName: "汉尼拔远征军",
      fabName: "费边防御部队 (×3)",
      resName: "军队士气/粮草",
      presets: [
        { id: "classic", name: "经典费边消耗（历史）", tag: "缓冲 15 · 压力 0.30 · 骚扰 0.20", safe: 15, decay: 0.3, harass: 0.2, steps: 150 },
        { id: "lean", name: "精锐强军抗消耗", tag: "缓冲 15 · 压力 0.10 · 骚扰 0.05", safe: 15, decay: 0.1, harass: 0.05, steps: 120 },
        { id: "hyper", name: "高损耗极速崩盘", tag: "缓冲 24 · 压力 0.70 · 骚扰 0.35", safe: 24, decay: 0.7, harass: 0.35, steps: 150 },
        { id: "close", name: "贴身缠斗游击战", tag: "缓冲 8 · 压力 0.25 · 骚扰 0.40", safe: 8, decay: 0.25, harass: 0.4, steps: 150 },
      ],
    },
    mba: {
      badge: "PHSL · PROJECT 005 · MBA 颠覆性创新风洞",
      title: "颠覆性创新：行业巨头 vs 敏捷挑战者",
      subtitle: "非对称竞争、高昂组织烧钱率与蓝海侧翼蚕食的量化推演",
      hookTitle: "先看这一句（商业反直觉核心）",
      hookBody: "敏捷初创企业从不在红海与巨头正面打价格战，而是利用低成本与蓝海隔离带持续规避正面交锋，同时蚕食边缘利润；巨头高昂的固定组织烧钱率（Burn Rate）每季度都在自动失血，一旦资本与市场信心跌破 30 临界点，挑战者立刻全面反攻收割。",
      lblSafe: "蓝海策略隔离带 (safe_dist)",
      hintSafe: "挑战者避开巨头核心红海业务的战略隔离半径",
      lblDecay: "巨头组织运营烧钱率 (Burn Rate)",
      hintDecay: "庞大组织架构与固定资产每季度带来的刚性失血",
      lblHarass: "利润与细分市场蚕食能力",
      hintHarass: "边缘低价/新体验切入对巨头现金牛的持续侵蚀",
      lblSteps: "竞争周期（季度）",
      hintSteps: "观察巨头资本曲线跌破 30 后触发的市场全面逆转",
      aggName: "行业现任巨头 (Incumbent)",
      fabName: "敏捷颠覆者 (Disruptor ×3)",
      resName: "可用资本/市场份额",
      presets: [
        { id: "classic", name: "经典创新者窘境", tag: "隔离 15 · 烧钱 0.30 · 蚕食 0.20", safe: 15, decay: 0.3, harass: 0.2, steps: 150 },
        { id: "lean", name: "精益巨头守住阵地", tag: "隔离 15 · 烧钱 0.10 · 蚕食 0.05", safe: 15, decay: 0.1, harass: 0.05, steps: 120 },
        { id: "hyper", name: "臃肿巨头迅速出清", tag: "隔离 24 · 烧钱 0.70 · 蚕食 0.35", safe: 24, decay: 0.7, harass: 0.35, steps: 150 },
        { id: "close", name: "近身价格战贴身蚕食", tag: "隔离 8 · 烧钱 0.25 · 蚕食 0.40", safe: 8, decay: 0.25, harass: 0.4, steps: 150 },
      ],
    },
  };

  let perspective = "history";
  let activePreset = "classic";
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
    if (model.stepCount >= model.maxSteps) return;
    stopPlay();
    timer = setInterval(() => {
      model.step();
      renderAll();
      if (model.stepCount >= model.maxSteps || model.aggressor.morale <= 0) stopPlay();
    }, speedMult === 2 ? 32 : 75);
    updatePlayBtn();
  }
  function updatePlayBtn() {
    if (!model) return;
    const done = model.stepCount >= model.maxSteps || model.aggressor.morale <= 0;
    $("btn-play").disabled = done; $("btn-step").disabled = done;
    $("btn-play").textContent = done ? "推演完成" : timer ? "❚❚ 暂停" : "▶ 开始推演";
  }

  function resetModel(ov, presetId) {
    stopPlay();
    activePreset = presetId || null;
    if (ov) {
      $("slider-safe").value = ov.safe;
      $("slider-decay").value = ov.decay;
      $("slider-harass").value = ov.harass;
      $("slider-steps").value = ov.steps;
    }
    const safeDist = Number($("slider-safe").value);
    const decayRate = Number($("slider-decay").value);
    const harassPower = Number($("slider-harass").value);
    const maxSteps = Number($("slider-steps").value);
    $("val-safe").textContent = `${safeDist}`;
    $("val-decay").textContent = decayRate.toFixed(2);
    $("val-harass").textContent = harassPower.toFixed(2);
    $("val-steps").textContent = `${maxSteps}`;

    model = new StrategyModel({ safeDist, decayRate, harassPower, maxSteps, seed: 217 });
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
    $("lbl-safe").textContent = c.lblSafe; $("hint-safe").textContent = c.hintSafe;
    $("lbl-decay").textContent = c.lblDecay; $("hint-decay").textContent = c.hintDecay;
    $("lbl-harass").textContent = c.lblHarass; $("hint-harass").textContent = c.hintHarass;
    $("lbl-steps").textContent = c.lblSteps; $("hint-steps").textContent = c.hintSteps;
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
      ["#a62626", c.aggName],
      ["#245668", c.fabName],
      ["#9a6721", "1.5× 侧翼骚扰圈"],
    ].map(([col, txt]) => `<span class="legend-item"><span class="legend-swatch" style="background:${col}"></span>${txt}</span>`).join("");
  }

  function renderKPIsAndChain() {
    const c = COPY[perspective];
    const m = model.aggressor.morale;
    const phase = m <= 0 ? "彻底瓦解" : m < 30 ? "全速合围反攻！" : "风筝消耗阶段";
    const inRange = model.fabians.filter((f) => model.dist(f, model.aggressor) < model.safeDist * 1.5).length;

    $("ui-turn-badge").textContent = `Step ${model.stepCount} / ${model.maxSteps} · ${phase}`;
    $("ui-progress-fill").style.width = `${(model.stepCount / model.maxSteps) * 100}%`;

    const chain = [
      { l: "机动速度差", v: "1.5 vs 1.2", cls: "" },
      { l: "固定消耗/步", v: `-${model.decayRate.toFixed(2)}`, cls: model.decayRate >= 0.5 ? "danger" : "" },
      { l: "骚扰圈内兵力", v: `${inRange} / 3`, cls: inRange > 0 ? "warn" : "" },
      { l: "当前战术阶段", v: phase.slice(0, 6), cls: m < 30 ? "danger" : "" },
      { l: c.resName, v: `${m.toFixed(1)}`, cls: m <= 50 ? "danger" : "" },
    ];
    $("ui-causal-chain").innerHTML = chain.map((n) => `
      <div class="chain-node ${n.cls}">
        <div class="chain-node-label">${n.l}</div>
        <div class="chain-node-val">${n.v}</div>
        <span class="chain-arrow">→</span>
      </div>`).join("");

    const kpis = [
      { l: c.resName, v: `${m.toFixed(1)}`, s: "起始 100 · 反攻线 30", c: m < 30 ? "danger" : m <= 50 ? "warn" : "ok" },
      { l: "当前阶段", v: m < 30 ? "合围反攻" : "空间拉扯", s: m < 30 ? "伤害翻倍 (2×)" : "避战保距离", c: m < 30 ? "danger" : "" },
      { l: "圈内骚扰部队", v: `${inRange} / 3`, s: `骚扰半径 ${(model.safeDist * 1.5).toFixed(1)}`, c: "" },
      { l: "安全缓冲半径", v: `${model.safeDist}`, s: "触发撤退距离", c: "" },
      { l: "固定耗损率", v: `-${model.decayRate.toFixed(2)}`, s: "每步刚性失血", c: "" },
      { l: "预计终局归属", v: m > 50 ? "进攻方占优" : "费边方占优", s: "判定线 50.0", c: m <= 50 ? "ok" : "warn" },
    ];
    $("ui-kpi-grid").innerHTML = kpis.map((k) => `
      <div class="kpi-card">
        <div class="kpi-label">${k.l}</div>
        <div class="kpi-value ${k.c}">${k.v}</div>
        <div class="kpi-sub">${k.s}</div>
      </div>`).join("");
  }

  function drawArena() {
    const canvas = $("canvas-arena"), W = 420, H = 420;
    const ctx = prepCanvas(canvas, W, H);
    const pad = 18, size = W - pad * 2;
    const toPx = (v) => pad + (v / 100) * size;

    ctx.fillStyle = "#fbf8f1"; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "#d8ccb8"; ctx.lineWidth = 1.5; ctx.strokeRect(pad, pad, size, size);

    // Subtle 25-unit grid lines
    ctx.strokeStyle = "#ede5d6"; ctx.lineWidth = 1;
    [25, 50, 75].forEach((g) => {
      const p = toPx(g);
      ctx.beginPath(); ctx.moveTo(p, pad); ctx.lineTo(p, pad + size); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(pad, p); ctx.lineTo(pad + size, p); ctx.stroke();
    });

    const ag = model.aggressor;
    const ax = toPx(ag.x), ay = pad + size - (ag.y / 100) * size;

    // 1.5x Harassment ring around aggressor
    ctx.beginPath();
    ctx.arc(ax, ay, (model.safeDist * 1.5 / 100) * size, 0, Math.PI * 2);
    ctx.strokeStyle = ag.morale < 30 ? "rgba(166, 38, 38, 0.55)" : "rgba(154, 103, 33, 0.45)";
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.setLineDash([]);

    // Motion trails
    const drawTrail = (trail, color) => {
      if (trail.length < 2) return;
      ctx.strokeStyle = color; ctx.lineWidth = 1.5;
      ctx.beginPath();
      trail.forEach(([tx, ty], i) => {
        const px = toPx(tx), py = pad + size - (ty / 100) * size;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.stroke();
    };
    drawTrail(ag.trail, "rgba(166, 38, 38, 0.35)");
    for (const f of model.fabians) drawTrail(f.trail, "rgba(36, 86, 104, 0.35)");

    // Draw Fabians (Blue circles)
    for (const f of model.fabians) {
      const fx = toPx(f.x), fy = pad + size - (f.y / 100) * size;
      ctx.beginPath();
      ctx.arc(fx, fy, 7, 0, Math.PI * 2);
      ctx.fillStyle = "#245668";
      ctx.fill();
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5; ctx.stroke();
    }

    // Draw Aggressor (Red X)
    ctx.strokeStyle = "#a62626"; ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(ax - 7, ay - 7); ctx.lineTo(ax + 7, ay + 7);
    ctx.moveTo(ax + 7, ay - 7); ctx.lineTo(ax - 7, ay + 7);
    ctx.stroke();

    ctx.fillStyle = "#1c1915"; ctx.font = "700 12px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText(`${COPY[perspective].resName}: ${ag.morale.toFixed(1)}`, ax, Math.max(pad + 14, ay - 14));
    ctx.textAlign = "left";
  }

  function drawCurve() {
    const canvas = $("canvas-curve"), W = 420, H = 420;
    const ctx = prepCanvas(canvas, W, H);
    ctx.fillStyle = "#fbf8f1"; ctx.fillRect(0, 0, W, H);
    const padL = 40, padR = 14, padT = 30, padB = 30, iW = W - padL - padR, iH = H - padT - padB;
    const xAt = (s) => padL + (s / model.maxSteps) * iW;
    const yAt = (v) => padT + iH * (1 - v / 100);

    // Threshold 50 & 30 lines
    ctx.strokeStyle = "#9a6721"; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(padL, yAt(50)); ctx.lineTo(W - padR, yAt(50)); ctx.stroke();
    ctx.strokeStyle = "#a62626";
    ctx.beginPath(); ctx.moveTo(padL, yAt(30)); ctx.lineTo(W - padR, yAt(30)); ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = "#245668"; ctx.lineWidth = 2.6;
    ctx.beginPath();
    model.history.forEach((h, i) => {
      const x = xAt(h.step), y = yAt(h.morale);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();

    ctx.fillStyle = "#7f7566"; ctx.font = "500 11px ui-monospace, monospace";
    ctx.fillText("100", 8, padT + 4);
    ctx.fillStyle = "#9a6721"; ctx.fillText("50 胜负线", 2, yAt(50) - 4);
    ctx.fillStyle = "#a62626"; ctx.fillText("30 反攻线", 2, yAt(30) - 4);
    ctx.fillStyle = "#7f7566"; ctx.fillText("0", 22, padT + iH + 4);
    ctx.fillText("T0", padL, H - 8);
    ctx.fillText(`T${model.maxSteps}`, W - padR - 28, H - 8);
  }

  function renderDebrief() {
    const m = model.aggressor.morale;
    const done = model.stepCount >= model.maxSteps || m <= 0;
    const fabianWins = m <= 50;
    $("ui-outcome-banner").className = `outcome-banner ${done ? (fabianWins ? "victory" : "defeat") : ""}`;
    const title = done
      ? fabianWins
        ? perspective === "mba" ? "颠覆性创新胜出！巨头在高烧钱与侧翼蚕食下出清" : "费边策略大获全胜！汉尼拔在漫长消耗中耗尽根基"
        : perspective === "mba" ? "现任巨头守住核心护城河（剩余资本 > 50）" : "汉尼拔维持了强大攻势（剩余士气 > 50）"
      : "实时非对称推演中";
    const desc = fabianWins
      ? perspective === "mba"
        ? `巨头资本已跌至 ${m.toFixed(1)}。典型的「创新者窘境」：敏捷挑战者利用大企业固定成本劣势与蓝海隔离带完成反向打击。`
        : `汉尼拔士气已跌至 ${m.toFixed(1)}。费边通过“空间换时间”拒绝主力决战，待敌军疲敝跌破 30 后反客为主。`
      : perspective === "mba"
      ? `巨头仍保有 ${m.toFixed(1)} 资本：只要大企业保持精益（低烧钱率），弱小的侧翼骚扰难以撼动核心盈利盘。`
      : `汉尼拔尚有 ${m.toFixed(1)} 士气：当前拖延与骚扰强度不足以动摇远征军根基，罗马面临决战压力。`;
    $("ui-outcome-banner").innerHTML = `<div class="outcome-top"><div class="outcome-headline"><h3>${title}</h3><p>${desc}</p></div></div>`;
  }

  function renderAll() {
    renderCopy();
    renderKPIsAndChain();
    drawArena();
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
  ["slider-safe", "slider-decay", "slider-harass", "slider-steps"].forEach((id) => $(id).addEventListener("input", () => resetModel()));
  document.querySelectorAll(".tab-btn").forEach((b) => {
    b.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach((x) => x.classList.toggle("active", x === b));
      document.querySelectorAll(".tab-pane").forEach((p) => p.classList.toggle("active", p.id === `tab-${b.dataset.tab}`));
    });
  });

  resetModel(COPY.history.presets[0], "classic");
})();
