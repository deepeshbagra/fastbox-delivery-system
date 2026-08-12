/**
 * FastBox Delivery Simulation Engine
 * Replicates Python logic in pure JavaScript
 */

const FastBoxSimulation = {
  calculateDistance(point1, point2) {
    const [x1, y1] = point1;
    const [x2, y2] = point2;
    const dist = Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
    return Math.round(dist * 100) / 100;
  },

  normalizeData(data) {
    const normalized = {
      warehouses: {},
      agents: {},
      packages: []
    };

    // Warehouses
    if (Array.isArray(data.warehouses)) {
      data.warehouses.forEach(wh => {
        normalized.warehouses[wh.id] = wh.location;
      });
    } else if (data.warehouses) {
      normalized.warehouses = { ...data.warehouses };
    }

    // Agents
    if (Array.isArray(data.agents)) {
      data.agents.forEach(ag => {
        normalized.agents[ag.id] = ag.location;
      });
    } else if (data.agents) {
      normalized.agents = { ...data.agents };
    }

    // Packages
    if (Array.isArray(data.packages)) {
      data.packages.forEach(pkg => {
        normalized.packages.push({
          id: pkg.id,
          warehouse: pkg.warehouse || pkg.warehouse_id,
          destination: pkg.destination
        });
      });
    }

    return normalized;
  },

  assignPackages(normalizedData) {
    const assignments = [];
    const warehouses = normalizedData.warehouses;
    const agents = normalizedData.agents;
    const packages = normalizedData.packages;

    packages.forEach(pkg => {
      const warehouseId = pkg.warehouse;
      const warehouseLocation = warehouses[warehouseId];
      if (!warehouseLocation) return;

      let nearestAgent = null;
      let minDistance = Infinity;

      for (const [agentId, agentLocation] of Object.entries(agents)) {
        const dist = this.calculateDistance(agentLocation, warehouseLocation);
        if (dist < minDistance) {
          minDistance = dist;
          nearestAgent = agentId;
        }
      }

      assignments.push({
        package_id: pkg.id,
        agent_id: nearestAgent,
        warehouse: warehouseId,
        destination: pkg.destination,
        distance_to_warehouse: minDistance
      });
    });

    return assignments;
  },

  simulateDeliveries(normalizedData, assignments, useRandomDelay = true, seedDelays = null) {
    const warehouses = normalizedData.warehouses;
    const agentReport = {};
    const detailedDeliveries = [];

    assignments.forEach((assignment, index) => {
      const agentId = assignment.agent_id;
      const warehouseId = assignment.warehouse;
      const destination = assignment.destination;
      const warehouseLocation = warehouses[warehouseId];
      const agentStartLocation = normalizedData.agents[agentId];

      const deliveryDistance = this.calculateDistance(warehouseLocation, destination);
      const totalDistance = Math.round((assignment.distance_to_warehouse + deliveryDistance) * 100) / 100;

      let delay = 0;
      if (seedDelays && seedDelays[index] !== undefined) {
        delay = seedDelays[index];
      } else if (useRandomDelay) {
        delay = Math.floor(Math.random() * 5) + 1;
      }

      if (!agentReport[agentId]) {
        agentReport[agentId] = {
          packages_delivered: 0,
          total_distance: 0,
          total_delay: 0,
          assigned_packages: []
        };
      }

      agentReport[agentId].packages_delivered += 1;
      agentReport[agentId].total_distance += totalDistance;
      agentReport[agentId].total_delay += delay;
      agentReport[agentId].assigned_packages.push(assignment.package_id);

      detailedDeliveries.push({
        packageId: assignment.package_id,
        agentId: agentId,
        warehouseId: warehouseId,
        agentStart: agentStartLocation,
        warehouseLoc: warehouseLocation,
        destination: destination,
        distanceToWarehouse: assignment.distance_to_warehouse,
        deliveryDistance: deliveryDistance,
        totalDistance: totalDistance,
        delay: delay
      });
    });

    // Round total distances
    for (const agentId in agentReport) {
      agentReport[agentId].total_distance = Math.round(agentReport[agentId].total_distance * 100) / 100;
    }

    return { agentReport, detailedDeliveries };
  },

  generateReport(agentReport) {
    const finalReport = {};
    let bestAgent = null;
    let bestEfficiency = Infinity;

    for (const [agentId, details] of Object.entries(agentReport)) {
      const packagesDelivered = details.packages_delivered;
      const totalDistance = Math.round(details.total_distance * 100) / 100;
      const efficiency = Math.round((totalDistance / packagesDelivered) * 100) / 100;

      finalReport[agentId] = {
        packages_delivered: packagesDelivered,
        total_distance: totalDistance,
        efficiency: efficiency,
        total_delay: details.total_delay
      };

      if (efficiency < bestEfficiency) {
        bestEfficiency = efficiency;
        bestAgent = agentId;
      }
    }

    finalReport.best_agent = bestAgent;
    return finalReport;
  }
};

window.FastBoxSimulation = FastBoxSimulation;
