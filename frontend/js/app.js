// Main application controller
const App = (() => {

  async function init() {
    // Connect WebSocket
    WS.connect();

    // Init SQL editor
    SQLEditor.init();

    // Load schema and databases dynamically
    const schema = await loadSchema();
    const activeDb = schema && schema.databases ? Object.keys(schema.databases)[0] : '';
    await loadDatabases(activeDb);

    // Load history
    await History.load();

    // Wire up events
    bindEvents();

    // Register WebSocket handlers
    WS.on('schema_refresh', async () => {
      const updatedSchema = await loadSchema();
      const updatedActiveDb = updatedSchema && updatedSchema.databases ? Object.keys(updatedSchema.databases)[0] : '';
      if (updatedActiveDb) {
        const select = document.getElementById('databaseSelect');
        if (select) {
          select.value = updatedActiveDb;
          select.dataset.currentDb = updatedActiveDb;
        }
      }
    });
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
      const activeDb = dbNames.length ? dbNames[0] : '';

      const dbStatusText = document.getElementById('dbStatusText');
      if (dbStatusText) {
        dbStatusText.textContent = activeDb ? `Connected: ${activeDb}` : 'Connected';
      }

      const select = document.getElementById('databaseSelect');
      if (select && activeDb) {
        select.value = activeDb;
        select.dataset.currentDb = activeDb;
      }
      return schema;
    } catch (e) {
      const dbStatusText = document.getElementById('dbStatusText');
      if (dbStatusText) {
        dbStatusText.textContent = 'Connection error';
      }
      WS.log('Failed to load schema', 'error');
      return null;
    }
  }

  function bindEvents() {
    document.getElementById('btnCreateDatabase')
.addEventListener('click', async () => {

    console.log("CREATE BUTTON CLICKED");

    const databaseName =
        document.getElementById("newDatabaseName")
        .value.trim();

    console.log("Database:", databaseName);

});
    // Switch Database
    const databaseSelect = document.getElementById('databaseSelect');
    databaseSelect.addEventListener('change', async (event) => {
      const selectedDatabase = event.target.value;
      if (!selectedDatabase) return;

      const previousDatabase = databaseSelect.dataset.currentDb || '';
      showLoading(`Switching database to ${selectedDatabase}...`);

      try {
        const response = await fetch('/database/select', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            database_name: selectedDatabase
          })
        });

        if (!response.ok) {
          let errorText = await response.text();
          try {
            const errJson = JSON.parse(errorText);
            if (errJson.detail && errJson.detail.message) {
              errorText = errJson.detail.message;
            }
          } catch {}
          throw new Error(errorText);
        }

        const result = await response.json();
        console.log("SWITCH RESPONSE:", result);

        databaseSelect.dataset.currentDb = result.active_database;
        databaseSelect.value = result.active_database;

        await loadSchema();
        await loadDatabases(result.active_database);

        hideLoading();

        WS.log(`Switched to ${result.active_database}`, 'success');
        showToast(`Switched to database: ${result.active_database}`, 'success');

      } catch (err) {
        console.error(err);
        hideLoading();
        databaseSelect.value = previousDatabase;
        WS.log(`Failed to switch database: ${err.message}`, 'error');
        showToast(`Failed to switch database: ${err.message}`, 'error');
      }
    });
    // Create Database
document.getElementById('btnCreateDatabase').addEventListener('click', async () => {

  const databaseName =
    document.getElementById('newDatabaseName').value.trim();

  if (!databaseName) {
    alert('Enter database name');
    return;
  }

  try {

    const response = await fetch('/api/database/create', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        database_name: databaseName
      })
    });

    const result = await response.json();

    alert(`Database created: ${result.database}`);

    document.getElementById('newDatabaseName').value = '';

    loadDatabases();

  } catch (err) {

    console.error(err);
    alert('Failed to create database');
  }
});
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


  async function loadDatabases(activeDb) {
    try {
      console.log("Loading databases...");

      const response = await fetch("/database/list");

      if (!response.ok) {
        throw new Error(await response.text());
      }

      const data = await response.json();

      if (!data.databases) {
        throw new Error("Invalid response: databases missing");
      }

      const select = document.getElementById("databaseSelect");

      select.innerHTML = `
        <option value="" disabled ${!activeDb ? 'selected' : ''}>
          Select Database
        </option>
      `;

      data.databases.forEach(db => {
        const option = document.createElement("option");
        option.value = db;
        option.textContent = db;
        if (db === activeDb) {
          option.selected = true;
        }
        select.appendChild(option);
      });

      if (activeDb) {
        select.dataset.currentDb = activeDb;
      }

      console.log("Databases loaded");

    } catch (err) {
      console.error("Failed to load databases:", err);
      hideLoading?.();
      showToast("Database load failed: " + err.message, "error");
    }
  }

  function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.5s ease';
      setTimeout(() => {
        toast.remove();
      }, 500);
    }, 4000);
  }
window.addEventListener('DOMContentLoaded', () => {

  window.addEventListener('error', () => {
    hideLoading();
  });

  window.addEventListener('unhandledrejection', () => {
    hideLoading();
  });

});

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
  let msg = "Error executing query";

  try {
    const err = JSON.parse(e.message);
    msg = err.message || msg;
  } catch {}

  WS.log(msg, "error");
  alert(msg);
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

window.addEventListener('DOMContentLoaded', async () => {
  console.log("🚀 APP STARTING");

  try {
    await App.init();
    console.log("✅ APP INIT COMPLETE");
  } catch (err) {
    console.error("❌ APP INIT FAILED:", err);
  }
});
// Boot
//window.addEventListener('DOMContentLoaded', App.init);
