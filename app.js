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

  // 大小地图与路线状态
  let mapMode = "small"; // "small" | "big"
  let bigMapKey = "world"; // "world" | "ek" | "kalimdor"
  let bigRouteFocusOnly = false;
  let selectedBigStageId = currentStageId;
  let routeDir = "incoming"; // "incoming" | "outgoing"
  let activeSubmap = null; // { key, label, mapId, title, pins, path }

  const el = {
    currentLvText: document.getElementById("currentLvText"),
    stageSelect: document.getElementById("stageSelect"),
    lvDownBtn: document.getElementById("lvDownBtn"),
    lvUpBtn: document.getElementById("lvUpBtn"),
    flightCountBadge: document.getElementById("flightCountBadge"),
    worldMapBtn: document.getElementById("worldMapBtn"),
    modeSmallBtn: document.getElementById("modeSmallBtn"),
    modeBigBtn: document.getElementById("modeBigBtn"),
    routeFocusBtn: document.getElementById("routeFocusBtn"),
    mapVariantTabs: document.getElementById("mapVariantTabs"),
    backToStageMapBtn: document.getElementById("backToStageMapBtn"),
    gridToggleBtn: document.getElementById("gridToggleBtn"),
    zoomToggleBtn: document.getElementById("zoomToggleBtn"),
    mapViewport: document.getElementById("mapViewport"),
    mapImage: document.getElementById("mapImage"),
    routeOverlay: document.getElementById("routeOverlay"),
    coordGrid: document.getElementById("coordGrid"),
    pinLayer: document.getElementById("pinLayer"),
    smallLegendBar: document.getElementById("smallLegendBar"),
    bigLegendBar: document.getElementById("bigLegendBar"),
    switchHint: document.getElementById("switchHint"),
    bigRouteHint: document.getElementById("bigRouteHint"),
    pinTypeTag: document.getElementById("pinTypeTag"),
    pinTitle: document.getElementById("pinTitle"),
    pinDetail: document.getElementById("pinDetail"),
    jumpSmallMapBtn: document.getElementById("jumpSmallMapBtn"),
    copyCoordBtn: document.getElementById("copyCoordBtn"),
    routeGuideBox: document.getElementById("routeGuideBox"),
    panelGrind: document.getElementById("panel-grind"),
    panelTransit: document.getElementById("panel-transit"),
    panelMage: document.getElementById("panel-mage"),
    panelAll: document.getElementById("panel-all"),
    toast: document.getElementById("toast")
  };

  const MODE_COLORS = {
    walk: { stroke: "#fbbf24", dash: "none", marker: "arrow-walk", text: "跑路/骑马" },
    flight: { stroke: "#38bdf8", dash: "6 4", marker: "arrow-flight", text: "鸟点飞行" },
    boat: { stroke: "#2dd4bf", dash: "2 4", marker: "arrow-boat", text: "坐船跨海" },
    tram: { stroke: "#c084fc", dash: "6 3 2 3", marker: "arrow-tram", text: "地铁/传送" },
    teleport: { stroke: "#c084fc", dash: "6 3 2 3", marker: "arrow-tram", text: "法师传送" }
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

  function getStage(id = currentStageId) {
    return data.stages.find((s) => s.id === id) || data.stages[0];
  }

  function getMapVariant() {
    const stage = getStage();
    return stage.maps[currentVariantIdx] || stage.maps[0];
  }

  function getActiveStageTransitionTargetId() {
    if (routeDir === "outgoing" && currentStageId < data.stages.length) {
      return currentStageId + 1;
    }
    return currentStageId;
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

    el.modeSmallBtn.classList.toggle("active", mapMode === "small");
    el.modeSmallBtn.setAttribute("aria-selected", String(mapMode === "small"));
    el.modeBigBtn.classList.toggle("active", mapMode === "big");
    el.modeBigBtn.setAttribute("aria-selected", String(mapMode === "big"));

    el.worldMapBtn.classList.toggle("active", mapMode === "big");
    el.worldMapBtn.textContent = mapMode === "big" ? "🗺️ 切回小地图" : "🌍 大地图";

    el.routeFocusBtn.classList.toggle("hidden", mapMode !== "big");
    el.routeFocusBtn.classList.toggle("active", bigRouteFocusOnly);
    el.routeFocusBtn.textContent = bigRouteFocusOnly ? "🗺️ 显示全程" : "🎯 仅看当前段";
  }

  function createSvgDefs() {
    return `
      <defs>
        <marker id="arrow-muted" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto-start-reverse">
          <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="rgba(226, 232, 240, 0.55)" />
        </marker>
        <marker id="arrow-walk" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M 0 1 L 9 5 L 0 9 z" fill="#fbbf24" />
        </marker>
        <marker id="arrow-flight" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M 0 1 L 9 5 L 0 9 z" fill="#38bdf8" />
        </marker>
        <marker id="arrow-boat" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M 0 1 L 9 5 L 0 9 z" fill="#2dd4bf" />
        </marker>
        <marker id="arrow-tram" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M 0 1 L 9 5 L 0 9 z" fill="#c084fc" />
        </marker>
        <marker id="arrow-local" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M 0 1 L 9 5 L 0 9 z" fill="#fbbf24" />
        </marker>
      </defs>
    `;
  }

  function ptsToSvgString(pts) {
    return pts.map((p) => `${(p.x * 3).toFixed(1)},${(p.y * 2).toFixed(1)}`).join(" ");
  }

  function renderLocalRouteSvg(pathPts) {
    if (!pathPts || pathPts.length < 2) {
      el.routeOverlay.innerHTML = "";
      return;
    }
    el.routeOverlay.innerHTML = `
      ${createSvgDefs()}
      <polyline class="route-seg-local" points="${ptsToSvgString(pathPts)}" marker-end="url(#arrow-local)" />
    `;
  }

  function renderBigRouteSvg(bm, focusStageId) {
    const segs = bm.segments || [];
    let html = createSvgDefs();
    const bgLines = [];
    const fgLines = [];

    segs.forEach((seg) => {
      const isFocused = seg.to === focusStageId;
      if (bigRouteFocusOnly && !isFocused) return;
      const ptsStr = ptsToSvgString(seg.pts);
      if (isFocused) {
        const cfg = MODE_COLORS[seg.mode] || MODE_COLORS.walk;
        const dashAttr = cfg.dash !== "none" ? `stroke-dasharray="${cfg.dash}"` : "";
        fgLines.push(
          `<polyline class="route-seg-active" points="${ptsStr}" stroke="${cfg.stroke}" ${dashAttr} marker-end="url(#${cfg.marker})" />`
        );
      } else {
        bgLines.push(
          `<polyline class="route-seg-bg" points="${ptsStr}" marker-end="url(#arrow-muted)" />`
        );
      }
    });

    html += bgLines.join("") + fgLines.join("");
    el.routeOverlay.innerHTML = html;
  }

  function renderSmallMap() {
    const stage = getStage();
    const isSubmap = !!activeSubmap;
    const viewData = isSubmap ? activeSubmap : getMapVariant();
    const pins = viewData.pins || [];

    el.smallLegendBar.classList.remove("hidden");
    el.bigLegendBar.classList.add("hidden");
    el.backToStageMapBtn.classList.toggle("hidden", !isSubmap);

    // 子地图标签栏
    el.mapVariantTabs.innerHTML = "";
    stage.maps.forEach((m, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `variant-btn ${!isSubmap && idx === currentVariantIdx ? "active" : ""}`;
      btn.textContent = m.label;
      btn.addEventListener("click", () => {
        activeSubmap = null;
        currentVariantIdx = idx;
        selectedPinIndex = null;
        renderMap();
        renderPanels();
        renderRouteGuideBox();
      });
      el.mapVariantTabs.appendChild(btn);
    });

    if (isSubmap) {
      const badge = document.createElement("span");
      badge.className = "variant-btn active";
      badge.textContent = `中转图：${activeSubmap.title}`;
      el.mapVariantTabs.appendChild(badge);
    }

    const imgId = isSubmap ? activeSubmap.mapId : viewData.id;
    el.mapImage.src = `./assets/maps/${imgId}.jpg`;
    el.mapImage.alt = isSubmap ? activeSubmap.title : `${stage.title} 地图`;
    el.switchHint.textContent = stage.switchLv === 60 ? "冲刺 60 级满级" : `打到 ${stage.switchLv} 级换图`;

    // 局部小地图路线箭头
    renderLocalRouteSvg(isSubmap ? activeSubmap.path : viewData.localPath);

    // 渲染坐标点
    el.pinLayer.innerHTML = "";
    let grindCounter = 0;
    pins.forEach((pin, idx) => {
      if (pin.type === "grind") grindCounter++;
      const btn = document.createElement("button");
      btn.type = "button";
      const isFlightUnlocked = !isSubmap && pin.type === "flight" && unlockedFlights[stage.flightUnlockId];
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

      btn.addEventListener("click", () => selectSmallPin(idx));
      el.pinLayer.appendChild(btn);
    });

    if (selectedPinIndex === null || !pins[selectedPinIndex]) {
      const firstGrind = pins.findIndex((p) => p.type === "grind");
      selectedPinIndex = firstGrind >= 0 ? firstGrind : 0;
      const btns = el.pinLayer.querySelectorAll(".map-pin");
      if (btns[selectedPinIndex]) btns[selectedPinIndex].classList.add("active");
    }
    updateSmallPinCard();
  }

  function renderBigMap() {
    const bm = data.bigMaps[bigMapKey] || data.bigMaps.world;
    el.smallLegendBar.classList.add("hidden");
    el.bigLegendBar.classList.remove("hidden");
    el.backToStageMapBtn.classList.add("hidden");

    // 大地图切换栏：世界 / 东部王国 / 卡利姆多
    el.mapVariantTabs.innerHTML = "";
    Object.values(data.bigMaps).forEach((m) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `variant-btn ${m.key === bm.key ? "active" : ""}`;
      btn.textContent = m.name;
      btn.addEventListener("click", () => {
        bigMapKey = m.key;
        renderMap();
      });
      el.mapVariantTabs.appendChild(btn);
    });

    el.mapImage.src = `./assets/maps/${bm.mapId}.jpg`;
    el.mapImage.alt = bm.name;

    const focusToId = selectedBigStageId || getActiveStageTransitionTargetId();
    renderBigRouteSvg(bm, focusToId);

    // 渲染枢纽标签与阶段序号节点
    el.pinLayer.innerHTML = "";
    if (bm.hubs) {
      Object.values(bm.hubs).forEach((hub) => {
        const tag = document.createElement("div");
        tag.className = "map-pin hub-node";
        tag.style.left = `${hub.x}%`;
        tag.style.top = `${hub.y}%`;
        tag.textContent = hub.label;
        el.pinLayer.appendChild(tag);
      });
    }

    const nextStageId = currentStageId < data.stages.length ? currentStageId + 1 : null;
    bm.points.forEach((pt) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const isCur = pt.stageId === currentStageId;
      const isNext = pt.stageId === nextStageId;
      const isFocused = pt.stageId === focusToId;
      btn.className = `map-pin stage-node ${isCur ? "current" : ""} ${!isCur && isNext ? "next-target" : ""} ${isFocused ? "active" : ""}`;
      btn.style.left = `${pt.x}%`;
      btn.style.top = `${pt.y}%`;
      btn.textContent = pt.stageId;
      btn.title = pt.label;
      btn.setAttribute("aria-label", pt.label);

      const cap = document.createElement("span");
      cap.className = "pin-caption";
      cap.textContent = pt.label;
      btn.appendChild(cap);

      btn.addEventListener("click", () => {
        if (selectedBigStageId === pt.stageId) {
          // 再次点击同一节点直接切到对应小地图
          jumpToStage(pt.stageId, false);
          setMapMode("small");
          showToast(`已进入小地图：${pt.label}`);
        } else {
          selectedBigStageId = pt.stageId;
          if (pt.stageId !== currentStageId) {
            jumpToStage(pt.stageId, false);
          } else {
            renderMap();
          }
        }
      });
      el.pinLayer.appendChild(btn);
    });

    updateBigPinCard(bm, focusToId);
  }

  function renderMap() {
    renderHeader();
    if (mapMode === "big") {
      renderBigMap();
    } else {
      renderSmallMap();
    }
  }

  function selectSmallPin(idx) {
    selectedPinIndex = idx;
    const buttons = el.pinLayer.querySelectorAll(".map-pin");
    buttons.forEach((b, i) => b.classList.toggle("active", i === idx));
    updateSmallPinCard();

    if (isZoomed) {
      const pins = activeSubmap ? activeSubmap.pins : getMapVariant().pins;
      const pin = pins[idx];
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

  function updateSmallPinCard() {
    const pins = activeSubmap ? activeSubmap.pins : getMapVariant().pins;
    const pin = pins[selectedPinIndex];
    el.jumpSmallMapBtn.classList.add("hidden");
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

  function updateBigPinCard(bm, stageId) {
    const st = getStage(stageId);
    const seg = (bm.segments || []).find((s) => s.to === stageId);
    const modeInfo = seg ? (MODE_COLORS[seg.mode] || MODE_COLORS.walk).text : "路线总览";

    el.pinTypeTag.className = "pin-tag transit";
    el.pinTypeTag.textContent = `第 ${st.id} 站 · ${st.minLv}–${st.maxLv}级`;
    el.pinTitle.textContent = `${st.title} (${st.continent})`;
    el.pinDetail.textContent = seg
      ? `【${modeInfo}】${seg.label} — ${st.incomingRoute.summary}`
      : st.incomingRoute.summary;

    el.copyCoordBtn.classList.add("hidden");
    el.jumpSmallMapBtn.classList.remove("hidden");
    el.jumpSmallMapBtn.textContent = `🗺️ 切到${st.title}小地图`;
    el.bigRouteHint.textContent = `再点一次数字 ${st.id} 可直接进小地图`;
  }

  function pickBestBigMapForStage(targetStageId) {
    const ekSegs = data.bigMaps.ek.segments || [];
    const kalSegs = data.bigMaps.kalimdor.segments || [];
    if (ekSegs.some((s) => s.to === targetStageId)) return "ek";
    if (kalSegs.some((s) => s.to === targetStageId)) return "kalimdor";
    return "world";
  }

  function renderRouteGuideBox() {
    const stage = getStage();
    const hasNext = stage.id < data.stages.length;
    const nextStage = hasNext ? getStage(stage.id + 1) : null;
    if (!hasNext && routeDir === "outgoing") routeDir = "incoming";

    const showOutgoing = routeDir === "outgoing" && nextStage;
    const targetStage = showOutgoing ? nextStage : stage;
    const route = targetStage.incomingRoute;
    const isSwitchReady = hasNext && currentLv >= stage.switchLv;

    el.routeGuideBox.classList.toggle("switch-ready", isSwitchReady);

    const submaps = route.submaps || [];
    el.routeGuideBox.innerHTML = `
      <div class="rg-head">
        <div class="rg-tabs">
          <button type="button" class="rg-tab ${!showOutgoing ? "active" : ""}" data-dir="incoming">📥 怎么来当前图</button>
          ${
            hasNext
              ? `<button type="button" class="rg-tab ${showOutgoing ? "active" : ""}" data-dir="outgoing">📤 ${stage.switchLv}级去下一站</button>`
              : ""
          }
        </div>
        ${
          isSwitchReady
            ? `<span class="rg-alert">⚡ 已达 ${stage.switchLv} 级，可转战 ${nextStage.title}</span>`
            : `<span class="rg-alert" style="color:var(--muted);border-color:var(--border);background:var(--surface);">刷到 ${stage.switchLv} 级换图</span>`
        }
      </div>

      <div class="rg-title">${route.fromLabel} ➔ ${targetStage.title}（${targetStage.minLv}–${targetStage.maxLv}级）</div>
      <div class="rg-tags">
        ${route.modeTags.map((t) => `<span class="rg-tag">${t}</span>`).join("")}
      </div>
      <ol class="rg-steps">
        ${route.steps.map((s) => `<li>${s.replace(/^\d+\.\s*/, "")}</li>`).join("")}
      </ol>
      ${route.fallback ? `<p class="rg-fallback"><strong>备选走法：</strong>${route.fallback}</p>` : ""}

      <div class="rg-actions">
        ${submaps
          .map(
            (sm) => `
          <button type="button" class="submap-btn ${activeSubmap && activeSubmap.key === sm.key && mapMode === "small" ? "active" : ""}" data-submap-key="${sm.key}">
            ${sm.label}
          </button>
        `
          )
          .join("")}
        <button type="button" class="big-focus-btn" data-big-target="${targetStage.id}">
          🌍 在大地图看这段路线
        </button>
      </div>
    `;

    el.routeGuideBox.querySelectorAll(".rg-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        routeDir = btn.dataset.dir;
        activeSubmap = null;
        renderRouteGuideBox();
        if (mapMode === "big") {
          selectedBigStageId = getActiveStageTransitionTargetId();
          renderMap();
        }
      });
    });

    el.routeGuideBox.querySelectorAll(".submap-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.submapKey;
        const found = submaps.find((sm) => sm.key === key);
        if (!found) return;
        if (activeSubmap && activeSubmap.key === found.key && mapMode === "small") {
          activeSubmap = null;
        } else {
          activeSubmap = found;
          mapMode = "small";
        }
        selectedPinIndex = 0;
        renderMap();
        renderRouteGuideBox();
        el.mapViewport.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
    });

    const bigBtn = el.routeGuideBox.querySelector(".big-focus-btn");
    if (bigBtn) {
      bigBtn.addEventListener("click", () => {
        const targetId = parseInt(bigBtn.dataset.bigTarget, 10);
        selectedBigStageId = targetId;
        bigMapKey = pickBestBigMapForStage(targetId);
        setMapMode("big");
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }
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
        activeSubmap = null;
        if (mapMode !== "small") mapMode = "small";
        renderMap();
        selectSmallPin(idx);
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });

    // 2. 换图与鸟点交通
    const isUnlocked = !!unlockedFlights[stage.flightUnlockId];
    const nextStage = stage.id < data.stages.length ? getStage(stage.id + 1) : null;
    el.panelTransit.innerHTML = `
      <div class="info-card">
        <h3>🦅 本阶段鸟点：${stage.flightName}</h3>
        <button id="toggleFlightBtn" type="button" class="flight-toggle-btn ${isUnlocked ? "unlocked" : ""}">
          <span>${isUnlocked ? "✅ 已开启此鸟点（点击取消）" : "⬜ 标记为我已开启此鸟点"}</span>
          <span>点击切换</span>
        </button>
      </div>
      <div class="info-card">
        <h3>📥 怎么来到本阶段：${stage.incomingRoute.fromLabel} ➔ ${stage.title}</h3>
        <ol class="step-list">
          ${stage.incomingRoute.steps.map((s) => `<li>${s.replace(/^\d+\.\s*/, "")}</li>`).join("")}
        </ol>
      </div>
      ${
        nextStage
          ? `
        <div class="info-card">
          <h3>📤 下一站预告（${stage.switchLv}级换图 ➔ ${nextStage.title}）</h3>
          <ol class="step-list">
            ${nextStage.incomingRoute.steps.map((s) => `<li>${s.replace(/^\d+\.\s*/, "")}</li>`).join("")}
          </ol>
        </div>
      `
          : ""
      }
      <div class="info-card">
        <h3>🔥 回暴风城续【龙头 + 荣耀】动线</h3>
        <p class="spot-desc" style="color: var(--text); margin-top: 0;">${stage.buffRoute}</p>
      </div>
    `;
    document.getElementById("toggleFlightBtn").addEventListener("click", () => {
      unlockedFlights[stage.flightUnlockId] = !unlockedFlights[stage.flightUnlockId];
      saveFlights();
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
              <div class="dir-title">${s.id}. ${s.title} (${s.continent})</div>
              <div class="dir-sub">${s.incomingRoute.fromLabel} ➔ ${s.flightName}</div>
            </div>
            <span>${fmDone}</span>
          </div>
        `;
      })
      .join("");
    el.panelAll.querySelectorAll(".dir-row").forEach((row) => {
      row.addEventListener("click", () => {
        const id = parseInt(row.dataset.stageId, 10);
        jumpToStage(id, false);
        setMapMode("small");
        switchTab("grind");
      });
    });
  }

  function setMapMode(mode) {
    mapMode = mode;
    if (mode === "big") {
      selectedBigStageId = getActiveStageTransitionTargetId();
      if (bigMapKey !== "world") {
        bigMapKey = pickBestBigMapForStage(selectedBigStageId);
      }
    } else {
      selectedPinIndex = null;
    }
    renderMap();
    renderRouteGuideBox();
  }

  function jumpToStage(id, keepLevel) {
    currentStageId = id;
    currentVariantIdx = 0;
    selectedPinIndex = null;
    activeSubmap = null;
    routeDir = "incoming";
    selectedBigStageId = id;
    const s = getStage();
    if (!keepLevel) {
      currentLv = s.minLv;
      localStorage.setItem(STORAGE_KEY_LV, String(currentLv));
    }
    renderMap();
    renderPanels();
    renderRouteGuideBox();
  }

  function setLevel(lv) {
    currentLv = Math.max(11, Math.min(60, lv));
    localStorage.setItem(STORAGE_KEY_LV, String(currentLv));
    const targetStage = findStageByLevel(currentLv);
    if (targetStage.id !== currentStageId) {
      jumpToStage(targetStage.id, true);
    } else {
      renderHeader();
      renderRouteGuideBox();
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

  el.modeSmallBtn.addEventListener("click", () => setMapMode("small"));
  el.modeBigBtn.addEventListener("click", () => setMapMode("big"));
  el.worldMapBtn.addEventListener("click", () => {
    setMapMode(mapMode === "big" ? "small" : "big");
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  el.routeFocusBtn.addEventListener("click", () => {
    bigRouteFocusOnly = !bigRouteFocusOnly;
    renderMap();
  });

  el.backToStageMapBtn.addEventListener("click", () => {
    activeSubmap = null;
    selectedPinIndex = null;
    renderMap();
    renderRouteGuideBox();
  });

  el.jumpSmallMapBtn.addEventListener("click", () => {
    const id = selectedBigStageId || currentStageId;
    if (id !== currentStageId) jumpToStage(id, false);
    setMapMode("small");
    showToast(`已切到小地图：${getStage(id).title}`);
  });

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
    if (isZoomed && mapMode === "small" && selectedPinIndex !== null) {
      selectSmallPin(selectedPinIndex);
    }
  });

  el.copyCoordBtn.addEventListener("click", async () => {
    const pins = activeSubmap ? activeSubmap.pins : getMapVariant().pins;
    const pin = pins[selectedPinIndex];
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

  // 初始化
  buildCoordGrid();
  populateSelect();
  renderMap();
  renderPanels();
  renderRouteGuideBox();
})();
