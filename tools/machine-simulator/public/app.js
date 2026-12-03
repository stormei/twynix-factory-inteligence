const machineGrid = document.querySelector('#machineGrid');
const tokenList = document.querySelector('#tokenList');
const notice = document.querySelector('#notice');
const intervalInput = document.querySelector('#intervalMs');
let pollTimer;
let savedConfig;

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const timeText = (timestamp) => timestamp ? new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(timestamp) : 'Not sent';

function showNotice(message, kind = 'error') {
  notice.textContent = message;
  notice.className = `notice${kind === 'success' ? ' success' : ''}`;
  notice.hidden = false;
}

function renderMachineGrid(status) {
  const names = ['Spindle', 'Temp', 'Power', 'Parts'];
  machineGrid.innerHTML = status.devices.map((machine) => {
    const displayState = machine.state || 'STOPPED';
    const values = machine.telemetry?.values ?? {};
    return `<article class="machine-card">
      <div class="machine-card-head"><h3 title="${escapeHtml(machine.id)}">${escapeHtml(machine.id)}</h3><span class="configured ${machine.configured ? 'ready' : ''}">${machine.configured ? 'Ready' : 'Token needed'}</span></div>
      <span class="state-tag state-${escapeHtml(displayState)}">${escapeHtml(displayState)}</span>
      <div class="telemetry-values">
        <div class="metric"><label>${names[0]} · rpm</label><strong>${values.spindleSpeed ?? '—'}</strong></div>
        <div class="metric"><label>${names[1]} · °C</label><strong>${values.temperature ?? '—'}</strong></div>
        <div class="metric"><label>${names[2]} · kW</label><strong>${values.powerKw ?? '—'}</strong></div>
        <div class="metric"><label>${names[3]}</label><strong>${values.partCount ?? '—'}</strong></div>
      </div>
      <div class="machine-card-foot"><span>${machine.sentAt ? `Sent ${timeText(machine.sentAt)}` : 'Waiting for telemetry'}</span>${machine.error ? `<span class="error" title="${escapeHtml(machine.error)}">${escapeHtml(machine.error)}</span>` : ''}</div>
    </article>`;
  }).join('');
}

function renderConfig(config) {
  savedConfig = config;
  document.querySelector('#deviceBaseUrl').value = config.deviceBaseUrl;
  intervalInput.value = config.intervalMs;
  tokenList.innerHTML = config.devices.map((device, index) => `<label class="token-field">
    <span class="token-label"><span>${escapeHtml(device.id)}</span><span class="token-state ${device.configured ? 'saved' : ''}">${device.configured ? 'Token saved' : 'No token'}</span></span>
    <span class="token-input-wrap"><input type="password" autocomplete="new-password" spellcheck="false" data-token-index="${index}" placeholder="${device.configured ? 'Saved · enter to replace' : 'Paste device access token'}" aria-label="${escapeHtml(device.id)} access token"><button class="token-toggle" type="button" data-toggle="${index}" aria-label="Show token">Show</button></span>
  </label>`).join('');
}

function renderStatus(status) {
  const running = status.running;
  const statusEl = document.querySelector('#runStatus');
  statusEl.classList.toggle('running', running);
  statusEl.querySelector('span').textContent = running ? 'Running' : 'Stopped';
  const button = document.querySelector('#startStop');
  button.classList.toggle('danger', running);
  button.innerHTML = running
    ? '<svg viewBox="0 0 24 24" fill="none"><path d="M8 6h8v12H8z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>Stop simulation'
    : '<svg viewBox="0 0 24 24" fill="none"><path d="M8 5v14l11-7L8 5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>Start simulation';
  document.querySelector('#endpointSummary').textContent = status.config.deviceBaseUrl;
  const configuredCount = status.devices.filter((machine) => machine.configured).length;
  document.querySelector('#deviceCount').textContent = `${configuredCount} / 5 ready`;
  document.querySelector('#lastUpdate').textContent = status.lastBatchAt ? `Last publish ${timeText(status.lastBatchAt)}` : 'No samples sent';
  renderMachineGrid(status);
  if (status.lastError) showNotice(status.lastError);
}

async function request(path, options = {}) {
  const response = await fetch(path, { cache: 'no-store', ...options, headers: { 'content-type': 'application/json', ...options.headers } });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || `Request failed (HTTP ${response.status}).`);
  return body;
}

async function refreshStatus() {
  try { renderStatus(await request('/api/status')); } catch (error) { showNotice(error.message); }
}

function startPolling() {
  clearInterval(pollTimer);
  pollTimer = setInterval(refreshStatus, 1500);
}

document.querySelector('#configForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const devices = savedConfig.devices.map((device, index) => ({
    ...device,
    accessToken: document.querySelector(`[data-token-index="${index}"]`).value.trim(),
  }));
  try {
    const config = await request('/api/config', { method: 'PUT', body: JSON.stringify({
      deviceBaseUrl: document.querySelector('#deviceBaseUrl').value.trim(),
      intervalMs: Number(intervalInput.value),
      devices,
    }) });
    renderConfig(config);
    await refreshStatus();
    showNotice('Device setup saved.', 'success');
  } catch (error) { showNotice(error.message); }
});

tokenList.addEventListener('click', (event) => {
  const button = event.target.closest('[data-toggle]');
  if (!button) return;
  const input = document.querySelector(`[data-token-index="${button.dataset.toggle}"]`);
  input.type = input.type === 'password' ? 'text' : 'password';
  button.textContent = input.type === 'password' ? 'Show' : 'Hide';
});

document.querySelector('#startStop').addEventListener('click', async () => {
  try {
    const running = document.querySelector('#runStatus').classList.contains('running');
    const status = await request(running ? '/api/stop' : '/api/start', { method: 'POST', body: JSON.stringify({ intervalMs: Number(intervalInput.value) }) });
    renderStatus(status);
    notice.hidden = true;
    if (status.running) showNotice('Simulation started. Waiting for device publish results.', 'success');
  } catch (error) { showNotice(error.message); }
});

document.querySelector('#publishOnce').addEventListener('click', async (event) => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    const status = await request('/api/publish', { method: 'POST', body: '{}' });
    renderStatus(status);
    const failed = status.devices.filter((device) => device.error).length;
    if (failed) showNotice(`${failed} device${failed === 1 ? '' : 's'} failed to publish. Check the endpoint and tokens.`);
    else showNotice('Sample telemetry sent for all five machines.', 'success');
  } catch (error) { showNotice(error.message); }
  finally { button.disabled = false; }
});

async function initialize() {
  try {
    const [config, status] = await Promise.all([request('/api/config'), request('/api/status')]);
    renderConfig(config);
    renderStatus(status);
    startPolling();
  } catch (error) { showNotice(error.message); }
}
initialize();
