/**
 * FastBox 2D Logistics Map Renderer & Animation Engine
 * HTML5 Canvas Grid, Entity Markers, Path Tracing & Smooth Interpolated Agent Movement
 */

class FastBoxMapRenderer {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas.getContext('2d');

    this.scenarioData = null;
    this.assignments = [];
    this.detailedDeliveries = [];

    // Colors
    this.colors = {
      bg: '#0f172a',
      gridLines: 'rgba(148, 163, 184, 0.08)',
      gridSubLines: 'rgba(148, 163, 184, 0.03)',
      text: '#94a3b8',
      warehouse: '#a855f7',
      agent: '#06b6d4',
      package: '#10b981',
      pathAgentToWh: 'rgba(6, 182, 212, 0.6)',
      pathWhToDest: 'rgba(16, 185, 129, 0.6)'
    };

    // Agent colors list for multi-agent visual distinction
    this.agentPalette = [
      '#06b6d4', // Cyan
      '#3b82f6', // Blue
      '#f59e0b', // Amber
      '#ec4899', // Pink
      '#8b5cf6', // Purple
      '#10b981', // Emerald
      '#f97316'  // Orange
    ];

    // Grid Bounds
    this.padding = 60;
    this.minX = 0;
    this.maxX = 120;
    this.minY = 0;
    this.maxY = 120;

    // Animation state
    this.animating = false;
    this.progress = 0; // 0 to 1 for current delivery
    this.currentDeliveryIndex = 0;
    this.speed = 1; // 1x
    this.lastTimestamp = 0;
    this.activeAgents = {}; // Live position of agents

    // Hover state
    this.hoveredEntity = null;

    // Click-to-place state (used by the manual scenario builder)
    this.pickCallback = null;

    this.setupEvents();

    this.resizeCanvas();
    window.addEventListener('resize', () => this.resizeCanvas());
  }

  setupEvents() {
    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      this.checkHover(mouseX, mouseY);
    });

    this.canvas.addEventListener('mouseleave', () => {
      this.hoveredEntity = null;
      if (!this.animating) this.draw();
    });

    this.canvas.addEventListener('click', (e) => {
      if (!this.pickCallback) return;

      const rect = this.canvas.getBoundingClientRect();
      const [x, y] = this.toCartesianCoords(e.clientX - rect.left, e.clientY - rect.top);

      const callback = this.pickCallback;
      this.cancelPicking();
      callback([Math.max(0, x), Math.max(0, y)]);
    });
  }

  // Arm the map so the next click reports its grid coordinates
  startPicking(callback) {
    this.pickCallback = callback;
    this.canvas.style.cursor = 'crosshair';
  }

  cancelPicking() {
    this.pickCallback = null;
    this.canvas.style.cursor = 'default';
  }

  resizeCanvas() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const dpr = window.devicePixelRatio || 1;
    this.width = parent.clientWidth;
    this.height = Math.max(parent.clientHeight, 480);

    this.canvas.width = this.width * dpr;
    this.canvas.height = this.height * dpr;
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;

    this.ctx.scale(dpr, dpr);
    this.draw();
  }

  setScenario(normalizedData, assignments = [], detailedDeliveries = []) {
    this.scenarioData = normalizedData;
    this.assignments = assignments;
    this.detailedDeliveries = detailedDeliveries;

    // Calculate bounds
    let maxX = 50, maxY = 50;
    if (normalizedData) {
      Object.values(normalizedData.warehouses || {}).forEach(([x, y]) => {
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      });
      Object.values(normalizedData.agents || {}).forEach(([x, y]) => {
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      });
      (normalizedData.packages || []).forEach(pkg => {
        const [x, y] = pkg.destination;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      });
    }

    this.maxX = Math.ceil((maxX + 15) / 10) * 10;
    this.maxY = Math.ceil((maxY + 15) / 10) * 10;

    // Reset animation
    this.animating = false;
    this.progress = 0;
    this.currentDeliveryIndex = 0;
    this.initAgentPositions();
    this.draw();
  }

  initAgentPositions() {
    this.activeAgents = {};
    if (!this.scenarioData || !this.scenarioData.agents) return;
    Object.entries(this.scenarioData.agents).forEach(([id, loc]) => {
      this.activeAgents[id] = { x: loc[0], y: loc[1], currentAction: 'Idle' };
    });
  }

  toCanvasCoords(x, y) {
    const usableW = this.width - this.padding * 2;
    const usableH = this.height - this.padding * 2;

    const cx = this.padding + (x / this.maxX) * usableW;
    // Invert Y so 0,0 is bottom-left (standard Cartesian)
    const cy = this.height - this.padding - (y / this.maxY) * usableH;
    return [cx, cy];
  }

  toCartesianCoords(cx, cy) {
    const usableW = this.width - this.padding * 2;
    const usableH = this.height - this.padding * 2;

    const x = Math.round(((cx - this.padding) / usableW) * this.maxX);
    const y = Math.round(((this.height - this.padding - cy) / usableH) * this.maxY);
    return [x, y];
  }

  draw() {
    this.ctx.clearRect(0, 0, this.width, this.height);

    this.drawGrid();
    if (!this.scenarioData) return;

    this.drawRoutePaths();
    this.drawWarehouses();
    this.drawPackageDestinations();
    this.drawAgents();
    this.drawLegend();
    this.drawTooltip();
  }

  drawGrid() {
    const usableW = this.width - this.padding * 2;
    const usableH = this.height - this.padding * 2;

    // Draw main grid background glow
    const grad = this.ctx.createRadialGradient(
      this.width / 2, this.height / 2, 50,
      this.width / 2, this.height / 2, Math.max(this.width, this.height)
    );
    grad.addColorStop(0, '#1e293b');
    grad.addColorStop(1, '#0f172a');
    this.ctx.fillStyle = grad;
    this.ctx.fillRect(0, 0, this.width, this.height);

    // Draw Grid Lines
    const stepX = this.maxX / 10;
    const stepY = this.maxY / 10;

    this.ctx.lineWidth = 1;
    this.ctx.font = '10px Inter, sans-serif';
    this.ctx.fillStyle = '#64748b';

    for (let i = 0; i <= 10; i++) {
      const gx = i * stepX;
      const gy = i * stepY;

      const [cx, cy] = this.toCanvasCoords(gx, 0);
      const [, cyTop] = this.toCanvasCoords(gx, this.maxY);

      // Vertical line
      this.ctx.beginPath();
      this.ctx.strokeStyle = i % 5 === 0 ? 'rgba(148, 163, 184, 0.15)' : 'rgba(148, 163, 184, 0.05)';
      this.ctx.moveTo(cx, cy);
      this.ctx.lineTo(cx, cyTop);
      this.ctx.stroke();

      // X Axis Label
      this.ctx.textAlign = 'center';
      this.ctx.fillText(Math.round(gx), cx, cy + 18);

      const [cxLeft, cyH] = this.toCanvasCoords(0, gy);
      const [cxRight] = this.toCanvasCoords(this.maxX, gy);

      // Horizontal line
      this.ctx.beginPath();
      this.ctx.strokeStyle = i % 5 === 0 ? 'rgba(148, 163, 184, 0.15)' : 'rgba(148, 163, 184, 0.05)';
      this.ctx.moveTo(cxLeft, cyH);
      this.ctx.lineTo(cxRight, cyH);
      this.ctx.stroke();

      // Y Axis Label
      this.ctx.textAlign = 'right';
      this.ctx.fillText(Math.round(gy), cxLeft - 10, cyH + 4);
    }
  }

  drawRoutePaths() {
    if (!this.detailedDeliveries || this.detailedDeliveries.length === 0) return;

    this.detailedDeliveries.forEach((del, idx) => {
      const isCurrent = this.animating && idx === this.currentDeliveryIndex;
      const isPast = idx < this.currentDeliveryIndex;

      const [ax, ay] = this.toCanvasCoords(del.agentStart[0], del.agentStart[1]);
      const [wx, wy] = this.toCanvasCoords(del.warehouseLoc[0], del.warehouseLoc[1]);
      const [dx, dy] = this.toCanvasCoords(del.destination[0], del.destination[1]);

      const agentColor = this.getAgentColor(del.agentId);

      // Segment 1: Agent -> Warehouse
      this.ctx.beginPath();
      this.ctx.setLineDash([4, 4]);
      this.ctx.strokeStyle = isCurrent ? agentColor : (isPast ? 'rgba(148, 163, 184, 0.2)' : 'rgba(6, 182, 212, 0.3)');
      this.ctx.lineWidth = isCurrent ? 3 : 1.5;
      this.ctx.moveTo(ax, ay);
      this.ctx.lineTo(wx, wy);
      this.ctx.stroke();

      // Segment 2: Warehouse -> Destination
      this.ctx.beginPath();
      this.ctx.setLineDash([6, 3]);
      this.ctx.strokeStyle = isCurrent ? '#10b981' : (isPast ? 'rgba(148, 163, 184, 0.15)' : 'rgba(16, 185, 129, 0.25)');
      this.ctx.lineWidth = isCurrent ? 3 : 1.5;
      this.ctx.moveTo(wx, wy);
      this.ctx.lineTo(dx, dy);
      this.ctx.stroke();
      this.ctx.setLineDash([]);
    });
  }

  drawWarehouses() {
    Object.entries(this.scenarioData.warehouses || {}).forEach(([id, loc]) => {
      const [cx, cy] = this.toCanvasCoords(loc[0], loc[1]);

      // Glow halo
      const isHovered = this.hoveredEntity && this.hoveredEntity.id === id;
      const radius = isHovered ? 24 : 18;

      this.ctx.beginPath();
      this.ctx.arc(cx, cy, radius + 6, 0, Math.PI * 2);
      this.ctx.fillStyle = 'rgba(168, 85, 247, 0.15)';
      this.ctx.fill();

      // Badge
      this.ctx.beginPath();
      this.ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      this.ctx.fillStyle = '#1e1b4b';
      this.ctx.strokeStyle = '#a855f7';
      this.ctx.lineWidth = isHovered ? 3 : 2;
      this.ctx.fill();
      this.ctx.stroke();

      // Icon & ID
      this.ctx.fillStyle = '#e9d5ff';
      this.ctx.font = 'bold 12px Inter, sans-serif';
      this.ctx.textAlign = 'center';
      this.ctx.textBaseline = 'middle';
      this.ctx.fillText(id, cx, cy);

      // Label below
      this.ctx.font = '10px Inter, sans-serif';
      this.ctx.fillStyle = '#c084fc';
      this.ctx.fillText(`(${loc[0]}, ${loc[1]})`, cx, cy + radius + 12);
    });
  }

  drawPackageDestinations() {
    (this.scenarioData.packages || []).forEach(pkg => {
      const [cx, cy] = this.toCanvasCoords(pkg.destination[0], pkg.destination[1]);
      const isHovered = this.hoveredEntity && this.hoveredEntity.id === pkg.id;

      // Target pin
      this.ctx.beginPath();
      this.ctx.arc(cx, cy, isHovered ? 14 : 10, 0, Math.PI * 2);
      this.ctx.fillStyle = 'rgba(16, 185, 129, 0.2)';
      this.ctx.strokeStyle = '#10b981';
      this.ctx.lineWidth = isHovered ? 2.5 : 1.5;
      this.ctx.fill();
      this.ctx.stroke();

      // Inner dot
      this.ctx.beginPath();
      this.ctx.arc(cx, cy, 3, 0, Math.PI * 2);
      this.ctx.fillStyle = '#34d399';
      this.ctx.fill();

      // Package label
      this.ctx.fillStyle = '#a7f3d0';
      this.ctx.font = 'bold 10px Inter, sans-serif';
      this.ctx.textAlign = 'center';
      this.ctx.fillText(pkg.id, cx, cy - (isHovered ? 18 : 14));
    });
  }

  drawAgents() {
    Object.entries(this.activeAgents).forEach(([id, agent]) => {
      const [cx, cy] = this.toCanvasCoords(agent.x, agent.y);
      const isHovered = this.hoveredEntity && this.hoveredEntity.id === id;
      const color = this.getAgentColor(id);

      // Agent Vehicle / Marker
      this.ctx.beginPath();
      this.ctx.arc(cx, cy, isHovered ? 22 : 16, 0, Math.PI * 2);
      this.ctx.fillStyle = 'rgba(6, 182, 212, 0.2)';
      this.ctx.strokeStyle = color;
      this.ctx.lineWidth = isHovered ? 3 : 2;
      this.ctx.fill();
      this.ctx.stroke();

      // Agent Icon / ID
      this.ctx.fillStyle = '#ffffff';
      this.ctx.font = 'bold 11px Inter, sans-serif';
      this.ctx.textAlign = 'center';
      this.ctx.textBaseline = 'middle';
      this.ctx.fillText(id, cx, cy);

      // Coordinates
      this.ctx.font = '10px Inter, sans-serif';
      this.ctx.fillStyle = color;
      this.ctx.fillText(`(${Math.round(agent.x)}, ${Math.round(agent.y)})`, cx, cy + 26);
    });
  }

  drawLegend() {
    const x = this.padding + 10;
    const y = this.padding + 10;

    this.ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    this.ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
    this.ctx.lineWidth = 1;
    this.ctx.beginPath();
    this.ctx.roundRect(x, y, 200, 85, 8);
    this.ctx.fill();
    this.ctx.stroke();

    const items = [
      { color: '#a855f7', label: 'Warehouse (Origin)' },
      { color: '#06b6d4', label: 'Delivery Agent' },
      { color: '#10b981', label: 'Package Destination' }
    ];

    items.forEach((item, i) => {
      const iy = y + 20 + i * 22;
      this.ctx.beginPath();
      this.ctx.arc(x + 20, iy, 6, 0, Math.PI * 2);
      this.ctx.fillStyle = item.color;
      this.ctx.fill();

      this.ctx.fillStyle = '#cbd5e1';
      this.ctx.font = '12px Inter, sans-serif';
      this.ctx.textAlign = 'left';
      this.ctx.textBaseline = 'middle';
      this.ctx.fillText(item.label, x + 35, iy);
    });
  }

  drawTooltip() {
    if (!this.hoveredEntity) return;

    const e = this.hoveredEntity;
    const [cx, cy] = this.toCanvasCoords(e.loc[0], e.loc[1]);

    const title = `${e.type.toUpperCase()}: ${e.id}`;
    const desc = e.desc || `Coordinates: [${e.loc[0]}, ${e.loc[1]}]`;

    this.ctx.font = 'bold 12px Inter, sans-serif';
    const tw = Math.max(this.ctx.measureText(title).width, this.ctx.measureText(desc).width) + 24;
    const th = 46;

    let tx = cx - tw / 2;
    let ty = cy - th - 30;
    if (ty < 10) ty = cy + 30;

    this.ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
    this.ctx.strokeStyle = e.color || '#3b82f6';
    this.ctx.lineWidth = 1.5;
    this.ctx.beginPath();
    this.ctx.roundRect(tx, ty, tw, th, 6);
    this.ctx.fill();
    this.ctx.stroke();

    this.ctx.fillStyle = '#f8fafc';
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'top';
    this.ctx.fillText(title, tx + tw / 2, ty + 8);

    this.ctx.font = '11px Inter, sans-serif';
    this.ctx.fillStyle = '#94a3b8';
    this.ctx.fillText(desc, tx + tw / 2, ty + 26);
  }

  getAgentColor(agentId) {
    const idx = parseInt(agentId.replace(/\D/g, '')) || 0;
    return this.agentPalette[idx % this.agentPalette.length];
  }

  checkHover(mouseX, mouseY) {
    if (!this.scenarioData) return;
    let found = null;

    // Check Warehouses
    Object.entries(this.scenarioData.warehouses || {}).forEach(([id, loc]) => {
      const [cx, cy] = this.toCanvasCoords(loc[0], loc[1]);
      if (Math.hypot(mouseX - cx, mouseY - cy) <= 22) {
        found = { type: 'Warehouse', id, loc, color: '#a855f7' };
      }
    });

    // Check Agents
    Object.entries(this.activeAgents).forEach(([id, agent]) => {
      const [cx, cy] = this.toCanvasCoords(agent.x, agent.y);
      if (Math.hypot(mouseX - cx, mouseY - cy) <= 20) {
        found = { type: 'Agent', id, loc: [agent.x, agent.y], color: this.getAgentColor(id) };
      }
    });

    // Check Packages
    (this.scenarioData.packages || []).forEach(pkg => {
      const [cx, cy] = this.toCanvasCoords(pkg.destination[0], pkg.destination[1]);
      if (Math.hypot(mouseX - cx, mouseY - cy) <= 16) {
        found = {
          type: 'Package Destination',
          id: pkg.id,
          loc: pkg.destination,
          desc: `Warehouse: ${pkg.warehouse} ➔ Dest: [${pkg.destination[0]}, ${pkg.destination[1]}]`,
          color: '#10b981'
        };
      }
    });

    if (this.hoveredEntity !== found) {
      this.hoveredEntity = found;
      this.canvas.style.cursor = found ? 'pointer' : 'default';
      if (!this.animating) this.draw();
    }
  }

  startAnimation(onComplete = null) {
    if (!this.detailedDeliveries || this.detailedDeliveries.length === 0) return;

    this.animating = true;
    this.currentDeliveryIndex = 0;
    this.progress = 0;
    this.lastTimestamp = performance.now();
    this.onAnimComplete = onComplete;

    this.animateLoop(performance.now());
  }

  pauseAnimation() {
    this.animating = false;
  }

  resumeAnimation() {
    if (this.animating) return;
    this.animating = true;
    this.lastTimestamp = performance.now();
    this.animateLoop(performance.now());
  }

  animateLoop(timestamp) {
    if (!this.animating) return;

    const delta = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;

    const del = this.detailedDeliveries[this.currentDeliveryIndex];
    if (del) {
      // Advance progress
      this.progress += delta * 0.8 * this.speed;

      const agentId = del.agentId;
      const startX = del.agentStart[0];
      const startY = del.agentStart[1];
      const whX = del.warehouseLoc[0];
      const whY = del.warehouseLoc[1];
      const destX = del.destination[0];
      const destY = del.destination[1];

      if (this.progress <= 0.5) {
        // Leg 1: Agent Start -> Warehouse
        const t = this.progress / 0.5;
        this.activeAgents[agentId] = {
          x: startX + (whX - startX) * t,
          y: startY + (whY - startY) * t
        };
      } else if (this.progress <= 1.0) {
        // Leg 2: Warehouse -> Destination
        const t = (this.progress - 0.5) / 0.5;
        this.activeAgents[agentId] = {
          x: whX + (destX - whX) * t,
          y: whY + (destY - whY) * t
        };
      } else {
        // Delivery complete, move to next
        this.activeAgents[agentId] = { x: destX, y: destY };
        this.progress = 0;
        this.currentDeliveryIndex++;

        if (this.currentDeliveryIndex >= this.detailedDeliveries.length) {
          this.animating = false;
          this.draw();
          if (this.onAnimComplete) this.onAnimComplete();
          return;
        }
      }
    }

    this.draw();
    requestAnimationFrame((ts) => this.animateLoop(ts));
  }
}

window.FastBoxMapRenderer = FastBoxMapRenderer;
