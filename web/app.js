'use strict';

const MODPACKS = [
  { name: 'DeceasedCraft', version: 'Beta-5.10.161', size: '642 MiB', loader: 'Forge 1.20.1', java: '17' },
  { name: 'FTB Evolution 2 RU', version: 'RU release', size: '592 MiB', loader: 'NeoForge 26.x', java: '25' },
  { name: 'HotBloxZombies', version: 'v3.0', size: '494 MiB', loader: 'Forge 1.20.1', java: '17' },
];

const $ = (selector) => document.querySelector(selector);
const toastEl = $('#toast');
let toastTimer = null;

function toast(message) {
  toastEl.textContent = message;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.hidden = true; }, 3200);
}

function showTab(name) {
  document.querySelectorAll('.tab-panel').forEach((panel) => {
    const active = panel.id === `tab-${name}`;
    panel.hidden = !active;
    panel.classList.toggle('is-active', active);
  });
  document.querySelectorAll('.nav-item').forEach((button) => {
    const active = button.dataset.tab === name;
    button.classList.toggle('is-active', active);
    if (active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
}

document.querySelectorAll('[data-tab]').forEach((button) => {
  button.addEventListener('click', () => showTab(button.dataset.tab));
});
document.querySelectorAll('[data-go]').forEach((button) => {
  button.addEventListener('click', () => showTab(button.dataset.go));
});

const grid = $('#modpackGrid');
MODPACKS.forEach((pack) => {
  const card = document.createElement('article');
  card.className = 'card';
  card.innerHTML = `
    <h3>${pack.name}</h3>
    <p>Версия: ${pack.version}</p>
    <p>Загрузчик: ${pack.loader}</p>
    <p>Размер: ${pack.size}</p>
    <div class="row">
      <span class="badge">Java ${pack.java}</span>
      <button class="btn btn-primary" type="button">Установить</button>
    </div>`;
  card.querySelector('button').addEventListener('click', () => startDownload(pack));
  grid.appendChild(card);
});

let progress = 0;
let timer = null;
let paused = false;

const progressFill = $('#progressFill');
const progressBar = $('#progressBar');
const progressText = $('#progressText');
const pauseBtn = $('#pauseBtn');
const downloadName = $('#downloadName');
const downloadError = $('#downloadError');

function renderProgress() {
  progressFill.style.width = `${progress}%`;
  progressBar.setAttribute('aria-valuenow', String(progress));
  progressText.textContent = `Загружено ${progress}% · можно продолжить после паузы`;
}

function startDownload(pack) {
  clearInterval(timer);
  progress = 0;
  paused = false;
  downloadName.textContent = pack.name;
  downloadError.hidden = true;
  pauseBtn.disabled = false;
  pauseBtn.textContent = 'Пауза';
  renderProgress();
  showTab('downloads');

  timer = setInterval(() => {
    if (paused) return;
    progress = Math.min(100, progress + 2);
    renderProgress();
    if (progress >= 100) {
      clearInterval(timer);
      timer = null;
      pauseBtn.disabled = true;
      toast(`Проверка SHA-256 завершена: ${pack.name}`);
    }
  }, 120);
}

pauseBtn.addEventListener('click', () => {
  if (!timer) return;
  paused = !paused;
  pauseBtn.textContent = paused ? 'Продолжить' : 'Пауза';
  progressText.textContent = paused ? 'Загрузка на паузе' : `Загружено ${progress}%`;
});

$('#verifyBtn').addEventListener('click', () => {
  const button = $('#verifyBtn');
  button.disabled = true;
  button.textContent = 'Проверка…';
  setTimeout(() => {
    button.disabled = false;
    button.textContent = 'Проверить файлы';
    toast('Все локальные файлы соответствуют manifest.json');
  }, 700);
});

$('#copyDiagBtn').addEventListener('click', async () => {
  const report = [
    'HBZ Launcher diagnostic (prototype)',
    'version: 1.1.5',
    'manifest: release-assets/manifest.json',
    'files: 12 expected',
    'secrets: not collected',
  ].join('\n');
  const output = $('#diagOutput');
  output.textContent = report;
  try {
    await navigator.clipboard.writeText(report);
    toast('Отчёт скопирован в буфер обмена');
  } catch (error) {
    toast('Не удалось скопировать автоматически — выделите текст вручную');
  }
});
