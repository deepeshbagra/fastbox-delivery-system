/**
 * FastBox Export Utilities
 * Triggers client-side browser downloads for JSON report & CSV best agent report
 */

const FastBoxExport = {
  downloadJSON(data, filename = 'report.json') {
    const jsonStr = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },

  downloadBestAgentCSV(finalReport, filename = 'top_performer.csv') {
    const bestAgent = finalReport.best_agent;
    if (!bestAgent || !finalReport[bestAgent]) {
      alert('No valid best agent report found to export.');
      return;
    }

    const agentData = finalReport[bestAgent];
    const headers = ['Agent ID', 'Packages Delivered', 'Total Distance', 'Efficiency', 'Total Delay'];
    const row = [
      bestAgent,
      agentData.packages_delivered,
      agentData.total_distance,
      agentData.efficiency,
      agentData.total_delay
    ];

    const csvContent = headers.join(',') + '\n' + row.join(',') + '\n';
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
};

window.FastBoxExport = FastBoxExport;
