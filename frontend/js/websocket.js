const WS = (() => {
  let socket = null;
  const handlers = {};

  function connect() {
    const wsUrl = `ws://${location.host}/ws/connect`;
    socket = new WebSocket(wsUrl);

    socket.onopen = () => {
      document.getElementById('wsIndicator').classList.remove('disconnected');
      log('WebSocket connected', 'success');
    };

    socket.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      if (handlers[msg.type]) handlers[msg.type](msg.data);
      if (msg.type === 'log') appendLog(msg.data.message, msg.data.level);
    };

    socket.onclose = () => {
      document.getElementById('wsIndicator').classList.add('disconnected');
      setTimeout(connect, 3000); // Auto-reconnect
    };

    socket.onerror = () => {
      log('WebSocket error — reconnecting...', 'error');
    };
  }

  function on(eventType, handler) {
    handlers[eventType] = handler;
  }

  function appendLog(message, level = 'info') {
    const stream = document.getElementById('logStream');
    const entry = document.createElement('div');
    entry.className = 'log-entry';
    const time = new Date().toLocaleTimeString('en-US', { hour12: false });
    entry.innerHTML = `
      <span class="log-time">${time}</span>
      <span class="log-message ${level}">${message}</span>
    `;
    stream.prepend(entry);
    // Cap at 100 entries
    while (stream.children.length > 100) stream.lastChild.remove();
  }

  function log(message, level) {
    appendLog(message, level);
  }

  return { connect, on, log };
})();