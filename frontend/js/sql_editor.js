// Monaco Editor wrapper
const SQLEditor = (() => {
  let editor = null;
  let currentHistoryId = null;
  let currentRiskLevel = 'low';

  function init() {
    require.config({
      paths: { vs: 'https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.44.0/min/vs' }
    });

    require(['vs/editor/editor.main'], () => {
      editor = monaco.editor.create(document.getElementById('monacoEditor'), {
        value: '-- AI-generated SQL will appear here\n',
        language: 'sql',
        theme: 'vs-dark',
        fontSize: 13,
        fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        lineNumbers: 'on',
        renderLineHighlight: 'gutter',
        padding: { top: 12, bottom: 12 },
        automaticLayout: true,
        wordWrap: 'on',
      });
    });
  }

  function setValue(sql) {
    if (editor) editor.setValue(sql);
  }

  function getValue() {
    return editor ? editor.getValue() : '';
  }

  function setQueryResult(data) {
    currentHistoryId = data.history_id || null;
    currentRiskLevel = data.risk_level;
    setValue(data.query);

    // Show explanation
    const explanationBox = document.getElementById('explanationBox');
    const explanationText = document.getElementById('explanationText');
    if (data.explanation) {
      explanationText.textContent = data.explanation;
      explanationBox.style.display = 'flex';
    }

    // Show risk badge
    const riskBadge = document.getElementById('riskBadge');
    riskBadge.textContent = data.risk_level.toUpperCase();
    riskBadge.className = `risk-badge risk-${data.risk_level}`;
    riskBadge.style.display = 'inline-flex';

    // Show action buttons
    document.getElementById('btnApprove').style.display = 'inline-flex';
    document.getElementById('btnReject').style.display = 'inline-flex';
    document.getElementById('btnSave').style.display = 'inline-flex';
  }

  function resetActions() {
    document.getElementById('btnApprove').style.display = 'none';
    document.getElementById('btnReject').style.display = 'none';
    document.getElementById('btnSave').style.display = 'none';
    document.getElementById('riskBadge').style.display = 'none';
    document.getElementById('explanationBox').style.display = 'none';
  }

  function getCurrentHistoryId() { return currentHistoryId; }
  function getCurrentRisk() { return currentRiskLevel; }

  return { init, setValue, getValue, setQueryResult, resetActions, getCurrentHistoryId, getCurrentRisk };
})();