const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));

function stageNames() {
  const build = state ? state.build : null;
  return {
    java: `Java ${build ? build.javaMajor : 17}`,
    minecraft: `Minecraft ${build ? build.mc : '1.20.1'}`,
    forge: build ? build.loaderLabel : 'Forge',
    modpack: build ? build.modpackName : 'Сборка',
    launch: 'Запуск игры',
    server: 'Сервер для друга'
  };
}
const stepOrder = ['java', 'minecraft', 'forge', 'modpack'];

let state = null;
let currentTab = 'play';
let updateMessage = '';
let updateAvailable = false;
let updateVersion = '';
let updateApplying = false;

function setStatus(text) {
  $('#globalStatus').textContent = text;
}

function refreshUpdateBanner() {
  const banner = $('#updateBanner');
  if (!banner) return;
  banner.hidden = !(updateAvailable || updateApplying);
  $('#updateTitle').textContent = updateApplying ? 'Установка обновления…' : `Обновление ${updateVersion || ''} доступно`;
  $('#updateText').textContent = updateApplying
    ? 'Лаунчер перезапустится сам после установки'
    : 'Нажми «Скачать и установить» — лаунчер перезапустится сам';
  $('#updateBtn').disabled = updateApplying || !updateAvailable;
}

function updateRamUI() {
  const input = $('#ramInput');
  const value = Math.max(2, Math.min(16, Number(input.value) || 4));
  $('#ramValue').textContent = `${value} ГБ`;
  input.style.setProperty('--fill', `${((value - 2) / 14) * 100}%`);
}

function updateServerRamUI() {
  const input = $('#srvRamInput');
  const value = Math.max(2, Math.min(16, Number(input.value) || 4));
  $('#srvRamValue').textContent = `${value} ГБ`;
  input.style.setProperty('--fill', `${((value - 2) / 14) * 100}%`);
}

function parseProps(text) {
  const map = {};
  for (const line of String(text || '').split(/\r?\n/)) {
    const match = line.match(/^\s*([^#\s][^=]*)\s*=\s*(.*)$/);
    if (match) map[match[1].trim().toLowerCase()] = match[2].trim();
  }
  return map;
}

function patchProps(text, values) {
  const keys = Object.keys(values);
  const lines = String(text || '').split(/\r?\n/).filter((line) => line.trim());
  const rest = lines.filter((line) => {
    const match = line.match(/^\s*([^#=]+)\s*=/);
    return !match || !keys.includes(match[1].trim().toLowerCase());
  });
  return [...rest, ...keys.map((key) => `${key}=${values[key]}`)].join('\n') + '\n';
}

function fillTuneFields(text) {
  const map = parseProps(text);
  $('#srvPlayersInput').value = map['max-players'] || '3';
  $('#srvDifficultyInput').value = map.difficulty || 'hard';
  $('#srvGamemodeInput').value = map.gamemode || 'survival';
  $('#srvViewInput').value = map['view-distance'] || '8';
  $('#srvMotdInput').value = map.motd || (state && state.build ? state.build.serverMotd : 'HBZ 3.0 - зомби-апокалипсис');
  $('#srvOnlineInput').checked = String(map['online-mode'] || 'false') === 'true';
}

function serverTuneValues() {
  const view = Math.max(4, Math.min(32, Number($('#srvViewInput').value) || 8));
  return {
    'server-port': Math.max(1, Math.min(65535, Number($('#portInput').value) || 25565)),
    'max-players': Math.max(1, Math.min(20, Number($('#srvPlayersInput').value) || 3)),
    difficulty: $('#srvDifficultyInput').value,
    gamemode: $('#srvGamemodeInput').value,
    'view-distance': view,
    'simulation-distance': Math.min(view, 6),
    motd: $('#srvMotdInput').value || 'HBZ сервер',
    'online-mode': $('#srvOnlineInput').checked ? 'true' : 'false'
  };
}

function setConsoleExpanded(expanded) {
  $('#consolePanel').classList.toggle('expanded', expanded);
  $('#consoleExpandBtn').textContent = expanded ? 'Свернуть' : 'Развернуть';
  $('#consoleBox').scrollTop = $('#consoleBox').scrollHeight;
}

function appendConsole(value) {
  const lines = Array.isArray(value) ? value : [value];
  if (!lines.length) return;
  const box = $('#consoleBox');
  if (box.textContent.trim() === 'Консоль пуста.') box.textContent = '';
  box.textContent += lines.join('\n') + '\n';
  box.scrollTop = box.scrollHeight;
}

async function refreshServerProps() {
  try {
    const text = await window.hbz.getServerProps();
    $('#serverPropsInput').value = text;
    fillTuneFields(text);
  } catch {
    $('#configHint').textContent = 'Не удалось прочитать server.properties — нажми «Открыть файл».';
  }
}

async function refreshConsole() {
  const text = await window.hbz.getServerConsole();
  $('#consoleBox').textContent = text || 'Консоль пуста.';
  $('#consoleBox').scrollTop = $('#consoleBox').scrollHeight;
}

function logLine(value) {
  const lines = Array.isArray(value) ? value : [value];
  if (!lines.length) return;
  const box = $('#logBox');
  if (box.textContent.trim() === 'Журнал пуст.') box.textContent = '';
  box.textContent += lines.join('\n') + '\n';
  const cap = box.textContent.split('\n');
  if (cap.length > 600) box.textContent = cap.slice(-600).join('\n');
  box.scrollTop = box.scrollHeight;
}

function setProgress(payload) {
  const { stage, pct, detail } = payload;
  const names = stageNames();
  $('#meterFill').style.width = `${pct}%`;
  $('.meter').setAttribute('aria-valuenow', String(pct));
  $('#stagePercent').textContent = `${pct}%`;
  $('#stageLabel').textContent = detail || names[stage] || stage;
  setStatus(detail ? `${names[stage] || stage}: ${detail}` : names[stage] || stage);
  const index = stepOrder.indexOf(stage);
  if (index >= 0) {
    $$('.step').forEach((el, i) => {
      if (i < index || (i === index && pct >= 100)) el.classList.add('done');
    });
  }
  if (pct >= 100) $('#playHint').textContent = 'Всё готово — можно играть';
}

function applyBuildCopy(build) {
  document.documentElement.dataset.theme = build.theme;
  document.title = `HBZ Launcher — ${build.name}`;
  const select = $('#buildSelect');
  const options = state.builds.map((item) => {
    const ready = state.installedByBuild && state.installedByBuild[item.id]
      && state.installedByBuild[item.id].modpack;
    const server = state.servers && state.servers[item.id];
    const suffix = server && server.running ? ' · сервер включён' : ready ? ' · скачана' : '';
    return `<option value="${item.id}">${item.name}${suffix}</option>`;
  }).join('');
  if (select.innerHTML !== options) select.innerHTML = options;
  if (select.value !== build.id) select.value = build.id;
  $('#brandShort').textContent = build.brand;
  $('#brandSub').textContent = build.brandSub;
  $('#zoneTagText').textContent = build.zone;
  $('#railFootBuild').textContent = build.id === 'hotblox' ? 'hotbloxzombies' : 'ftb evolution 2';
  $('#crumbs').innerHTML = build.crumb.split(' / ').join(' <span>/</span> ');
  $('#heroKicker').textContent = build.kicker;
  $('#heroTitle').innerHTML = build.title;
  $('#heroLede').textContent = build.lede;
  $('#chipMc').textContent = `Minecraft ${build.mc}`;
  $('#chipLoader').textContent = `${build.loaderLabel} ${build.loaderVersion}`;
  $('#chipBuild').textContent = build.id === 'hotblox' ? 'сборка 3.0' : 'перевод BMProjects';
  $('#stepJava').textContent = `Java ${build.javaMajor}`;
  $('#stepMc').textContent = `клиент ${build.mc}`;
  $('#stepLoader').textContent = build.loaderLabel;
  $('#stepMods').textContent = build.modpackName;
  $('#stepModsNote').textContent = build.modpackNote;
  $('#coopKicker').textContent = build.id === 'hotblox' ? 'дело 02 · связь' : 'экспедиция 02 · экипаж';
  $('#coopTitle').innerHTML = build.id === 'hotblox' ? 'Один мир.<br />Два выживших.' : 'Один проект.<br />Два исследователя.';
  $('#labelJava').textContent = `Java ${build.javaMajor}`;
  $('#labelGame').textContent = `Minecraft ${build.mc}`;
  $('#labelLoader').textContent = build.loaderLabel;
  $('#labelMods').textContent = build.modpackName;
}

function applyState(next) {
  state = next;
  const cfg = state.config;
  applyBuildCopy(state.build);
  if (document.activeElement !== $('#nickInput')) $('#nickInput').value = cfg.nickname;
  if (document.activeElement !== $('#ipInput')) $('#ipInput').value = cfg.serverIp;
  if (document.activeElement !== $('#portInput')) $('#portInput').value = String(cfg.serverPort);
  if (document.activeElement !== $('#ramInput')) $('#ramInput').value = String(cfg.ram);
  if (document.activeElement !== $('#srvRamInput')) $('#srvRamInput').value = String(cfg.serverRam || 4);
  if (document.activeElement !== $('#srvCpuInput')) $('#srvCpuInput').value = String(cfg.serverCpu || 0);
  $('#srvPriorityInput').value = cfg.serverPriority || 'normal';
  updateRamUI();
  updateServerRamUI();

  const flags = [
    ['#dotJava', '#txtJava', state.installed.java],
    ['#dotGame', '#txtGame', state.installed.vanilla],
    ['#dotForge', '#txtForge', state.installed.forge],
    ['#dotMods', '#txtMods', state.installed.modpack]
  ];
  flags.forEach(([dot, text, ready]) => {
    $(dot).classList.toggle('ok', !!ready);
    $(text).textContent = ready ? 'готово' : 'нет';
  });
  $$('.step').forEach((el, i) => el.classList.toggle('done', !!state.installed[stepOrder[i]]));

  const server = state.servers ? state.servers[state.activeBuild] : { running: state.serverRunning, ready: false, port: cfg.serverPort };
  $('#serverBadge').textContent = server.running ? (server.ready ? 'работает' : 'запускается') : 'выключен';
  $('#consoleBadge').textContent = server.running ? 'онлайн' : 'не запущен';
  $('#serverBtn').textContent = server.running ? 'Остановить сервер' : 'Запустить сервер';
  $('#playBtn').textContent = server.running ? 'Играть (сервер уже включён)' : 'Играть';
  $('#pathLabel').textContent = state.paths.game;
  $('#hostAddress').textContent = server.running ? `${server.ip}:${server.port}` : '—';
  $('#launcherVersion').textContent = state.launcherVersion || '1.0.7';
  const update = state.update || {};
  updateAvailable = !!update.available;
  updateVersion = update.version || updateVersion;
  updateApplying = !!update.applying;
  refreshUpdateBanner();
  if (state.clientRunning) setStatus('Minecraft запущен');
  else if (server.running) setStatus(`Сервер: ${server.ip}:${server.port}`);
  else if (state.installed.modpack) setStatus('Всё установлено');
  else setStatus('Первый запуск установит всё сам');
  if (updateMessage) setStatus(updateMessage);
}

async function saveConfig() {
  const result = await window.hbz.saveConfig({
    nickname: $('#nickInput').value,
    ram: Number($('#ramInput').value),
    serverRam: Number($('#srvRamInput').value),
    serverCpu: Number($('#srvCpuInput').value),
    serverPriority: $('#srvPriorityInput').value,
    serverIp: $('#ipInput').value,
    serverPort: Number($('#portInput').value)
  });
  applyState(result);
}

async function applyServerTune() {
  const cfg = state.config;
  const tuned = await window.hbz.saveConfig({
    nickname: cfg.nickname,
    ram: Number($('#ramInput').value),
    serverRam: Number($('#srvRamInput').value),
    serverCpu: Number($('#srvCpuInput').value),
    serverPriority: $('#srvPriorityInput').value,
    serverIp: $('#ipInput').value,
    serverPort: Number($('#portInput').value)
  });
  applyState(tuned);
  const patch = patchProps($('#serverPropsInput').value, serverTuneValues());
  const next = await window.hbz.saveServerProps(patch);
  applyState(next);
  await refreshServerProps();
  $('#configHint').textContent = 'Применено. Перезапусти сервер, чтобы изменить память, CPU и мир.';
}

function switchTab(tab) {
  currentTab = tab;
  $$('.nav-item').forEach((btn) => {
    const active = btn.dataset.tab === tab;
    btn.classList.toggle('active', active);
    if (active) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });
  $$('.view').forEach((view) => view.classList.toggle('active', view.id === `view-${tab}`));
  if (tab !== 'coop') setConsoleExpanded(false);
  if (tab === 'journal') refreshLogs();
}

async function verifyFiles() {
  const button = $('#verifyBtn');
  button.disabled = true;
  $('#verifyPanel').hidden = false;
  $('#verifyBox').textContent = 'Проверяю файлы по SHA-256…';
  setStatus('Проверка файлов…');
  try {
    const result = await window.hbz.verifyFiles();
    if (!result || result.error) throw new Error(result && result.error ? result.error : 'Проверка не выполнена');
    const labels = { ok: 'OK', mismatch: 'ПОВРЕЖДЁН', missing: 'ОТСУТСТВУЕТ', skipped: 'ПРОПУЩЕН' };
    const lines = (result.results || []).map((row) => {
      const suffix = row.reason ? ` — ${row.reason}` : '';
      return `${labels[row.status] || row.status}  ${row.name}${suffix}`;
    });
    $('#verifyBox').textContent = lines.join('\n') || 'Локальных файлов из манифеста не найдено.';
    const summary = `${result.checked || 0} файлов · ${result.failed || 0} повреждено · ${result.missing || 0} отсутствует`;
    $('#verifySummary').textContent = result.ok ? `Готово: ${summary}` : `Внимание: ${summary}`;
    setStatus(result.ok ? 'Проверка файлов: всё в порядке' : 'Проверка файлов: есть проблемы');
  } catch (error) {
    $('#verifyBox').textContent = `Ошибка: ${error.message}`;
    $('#verifySummary').textContent = 'Не удалось проверить';
    setStatus(`Ошибка проверки: ${error.message}`);
  } finally {
    button.disabled = false;
  }
}

async function saveDiagnostics() {
  const button = $('#diagBtn');
  button.disabled = true;
  setStatus('Формирую диагностику…');
  try {
    const result = await window.hbz.exportDiagnostics();
    if (!result || !result.ok) throw new Error(result && result.error ? result.error : 'Не удалось создать отчёт');
    logLine(`[лаунчер] Диагностика сохранена: ${result.file}`);
    setStatus('Диагностика сохранена в папке логов');
    $$('.nav-item').forEach((btn) => btn.classList.toggle('active', btn.dataset.tab === 'journal'));
  } catch (error) {
    logLine(`[лаунчер] Ошибка диагностики: ${error.message}`);
    setStatus(`Ошибка диагностики: ${error.message}`);
  } finally {
    button.disabled = false;
  }
}

async function refreshLogs() {
  const text = await window.hbz.getLogs();
  $('#logBox').textContent = text || 'Журнал пуст.';
  $('#logBox').scrollTop = $('#logBox').scrollHeight;
}

async function run(action, fallback) {
  $('#playBtn').disabled = true;
  $('#repairBtn').disabled = true;
  $('#serverBtn').disabled = true;
  $('#joinBtn').disabled = true;
  $('#buildSelect').disabled = true;
  try {
    const result = await action();
    if (result && result.error) {
      setStatus(`Ошибка: ${result.error}`);
      logLine(`[лаунчер] ${result.error}`);
    } else if (result && result.ip) {
      $('#hostAddress').textContent = `${result.ip}:${result.port}`;
      setStatus(`Сервер: ${result.ip}:${result.port}`);
    }
    return result;
  } catch (error) {
    setStatus(`Ошибка: ${error.message}`);
    logLine(`[лаунчер] ${error.message}`);
    return null;
  } finally {
    $('#playBtn').disabled = false;
    $('#repairBtn').disabled = false;
    $('#serverBtn').disabled = false;
    $('#joinBtn').disabled = false;
    $('#buildSelect').disabled = false;
    applyState(await window.hbz.getState());
  }
}

function bind() {
  $('#buildSelect').addEventListener('change', async (event) => {
    const id = event.target.value;
    setStatus('Меняю сборку…');
    const result = await window.hbz.setActiveBuild(id);
    if (!result.ok) {
      setStatus(`Ошибка: ${result.error}`);
      applyState(await window.hbz.getState());
      return;
    }
    applyState(result.state);
    await refreshServerProps();
    await refreshConsole();
    setStatus(`Выбрана сборка: ${result.state.build.name}`);
  });
  $$('.nav-item').forEach((btn) => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));
  $('#minBtn').addEventListener('click', () => window.hbz.minimize());
  $('#maxBtn').addEventListener('click', () => window.hbz.toggleMaximize());
  $('.topbar').addEventListener('dblclick', () => window.hbz.toggleMaximize());
  $('#closeBtn').addEventListener('click', () => window.hbz.close());
  $('#updateBtn').addEventListener('click', () => run(() => window.hbz.applyUpdate()));
  $('#refreshLogs').addEventListener('click', refreshLogs);
  $('#verifyBtn').addEventListener('click', verifyFiles);
  $('#diagBtn').addEventListener('click', saveDiagnostics);

  $('#playBtn').addEventListener('click', () => run(() => window.hbz.launch()));
  $('#repairBtn').addEventListener('click', () => run(() => window.hbz.repair()));
  $('#serverBtn').addEventListener('click', () => {
    if (state.serverRunning) return run(() => window.hbz.stopServer());
    return run(() => window.hbz.startServer());
  });
  $('#joinBtn').addEventListener('click', async () => {
    await saveConfig();
    switchTab('play');
    return run(() => window.hbz.launch());
  });

  $$('[data-folder]').forEach((btn) => {
    btn.addEventListener('click', () => window.hbz.openFolder(btn.dataset.folder));
  });

  let saveTimer = null;
  const scheduleSave = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => saveConfig().catch(() => {}), 350);
  };
  [
    '#nickInput', '#ramInput', '#srvRamInput', '#srvCpuInput', '#srvPriorityInput', '#ipInput', '#portInput'
  ].forEach((selector) => {
    $(selector).addEventListener('change', scheduleSave);
    $(selector).addEventListener('input', scheduleSave);
  });
  $('#ramInput').addEventListener('input', updateRamUI);
  $('#srvRamInput').addEventListener('input', updateServerRamUI);

  $('#savePropsBtn').addEventListener('click', async () => {
    try {
      const next = await window.hbz.saveServerProps($('#serverPropsInput').value);
      applyState(next);
      $('#configHint').textContent = 'Сохранено. Перезапусти сервер, чтобы применить.';
      await refreshServerProps();
    } catch {
      $('#configHint').textContent = 'Не удалось сохранить конфиг.';
    }
  });
  $('#applyTuneBtn').addEventListener('click', async () => {
    try {
      await applyServerTune();
    } catch {
      $('#configHint').textContent = 'Не удалось применить настройки сервера.';
    }
  });
  $('#openPropsBtn').addEventListener('click', () => window.hbz.openServerProps());
  $('#toolsJumpBtn').addEventListener('click', () => {
    $('.server-tools').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  $('#consoleExpandBtn').addEventListener('click', () => {
    setConsoleExpanded(!$('#consolePanel').classList.contains('expanded'));
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && $('#consolePanel').classList.contains('expanded')) setConsoleExpanded(false);
  });
  $('#consoleForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const input = $('#consoleInput');
    const command = input.value.trim();
    if (!command) return;
    const result = await window.hbz.serverCommand(command, state.activeBuild);
    if (!result.ok) {
      logLine(`Команда не отправлена: ${result.error}`);
      return;
    }
    appendConsole(`> ${command}`);
    input.value = '';
  });

  window.hbz.on('progress', setProgress);
  window.hbz.on('log', logLine);
  window.hbz.on('log-batch', logLine);
  window.hbz.on('server-console', ({ buildId, line, lines }) => {
    if (!state || !buildId || buildId === state.activeBuild) appendConsole(lines || line);
  });
  window.hbz.on('server-console-clear', ({ buildId } = {}) => {
    if (!buildId || (state && buildId === state.activeBuild)) $('#consoleBox').textContent = 'Консоль пуста.';
  });
  window.hbz.on('running', ({ value, mode, buildId }) => {
    if (buildId && state && buildId !== state.activeBuild) return;
    $('#playBtn').disabled = value;
    $('#serverBtn').disabled = value;
    $('#joinBtn').disabled = value;
    $('#buildSelect').disabled = value;
    if (value) setStatus(mode === 'server' ? 'Готовлю сервер…' : mode === 'launch' ? 'Готовлю запуск…' : 'Устанавливаю…');
  });
  window.hbz.on('server-ready', ({ buildId, ip, port }) => {
    if (buildId && state && buildId !== state.activeBuild) return;
    $('#hostAddress').textContent = `${ip}:${port}`;
    $('#consoleBadge').textContent = 'онлайн';
    setStatus(`Сервер готов: ${ip}:${port}`);
  });
  window.hbz.on('server-exit', ({ buildId } = {}) => {
    if (buildId && state && buildId !== state.activeBuild) return;
    $('#hostAddress').textContent = '—';
    $('#consoleBadge').textContent = 'не запущен';
    setStatus('Сервер остановлен');
  });
  window.hbz.on('client-exit', ({ buildId } = {}) => {
    if (!buildId || (state && buildId === state.activeBuild)) setStatus('Minecraft закрыт');
  });
  window.hbz.on('build-changed', async (next) => {
    applyState(next);
    await refreshServerProps();
    await refreshConsole();
  });
  window.hbz.on('update-status', (payload) => {
    updateMessage = payload && (payload.message || (payload.error ? `Не удалось проверить обновления: ${payload.error}` : '')) || '';
    if (payload) {
      if (typeof payload.available === 'boolean') updateAvailable = payload.available;
      if (payload.version) updateVersion = payload.version;
      updateApplying = !!payload.applying;
    }
    refreshUpdateBanner();
    if (updateMessage) setStatus(updateMessage);
  });
}

async function init() {
  if (!window.hbz) {
    setStatus('Ошибка: приложение запущено не через лаунчер');
    return;
  }
  bind();
  applyState(await window.hbz.getState());
  await refreshServerProps();
  await refreshConsole();
  await refreshLogs();
  const server = state.servers && state.servers[state.activeBuild];
  if (server && server.running) $('#hostAddress').textContent = `${server.ip}:${server.port}`;
}

init();
