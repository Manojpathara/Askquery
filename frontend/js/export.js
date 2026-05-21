const Export = (() => {
  function toCSV() {
    const columns = window._lastResultColumns;
    const rows = window._lastResultRows;
    if (!columns || !rows) return;

    const escape = v => `"${String(v === null ? '' : v).replace(/"/g, '""')}"`;
    const csv = [
      columns.map(escape).join(','),
      ...rows.map(row => row.map(escape).join(','))
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `query_results_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);

    WS.log('Results exported to CSV', 'success');
  }

  return { toCSV };
})();