/**
 * FastBox Main Application Controller
 * Connects UI, Map Renderer, Simulation Engine, Editor, and Export tools
 */

document.addEventListener('DOMContentLoaded', () => {
  // Application State
  let currentScenarioName = 'base_case.json';
  let rawScenarioData = null;
  let normalizedData = null;
  let assignments = [];
  let detailedDeliveries = [];
  let finalReport = null;
  let customScenarioData = null; // Last hand-built scenario, kept so the dropdown can return to it

  // Renderer & Controls
  const mapRenderer = new FastBoxMapRenderer('deliveryMap');

  // DOM Elements
  const scenarioSelect = document.getElementById('scenarioSelect');
  const fileInput = document.getElementById('fileInput');
  const btnRun = document.getElementById('btnRun');
  const btnPlay = document.getElementById('btnPlay');
  const btnPause = document.getElementById('btnPause');
  const btnReset = document.getElementById('btnReset');
  const speedSelect = document.getElementById('speedSelect');
  const chkDelays = document.getElementById('chkDelays');

  const metricPackages = document.getElementById('metricPackages');
  const metricDistance = document.getElementById('metricDistance');
  const metricEfficiency = document.getElementById('metricEfficiency');
  const metricBestAgent = document.getElementById('metricBestAgent');
  const bestAgentBanner = document.getElementById('bestAgentBanner');

  const agentTableBody = document.querySelector('#agentTable tbody');
  const btnExportJSON = document.getElementById('btnExportJSON');
  const btnExportCSV = document.getElementById('btnExportCSV');

  const btnEditScenario = document.getElementById('btnEditScenario');
  const modalEditor = document.getElementById('modalEditor');
  const btnCloseModal = document.getElementById('btnCloseModal');
  const jsonEditorArea = document.getElementById('jsonEditorArea');
  const btnSaveEditor = document.getElementById('btnSaveEditor');

  // Populate Scenario Dropdown
  function initScenarioDropdown() {
    if (!window.PRESET_SCENARIOS) return;
    scenarioSelect.innerHTML = '';
    Object.keys(window.PRESET_SCENARIOS).forEach(name => {
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = name === 'base_case.json' ? 'base_case.json (Default)' : name;
      if (name === currentScenarioName) opt.selected = true;
      scenarioSelect.appendChild(opt);
    });
  }

  // Load a Scenario
  function loadScenario(nameOrData) {
    if (typeof nameOrData === 'string') {
      currentScenarioName = nameOrData;
      rawScenarioData = window.PRESET_SCENARIOS[nameOrData];
    } else {
      currentScenarioName = 'Custom Scenario';
      rawScenarioData = nameOrData;
    }

    if (!rawScenarioData) return;

    normalizedData = FastBoxSimulation.normalizeData(rawScenarioData);
    assignments = FastBoxSimulation.assignPackages(normalizedData);
    
    // Initial static simulation
    const useDelay = chkDelays ? chkDelays.checked : true;
    const simRes = FastBoxSimulation.simulateDeliveries(normalizedData, assignments, useDelay);
    detailedDeliveries = simRes.detailedDeliveries;
    finalReport = FastBoxSimulation.generateReport(simRes.agentReport);

    // Update Renderer
    mapRenderer.setScenario(normalizedData, assignments, detailedDeliveries);

    // Update UI
    updateDashboardUI();
  }

  // Update UI Panels & Stats
  function updateDashboardUI() {
    if (!finalReport || !normalizedData) return;

    const totalPkgs = normalizedData.packages.length;
    let totalDist = 0;
    let totalEffSum = 0;
    let agentCount = 0;

    Object.entries(finalReport).forEach(([key, val]) => {
      if (key !== 'best_agent') {
        totalDist += val.total_distance;
        totalEffSum += val.efficiency;
        agentCount++;
      }
    });

    const avgEff = agentCount > 0 ? (totalEffSum / agentCount).toFixed(2) : '0.00';
    const bestAgentId = finalReport.best_agent || 'N/A';

    metricPackages.textContent = totalPkgs;
    metricDistance.textContent = totalDist.toFixed(2);
    metricEfficiency.textContent = avgEff;
    metricBestAgent.textContent = bestAgentId;

    if (bestAgentBanner) {
      if (bestAgentId !== 'N/A' && finalReport[bestAgentId]) {
        const b = finalReport[bestAgentId];
        bestAgentBanner.style.display = 'flex';
        bestAgentBanner.querySelector('.best-agent-name').textContent = bestAgentId;
        bestAgentBanner.querySelector('.best-agent-details').textContent = 
          `${b.packages_delivered} Packages | ${b.total_distance} Distance | Efficiency: ${b.efficiency}`;
      } else {
        bestAgentBanner.style.display = 'none';
      }
    }

    // Populate Table
    agentTableBody.innerHTML = '';
    Object.entries(finalReport).forEach(([agentId, data]) => {
      if (agentId === 'best_agent') return;

      const isBest = agentId === bestAgentId;
      const tr = document.createElement('tr');
      if (isBest) tr.classList.add('highlight-row');

      tr.innerHTML = `
        <td>
          <span class="agent-badge" style="background:${mapRenderer.getAgentColor(agentId)}">
            ${agentId}
          </span>
          ${isBest ? '<span class="crown-badge">👑 Best Agent</span>' : ''}
        </td>
        <td>${data.packages_delivered}</td>
        <td>${data.total_distance}</td>
        <td><strong>${data.efficiency}</strong></td>
        <td>${data.total_delay}s</td>
      `;
      agentTableBody.appendChild(tr);
    });
  }

  // Run Animated Simulation
  function runSimulation() {
    const useDelay = chkDelays ? chkDelays.checked : true;
    const simRes = FastBoxSimulation.simulateDeliveries(normalizedData, assignments, useDelay);
    detailedDeliveries = simRes.detailedDeliveries;
    finalReport = FastBoxSimulation.generateReport(simRes.agentReport);

    mapRenderer.setScenario(normalizedData, assignments, detailedDeliveries);
    mapRenderer.startAnimation(() => {
      updateDashboardUI();
    });

    btnPlay.style.display = 'none';
    btnPause.style.display = 'inline-flex';
  }

  // Show a scenario option in the dropdown for one-off (uploaded / hand-built) scenarios
  function addScenarioOption(value, label) {
    let opt = Array.from(scenarioSelect.options).find(o => o.value === value);
    if (!opt) {
      opt = document.createElement('option');
      opt.value = value;
      scenarioSelect.appendChild(opt);
    }
    opt.textContent = label;
    opt.selected = true;
  }

  // Manual Scenario Builder
  FastBoxBuilder.init({
    renderer: mapRenderer,

    // The builder asks for the scenario currently on screen so it can be edited
    getCurrentScenario: () => rawScenarioData,

    // Live preview: draw the draft markers without touching the report
    onPreview: (draft) => {
      mapRenderer.setScenario(FastBoxSimulation.normalizeData(draft), [], []);
    },

    // Discarded — put the previously loaded scenario back on the map
    onCancel: () => {
      mapRenderer.setScenario(normalizedData, assignments, detailedDeliveries);
    },

    // Applied — treat the hand-built scenario like any other and run it
    onApply: (scenario) => {
      loadScenario(scenario);
      customScenarioData = scenario;
      currentScenarioName = 'custom_build';
      addScenarioOption('Custom Build', '🛠️ Custom Build');
      runSimulation();
    }
  });

  // Event Listeners
  initScenarioDropdown();
  loadScenario(currentScenarioName);

  scenarioSelect.addEventListener('change', (e) => {
    if (e.target.value === 'Custom Build' && customScenarioData) {
      loadScenario(customScenarioData);
      currentScenarioName = 'custom_build';
      return;
    }
    if (!window.PRESET_SCENARIOS[e.target.value]) return; // e.g. an uploaded file entry
    loadScenario(e.target.value);
  });

  fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target.result);
        loadScenario(parsed);
        const opt = document.createElement('option');
        opt.value = 'Custom File';
        opt.textContent = `📁 ${file.name}`;
        opt.selected = true;
        scenarioSelect.appendChild(opt);
      } catch (err) {
        alert('Invalid JSON file structure.');
      }
    };
    reader.readAsText(file);
  });

  btnRun.addEventListener('click', runSimulation);

  btnPlay.addEventListener('click', () => {
    mapRenderer.resumeAnimation();
    btnPlay.style.display = 'none';
    btnPause.style.display = 'inline-flex';
  });

  btnPause.addEventListener('click', () => {
    mapRenderer.pauseAnimation();
    btnPause.style.display = 'none';
    btnPlay.style.display = 'inline-flex';
  });

  btnReset.addEventListener('click', () => {
    mapRenderer.setScenario(normalizedData, assignments, detailedDeliveries);
    btnPause.style.display = 'none';
    btnPlay.style.display = 'inline-flex';
  });

  speedSelect.addEventListener('change', (e) => {
    mapRenderer.speed = parseFloat(e.target.value);
  });

  if (chkDelays) {
    chkDelays.addEventListener('change', () => {
      const simRes = FastBoxSimulation.simulateDeliveries(normalizedData, assignments, chkDelays.checked);
      detailedDeliveries = simRes.detailedDeliveries;
      finalReport = FastBoxSimulation.generateReport(simRes.agentReport);
      updateDashboardUI();
    });
  }

  btnExportJSON.addEventListener('click', () => {
    if (finalReport) FastBoxExport.downloadJSON(finalReport, `report_${currentScenarioName}`);
  });

  btnExportCSV.addEventListener('click', () => {
    if (finalReport) FastBoxExport.downloadBestAgentCSV(finalReport, `top_performer_${currentScenarioName.replace('.json', '')}.csv`);
  });

  // Modal Editor
  btnEditScenario.addEventListener('click', () => {
    jsonEditorArea.value = JSON.stringify(rawScenarioData, null, 2);
    modalEditor.style.display = 'flex';
  });

  btnCloseModal.addEventListener('click', () => {
    modalEditor.style.display = 'none';
  });

  btnSaveEditor.addEventListener('click', () => {
    try {
      const updated = JSON.parse(jsonEditorArea.value);
      loadScenario(updated);
      modalEditor.style.display = 'none';
    } catch (err) {
      alert('Error parsing JSON: ' + err.message);
    }
  });
});
