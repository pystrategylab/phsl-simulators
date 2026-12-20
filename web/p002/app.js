/**
 * PHSL Project 002: Sea Power — Pure Client-Side Simulator
 * 1:1 algorithmic parity with `st_seapower.py` (Mesa SeaPowerModel + NationAgent).
 */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);

  // Detect hub hosting path (/p002/) to show back-to-hub button automatically
  if (/\/p002(\/|$)/i.test(window.location.pathname)) {
    const backBtn = $("btn-back-hub");
    if (backBtn) backBtn.style.display = "inline-flex";
  }

  class NationAgent {
    constructor(id, name, mbaName, strategy, color, pos, landBurden) {
      this.id = id;
      this.name = name;
      this.mbaName = mbaName;
      this.strategy = Object.assign({}, strategy);
      this.color = color;
      this.pos = pos;
      this.landBurden = landBurden;
      this.wealth = 500;
      this.industry = 120;
      this.merchantFleet = 50;
      this.navy = 20;
      this.hasSeaControl = false;
      this.isBlockaded = false;
    }

    get totalPower() {
      const shipVal = this.isBlockaded ? 0.2 : 2.0;
      return this.wealth + this.industry * 5 + this.navy * 15 + this.merchantFleet * shipVal;
    }

    step() {
      // 1. Economic cycle (exact st_seapower.py coefficients)
      const indMult = this.id === 2 ? 4.0 : this.isBlockaded ? 0.2 : 1.5;
      const baseIncome = this.industry * indMult;
      const tradeEff = this.hasSeaControl ? 2.0 : this.isBlockaded ? 0.05 : 0.8;
      const tradeIncome = this.merchantFleet * 2.0 * tradeEff;
      this.wealth += baseIncome + tradeIncome;

      // 2. Invest
      if (this.wealth > 10) {
        const budget = this.wealth * 0.4;
        this.wealth -= budget;
        const netBudget = budget * (1 - this.landBurden);
        this.industry += Math.floor((netBudget * this.strategy.industry) / 40);
        this.merchantFleet += Math.floor((netBudget * this.strategy.merchant) / 8);
        this.navy += Math.floor((netBudget * this.strategy.navy) / 15);
      }

      // 3. Maintenance
      const cost = this.navy * 0.8 + this.merchantFleet * 0.2;
      this.wealth = Math.max(0, this.wealth - cost);
    }
  }

  class SeaPowerModel {
    constructor(landBurdenGer, landBurdenUk, maxYears) {
      this.maxYears = maxYears;
      this.year = 0;
      this.seaState = "Contested";
      this.tirpitzTriggered = false;
      this.agents = [
        new NationAgent(1, "英国 (海权)", "苹果/亚马逊 (平台生态)", { navy: 0.6, merchant: 0.3, industry: 0.1 }, "#245668", [2.0, 7.6], landBurdenUk),
        new NationAgent(2, "德国 (陆权)", "华为/比亚迪 (垂直重工)", { navy: 0.3, merchant: 0.2, industry: 0.5 }, "#8B4513", [8.0, 2.6], landBurdenGer),
        new NationAgent(3, "荷兰 (商贸)", "细分隐形冠军", { navy: 0.1, merchant: 0.8, industry: 0.1 }, "#C27D2C", [5.0, 5.2], 0.1),
      ];
      this.history = [this.snapshot()];
    }

    determineSeaControl() {
      const sorted = this.agents.slice().sort((a, b) => b.navy - a.navy);
      const strongest = sorted[0];
      const runnerUp = sorted[1];
      const ratio = strongest.navy / Math.max(1, runnerUp.navy);

      for (const a of this.agents) {
        a.hasSeaControl = false;
        a.isBlockaded = false;
      }

      if (ratio > 1.2) {
        strongest.hasSeaControl = true;
        this.seaState = strongest.id === 1 ? "uk_domination" : strongest.id === 2 ? "ger_domination" : "ned_domination";
        for (const a of this.agents) {
          if (a !== strongest) a.isBlockaded = true;
        }
      } else {
        this.seaState = "Contested";
        strongest.navy *= 0.95;
        runnerUp.navy *= 0.95;
      }
    }

    step() {
      if (this.year >= this.maxYears) return;
      if (this.year === 15) {
        const ger = this.agents[1];
        if (ger.landBurden < 0.1) {
          ger.strategy = { navy: 0.8, merchant: 0.0, industry: 0.2 };
          ger.name = "德国 (提尔皮茨全面造舰)";
          ger.mbaName = "全产业链饱和投入";
          this.tirpitzTriggered = true;
        }
      }
      this.determineSeaControl();
      for (const a of this.agents) a.step();
      this.year += 1;
      this.history.push(this.snapshot());
    }

    snapshot() {
      const [uk, ger, ned] = this.agents;
      return {
        year: this.year,
        seaState: this.seaState,
        ukPower: uk.totalPower,
        gerPower: ger.totalPower,
        nedPower: ned.totalPower,
        ukNavy: uk.navy,
        gerNavy: ger.navy,
        nedNavy: ned.navy,
        ratio: Math.max(uk.navy, ger.navy) / Math.max(1, Math.min(uk.navy, ger.navy)),
      };
    }
  }

  const COPY = {
    history: {
      badge: "PHSL · PROJECT 002 · 历史战略数字风洞",
      title: "马汉海权论：大国兴衰与战略透支",
      subtitle: "1914 英德海权博弈 · 制海权封锁、陆防负担与《提尔皮茨计划》反事实推演",
      hookTitle: "先看这一句（反直觉核心）",
      hookBody: "德国的工业乘数（4.0×）远超英国（1.5×），却为何依然输掉海权争霸？因为陆上两线防御（陆防负担）像黑洞一样抽走了 50% 再投资预算，令英国稳守 1.2 倍舰队优势并实施贸易封锁；但只要德国将陆防负担压至 0.10 以下，第 15 年触发《提尔皮茨计划》即可依靠工业内循环逆转霸权。",
      lblGer: "德国的陆军防御负担",
      hintGer: "低于 0.10 时，第 15 年自动触发《提尔皮茨计划》（80% 预算造舰）",
      lblUk: "英国的陆军防御负担",
      hintUk: "岛国天然红利（默认 0.05），拉高可模拟深陷欧陆泥潭",
      lblYears: "模拟时长（年）",
      hintYears: "观察长期贸易复利与工业内循环的交叉拐点",
      mapTitle: "地缘海权与封锁态势图（气泡面积 = 综合国力，红虚线 = 被封锁）",
      presets: [
        { id: "pax", name: "英国治世（历史基线）", tag: "德 0.50 · 英 0.05", ger: 0.5, uk: 0.05, years: 60 },
        { id: "tirpitz", name: "提尔皮茨反事实破局", tag: "德 0.05 · 触发全面造舰", ger: 0.05, uk: 0.05, years: 60 },
        { id: "overextend", name: "大英陆战透支", tag: "德 0.50 · 英 0.40", ger: 0.5, uk: 0.4, years: 60 },
        { id: "armsrace", name: "双雄消耗战", tag: "德 0.25 · 英 0.20", ger: 0.25, uk: 0.2, years: 80 },
      ],
    },
    mba: {
      badge: "PHSL · PROJECT 002 · MBA 商业生态风洞",
      title: "平台霸权 vs 全产业链逆袭",
      subtitle: "渠道封杀、组织内耗与饱和式研发投入的量化博弈",
      hookTitle: "先看这一句（商业反直觉核心）",
      hookBody: "制造巨头虽然研发/生产内循环乘数高达 4.0×，但若背负沉重的非核心业务与管理内耗（高负担），就无法在核心渠道上追平轻资产平台（苹果/亚马逊），最终遭遇生态封锁；只有先砍掉内耗（负担 < 0.10）并在核心赛道实施 80% 饱和式投入，才能完成华为/比亚迪式全产业链突围。",
      lblGer: "重资产巨头内部管理/非核心负担",
      hintGer: "低于 0.10 时，第 15 季触发「饱和式研发突围」（80% 投入核心壁垒）",
      lblUk: "平台型巨头组织负担",
      hintUk: "轻资产平台默认组织负担极低（0.05）",
      lblYears: "经营周期（季/年）",
      hintYears: "观察渠道抽成复利与全产业链反脆弱的长期对决",
      mapTitle: "商业生态控制力与封锁态势图（气泡面积 = 企业综合实力）",
      presets: [
        { id: "pax", name: "平台垄断格局", tag: "制造负担 0.50 · 平台 0.05", ger: 0.5, uk: 0.05, years: 60 },
        { id: "tirpitz", name: "全产业链饱和突围", tag: "去内耗 0.05 · 80% 饱和研发", ger: 0.05, uk: 0.05, years: 60 },
        { id: "overextend", name: "平台多元化透支", tag: "制造 0.50 · 平台臃肿 0.40", ger: 0.5, uk: 0.4, years: 60 },
        { id: "armsrace", name: "双强拉锯战", tag: "制造 0.25 · 平台 0.20", ger: 0.25, uk: 0.2, years: 80 },
      ],
    },
  };

  let perspective = "history";
  let activePreset = "pax";
  let model = new SeaPowerModel(0.5, 0.05, 60);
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

  function stopPlay() {
    if (timer) { clearInterval(timer); timer = null; }
    updatePlayBtn();
  }
  function startPlay() {
    if (model.year >= model.maxYears) return;
    stopPlay();
    timer = setInterval(() => {
      model.step();
      renderAll();
      if (model.year >= model.maxYears) stopPlay();
    }, speedMult === 2 ? 75 : 170);
    updatePlayBtn();
  }
  function updatePlayBtn() {
    const done = model.year >= model.maxYears;
    $("btn-play").disabled = done;
    $("btn-step").disabled = done;
    $("btn-play").textContent = done ? "推演完成" : timer ? "❚❚ 暂停" : "▶ 开始推演";
  }

  function resetModel(ger, uk, years, presetId) {
    stopPlay();
    activePreset = presetId || null;
    const g = ger !== undefined ? ger : Number($("slider-ger").value);
    const u = uk !== undefined ? uk : Number($("slider-uk").value);
    const y = years !== undefined ? years : Number($("slider-years").value);
    $("slider-ger").value = g; $("val-ger").textContent = g.toFixed(2);
    $("slider-uk").value = u; $("val-uk").textContent = u.toFixed(2);
    $("slider-years").value = y; $("val-years").textContent = `${y}`;
    model = new SeaPowerModel(g, u, y);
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
    $("lbl-ger").textContent = c.lblGer; $("hint-ger").textContent = c.hintGer;
    $("lbl-uk").textContent = c.lblUk; $("hint-uk").textContent = c.hintUk;
    $("lbl-years").textContent = c.lblYears; $("hint-years").textContent = c.hintYears;
    $("ui-map-title").textContent = c.mapTitle;
    $("btn-mode-history").classList.toggle("active", perspective === "history");
    $("btn-mode-mba").classList.toggle("active", perspective === "mba");

    $("ui-preset-grid").innerHTML = c.presets.map((p) => `
      <button type="button" class="preset-btn ${activePreset === p.id ? "active" : ""}" data-id="${p.id}" data-ger="${p.ger}" data-uk="${p.uk}" data-y="${p.years}">
        <span class="preset-name">${p.name}</span>
        <span class="preset-tag">${p.tag}</span>
      </button>`).join("");
    $("ui-preset-grid").querySelectorAll(".preset-btn").forEach((b) => {
      b.addEventListener("click", () => {
        resetModel(Number(b.dataset.ger), Number(b.dataset.uk), Number(b.dataset.y), b.dataset.id);
        startPlay();
      });
    });

    $("ui-map-legend").innerHTML = [
      ["#245668", perspective === "mba" ? "平台型生态 (英)" : "大英帝国 (海权)"],
      ["#8B4513", perspective === "mba" ? "全产业链重工 (德)" : "德意志帝国 (陆权)"],
      ["#C27D2C", perspective === "mba" ? "细分隐形冠军 (荷)" : "荷兰 (商贸国)"],
    ].map(([col, txt]) => `<span class="legend-item"><span class="legend-swatch" style="background:${col}"></span>${txt}</span>`).join("");

    $("ui-faction-table").innerHTML = model.agents.map((a) => {
      const nm = perspective === "mba" ? a.mbaName : a.name;
      return `<div><strong>${nm}</strong>：海军 ${Math.round(a.strategy.navy * 100)}% · 商船 ${Math.round(a.strategy.merchant * 100)}% · 工业 ${Math.round(a.strategy.industry * 100)}%（负担 ${a.landBurden.toFixed(2)}）</div>`;
    }).join("");
  }

  function renderKPIsAndChain() {
    const [uk, ger, ned] = model.agents;
    const stateLabels = {
      Contested: perspective === "mba" ? "生态拉锯消耗" : "海域胶着消耗",
      uk_domination: perspective === "mba" ? "平台垄断封锁" : "英国治世 · 封锁成立",
      ger_domination: perspective === "mba" ? "全产业链反超霸权" : "德国海权霸权",
      ned_domination: "商贸中立领先",
    };
    const stLabel = stateLabels[model.seaState] || model.seaState;
    $("ui-turn-badge").textContent = `Year ${model.year} / ${model.maxYears} · ${stLabel}`;
    $("ui-progress-fill").style.width = `${(model.year / model.maxYears) * 100}%`;

    const ratio = uk.navy / Math.max(1, ger.navy);
    const chain = [
      { l: perspective === "mba" ? "制造内耗负担" : "德国陆防负担", v: `${Math.round(ger.landBurden * 100)}%`, cls: ger.landBurden >= 0.4 ? "danger" : "" },
      { l: perspective === "mba" ? "核心壁垒比 (英/德)" : "海军实力比 (英/德)", v: `${ratio.toFixed(2)}×`, cls: ratio > 1.2 || ratio < 0.83 ? "warn" : "" },
      { l: perspective === "mba" ? "渠道封锁状态" : "制海权状态", v: stLabel.slice(0, 6), cls: model.seaState === "ger_domination" ? "danger" : "" },
      { l: perspective === "mba" ? "平台总实力" : "英国总国力", v: `${Math.round(uk.totalPower).toLocaleString()}`, cls: "" },
      { l: perspective === "mba" ? "制造总实力" : "德国总国力", v: `${Math.round(ger.totalPower).toLocaleString()}`, cls: model.tirpitzTriggered ? "warn" : "" },
    ];
    $("ui-causal-chain").innerHTML = chain.map((n) => `
      <div class="chain-node ${n.cls}">
        <div class="chain-node-label">${n.l}</div>
        <div class="chain-node-val">${n.v}</div>
        <span class="chain-arrow">→</span>
      </div>`).join("");

    const kpis = [
      { l: perspective === "mba" ? "平台综合实力" : "英国综合国力", v: Math.round(uk.totalPower).toLocaleString(), s: `海军 ${Math.round(uk.navy)} · 商船 ${Math.round(uk.merchantFleet)}`, c: uk.hasSeaControl ? "ok" : "" },
      { l: perspective === "mba" ? "制造综合实力" : "德国综合国力", v: Math.round(ger.totalPower).toLocaleString(), s: `海军 ${Math.round(ger.navy)} · 工业 ${Math.round(ger.industry)}`, c: ger.hasSeaControl ? "warn" : "" },
      { l: perspective === "mba" ? "隐形冠军实力" : "荷兰综合国力", v: Math.round(ned.totalPower).toLocaleString(), s: ned.isBlockaded ? "遭遇封锁" : "自由贸易", c: ned.isBlockaded ? "danger" : "" },
      { l: perspective === "mba" ? "平台核心壁垒" : "英国海军吨位", v: Math.round(uk.navy).toLocaleString(), s: uk.hasSeaControl ? "制海权在手 (2.0×)" : "未控海", c: "" },
      { l: perspective === "mba" ? "制造核心壁垒" : "德国海军吨位", v: Math.round(ger.navy).toLocaleString(), s: model.tirpitzTriggered ? "提尔皮茨计划已触发!" : "常规建军", c: model.tirpitzTriggered ? "danger" : "" },
      { l: "制海权阈值", v: "1.20×", s: `当前比值 ${Math.max(uk.navy, ger.navy, ned.navy) / Math.max(1, [uk.navy, ger.navy, ned.navy].sort((a,b)=>b-a)[1]) >= 1.2 ? "已确立霸权" : "胶着消耗"}`, c: "" },
    ];
    $("ui-kpi-grid").innerHTML = kpis.map((k) => `
      <div class="kpi-card">
        <div class="kpi-label">${k.l}</div>
        <div class="kpi-value ${k.c}">${k.v}</div>
        <div class="kpi-sub">${k.s}</div>
      </div>`).join("");
  }

  function drawMap() {
    const canvas = $("canvas-map"), W = 840, H = 300;
    const ctx = prepCanvas(canvas, W, H);
    const bg = model.seaState === "uk_domination" ? "#e4eef3" : model.seaState === "ger_domination" ? "#f6e6e4" : "#ede5d6";
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle sea lanes (reserve top 64px for status header & top bubble title)
    ctx.strokeStyle = "rgba(28, 25, 21, 0.12)";
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = 1.5;
    const toPx = ([gx, gy]) => [80 + (gx / 10) * (W - 160), H - 36 - (gy / 10) * (H - 120)];
    const pts = model.agents.map((a) => toPx(a.pos));
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        ctx.beginPath(); ctx.moveTo(pts[i][0], pts[i][1]); ctx.lineTo(pts[j][0], pts[j][1]); ctx.stroke();
      }
    }
    ctx.setLineDash([]);

    // Status header on map (perspective-aware)
    ctx.fillStyle = "#1c1915";
    ctx.font = "700 13.5px 'Noto Serif SC', Georgia, serif";
    const isMba = perspective === "mba";
    const statusText = model.tirpitzTriggered
      ? (isMba ? "⚠ 第 15 期触发饱和研发突围：全产业链巨头投入 80% 预算强攻核心壁垒！" : "⚠ 第 15 年已触发《提尔皮茨计划》：德国转入 80% 饱和造舰！")
      : model.seaState === "uk_domination"
      ? (isMba ? "当前生态态势：平台生态垄断（掌握分发渠道，封锁对手）" : "当前海域态势：Pax Britannica（英国掌握制海权并封锁航道）")
      : model.seaState === "ger_domination"
      ? (isMba ? "当前生态态势：全产业链巨头反超，平台垄断易位" : "当前海域态势：陆权工业反超，海权霸主易位")
      : (isMba ? "当前生态态势：双强拉锯消耗（尚未确立垄断封锁）" : "当前海域态势：Contested（制海权胶着消耗战）");
    ctx.fillText(statusText, 20, 26);

    const maxP = Math.max(2000, ...model.agents.map((a) => a.totalPower));
    model.agents.forEach((a, idx) => {
      const [x, y] = pts[idx];
      const r = 16 + Math.sqrt(a.totalPower / maxP) * 38;

      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = a.color;
      ctx.globalAlpha = 0.85;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = "#1c1915";
      ctx.lineWidth = a.hasSeaControl ? 3 : 1.5;
      ctx.stroke();

      if (a.isBlockaded) {
        ctx.beginPath();
        ctx.arc(x, y, r + 8, 0, Math.PI * 2);
        ctx.strokeStyle = "#a62626";
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "#a62626";
        ctx.font = "700 12px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(isMba ? "✕ 渠道封锁" : "✕ BLOCKADED", x, y + r + 22);
      } else if (a.hasSeaControl) {
        ctx.fillStyle = "#245668";
        ctx.font = "700 12px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(isMba ? "★ 生态霸权" : "★ SEA CONTROL", x, y + r + 20);
      }

      ctx.fillStyle = "#ffffff";
      ctx.font = "700 12.5px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.fillText(Math.round(a.totalPower).toLocaleString(), x, y + 4);

      ctx.fillStyle = "#1c1915";
      ctx.font = "700 12.5px 'Noto Sans SC', sans-serif";
      ctx.fillText(isMba ? a.mbaName : a.name, x, y - r - 8);
      ctx.textAlign = "left";
    });
  }

  function drawDualChart(canvasId, keys, colors, labels) {
    const canvas = $(canvasId), W = 420, H = 210;
    const ctx = prepCanvas(canvas, W, H);
    ctx.fillStyle = "#fbf8f1"; ctx.fillRect(0, 0, W, H);
    const padL = 52, padR = 14, padT = 26, padB = 26, iW = W - padL - padR, iH = H - padT - padB;
    const hist = model.history;
    let maxV = 100;
    for (const h of hist) for (const k of keys) maxV = Math.max(maxV, h[k]);
    const xAt = (yr) => padL + (yr / Math.max(1, model.maxYears)) * iW;
    const yAt = (v) => padT + iH * (1 - v / (maxV * 1.08));

    ctx.strokeStyle = "#e3d9c6"; ctx.lineWidth = 1;
    [0.25, 0.5, 0.75].forEach((f) => {
      const y = padT + iH * f;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
    });

    keys.forEach((k, idx) => {
      ctx.strokeStyle = colors[idx]; ctx.lineWidth = 2.4;
      ctx.beginPath();
      hist.forEach((h, i) => {
        const x = xAt(h.year), y = yAt(h[k]);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.fillStyle = colors[idx];
      ctx.fillRect(padL + idx * 96, 10, 12, 3);
      ctx.fillStyle = "#585044";
      ctx.font = "500 11.5px sans-serif";
      ctx.fillText(labels[idx], padL + idx * 96 + 16, 15);
    });

    ctx.fillStyle = "#7f7566"; ctx.font = "500 11px ui-monospace, monospace";
    ctx.fillText(Math.round(maxV).toLocaleString(), 2, padT + 4);
    ctx.fillText("0", 34, padT + iH + 4);
    ctx.fillText("Y0", padL, H - 7);
    ctx.fillText(`Y${model.maxYears}`, W - padR - 28, H - 7);
  }

  function renderDebrief() {
    const winner = model.agents.slice().sort((a, b) => b.totalPower - a.totalPower)[0];
    const done = model.year >= model.maxYears;
    const isUk = winner.id === 1;
    const isGer = winner.id === 2;
    const cls = done ? (isUk ? "victory" : "defeat") : "";
    $("ui-outcome-banner").className = `outcome-banner ${cls}`;

    const title = done
      ? isUk
        ? perspective === "mba" ? "推演结论：平台型生态胜出（苹果 / 亚马逊模式）" : "推演结论：大英帝国胜出（马汉海权论验证）"
        : isGer
        ? perspective === "mba" ? "推演结论：全产业链巨头逆袭（华为 / 比亚迪模式）" : "推演结论：德意志帝国逆转霸权（陆权工业突围）"
        : "推演结论：和平商贸中立国胜出"
      : "实时战略评估（推演中）";

    const body = isUk
      ? perspective === "mba"
        ? "轻资产平台凭借极低内部负担与渠道控制权向全生态收税；制造巨头虽然产能惊人，却因高昂组织内耗失去渠道话语权而被封锁。"
        : "英国凭借低陆防红利维持 1.2 倍以上海军优势，用封锁切断对手贸易复利；德国虽工业乘数高达 4.0×，却被陆防负担抽干了造舰资金。"
      : isGer
      ? perspective === "mba"
        ? "重资产企业成功砍掉管理内耗（负担 < 0.10），依托垂直整合内循环硬扛渠道封锁，以 80% 饱和式研发投入击穿平台壁垒。"
        : "德国通过外交降低陆防负担并触发《提尔皮茨计划》，凭借 4.0× 工业内循环扛住封锁、用 80% 预算堆出世界第一舰队终结海洋霸权。"
      : "双方处于制海权胶着或平衡状态，细分商贸势力在夹缝中积累了可观财富。";

    $("ui-outcome-banner").innerHTML = `
      <div class="outcome-top">
        <div class="outcome-headline">
          <h3>${title}</h3>
          <p>${body}</p>
        </div>
      </div>`;
  }

  function renderAll() {
    renderCopy();
    renderKPIsAndChain();
    drawMap();
    const isMba = perspective === "mba";
    $("ui-chart-power-title").textContent = isMba ? "企业综合实力演变 (Total Power)" : "综合国力演变 (Total Power)";
    $("ui-chart-navy-title").textContent = isMba ? "核心研发/壁垒投入对比" : "海军吨位对比 (Naval Strength)";
    drawDualChart("canvas-power", ["ukPower", "gerPower", "nedPower"], ["#245668", "#8B4513", "#C27D2C"], isMba ? ["平台生态", "垂直制造", "隐形冠军"] : ["大英帝国", "德意志", "荷兰"]);
    drawDualChart("canvas-navy", ["ukNavy", "gerNavy", "nedNavy"], ["#245668", "#8B4513", "#C27D2C"], isMba ? ["平台壁垒", "制造壁垒", "细分壁垒"] : ["英国海军", "德国海军", "荷兰海军"]);
    renderDebrief();
    updatePlayBtn();
  }

  $("btn-mode-history").addEventListener("click", () => { perspective = "history"; renderAll(); });
  $("btn-mode-mba").addEventListener("click", () => { perspective = "mba"; renderAll(); });
  $("btn-play").addEventListener("click", () => (timer ? stopPlay() : startPlay()));
  $("btn-step").addEventListener("click", () => { stopPlay(); model.step(); renderAll(); });
  $("btn-reset").addEventListener("click", () => resetModel());
  $("btn-speed").addEventListener("click", () => { speedMult = speedMult === 1 ? 2 : 1; $("btn-speed").textContent = `速度 ${speedMult}×`; if (timer) startPlay(); });

  ["slider-ger", "slider-uk", "slider-years"].forEach((id) => {
    $(id).addEventListener("input", () => resetModel());
  });

  document.querySelectorAll(".tab-btn").forEach((b) => {
    b.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach((x) => x.classList.toggle("active", x === b));
      document.querySelectorAll(".tab-pane").forEach((p) => p.classList.toggle("active", p.id === `tab-${b.dataset.tab}`));
    });
  });

  renderAll();
})();
