/**
 * FastBox Manual Scenario Builder
 * Lets the user define warehouses, delivery agents and package destinations by hand
 * (typed coordinates or click-to-place on the map) and feed them to the simulation engine.
 */

const FastBoxBuilder = {
  hooks: {},
  renderer: null,
  state: { warehouses: [], agents: [], packages: [] },
  picking: null,

  init(options) {
    this.hooks = options || {};
    this.renderer = options.renderer || null;

    this.modal = document.getElementById('modalBuilder');
    this.listWarehouses = document.getElementById('listWarehouses');
    this.listAgents = document.getElementById('listAgents');
    this.listPackages = document.getElementById('listPackages');
    this.errorBox = document.getElementById('builderError');
    this.pickHint = document.getElementById('pickHint');
    this.pickHintText = document.getElementById('pickHintText');

    document.getElementById('btnBuildScenario').addEventListener('click', () => this.open());
    document.getElementById('btnCloseBuilder').addEventListener('click', () => this.close(true));
    document.getElementById('btnCancelBuilder').addEventListener('click', () => this.close(true));
    document.getElementById('btnApplyBuilder').addEventListener('click', () => this.apply());

    document.getElementById('btnGenerateRows').addEventListener('click', () => this.generateFromCounts());
    document.getElementById('btnLoadCurrent').addEventListener('click', () => this.loadCurrent());
    document.getElementById('btnClearBuilder').addEventListener('click', () => {
      this.state = { warehouses: [], agents: [], packages: [] };
      this.render();
    });

    document.getElementById('btnAddWarehouse').addEventListener('click', () => {
      this.state.warehouses.push(this.defaultEntity('warehouse', this.state.warehouses.length));
      this.render();
    });
    document.getElementById('btnAddAgent').addEventListener('click', () => {
      this.state.agents.push(this.defaultEntity('agent', this.state.agents.length));
      this.render();
    });
    document.getElementById('btnAddPackage').addEventListener('click', () => {
      this.state.packages.push(this.defaultEntity('package', this.state.packages.length));
      this.render();
    });

    document.getElementById('btnCancelPick').addEventListener('click', () => this.cancelPick());
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.picking) this.cancelPick();
    });
  },

  // ---------- Defaults & generation ----------

  defaultEntity(kind, index) {
    // Spread new markers across the grid so they never stack on one spot
    const x = 10 + (index % 5) * 20;
    const y = 10 + Math.floor(index / 5) * 20;

    if (kind === 'warehouse') return { id: `W${index + 1}`, x, y };
    if (kind === 'agent') return { id: `A${index + 1}`, x: x + 5, y: y + 5 };

    const firstWarehouse = this.state.warehouses[0];
    return {
      id: `P${index + 1}`,
      warehouse: firstWarehouse ? firstWarehouse.id : '',
      x: x + 10,
      y: y + 10
    };
  },

  resizeList(kind, listKey, count) {
    const list = this.state[listKey];
    while (list.length > count) list.pop();
    while (list.length < count) list.push(this.defaultEntity(kind, list.length));
  },

  generateFromCounts() {
    const wCount = this.readCount('countWarehouses', 1, 50);
    const aCount = this.readCount('countAgents', 1, 50);
    const pCount = this.readCount('countPackages', 1, 200);

    this.resizeList('warehouse', 'warehouses', wCount);
    this.resizeList('agent', 'agents', aCount);
    this.resizeList('package', 'packages', pCount);

    // Any package pointing at a warehouse that no longer exists falls back to the first
    const ids = this.state.warehouses.map(w => w.id);
    this.state.packages.forEach(p => {
      if (!ids.includes(p.warehouse)) p.warehouse = ids[0] || '';
    });

    this.render();
  },

  readCount(id, min, max) {
    const value = parseInt(document.getElementById(id).value, 10);
    if (isNaN(value)) return min;
    return Math.min(max, Math.max(min, value));
  },

  loadCurrent() {
    const raw = this.hooks.getCurrentScenario ? this.hooks.getCurrentScenario() : null;
    if (!raw) return;

    const normalized = FastBoxSimulation.normalizeData(raw);
    this.state = {
      warehouses: Object.entries(normalized.warehouses).map(([id, loc]) => ({ id, x: loc[0], y: loc[1] })),
      agents: Object.entries(normalized.agents).map(([id, loc]) => ({ id, x: loc[0], y: loc[1] })),
      packages: normalized.packages.map(p => ({
        id: p.id,
        warehouse: p.warehouse,
        x: p.destination[0],
        y: p.destination[1]
      }))
    };

    document.getElementById('countWarehouses').value = this.state.warehouses.length;
    document.getElementById('countAgents').value = this.state.agents.length;
    document.getElementById('countPackages').value = this.state.packages.length;

    this.render();
  },

  // ---------- Modal lifecycle ----------

  open() {
    if (this.state.warehouses.length === 0 && this.state.agents.length === 0) {
      this.loadCurrent();
    } else {
      this.render();
    }
    this.modal.style.display = 'flex';
  },

  close(restore) {
    this.cancelPick();
    this.modal.style.display = 'none';
    this.hideError();
    if (restore && this.hooks.onCancel) this.hooks.onCancel();
  },

  // ---------- Rendering ----------

  render() {
    this.renderList(this.listWarehouses, 'warehouses');
    this.renderList(this.listAgents, 'agents');
    this.renderList(this.listPackages, 'packages');
    this.preview();
  },

  renderList(container, listKey) {
    container.innerHTML = '';

    if (this.state[listKey].length === 0) {
      const empty = document.createElement('div');
      empty.className = 'builder-empty';
      empty.textContent = 'None yet — use "+ Add" or the generator above.';
      container.appendChild(empty);
      return;
    }

    this.state[listKey].forEach((entity, index) => {
      container.appendChild(this.buildRow(listKey, entity, index));
    });
  },

  buildRow(listKey, entity, index) {
    const row = document.createElement('div');
    row.className = listKey === 'packages' ? 'builder-row builder-row-pkg' : 'builder-row';

    const idInput = document.createElement('input');
    idInput.className = 'b-input';
    idInput.value = entity.id;
    idInput.addEventListener('input', () => {
      entity.id = idInput.value.trim();
      if (listKey === 'warehouses') this.refreshWarehouseOptions();
      this.preview();
    });
    row.appendChild(idInput);

    if (listKey === 'packages') {
      const select = document.createElement('select');
      select.className = 'b-input b-warehouse';
      this.fillWarehouseOptions(select, entity.warehouse);
      select.addEventListener('change', () => {
        entity.warehouse = select.value;
        this.preview();
      });
      row.appendChild(select);
    }

    const xInput = this.coordInput(entity, 'x');
    const yInput = this.coordInput(entity, 'y');
    row.appendChild(xInput);
    row.appendChild(yInput);

    const actions = document.createElement('div');
    actions.className = 'b-actions';

    const pickBtn = document.createElement('button');
    pickBtn.className = 'btn btn-small';
    pickBtn.title = 'Pick location on the map';
    pickBtn.textContent = '📍';
    pickBtn.addEventListener('click', () => {
      this.startPick(entity, xInput, yInput, `${entity.id || 'this marker'}`);
    });
    actions.appendChild(pickBtn);

    const delBtn = document.createElement('button');
    delBtn.className = 'btn btn-small btn-danger';
    delBtn.title = 'Remove';
    delBtn.textContent = '✕';
    delBtn.addEventListener('click', () => {
      this.state[listKey].splice(index, 1);
      this.render();
    });
    actions.appendChild(delBtn);

    row.appendChild(actions);
    return row;
  },

  coordInput(entity, key) {
    const input = document.createElement('input');
    input.className = 'b-input b-coord';
    input.type = 'number';
    input.min = '0';
    input.value = entity[key];
    input.addEventListener('input', () => {
      const parsed = parseFloat(input.value);
      entity[key] = isNaN(parsed) ? '' : parsed;
      this.preview();
    });
    return input;
  },

  fillWarehouseOptions(select, selected) {
    select.innerHTML = '';
    const ids = this.state.warehouses.map(w => w.id).filter(Boolean);

    if (ids.length === 0) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = '(no warehouses)';
      select.appendChild(opt);
      return;
    }

    ids.forEach(id => {
      const opt = document.createElement('option');
      opt.value = id;
      opt.textContent = id;
      if (id === selected) opt.selected = true;
      select.appendChild(opt);
    });

    if (!ids.includes(selected)) select.value = ids[0];
  },

  refreshWarehouseOptions() {
    const selects = this.listPackages.querySelectorAll('.b-warehouse');
    selects.forEach((select, index) => {
      const pkg = this.state.packages[index];
      if (!pkg) return;
      this.fillWarehouseOptions(select, pkg.warehouse);
      pkg.warehouse = select.value;
    });
  },

  // ---------- Click-to-place on the map ----------

  startPick(entity, xInput, yInput, label) {
    if (!this.renderer || !this.renderer.startPicking) return;

    this.picking = { entity, xInput, yInput };
    this.modal.style.display = 'none';
    this.pickHintText.textContent = `Click on the map to place ${label}`;
    this.pickHint.style.display = 'flex';

    this.renderer.startPicking(([x, y]) => {
      entity.x = x;
      entity.y = y;
      xInput.value = x;
      yInput.value = y;
      this.picking = null;
      this.pickHint.style.display = 'none';
      this.modal.style.display = 'flex';
      this.preview();
    });
  },

  cancelPick() {
    if (!this.picking) return;
    this.picking = null;
    if (this.renderer && this.renderer.cancelPicking) this.renderer.cancelPicking();
    this.pickHint.style.display = 'none';
    this.modal.style.display = 'flex';
  },

  // ---------- Data & validation ----------

  toScenario(onlyValid) {
    const warehouseIds = this.state.warehouses.map(w => w.id);

    const usable = (entity) =>
      !onlyValid || (entity.id !== '' && entity.x !== '' && entity.y !== '');

    return {
      warehouses: this.state.warehouses
        .filter(usable)
        .map(w => ({ id: w.id, location: [Number(w.x), Number(w.y)] })),
      agents: this.state.agents
        .filter(usable)
        .map(a => ({ id: a.id, location: [Number(a.x), Number(a.y)] })),
      packages: this.state.packages
        .filter(p => usable(p) && (!onlyValid || warehouseIds.includes(p.warehouse)))
        .map(p => ({ id: p.id, warehouse_id: p.warehouse, destination: [Number(p.x), Number(p.y)] }))
    };
  },

  validate() {
    const errors = [];
    const { warehouses, agents, packages } = this.state;

    if (warehouses.length === 0) errors.push('Add at least one warehouse.');
    if (agents.length === 0) errors.push('Add at least one delivery agent.');
    if (packages.length === 0) errors.push('Add at least one package.');

    const checkGroup = (list, label) => {
      const seen = new Set();
      list.forEach((entity, i) => {
        if (!entity.id) errors.push(`${label} #${i + 1} needs an ID.`);
        else if (seen.has(entity.id)) errors.push(`Duplicate ${label.toLowerCase()} ID "${entity.id}".`);
        else seen.add(entity.id);

        ['x', 'y'].forEach(key => {
          const value = Number(entity[key]);
          if (entity[key] === '' || isNaN(value)) {
            errors.push(`${label} "${entity.id || i + 1}" needs a numeric ${key.toUpperCase()}.`);
          } else if (value < 0) {
            errors.push(`${label} "${entity.id || i + 1}" ${key.toUpperCase()} must be 0 or greater.`);
          }
        });
      });
    };

    checkGroup(warehouses, 'Warehouse');
    checkGroup(agents, 'Agent');
    checkGroup(packages, 'Package');

    const warehouseIds = warehouses.map(w => w.id);
    packages.forEach((p, i) => {
      if (!p.warehouse || !warehouseIds.includes(p.warehouse)) {
        errors.push(`Package "${p.id || i + 1}" must pick up from an existing warehouse.`);
      }
    });

    return errors;
  },

  showError(errors) {
    this.errorBox.innerHTML = `<strong>Fix these first:</strong><ul>${
      errors.map(e => `<li>${e}</li>`).join('')
    }</ul>`;
    this.errorBox.style.display = 'block';
  },

  hideError() {
    this.errorBox.style.display = 'none';
  },

  preview() {
    if (this.hooks.onPreview) this.hooks.onPreview(this.toScenario(true));
  },

  apply() {
    const errors = this.validate();
    if (errors.length > 0) {
      this.showError(errors);
      return;
    }

    this.hideError();
    const scenario = this.toScenario(false);
    this.modal.style.display = 'none';
    if (this.hooks.onApply) this.hooks.onApply(scenario);
  }
};

window.FastBoxBuilder = FastBoxBuilder;
