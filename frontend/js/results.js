// Results table renderer
const Results = (() => {
  let dataTable = null;

  function render(columns, rows, meta = {}) {
    const container = document.getElementById('resultsTable');
    const metaBar = document.getElementById('resultsMeta');

    // Destroy existing DataTable
    if (dataTable) { dataTable.destroy(); dataTable = null; }
    container.innerHTML = '';

    if (!columns || columns.length === 0) {
      container.innerHTML = '<div style="color:var(--text-muted);padding:16px;text-align:center;">No rows returned</div>';
      return;
    }

    // Meta info
    if (meta.rows_affected !== undefined || meta.execution_time_ms !== undefined) {
      metaBar.style.display = 'flex';
      metaBar.innerHTML = `
        ${meta.rows_affected !== undefined ? `<span class="meta-item"><span>Rows:</span><span class="meta-value">${meta.rows_affected}</span></span>` : ''}
        ${meta.execution_time_ms !== undefined ? `<span class="meta-item"><span>Time:</span><span class="meta-value">${meta.execution_time_ms}ms</span></span>` : ''}
        ${meta.preview ? `<span class="meta-item"><span>Table:</span><span class="meta-value">${meta.preview}</span></span>` : ''}
        <button class="btn btn-ghost" style="font-size:10px;padding:3px 8px;margin-left:auto" onclick="Export.toCSV()">Export CSV</button>
      `;
    }

    // Build table
    const table = document.createElement('table');
    table.id = 'resultsDataTable';
    table.className = 'display';
    table.style.width = '100%';

    const thead = `<thead><tr>${columns.map(c => `<th>${c}</th>`).join('')}</tr></thead>`;
    const tbody = `<tbody>${rows.map(row =>
      `<tr>${row.map(cell => `<td>${cell === null ? '<span style="color:var(--text-dim)">NULL</span>' : cell}</td>`).join('')}</tr>`
    ).join('')}</tbody>`;

    table.innerHTML = thead + tbody;
    container.appendChild(table);

    // Store for export
    window._lastResultColumns = columns;
    window._lastResultRows = rows;
    if (typeof $.fn.DataTable !== 'undefined') {
      dataTable = $(table).DataTable({
        pageLength: 25,
        scrollX: true,
        dom: 'tp',
        language: { paginate: { previous: '←', next: '→' } }
      });
    } else {
    // Fallback: plain table with no DataTables if CDN failed to load
      console.warn('DataTables not available, rendering plain table');
    }
    
  }

  function showExecutionResult(data) {
    if (!data.columns || data.columns.length === 0) {
      // DDL or DML with no result set — show a success banner instead of a table
      const container = document.getElementById('resultsTable');
      const metaBar   = document.getElementById('resultsMeta');

      if (window.dataTable) { window.dataTable.destroy(); window.dataTable = null; }
      container.innerHTML = `
        <div style="
          margin-top:16px;
          padding:16px;
          border-radius:8px;
          background:rgba(0,229,122,0.07);
          border:1px solid rgba(0,229,122,0.2);
          color:var(--success);
          font-size:13px;
          display:flex;
          align-items:center;
          gap:10px;
        ">
          <span style="font-size:20px">✓</span>
          <div>
            <div style="font-weight:600">${data.message}</div>
            <div style="font-size:11px;color:var(--text-muted);margin-top:4px">
              Execution time: ${data.execution_time_ms}ms
            </div>
          </div>
        </div>`;

      metaBar.style.display = 'none';
      return;
    }

    render(data.columns, data.rows, {
      rows_affected: data.rows_affected,
      execution_time_ms: data.execution_time_ms
    });
  }

  return { render, showExecutionResult };
})();