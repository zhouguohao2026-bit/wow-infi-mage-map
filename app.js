(() => {
  const data = window.WOW_ROUTE_DATA;
  const STORAGE_KEY_LV = "wow_infi_mage_lv";
  const STORAGE_KEY_FM = "wow_infi_mage_flights";

  let currentLv = loadLevel();
  let currentStageId = findStageByLevel(currentLv).id;
  let currentVariantIdx = 0;
  let selectedPinIndex = null;
  let showGrid = false;
  let isZoomed = false;
  let unlockedFlights = loadFlights();
  let activeTab = "grind";

  const el = {
    currentLvText: document.getElementById("currentLvText"),
    stageSelect: document.getElementById("stageSelect"),
    lvDownBtn: document.getElementById("lvDownBtn"),
    lvUpBtn: document.getElementById("lvUpBtn"),
    flightCountBadge: document.getElementById("flightCountBadge"),
    mapVariantTabs: document.getElementById("mapVariantTabs"),
    gridToggleBtn: document.getElementById("gridToggleBtn"),
    zoomToggleBtn: document.getElementById("zoomToggleBtn"),
    mapViewport: document.getElementById("mapViewport"),
    mapImage: document.getElementById("mapImage"),
    coordGrid: document.getElementById("coordGrid"),
    pinLayer: document.getElementById("pinLayer"),
    switchHint: document.getElementById("switchHint"),
    pinTypeTag: document.getElementById("pinTypeTag"),
    pinTitle: document.getElementById("pinTitle"),
    pinDetail: document.getElementById("pinDetail"),
    copyCoordBtn: document.getElementById("copyCoordBtn"),
    panelGrind: document.getElementById("panel-grind"),
    panelTransit: document.getElementById("panel-transit"),
    panelMage: document.getElementById("panel-mage"),
    panelAll: document.getElementById("panel-all"),
    worldMapBtn: document.getElementById("worldMapBtn"),
    worldModal: document.getElementById("worldModal"),
    closeWorldBtn: document.getElementById("closeWorldBtn"),
    worldPinLayer: document.getElementById("worldPinLayer"),
    worldChips: document.getElementById("worldChips"),
    toast: document.getElementById("toast")
  };

  function loadLevel() {
    const saved = parseInt(localStorage.getItem(STORAGE_KEY_LV), 10);
    return Number.isFinite(saved) && saved >= 11 && saved <= 60 ? saved : 11;
  }

  function loadFlights() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_FM);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function saveFlights() {
    localStorage.setItem(STORAGE_KEY_FM, JSON.stringify(unlockedFlights));
  }

  function findStageByLevel(lv) {
    return (
      data.stages.find((s) => lv >= s.minLv && lv < s.maxLv) ||
      data.stages[data.stages.length - 1]
    );
  }

  function getStage() {
    return data.stages.find((s) => s.id === currentStageId) || data.stages[0];
  }

  function getMapVariant() {
    const stage = getStage();
    return stage.maps[currentVariantIdx] || stage.maps[0];
  }

  function buildCoordGrid() {
    el.coordGrid.innerHTML = "";
    [20, 40, 60, 80].forEach((pos) => {
      const vx = document.createElement("div");
      vx.className = "grid-line-x";
      vx.style.left = `${pos}%`;
      el.coordGrid.appendChild(vx);

      const lx = document.createElement("span");
      lx.className = "grid-lbl";
      lx.style.left = `${pos}%`;
      lx.style.top = "4px";
      lx.textContent = pos;
      el.coordGrid.appendChild(lx);

      const hy = document.createElement("div");
      hy.className = "grid-line-y";
      hy.style.top = `${pos}%`;
      el.coordGrid.appendChild(hy);

      const ly = document.createElement("span");
      ly.className = "grid-lbl";
      ly.style.top = `${pos}%`;
      ly.style.left = "4px";
      ly.textContent = pos;
      el.coordGrid.appendChild(ly);
    });
  }

  function populateSelect() {
    el.stageSelect.innerHTML = "";
    data.stages.forEach((s) => {
      const opt = document.createElement("option");
      opt.value = s.id;
      opt.textContent = `${s.minLv}–${s.maxLv}级 · ${s.title}`;
      el.stageSelect.appendChild(opt);
    });
  }

  function countUniqueFlights() {
    const uniqueIds = new Set(data.stages.map((s) => s.flightUnlockId));
    let count = 0;
    uniqueIds.forEach((id) => {
      if (unlockedFlights[id]) count++;
    });
    return { unlocked: count, total: uniqueIds.size };
  }

  function renderHeader() {
    el.currentLvText.textContent = `Lv.${currentLv}`;
    el.stageSelect.value = String(currentStageId);
    const fc = countUniqueFlights();
    el.flightCountBadge.textContent = `🦅 鸟点 ${fc.unlocked}/${fc.total}`;
  }

  function renderMap() {
    const stage = getStage();
    const variant = getMapVariant();

    // 备选地图切换栏
    el.mapVariantTabs.innerHTML = "";
    stage.maps.forEach((m, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `variant-btn ${idx === currentVariantIdx ? "active" : ""}`;
      btn.textContent = m.label;
      btn.addEventListener("click", () => {
        currentVariantIdx = idx;
        selectedPinIndex = 0;
        renderMap();
        renderPanels();
      });
      el.mapVariantTabs.appendChild(btn);
    });

    el.mapImage.src = `./assets/maps/${variant.id}.jpg`;
    el.mapImage.alt = `${stage.title} 地图`;
    el.switchHint.textContent = stage.switchLv === 60 ? "冲刺 60 级满级" : `打到 ${stage.switchLv} 级换图`;

    // 渲染坐标点
    el.pinLayer.innerHTML = "";
    let grindCounter = 0;
    variant.pins.forEach((pin, idx) => {
      if (pin.type === "grind") grindCounter++;
      const btn = document.createElement("button");
      btn.type = "button";
      const isFlightUnlocked = pin.type === "flight" && unlockedFlights[stage.flightUnlockId];
      btn.className = `map-pin ${pin.type} ${idx === selectedPinIndex ? "active" : ""} ${isFlightUnlocked ? "unlocked" : ""}`;
      btn.style.left = `${pin.x}%`;
      btn.style.top = `${pin.y}%`;
      btn.setAttribute("aria-label", `${pin.title} (${pin.x}, ${pin.y})`);

      if (pin.type === "grind") btn.textContent = grindCounter;
      else if (pin.type === "flight") btn.textContent = "🦅";
      else btn.textContent = "🚢";

      const cap = document.createElement("span");
      cap.className = "pin-caption";
      cap.textContent = `${pin.x.toFixed(0)},${pin.y.toFixed(0)}`;
      btn.appendChild(cap);

      btn.addEventListener("click", () => selectPin(idx));
      el.pinLayer.appendChild(btn);
    });

    if (selectedPinIndex === null || !variant.pins[selectedPinIndex]) {
      const firstGrind = variant.pins.findIndex((p) => p.type === "grind");
      selectedPinIndex = firstGrind >= 0 ? firstGrind : 0;
    }
    updatePinCard();
  }

  function selectPin(idx) {
    selectedPinIndex = idx;
    const buttons = el.pinLayer.querySelectorAll(".map-pin");
    buttons.forEach((b, i) => b.classList.toggle("active", i === idx));
    updatePinCard();

    if (isZoomed) {
      const pin = getMapVariant().pins[idx];
      if (pin) {
        const vw = el.mapViewport.clientWidth;
        const vh = el.mapViewport.clientHeight;
        const cw = el.mapViewport.scrollWidth;
        const ch = el.mapViewport.scrollHeight;
        el.mapViewport.scrollTo({
          left: Math.max(0, (pin.x / 100) * cw - vw / 2),
          top: Math.max(0, (pin.y / 100) * ch - vh / 2),
          behavior: "smooth"
        });
      }
    }
  }

  function updatePinCard() {
    const pin = getMapVariant().pins[selectedPinIndex];
    if (!pin) return;
    const typeLabel =
      pin.type === "grind" ? "刷怪点" : pin.type === "flight" ? "联盟鸟点" : "交通节点";
    el.pinTypeTag.className = `pin-tag ${pin.type}`;
    el.pinTypeTag.textContent = typeLabel;
    el.pinTitle.textContent = pin.title;
    el.pinDetail.textContent = pin.detail;
    el.copyCoordBtn.classList.remove("hidden");
    el.copyCoordBtn.textContent = `复制 ${pin.x}, ${pin.y}`;
  }

  function renderPanels() {
    const stage = getStage();
    const variant = getMapVariant();

    // 1. 刷怪坐标
    const grindPins = variant.pins
      .map((p, i) => ({ ...p, idx: i }))
      .filter((p) => p.type === "grind");
    el.panelGrind.innerHTML = `
      <div class="info-card">
        <h3>
          <span>${stage.minLv}–${stage.maxLv}级 · ${stage.title}</span>
          <span class="coord-badge">${stage.style}</span>
        </h3>
        ${grindPins
          .map(
            (p) => `
          <div class="spot-item" data-pin-idx="${p.idx}">
            <div class="spot-top">
              <span>🔴 ${p.title}</span>
              <span class="coord-badge">${p.x}, ${p.y}</span>
            </div>
            <p class="spot-desc">${p.detail}</p>
          </div>
        `
          )
          .join("")}
      </div>
      <div class="info-card">
        <h3>何时换地方？</h3>
        <p class="spot-desc" style="color: var(--text); margin-top: 0;">
          打到 <strong>${stage.switchLv} 级</strong> 即可转战下一张图（此时怪刚要变绿或经验开始衰减，去下一张图继续打 +1～+2 级怪效率最高）。
        </p>
      </div>
    `;
    el.panelGrind.querySelectorAll(".spot-item").forEach((item) => {
      item.addEventListener("click", () => {
        const idx = parseInt(item.dataset.pinIdx, 10);
        selectPin(idx);
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });

    // 2. 鸟点与交通
    const isUnlocked = !!unlockedFlights[stage.flightUnlockId];
    el.panelTransit.innerHTML = `
      <div class="info-card">
        <h3>🦅 本阶段鸟点：${stage.flightName}</h3>
        <button id="toggleFlightBtn" type="button" class="flight-toggle-btn ${isUnlocked ? "unlocked" : ""}">
          <span>${isUnlocked ? "✅ 已开启此鸟点（点击取消）" : "⬜ 标记为我已开启此鸟点"}</span>
          <span>点击切换</span>
        </button>
      </div>
      <div class="info-card">
        <h3>🧭 怎么过来 & 交通路线</h3>
        <ol class="step-list">
          ${stage.transitSteps.map((s) => `<li>${s}</li>`).join("")}
        </ol>
      </div>
      <div class="info-card">
        <h3>🔥 回暴风城续【龙头 + 荣耀】动线</h3>
        <p class="spot-desc" style="color: var(--text); margin-top: 0;">${stage.buffRoute}</p>
      </div>
    `;
    document.getElementById("toggleFlightBtn").addEventListener("click", () => {
      unlockedFlights[stage.flightUnlockId] = !unlockedFlights[stage.flightUnlockId];
      saveFlights();
      renderHeader();
      renderMap();
      renderPanels();
      showToast(unlockedFlights[stage.flightUnlockId] ? `已标记开启：${stage.flightName}` : "已取消鸟点标记");
    });

    // 3. 双Buff法师打法
    el.panelMage.innerHTML = `
      <div class="info-card">
        <h3>❄️ ${stage.minLv}–${stage.maxLv}级 侏儒法师打法</h3>
        <p class="spot-desc" style="color: var(--text); margin-top: 0;">${stage.mageTips}</p>
      </div>
      <div class="info-card">
        <h3>⚡ 关键技能与节点提醒</h3>
        <ul class="step-list">
          <li><strong>20级：</strong>必学【闪现术】【传送：暴风城】【传送：铁炉堡】。</li>
          <li><strong>22级：</strong>点出 2/3【强化暴风雪】，开启冰法群A时代。</li>
          <li><strong>30级：</strong>学【传送：达纳苏斯】【冰锥术】，方便跨海去费伍德/冬泉谷。</li>
          <li><strong>40级：</strong>买【小马坐骑】+ 学【寒冰护体】，跑图与A怪安全性质变。</li>
        </ul>
      </div>
    `;

    // 4. 全程目录
    el.panelAll.innerHTML = data.stages
      .map((s) => {
        const isCur = s.id === currentStageId;
        const fmDone = unlockedFlights[s.flightUnlockId] ? "🦅✅" : "🦅";
        return `
          <div class="dir-row ${isCur ? "current" : ""}" data-stage-id="${s.id}">
            <span class="dir-lv">${s.minLv}–${s.maxLv}级</span>
            <div class="dir-main">
              <div class="dir-title">${s.title} (${s.continent})</div>
              <div class="dir-sub">${s.flightName} · ${s.style}</div>
            </div>
            <span>${fmDone}</span>
          </div>
        `;
      })
      .join("");
    el.panelAll.querySelectorAll(".dir-row").forEach((row) => {
      row.addEventListener("click", () => {
        const id = parseInt(row.dataset.stageId, 10);
        jumpToStage(id);
        switchTab("grind");
      });
    });
  }

  function jumpToStage(id, keepLevel) {
    currentStageId = id;
    currentVariantIdx = 0;
    selectedPinIndex = null;
    const s = getStage();
    if (!keepLevel) {
      currentLv = s.minLv;
      localStorage.setItem(STORAGE_KEY_LV, String(currentLv));
    }
    renderHeader();
    renderMap();
    renderPanels();
  }

  function setLevel(lv) {
    currentLv = Math.max(11, Math.min(60, lv));
    localStorage.setItem(STORAGE_KEY_LV, String(currentLv));
    const targetStage = findStageByLevel(currentLv);
    if (targetStage.id !== currentStageId) {
      jumpToStage(targetStage.id, true);
    } else {
      renderHeader();
    }
  }

  function switchTab(tabName) {
    activeTab = tabName;
    document.querySelectorAll(".tab-btn, .bnav-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.tab === tabName);
    });
    document.querySelectorAll(".tab-panel").forEach((p) => {
      p.classList.toggle("active", p.id === `panel-${tabName}`);
    });
  }

  function renderWorldModal() {
    el.worldPinLayer.innerHTML = "";
    el.worldChips.innerHTML = "";
    data.worldOverview.points.forEach((pt) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `world-pin ${pt.stageId === currentStageId ? "current" : ""}`;
      btn.style.left = `${pt.x}%`;
      btn.style.top = `${pt.y}%`;
      btn.textContent = pt.stageId;
      btn.title = pt.label;
      btn.addEventListener("click", () => {
        el.worldModal.classList.add("hidden");
        jumpToStage(pt.stageId, false);
        showToast(`已切换到：${pt.label}`);
      });
      el.worldPinLayer.appendChild(btn);

      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = `world-chip ${pt.stageId === currentStageId ? "current" : ""}`;
      chip.textContent = `${pt.stageId}. ${pt.label}`;
      chip.addEventListener("click", () => {
        el.worldModal.classList.add("hidden");
        jumpToStage(pt.stageId, false);
        showToast(`已切换到：${pt.label}`);
      });
      el.worldChips.appendChild(chip);
    });
  }

  let toastTimer = null;
  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.add("hidden"), 2000);
  }

  // 事件绑定
  el.lvDownBtn.addEventListener("click", () => setLevel(currentLv - 1));
  el.lvUpBtn.addEventListener("click", () => setLevel(currentLv + 1));
  el.stageSelect.addEventListener("change", (e) => jumpToStage(parseInt(e.target.value, 10), false));

  el.gridToggleBtn.addEventListener("click", () => {
    showGrid = !showGrid;
    el.coordGrid.classList.toggle("hidden", !showGrid);
    el.gridToggleBtn.classList.toggle("active", showGrid);
  });

  el.zoomToggleBtn.addEventListener("click", () => {
    isZoomed = !isZoomed;
    el.mapViewport.classList.toggle("zoomed", isZoomed);
    el.zoomToggleBtn.classList.toggle("active", isZoomed);
    el.zoomToggleBtn.textContent = isZoomed ? "🔍 还原" : "🔍 放大";
    if (isZoomed && selectedPinIndex !== null) selectPin(selectedPinIndex);
  });

  el.copyCoordBtn.addEventListener("click", async () => {
    const pin = getMapVariant().pins[selectedPinIndex];
    if (!pin) return;
    const txt = `${pin.x}, ${pin.y}`;
    try {
      await navigator.clipboard.writeText(txt);
      showToast(`已复制坐标：${txt}`);
    } catch {
      showToast(`坐标：${txt}`);
    }
  });

  document.querySelectorAll(".tab-btn, .bnav-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  el.worldMapBtn.addEventListener("click", () => {
    renderWorldModal();
    el.worldModal.classList.remove("hidden");
  });
  el.closeWorldBtn.addEventListener("click", () => el.worldModal.classList.add("hidden"));
  el.worldModal.addEventListener("click", (e) => {
    if (e.target === el.worldModal) el.worldModal.classList.add("hidden");
  });

  // 初始化
  buildCoordGrid();
  populateSelect();
  renderHeader();
  renderMap();
  renderPanels();
})();
