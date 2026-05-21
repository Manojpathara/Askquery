const History = (() => {
  async function load() {
    try {
      const res = await fetch('/api/history/');
      const entries = await res.json();
      render(entries);
    } catch (e) {
      WS.log('Failed to load history', 'error');
    }
  }

  function render(entries) {
    const list = document.getElementById('historyList');
    if (entries.length === 0) {
      list.innerHTML = '<div style="color:var(--text-muted);text-align:center;padding:20px">No history yet</div>';
      return;
    }

    list.innerHTML = entries.map(e => `
      <div class="history-item" onclick="History.reuse('${encodeURIComponent(e.generated_sql)}')">
        <div class="history-nl">${e.natural_language}</div>
        <div class="history-sql">${e.generated_sql}</div>
        <div class="history-meta">
          <span class="history-status-${e.status}">${e.status}</span>
          <span>${e.risk_level}</span>
          <span>${e.rows_affected} rows</span>
          <span>${new Date(e.created_at).toLocaleString()}</span>
        </div>
      </div>
    `).join('');
  }

  function reuse(encodedSql) {
    const sql = decodeURIComponent(encodedSql);
    SQLEditor.setValue(sql);
    document.getElementById('btnApprove').style.display = 'inline-flex';
    WS.log('Loaded query from history', 'info');
  }

  return { load, render, reuse };
})();