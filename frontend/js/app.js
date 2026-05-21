// Main application controller
const App = (() => {

  async function init() {
    // Connect WebSocket
    WS.connect();

    // Init SQL editor
    SQLEditor.init();

    // Load schema
    await loadSchema();

    // Load history
    await History.load();

    // Wire up events
    bindEvents();

    // Register WebSocket handlers
    WS.on('schema_refresh', loadSchema);
    WS.on('query_executed', (data) => {
      WS.log(`Query executed: ${data.rows_affected} rows in ${data.execution_time_ms}ms`, 'success');
      History.load();
    });
  }

  async function loadSchema() {
    try {
      const res = await fetch('/api/schema/');
      const schema = await res.json();
      SchemaGraph.render(schema);

      const dbNames = Object.keys(schema.databases || {});
      document.getElementById('dbStatusText').textContent =
        dbNames.length ? `Connected: ${dbNames[0]}` : 'Connected';
    } catch (e) {
      document.getElementById('dbStatusText').textContent = 'Connection error';
      WS.log('Failed to load schema', 'error');
    }
  }

  function bindEvents() {
    // Generate SQL button
    document.getElementById('btnGenerate').addEventListener('click', generateSQL);

    // Keyboard shortcut Cmd/Ctrl+Enter
    document.getElementById('nlInput').addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') generateSQL();
    });

    // Approve
    document.getElementById('btnApprove').addEventListener('click', approveQuery);

    // Reject
    document.getElementById('btnReject').addEventListener('click', () => {
      SQLEditor.resetActions();
      SQLEditor.setValue('-- Query rejected\n');
      WS.log('Query rejected by user', 'warning');
    });

    // Save
    document.getElementById('btnSave').addEventListener('click', saveQuery);

    // Refresh schema
    document.getElementById('btnRefreshSchema').addEventListener('click', loadSchema);

    // Modal
    document.getElementById('btnModalCancel').addEventListener('click', hideModal);
    document.getElementById('btnModalConfirm').addEventListener('click', () => {
      hideModal();
      executeQuery(SQLEditor.getValue());
    });

    // Tabs
    document.querySelectorAll('.tab').forEach(tab => {
      tab.addEventListener('click', () => switchTab(tab.dataset.tab));
    });
  }

  async function generateSQL() {
    const nlInput = document.getElementById('nlInput').value.trim();
    if (!nlInput) return;

    showLoading('Generating SQL with AI...');

    try {
      const res = await fetch('/api/sql/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ natural_language: nlInput })
      });

      if (!res.ok) throw new Error(await res.text());

      const data = await res.json();
      SQLEditor.setQueryResult(data);
      WS.log(`SQL generated — risk: ${data.risk_level}`, 'info');
    } catch (e) {
      WS.log(`Generation failed: ${e.message}`, 'error');
      alert(`Error: ${e.message}`);
    } finally {
      hideLoading();
    }
  }

  async function approveQuery() {
    const sql = SQLEditor.getValue().trim();
    if (!sql || sql.startsWith('--')) return;

    const risk = SQLEditor.getCurrentRisk();

    if (risk === 'high') {
      document.getElementById('modalMessage').textContent =
        'This is a HIGH RISK operation and may cause irreversible changes to your database.';
      document.getElementById('modalSql').textContent = sql;
      document.getElementById('confirmModal').style.display = 'flex';
    } else {
      await executeQuery(sql);
    }
  }

  async function executeQuery(sql) {
    showLoading('Executing query...');
    switchTab('results');

    try {
      const res = await fetch('/api/sql/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sql,
          history_id: SQLEditor.getCurrentHistoryId()
        })
      });

      if (!res.ok) throw new Error(await res.text());

      const data = await res.json();
      Results.showExecutionResult(data);
      SQLEditor.resetActions();
      WS.log(`Executed: ${data.rows_affected} rows, ${data.execution_time_ms}ms`, 'success');
    } catch (e) {
      WS.log(`Execution failed: ${e.message}`, 'error');
      alert(`Execution error: ${e.message}`);
    } finally {
      hideLoading();
    }
  }

  async function saveQuery() {
    const sql = SQLEditor.getValue().trim();
    const name = prompt('Enter a name for this query:');
    if (!name) return;

    try {
      await fetch('/api/history/saved', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, sql })
      });
      WS.log(`Query saved as "${name}"`, 'success');
    } catch (e) {
      WS.log('Failed to save query', 'error');
    }
  }

  function showLoading(text = 'Loading...') {
    document.getElementById('loadingText').textContent = text;
    document.getElementById('loadingOverlay').style.display = 'flex';
  }

  function hideLoading() {
    document.getElementById('loadingOverlay').style.display = 'none';
  }

  function hideModal() {
    document.getElementById('confirmModal').style.display = 'none';
  }

  return { init };
})();

// Tab switcher (global so schema_graph.js can use it)
function switchTab(tabName) {
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tabName));
  document.querySelectorAll('.tab-content').forEach(c => {
    c.classList.toggle('hidden', c.id !== `tab${tabName.charAt(0).toUpperCase() + tabName.slice(1)}`);
  });
}

// Boot
window.addEventListener('DOMContentLoaded', App.init);