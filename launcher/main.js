const { app, BrowserWindow, ipcMain, shell, Tray, Menu, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const fsp = require('fs/promises');
const os = require('os');
const crypto = require('crypto');
const zlib = require('zlib');
const { spawn } = require('child_process');
const { Readable, once } = require('stream');
const { pathToFileURL, fileURLToPath } = require('url');

app.setAppUserModelId('ru.hbz.launcher');

const MANIFEST_URL = 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json';
const MIRROR_BASE = (process.env.HBZ_MIRROR_BASE || 'https://github.com/maincraftlaun/launmini/releases/download/hbz-1.1.5').replace(/\/$/, '');
const BUNDLED_MIRROR_DIRS = [
  process.env.HBZ_BUNDLED_MIRROR_DIR,
  process.env.PORTABLE_EXECUTABLE_DIR && path.join(process.env.PORTABLE_EXECUTABLE_DIR, 'hbz'),
  process.resourcesPath && path.join(process.resourcesPath, 'hbz'),
  path.join(__dirname, 'hbz'),
  path.join(__dirname, '..', 'hbz')
].filter(Boolean);
function bundledMirrorFile(relative) {
  for (const root of BUNDLED_MIRROR_DIRS) {
    const candidate = path.resolve(root, relative);
    try {
      if (fs.statSync(candidate).isFile()) return candidate;
    } catch {}
  }
  return null;
}
function filePathFromUrl(url) {
  if (!String(url).startsWith('file:')) return null;
  try { return fileURLToPath(url); } catch { return null; }
}
function releaseAssetName(relative) {
  return String(relative).replace(/\\/g, '/').replace(/^\/+/, '').replace(/\//g, '__');
}
const mirror = (relative) => {
  const bundled = bundledMirrorFile(relative);
  return bundled ? pathToFileURL(bundled).href : `${MIRROR_BASE}/${encodeURIComponent(releaseAssetName(relative))}`;
};
const minecraftMirror = (relative) => mirror(`minecraft/${relative}`);
const LAUNCHER_MANIFEST_URL = mirror('manifest.json');
const LAUNCHER_UPDATE_FILE = 'launcher/HBZ_Launcher.exe';
const LAUNCHER_UPDATE_ASAR = 'launcher/app.asar';

const HOTBLOX_CLIENT_ONLY_MODS = [
  /xaero/i, /oculus/i, /embeddium/i, /appleskin/i, /camer[aA]overhaul/i,
  /betterclouds/i, /entityculling/i, /immediatelyfast/i, /noisium/i,
  /freelook/i, /justzoom/i, /sodiumdynamiclights/i, /sodiumoptionsapi/i,
  /enhancedvisuals/i, /stylisheffects/i, /polytone/i, /cutthrough/i,
  /cull-less-leaves/i, /fallingleaves/i, /sound-physics/i, /qualitysounds/i,
  /biomemusic/i, /ambientsounds/i, /eeriemusic/i, /responsive/i,
  /holdmyitems/i, /immerse.?ui/i, /morebeeinfo/i, /searchables/i,
  /controlling/i, /mousetweaks/i, /lighty/i, /item.obliberator/i,
  /entity.model.features/i, /entity.texture.features/i, /jei/i,
  /particle.core/i, /cosycritters/i, /tacz.turrets/i,
  /moredelight/i, /nolandoapocalypse/i, /nolandoloot/i
];

const FTB_CLIENT_ONLY_MODS = [
  /^sodium/i, /^iris/i, /^oculus/i, /^embeddium/i, /^rgp-client/i,
  /simple.?discord/i, /^fancymenu/i, /directorscamera/i, /justzoom/i,
  /cleanview/i, /^torohealth/i
];

const DECEASED_CLIENT_ONLY_MODS = [
  /oculus/i, /embeddium/i, /^sodium/i, /xaero/i, /stylisheffects/i,
  /sound-physics/i, /drippyloadingscreen/i, /colorwheel/i, /presencefootsteps/i,
  /inventoryhud/i, /camer[aA]overhaul/i, /appleskin/i, /betterclouds/i,
  /entityculling/i, /immediatelyfast/i, /noisium/i, /freelook/i,
  /justzoom/i, /lighty/i, /item.?obliberator/i, /craftpresence/i,
  /searchables/i, /mousetweaks/i, /controlling/i, /controllable/i,
  /itemphysiclite/i, /entity_model_features/i, /^emf/i,
  /shouldersurfing/i, /tp.?shooting/i, /^radium/i
];

const BUILDS = {
  hotblox: {
    id: 'hotblox',
    name: 'HotBloxZombies 3.0',
    short: 'HotBlox',
    theme: 'hotblox',
    brand: 'HBZ',
    brandSub: 'лаунчер / 3.0',
    zone: 'зона 17 · карантин',
    crumb: 'hotbloxzombies / 1.20.1 / forge',
    kicker: 'дело 01 · выживание',
    title: 'Патроны кончаются.<br />Ночь — нет.',
    lede: 'Сборка, Фордж и Майнкрафт установятся сами. Нажми «Играть» — и ты в зоне.',
    chips: ['Minecraft 1.20.1', 'Forge 47.4.28', 'сборка 3.0'],
    mc: '1.20.1',
    loaderType: 'forge',
    loaderLabel: 'Forge',
    loaderVersion: '47.4.28',
    loaderId: '1.20.1-forge-47.4.28',
    loaderInstallerUrl: mirror('loader/forge-1.20.1-47.4.28-installer.jar'),
    loaderInstallerFallbackUrl: 'https://maven.minecraftforge.net/net/minecraftforge/forge/1.20.1-47.4.28/forge-1.20.1-47.4.28-installer.jar',
    loaderInstallerFile: 'forge-1.20.1-47.4.28-installer.jar',
    javaMajor: 17,
    javaUrl: mirror('java/temurin17-jre.zip'),
    javaFallbackUrl: 'https://api.adoptium.net/v3/binary/latest/17/ga/windows/x64/jre/hotspot/normal/eclipse',
    serverArgsRel: 'libraries/net/minecraftforge/forge/1.20.1-47.4.28/win_args.txt',
    loaderLibraryRel: 'libraries/net/minecraftforge/forge/1.20.1-47.4.28/forge-1.20.1-47.4.28-universal.jar',
    serverMotd: 'HBZ 3.0 - зомби-апокалипсис',
    clientOnlyMods: HOTBLOX_CLIENT_ONLY_MODS,
    serverSyncDirs: ['mods', 'config', 'defaultconfigs'],
    modpack: {
      type: 'yandex',
      key: 'https://disk.yandex.ru/d/A51D5OWO4aLUDA',
      url: '',
      mirrorUrl: mirror('modpacks/HotBloxZombies_v3.0.rar'),
      fileName: 'HotBloxZombies_v3.0.rar',
      name: 'HotBloxZombies 3.0',
      note: '518 МБ с копилки',
      sha256: '75eeb9a07f764d000376393d5bf1fc93c33dde01686eea97faa6f9ec5d68fe17',
      size: 518280760
    }
  },
  'ftb-evo': {
    id: 'ftb-evo',
    name: 'FTB Evolution 2',
    short: 'FTB Evo 2',
    theme: 'ftb-evo',
    brand: 'FTB',
    brandSub: 'лаунчер / evolution 2',
    zone: 'пирамида · орбита · бездна',
    crumb: 'ftb evolution 2 / 26.1.2 / neoforge',
    kicker: 'экспедиция 01 · эволюция',
    title: 'От океана.<br />До звёзд.',
    lede: 'Технологии, магия и тысячи квестов. Архив с русским переводом и всеми модами установится сам.',
    chips: ['Minecraft 26.1.2', 'NeoForge 26.1.2.121', 'перевод BMProjects'],
    mc: '26.1.2',
    loaderType: 'neoforge',
    loaderLabel: 'NeoForge',
    loaderVersion: '26.1.2.121',
    loaderId: 'neoforge-26.1.2.121',
    loaderInstallerUrl: mirror('loader/neoforge-26.1.2.121-installer.jar'),
    loaderInstallerFallbackUrl: 'https://maven.neoforged.net/releases/net/neoforged/neoforge/26.1.2.121/neoforge-26.1.2.121-installer.jar',
    loaderInstallerFile: 'neoforge-26.1.2.121-installer.jar',
    loaderInstallerSha256: '10565aecd75d457960059969f3620aadce3126d278df14eeaf7e54f818161727',
    loaderInstallerSize: 11323295,
    javaMajor: 25,
    javaUrl: mirror('java/temurin25-jre.zip'),
    javaFallbackUrl: 'https://api.adoptium.net/v3/binary/latest/25/ga/windows/x64/jre/hotspot/normal/eclipse',
    serverArgsRel: 'libraries/net/neoforged/neoforge/26.1.2.121/win_args.txt',
    loaderLibraryRel: 'libraries/net/neoforged/neoforge/26.1.2.121/neoforge-26.1.2.121-universal.jar',
    serverMotd: 'FTB Evolution 2 —evolution',
    clientOnlyMods: FTB_CLIENT_ONLY_MODS,
    serverSyncDirs: ['mods', 'config', 'defaultconfigs', 'configureddefaults', 'kubejs', 'datapacks', 'resourcepacks'],
    modpack: {
      type: 'direct',
      key: '',
      url: 'https://drive.usercontent.google.com/download?id=1LHHbXzqYNcEFGhonjht-i5j8syu694S9&export=download&confirm=t',
      mirrorUrl: mirror('modpacks/FTB-Evolution-2-RU.zip'),
      fileName: 'FTB-Evolution-2-RU.zip',
      name: 'FTB Evolution 2 RU',
      note: '620 МБ с переводом',
      sha256: '58fe0fbaf64801a74dfb9c8f31c0852845713570d502f69e1a298b1338bc7527',
      size: 620869656
    }
  },
  deceasedcraft: {
    id: 'deceasedcraft',
    name: 'DeceasedCraft',
    short: 'DeceasedCraft',
    theme: 'deceasedcraft',
    brand: 'DC',
    brandSub: 'лаунчер / deceasedcraft',
    zone: 'город · карантин · зомби',
    crumb: 'deceasedcraft / 1.20.1 / forge',
    kicker: 'дело 03 · апокалипсис',
    title: 'Город мёртв.<br />Ты — нет.',
    lede: 'Urban Zombie Apocalypse. Клиент и сервер из одного архива: Фордж, моды и настройки установятся сами.',
    chips: ['Minecraft 1.20.1', 'Forge 47.4.0', 'Beta 5.10.161'],
    mc: '1.20.1',
    loaderType: 'forge',
    loaderLabel: 'Forge',
    loaderVersion: '47.4.0',
    loaderId: '1.20.1-forge-47.4.0',
    loaderInstallerUrl: mirror('loader/forge-1.20.1-47.4.0-installer.jar'),
    loaderInstallerFallbackUrl: 'https://maven.minecraftforge.net/net/minecraftforge/forge/1.20.1-47.4.0/forge-1.20.1-47.4.0-installer.jar',
    loaderInstallerFile: 'forge-1.20.1-47.4.0-installer.jar',
    loaderInstallerSha256: 'f3f57465e2cbdc328193f77ba7f0c94cb64405f31ed556753d9275e8bdc06e2c',
    loaderInstallerSize: 6056587,
    javaMajor: 17,
    javaUrl: mirror('java/temurin17-jre.zip'),
    javaFallbackUrl: 'https://api.adoptium.net/v3/binary/latest/17/ga/windows/x64/jre/hotspot/normal/eclipse',
    serverArgsRel: 'libraries/net/minecraftforge/forge/1.20.1-47.4.0/win_args.txt',
    loaderLibraryRel: 'libraries/net/minecraftforge/forge/1.20.1-47.4.0/forge-1.20.1-47.4.0-universal.jar',
    serverMotd: 'DeceasedCraft - Urban Zombie Apocalypse',
    worldType: 'minecraft\\:normal',
    clientOnlyMods: DECEASED_CLIENT_ONLY_MODS,
    serverSyncDirs: ['mods', 'config', 'defaultconfigs', 'kubejs', 'datapacks', 'resourcepacks', 'customnpcs'],
    modpack: {
      type: 'direct',
      key: '',
      url: 'https://drive.usercontent.google.com/download?id=1eDEfE8Fm3TjCfukeGwTlr7YdHN0VJ8iN&export=download&confirm=t',
      mirrorUrl: mirror('modpacks/DeceasedCraft_Beta-5.10.161.zip'),
      fileName: 'DeceasedCraft_Beta-5.10.161.zip',
      name: 'DeceasedCraft Beta 5.10.161',
      note: '642 МБ · клиент + сервер',
      sha256: '4132bf0cec487ce9cd02530a563dadce249526b269a9a1e09f5b346de61873f1',
      size: 673284008
    }
  }
};

let BASE_DIR, DATA_DIR, BUILDS_DIR, GAME_DIR, CACHE_DIR, RUNTIME_DIR, SERVER_DIR, LOGS_DIR;
let CONFIG_FILE, LOG_FILE, MODPACK_FILE, LOADER_INSTALLER_FILE, MODPACK_MARKER;
let ACTIVE_BUILD = 'hotblox';
const serverProcs = new Map();
const clientProcs = new Map();
const serverConsoles = new Map();
const serverReady = new Map();
let mainWindow = null;
let tray = null;
let quitting = false;
let busy = false;
let launcherUpdate = { checking: false, available: false, applying: false, version: null, message: '', error: null };
let pendingUpdateManifest = null;
let UPDATE_MARKER_FILE = '';

function activeBuild() {
  return BUILDS[ACTIVE_BUILD] || BUILDS.hotblox;
}

function isRunning(proc) {
  return !!proc && proc.exitCode === null;
}

function activeServerProc() {
  return serverProcs.get(ACTIVE_BUILD) || null;
}

function activeClientProc() {
  return clientProcs.get(ACTIVE_BUILD) || null;
}

function consoleLines(id) {
  if (!serverConsoles.has(id)) serverConsoles.set(id, []);
  return serverConsoles.get(id);
}

function buildMeta(build) {
  return {
    id: build.id,
    name: build.name,
    short: build.short,
    theme: build.theme,
    brand: build.brand,
    brandSub: build.brandSub,
    zone: build.zone,
    crumb: build.crumb,
    kicker: build.kicker,
    title: build.title,
    lede: build.lede,
    chips: build.chips,
    mc: build.mc,
    loaderLabel: build.loaderLabel,
    loaderVersion: build.loaderVersion,
    javaMajor: build.javaMajor,
    modpackName: build.modpack.name,
    modpackNote: build.modpack.note,
    serverMotd: build.serverMotd
  };
}

function setBuildPaths(id) {
  ACTIVE_BUILD = BUILDS[id] ? id : 'hotblox';
  const build = activeBuild();
  const buildDir = path.join(BUILDS_DIR, ACTIVE_BUILD);
  GAME_DIR = path.join(buildDir, 'game');
  SERVER_DIR = path.join(buildDir, 'server');
  CACHE_DIR = path.join(buildDir, 'cache');
  RUNTIME_DIR = path.join(buildDir, 'runtime');
  MODPACK_FILE = path.join(CACHE_DIR, build.modpack.fileName);
  LOADER_INSTALLER_FILE = path.join(CACHE_DIR, build.loaderInstallerFile);
  MODPACK_MARKER = path.join(buildDir, '.modpack-installed');
  for (const dir of [BUILDS_DIR, buildDir, GAME_DIR, SERVER_DIR, CACHE_DIR, RUNTIME_DIR]) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function activateBuild(id) {
  if (!BUILDS[id]) return { ok: false, error: 'Сборка не найдена' };
  if (busy) return { ok: false, error: 'Дождитесь окончания установки' };
  if (id === ACTIVE_BUILD) return { ok: true, state: getState() };
  setBuildPaths(id);
  const cfg = readConfig();
  cfg.activeBuild = id;
  writeConfig(syncActiveConfig(cfg));
  if (tray) tray.setToolTip(`HBZ Launcher — ${activeBuild().name}`);
  send('build-changed', getState());
  return { ok: true, state: getState() };
}

function migrateLegacyBuilds() {
  const marker = path.join(DATA_DIR, '.builds-v2');
  if (fs.existsSync(marker)) return;
  const target = path.join(BUILDS_DIR, 'hotblox');
  fs.mkdirSync(target, { recursive: true });
  for (const name of ['game', 'server', 'cache', 'runtime']) {
    const from = path.join(DATA_DIR, name);
    const to = path.join(target, name);
    if (fs.existsSync(from) && !fs.existsSync(to)) fs.renameSync(from, to);
  }
  const oldMarker = path.join(DATA_DIR, '.modpack-installed');
  if (fs.existsSync(oldMarker)) fs.renameSync(oldMarker, path.join(target, '.modpack-installed'));
  fs.writeFileSync(marker, '1', 'utf8');
  if (fs.existsSync(CONFIG_FILE)) {
    try {
      const cfg = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
      const oldRuntime = path.join(DATA_DIR, 'runtime');
      if (cfg.javaPath && cfg.javaPath.startsWith(oldRuntime + path.sep)) {
        cfg.javaPath = path.join(target, 'runtime', cfg.javaPath.slice(oldRuntime.length + 1));
      }
      writeConfig({ ...cfg, activeBuild: cfg.activeBuild || 'hotblox' });
    } catch {}
  }
}

function initPaths() {
  BASE_DIR = process.env.PORTABLE_EXECUTABLE_DIR
    || (app.isPackaged ? path.join(app.getPath('appData'), 'HBZ Launcher') : path.join(__dirname, '..'));
  DATA_DIR = path.join(BASE_DIR, 'data');
  BUILDS_DIR = path.join(DATA_DIR, 'builds');
  LOGS_DIR = path.join(DATA_DIR, 'logs');
  CONFIG_FILE = path.join(DATA_DIR, 'config.json');
  LOG_FILE = path.join(LOGS_DIR, 'launcher.log');
  UPDATE_MARKER_FILE = path.join(DATA_DIR, '.launcher-update');
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(BUILDS_DIR, { recursive: true });
  fs.mkdirSync(LOGS_DIR, { recursive: true });
  migrateLegacyBuilds();
  const cfg = readConfig();
  setBuildPaths(BUILDS[cfg.activeBuild] ? cfg.activeBuild : 'hotblox');
  writeConfig(syncActiveConfig(cfg));
}

function send(channel, payload) {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.webContents.send(channel, payload);
  }
  if (channel === 'running' || channel === 'server-ready' || channel === 'server-exit') refreshTrayMenu();
}

function log(message) {
  const line = `[${new Date().toLocaleTimeString('ru-RU')}] ${message}`;
  fs.appendFileSync(LOG_FILE, line + '\n');
  send('log', line);
}

let logQueue = [];
let logTimer = null;

function flushLogQueue() {
  if (logTimer) {
    clearTimeout(logTimer);
    logTimer = null;
  }
  const batch = logQueue.splice(0);
  if (!batch.length) return;
  const stamp = new Date().toLocaleTimeString('ru-RU');
  fs.appendFileSync(LOG_FILE, batch.map((line) => `[${stamp}] ${line}`).join('\n') + '\n');
  send('log-batch', batch);
}

function queueLog(message) {
  logQueue.push(message);
  if (logQueue.length >= 80) flushLogQueue();
  else if (!logTimer) logTimer = setTimeout(flushLogQueue, 150);
}

function progress(stage, pct, detail) {
  send('progress', { stage, pct: Math.max(0, Math.min(100, Math.round(pct))), detail: detail || '' });
}

function defaultBuildConfig(id) {
  const ports = { hotblox: 25565, 'ftb-evo': 25566, deceasedcraft: 25567 };
  return {
    serverPort: ports[id] || 25565,
    serverIp: '',
    lastServerJar: '',
    javaPath: ''
  };
}

function defaultConfig() {
  return {
    activeBuild: 'hotblox',
    nickname: 'Survivor',
    ram: 4,
    serverRam: 4,
    serverCpu: 0,
    serverPriority: 'normal',
    serverIp: '',
    serverPort: 25565,
    javaPath: '',
    lastServerJar: '',
    builds: {}
  };
}

function readConfig() {
  let saved = {};
  try {
    saved = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')) || {};
  } catch {}
  const cfg = { ...defaultConfig(), ...saved };
  cfg.builds = saved.builds && typeof saved.builds === 'object' ? saved.builds : {};
  for (const id of Object.keys(BUILDS)) {
    const inherited = id === 'hotblox' && !cfg.builds[id]
      ? {
          serverPort: cfg.serverPort,
          serverIp: cfg.serverIp,
          lastServerJar: cfg.lastServerJar,
          javaPath: cfg.javaPath
        }
      : {};
    cfg.builds[id] = { ...defaultBuildConfig(id), ...inherited, ...(cfg.builds[id] || {}) };
  }
  return cfg;
}

function writeConfig(cfg) {
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfg, null, 2), 'utf8');
}

function buildConfig(cfg, id = ACTIVE_BUILD) {
  return cfg.builds[id] || defaultBuildConfig(id);
}

function syncActiveConfig(cfg) {
  cfg.activeBuild = ACTIVE_BUILD;
  const current = buildConfig(cfg, ACTIVE_BUILD);
  cfg.serverPort = current.serverPort;
  cfg.serverIp = current.serverIp;
  cfg.lastServerJar = current.lastServerJar;
  cfg.javaPath = current.javaPath || cfg.javaPath;
  return cfg;
}

function writeBuildConfig(id, patch) {
  const cfg = readConfig();
  cfg.builds[id] = { ...buildConfig(cfg, id), ...patch };
  if (id === ACTIVE_BUILD) syncActiveConfig(cfg);
  writeConfig(cfg);
  return cfg;
}

function cleanNickname(nick) {
  const value = String(nick || '').trim().replace(/[^A-Za-z0-9_]/g, '').slice(0, 16);
  return value.length >= 3 ? value : 'Survivor';
}

function get7z() {
  const candidates = [
    path.join(process.resourcesPath || '', 'tools', '7z.exe'),
    path.join(__dirname, 'tools', '7z.exe')
  ];
  const found = candidates.find((p) => fs.existsSync(p));
  if (!found) throw new Error('Не найден архиватор 7z.exe');
  return found;
}

function sha256File(file) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(file);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

function sha1File(file) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha1');
    const stream = fs.createReadStream(file);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

async function downloadFile(url, dest, options = {}) {
  const { label = 'Загрузка', sha256, sha1, expectedSize = 0, onProgress } = options;
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  if (fs.existsSync(dest) && expectedSize && fs.statSync(dest).size === expectedSize) {
    const hashOk = (!sha256 || (await sha256File(dest)) === sha256) && (!sha1 || (await sha1File(dest)) === sha1);
    if (hashOk) {
      if (onProgress) onProgress(expectedSize, expectedSize);
      return dest;
    }
  }
  const localSource = filePathFromUrl(url);
  if (localSource) {
    if (!fs.existsSync(localSource)) throw new Error(`${label}: файл не найден в установщике`);
    const sourceSize = fs.statSync(localSource).size;
    if (expectedSize && sourceSize !== expectedSize) throw new Error(`${label}: размер файла в установщике не совпадает`);
    if (path.resolve(localSource) !== path.resolve(dest)) await fsp.copyFile(localSource, dest);
    if (onProgress) onProgress(sourceSize, sourceSize);
    if (sha256 && (await sha256File(dest)) !== sha256) throw new Error(`${label}: контрольная сумма не совпала`);
    if (sha1 && (await sha1File(dest)) !== sha1) throw new Error(`${label}: контрольная сумма не совпала`);
    return dest;
  }
  let lastError = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    let start = 0;
    if (fs.existsSync(dest) && expectedSize && fs.statSync(dest).size < expectedSize) {
      start = fs.statSync(dest).size;
    }
    let lastEmit = 0;
    try {
      const response = await fetch(url, {
        headers: start ? { Range: `bytes=${start}-` } : {},
        redirect: 'follow'
      });
      if (!response.ok && !(start > 0 && response.status === 206)) {
        throw new Error(`${label}: сервер вернул ${response.status}`);
      }
      const appending = start > 0 && response.status === 206;
      if (!appending) start = 0;
      const contentLength = Number(response.headers.get('content-length') || 0);
      const total = start + contentLength;
      const file = fs.createWriteStream(dest, { flags: appending ? 'a' : 'w' });
      let written = start;
      if (response.body) {
        for await (const chunk of Readable.fromWeb(response.body)) {
          if (!file.write(chunk)) await once(file, 'drain');
          written += chunk.length;
          if (onProgress && (Date.now() - lastEmit > 90)) {
            onProgress(written, total || expectedSize || written);
            lastEmit = Date.now();
          }
        }
      }
      await new Promise((resolve, reject) => {
        file.end(() => resolve());
        file.on('error', reject);
      });
      if (onProgress) onProgress(written, written);
      if (sha256 && (await sha256File(dest)) !== sha256) {
        fs.rmSync(dest, { force: true });
        throw new Error(`${label}: контрольная сумма не совпала`);
      }
      if (sha1 && (await sha1File(dest)) !== sha1) {
        fs.rmSync(dest, { force: true });
        throw new Error(`${label}: контрольная сумма не совпала`);
      }
      return dest;
    } catch (error) {
      lastError = error;
      log(`${label}: попытка ${attempt + 1} не удалась — ${error.message}`);
      await new Promise((resolve) => setTimeout(resolve, 900));
    }
  }
  throw lastError || new Error(`${label}: загрузка не удалась`);
}

async function downloadWithFallback(primaryUrl, fallbackUrl, dest, options = {}) {
  try {
    return await downloadFile(primaryUrl, dest, options);
  } catch (error) {
    if (!fallbackUrl) throw error;
    log(`${options.label || path.basename(dest)}: основная ссылка недоступна, пробую резервную`);
    fs.rmSync(dest, { force: true });
    return downloadFile(fallbackUrl, dest, options);
  }
}

function compareVersions(a, b) {
  const parse = (value) => String(value || '0').split(/[.\-+]/).map((part) => Number(part) || 0);
  const left = parse(a);
  const right = parse(b);
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const delta = (left[i] || 0) - (right[i] || 0);
    if (delta) return delta > 0 ? 1 : -1;
  }
  return 0;
}

function setUpdateState(patch) {
  launcherUpdate = { ...launcherUpdate, ...patch };
  send('update-status', launcherUpdate);
  return launcherUpdate;
}

function readUpdateMarker() {
  try { return fs.readFileSync(UPDATE_MARKER_FILE, 'utf8').trim(); }
  catch { return ''; }
}

async function fetchLauncherManifest() {
  const localManifest = filePathFromUrl(LAUNCHER_MANIFEST_URL);
  if (localManifest) {
    const manifest = JSON.parse(fs.readFileSync(localManifest, 'utf8'));
    if (!manifest || !manifest.launcherVersion || !manifest.files) throw new Error('некорректный манифест обновлений');
    return manifest;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(LAUNCHER_MANIFEST_URL, { cache: 'no-store', signal: controller.signal });
    if (!response.ok) throw new Error(`сервер обновлений вернул ${response.status}`);
    const manifest = await response.json();
    if (!manifest || !manifest.launcherVersion || !manifest.files) throw new Error('некорректный манифест обновлений');
    return manifest;
  } finally {
    clearTimeout(timer);
  }
}

function psString(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

function writeUpdateScript(helperPath, lines) {
  fs.writeFileSync(helperPath, lines.join('\n') + '\n', 'utf8');
}

function spawnUpdateHelper(helperPath) {
  const child = spawn('powershell.exe', [
    '-NoProfile', '-WindowStyle', 'Hidden', '-ExecutionPolicy', 'Bypass', '-File', helperPath
  ], { detached: true, stdio: 'ignore', windowsHide: true });
  child.unref();
}

function anyBuildRunning() {
  return [...serverProcs.values(), ...clientProcs.values()].some(isRunning);
}

async function applyLauncherUpdate(manifest) {
  if (launcherUpdate.applying) return launcherUpdate;
  const version = manifest.launcherVersion;
  const relative = LAUNCHER_UPDATE_FILE;
  const entry = manifest.files[relative];
  if (!entry || !entry.sha256) throw new Error(`в манифесте нет файла ${relative}`);
  const asarEntry = manifest.files[LAUNCHER_UPDATE_ASAR];
  if (!asarEntry || !asarEntry.sha256) throw new Error(`в манифесте нет файла ${LAUNCHER_UPDATE_ASAR}`);
  if (busy || anyBuildRunning()) {
    setUpdateState({ available: true, version, message: `Обновление ${version} готово — останови игру и сервер, затем нажми «Скачать и установить»` });
    return launcherUpdate;
  }
  setUpdateState({ applying: true, available: true, version, message: `Скачиваю обновление лаунчера ${version}` });
  const updateDir = path.join(CACHE_DIR, 'updates');
  fs.mkdirSync(updateDir, { recursive: true });
  const downloaded = path.join(updateDir, path.basename(relative));
  const downloadedAsar = path.join(updateDir, path.basename(LAUNCHER_UPDATE_ASAR));
  await downloadFile(mirror(relative), downloaded, {
    label: `Обновление лаунчера ${version}`,
    sha256: entry.sha256,
    expectedSize: entry.size || 0
  });
  // The application code lives in app.asar, not in the EXE. Updating only the
  // executable would leave the user on the old JS code with a version marker
  // from the new release, so both files must be replaced together.
  await downloadFile(mirror(LAUNCHER_UPDATE_ASAR), downloadedAsar, {
    label: `Код лаунчера ${version}`,
    sha256: asarEntry.sha256,
    expectedSize: asarEntry.size || 0
  });
  const helperPath = path.join(updateDir, `hbz-update-${version}.ps1`);
  const target = process.env.PORTABLE_EXECUTABLE_FILE || process.execPath;
  const backup = `${target}.bak`;
  const asarTarget = path.join(path.dirname(target), 'resources', 'app.asar');
  const asarBackup = `${asarTarget}.bak`;
  const pid = process.pid;
  writeUpdateScript(helperPath, [
    '$ErrorActionPreference = "SilentlyContinue"',
    `while (Get-Process -Id ${pid}) { Start-Sleep -Milliseconds 250 }`,
    `New-Item -ItemType Directory -Force -Path (Split-Path -LiteralPath ${psString(UPDATE_MARKER_FILE)}) | Out-Null`,
    `Copy-Item -LiteralPath ${psString(target)} -Destination ${psString(backup)} -Force`,
    `if (Test-Path -LiteralPath ${psString(asarTarget)}) { Copy-Item -LiteralPath ${psString(asarTarget)} -Destination ${psString(asarBackup)} -Force }`,
    'try {',
    `  Copy-Item -LiteralPath ${psString(downloaded)} -Destination ${psString(target)} -Force`,
    `  Copy-Item -LiteralPath ${psString(downloadedAsar)} -Destination ${psString(asarTarget)} -Force`,
    `  [System.IO.File]::WriteAllText(${psString(UPDATE_MARKER_FILE)}, ${psString(version)})`,
    `  Start-Process -FilePath ${psString(target)}`,
    '} catch {',
    `  if (Test-Path -LiteralPath ${psString(backup)}) { Copy-Item -LiteralPath ${psString(backup)} -Destination ${psString(target)} -Force }`,
    `  if (Test-Path -LiteralPath ${psString(asarBackup)}) { Copy-Item -LiteralPath ${psString(asarBackup)} -Destination ${psString(asarTarget)} -Force }`,
    `  Start-Process -FilePath ${psString(target)}`,
    '}',
    `Remove-Item -LiteralPath ${psString(backup)} -Force`,
    `Remove-Item -LiteralPath ${psString(asarBackup)} -Force`,
    `Remove-Item -LiteralPath ${psString(downloaded)} -Force`,
    `Remove-Item -LiteralPath ${psString(downloadedAsar)} -Force`,
    `Remove-Item -LiteralPath ${psString(helperPath)} -Force`
  ]);
  setUpdateState({ message: `Обновление ${version} установится после перезапуска` });
  log(`Обновление лаунчера ${version}: запускаю замену после выхода`);
  spawnUpdateHelper(helperPath);
  quitting = true;
  app.quit();
  return launcherUpdate;
}

async function checkLauncherUpdate(autoApply = false) {
  if (!app.isPackaged || launcherUpdate.checking || launcherUpdate.applying) return launcherUpdate;
  setUpdateState({ checking: true, error: null, message: 'Проверка обновлений лаунчера…' });
  try {
    const manifest = await fetchLauncherManifest();
    const version = manifest.launcherVersion;
    const marker = readUpdateMarker();
    const current = app.getVersion();
    if (compareVersions(version, current) <= 0 || marker === version) {
      pendingUpdateManifest = null;
      setUpdateState({ checking: false, available: false, version, message: '', error: null });
      log(`Проверка обновлений: лаунчер ${current} актуален`);
      return launcherUpdate;
    }
    const entry = manifest.files[LAUNCHER_UPDATE_FILE];
    if (!entry || !entry.sha256) throw new Error(`в манифесте нет файла ${LAUNCHER_UPDATE_FILE}`);
    const asarEntry = manifest.files[LAUNCHER_UPDATE_ASAR];
    if (!asarEntry || !asarEntry.sha256) throw new Error(`в манифесте нет файла ${LAUNCHER_UPDATE_ASAR}`);
    pendingUpdateManifest = manifest;
    setUpdateState({ checking: false, available: true, version, message: `Доступно обновление лаунчера ${version} — нажми «Скачать и установить»` });
    log(`Доступно обновление лаунчера ${version}`);
    if (autoApply) await applyLauncherUpdate(manifest);
    return launcherUpdate;
  } catch (error) {
    pendingUpdateManifest = null;
    setUpdateState({ checking: false, error: error.message, message: `Не удалось проверить обновления: ${error.message}` });
    log(`ОШИБКА ОБНОВЛЕНИЯ: ${error.message}`);
    return launcherUpdate;
  }
}

function execCommand(command, args, options = {}) {
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      cwd: options.cwd,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, ...options.env }
    });
    let output = '';
    const push = (chunk) => {
      const text = chunk.toString();
      output += text;
      if (output.length > 40000) output = output.slice(-20000);
      for (const line of text.split(/\r?\n/)) {
        if (line.trim() && options.label) queueLog(`${options.label}: ${line.trim()}`);
      }
    };
    child.stdout.on('data', push);
    child.stderr.on('data', push);
    const timer = options.timeout
      ? setTimeout(() => child.kill(), options.timeout)
      : null;
    child.on('error', (error) => {
      if (timer) clearTimeout(timer);
      flushLogQueue();
      resolve({ code: -1, output: output + '\n' + error.message });
    });
    child.on('close', (code) => {
      if (timer) clearTimeout(timer);
      flushLogQueue();
      resolve({ code, output });
    });
  });
}

async function javaMajor(javaBin) {
  const result = await execCommand(javaBin, ['-version'], { timeout: 15000 });
  const match = result.output.match(/version\s+"([^"]+)"/);
  if (!match) return 0;
  const first = match[1].startsWith('1.') ? match[1].slice(2) : match[1];
  return parseInt(first.split('.')[0], 10) || 0;
}

async function ensureJava() {
  const build = activeBuild();
  const bundled = path.join(RUNTIME_DIR, 'java', 'bin', 'java.exe');
  if (fs.existsSync(bundled) && (await javaMajor(bundled)) >= build.javaMajor) return bundled;

  const cfg = readConfig();
  const candidates = [buildConfig(cfg, ACTIVE_BUILD).javaPath, cfg.javaPath].filter(Boolean);
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && (await javaMajor(candidate)) >= build.javaMajor) return candidate;
  }

  progress('java', 4, `Скачиваю Java ${build.javaMajor}`);
  log(`Java ${build.javaMajor} не найдена — скачиваю JRE ${build.javaMajor}`);
  const zip = path.join(CACHE_DIR, `temurin${build.javaMajor}-jre.zip`);
  await downloadWithFallback(build.javaUrl, build.javaFallbackUrl, zip, {
    label: `Java ${build.javaMajor}`,
    onProgress: (done, total) => progress('java', 4 + (total ? (done / total) * 84 : 0), `Java ${build.javaMajor}`)
  });
  progress('java', 90, `Распаковываю Java ${build.javaMajor}`);
  const temp = path.join(RUNTIME_DIR, '_java_tmp');
  fs.rmSync(temp, { recursive: true, force: true });
  fs.mkdirSync(temp, { recursive: true });
  const result = await execCommand(get7z(), ['x', zip, `-o${temp}`, '-y', '-bso0', '-bsp0']);
  if (result.code !== 0) throw new Error(`Не удалось распаковать Java ${build.javaMajor}`);
  let root = null;
  const walk = (dir, depth) => {
    if (depth > 3 || root) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory() && fs.existsSync(path.join(full, 'bin', 'java.exe'))) {
        root = full;
        return;
      }
      if (entry.isDirectory()) walk(full, depth + 1);
    }
  };
  walk(temp, 0);
  if (!root) throw new Error('В архиве Java не найден java.exe');
  fs.rmSync(path.join(RUNTIME_DIR, 'java'), { recursive: true, force: true });
  await fsp.rename(root, path.join(RUNTIME_DIR, 'java'));
  fs.rmSync(temp, { recursive: true, force: true });
  progress('java', 100, `Java ${build.javaMajor} готова`);
  log(`Java ${build.javaMajor} установлена`);
  return path.join(RUNTIME_DIR, 'java', 'bin', 'java.exe');
}

function ruleAllows(ruleSet, arch) {
  if (!ruleSet || !ruleSet.length) return true;
  let allowed = false;
  for (const rule of ruleSet) {
    const osRule = rule.os;
    let match = true;
    if (osRule) {
      if (osRule.name && osRule.name !== 'windows') match = false;
      if (osRule.arch && osRule.arch !== arch) match = false;
      if (osRule.version && !new RegExp(osRule.version).test(os.release())) match = false;
    }
    if (match) allowed = rule.action === 'allow';
  }
  return allowed;
}

async function ensureLoaderLibraries(version) {
  const libraries = version.libraries || [];
  let checked = 0;
  for (const lib of libraries) {
    if (!ruleAllows(lib.rules, process.arch)) continue;
    const artifact = lib.downloads && lib.downloads.artifact;
    if (!artifact || !artifact.path || !artifact.url) continue;
    const target = path.join(GAME_DIR, 'libraries', artifact.path);
    let valid = fs.existsSync(target);
    if (valid && artifact.size) valid = fs.statSync(target).size === artifact.size;
    if (valid && artifact.sha1) valid = (await sha1File(target)) === artifact.sha1;
    if (!valid) {
      log(`Восстанавливаю библиотеку ${path.basename(artifact.path)}`);
      await downloadWithFallback(minecraftMirror(`libraries/${artifact.path}`), artifact.url, target, {
        label: path.basename(artifact.path),
        sha1: artifact.sha1,
        expectedSize: artifact.size || 0
      });
    }
    checked++;
    if (checked % 5 === 0) progress('forge', 100, `Проверяю библиотеки: ${checked}`);
  }
}

async function ensureVanilla(javaBin) {
  const build = activeBuild();
  const versionDir = path.join(GAME_DIR, 'versions', build.mc);
  const versionJsonPath = path.join(versionDir, `${build.mc}.json`);
  const versionJarPath = path.join(versionDir, `${build.mc}.jar`);
  fs.mkdirSync(versionDir, { recursive: true });
  progress('minecraft', 2, 'Получаю список версий');
  const manifestPath = path.join(CACHE_DIR, 'version_manifest.json');
  if (!fs.existsSync(manifestPath)) {
    await downloadWithFallback(minecraftMirror('version_manifest_v2.json'), MANIFEST_URL, manifestPath, { label: 'Манифест Minecraft' });
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const entry = manifest.versions.find((v) => v.id === build.mc);
  if (!entry) throw new Error(`Версия ${build.mc} не найдена у Mojang`);
  if (!fs.existsSync(versionJsonPath)) {
    await downloadWithFallback(minecraftMirror(`versions/${build.mc}/${build.mc}.json`), entry.url, versionJsonPath, { label: 'Minecraft ' + build.mc });
  }
  const version = JSON.parse(fs.readFileSync(versionJsonPath, 'utf8'));
  const profilePath = path.join(GAME_DIR, 'launcher_profiles.json');
  if (!fs.existsSync(profilePath)) {
    fs.writeFileSync(profilePath, JSON.stringify({
      profiles: {},
      lastUsedVersion: build.mc,
      settings: {},
      version: 3
    }, null, 2), 'utf8');
  }

  progress('minecraft', 6, 'Скачиваю клиент Minecraft');
  const clientDownload = version.downloads && version.downloads.client;
  await downloadWithFallback(minecraftMirror(`versions/${build.mc}/${build.mc}.jar`), clientDownload.url, versionJarPath, {
    label: 'Клиент Minecraft',
    sha1: clientDownload.sha1,
    expectedSize: clientDownload.size
  });

  const assetId = version.assetIndex.id;
  const assetIndexPath = path.join(GAME_DIR, 'assets', 'indexes', `${assetId}.json`);
  await downloadWithFallback(minecraftMirror(`assets/indexes/${assetId}.json`), version.assetIndex.url, assetIndexPath, {
    label: 'Ассеты',
    expectedSize: version.assetIndex.size
  });
  const assetIndex = JSON.parse(fs.readFileSync(assetIndexPath, 'utf8'));
  const objects = Object.values(assetIndex.objects);
  let done = 0;
  progress('minecraft', 10, `Ассеты: 0 / ${objects.length}`);
  let cursor = 0;
  const workers = Array.from({ length: 10 }, async () => {
    while (cursor < objects.length) {
      const item = objects[cursor++];
      const target = path.join(GAME_DIR, 'assets', 'objects', item.hash.slice(0, 2), item.hash);
      if (fs.existsSync(target) && fs.statSync(target).size === item.size) {
        done++;
        continue;
      }
      await downloadWithFallback(
        minecraftMirror(`assets/objects/${item.hash.slice(0, 2)}/${item.hash}`),
        `https://resources.download.minecraft.net/${item.hash.slice(0, 2)}/${item.hash}`,
        target,
        { label: 'Ассет', expectedSize: item.size }
      );
      done++;
      if (done % 20 === 0) {
        progress('minecraft', 10 + (done / objects.length) * 60, `Ассеты: ${done} / ${objects.length}`);
      }
    }
  });
  await Promise.all(workers);

  const libraries = version.libraries || [];
  const nativesDir = path.join(versionDir, 'natives');
  fs.mkdirSync(nativesDir, { recursive: true });
  let libIndex = 0;
  let nativeJobs = [];
  progress('minecraft', 72, 'Библиотеки');
  for (const lib of libraries) {
    if (!ruleAllows(lib.rules, process.arch)) continue;
    const artifact = lib.downloads && lib.downloads.artifact;
    if (artifact) {
      const target = path.join(GAME_DIR, 'libraries', artifact.path);
      if (!fs.existsSync(target) || fs.statSync(target).size !== artifact.size) {
        await downloadWithFallback(minecraftMirror(`libraries/${artifact.path}`), artifact.url, target, {
          label: path.basename(artifact.path),
          expectedSize: artifact.size
        });
      }
      libIndex++;
    }
    if (lib.natives) {
      let key = lib.natives.windows || lib.natives['windows-64'];
      if (key) {
        key = key.replace('${arch}', '64');
        const nativeArtifact = lib.downloads && lib.downloads.classifiers && lib.downloads.classifiers[key];
        if (nativeArtifact) {
          const nativeJar = path.join(GAME_DIR, 'libraries', nativeArtifact.path);
          if (!fs.existsSync(nativeJar) || fs.statSync(nativeJar).size !== nativeArtifact.size) {
            await downloadWithFallback(minecraftMirror(`libraries/${nativeArtifact.path}`), nativeArtifact.url, nativeJar, {
              label: path.basename(nativeArtifact.path),
              expectedSize: nativeArtifact.size
            });
          }
          nativeJobs.push(nativeJar);
        }
      }
    }
    if (libIndex % 5 === 0) progress('minecraft', 72 + (libIndex / libraries.length) * 18, 'Библиотеки');
  }
  for (const jar of nativeJobs) {
    const result = await execCommand(get7z(), ['x', jar, `-o${nativesDir}`, '-y', '-bso0', '-bsp0']);
    if (result.code !== 0) log(`Не удалось распаковать нативную библиотеку ${path.basename(jar)}`);
  }
  progress('minecraft', 100, `Minecraft ${build.mc} готов`);
  log(`Minecraft ${build.mc} установлен`);
  return version;
}

async function ensureForge(javaBin) {
  const build = activeBuild();
  const versionPath = path.join(GAME_DIR, 'versions', build.loaderId, `${build.loaderId}.json`);
  if (fs.existsSync(versionPath)) {
    progress('forge', 100, `${build.loaderLabel} уже установлен`);
    return;
  }
  progress('forge', 5, `Скачиваю ${build.loaderLabel}`);
  await downloadWithFallback(build.loaderInstallerUrl, build.loaderInstallerFallbackUrl, LOADER_INSTALLER_FILE, {
    label: `${build.loaderLabel} installer`,
    sha256: build.loaderInstallerSha256,
    expectedSize: build.loaderInstallerSize || 0,
    onProgress: (done, total) => progress('forge', 5 + (total ? (done / total) * 55 : 0), `${build.loaderLabel} installer`)
  });
  progress('forge', 70, `Устанавливаю ${build.loaderLabel}`);
  const result = await execCommand(javaBin, ['-jar', LOADER_INSTALLER_FILE, '--installClient', GAME_DIR], {
    cwd: CACHE_DIR,
    label: build.loaderLabel,
    timeout: 10 * 60 * 1000
  });
  if (!fs.existsSync(versionPath)) {
    throw new Error(`${build.loaderLabel} не установился. ${result.output.slice(-600)}`);
  }
  progress('forge', 100, `${build.loaderLabel} установлен`);
  log(`${build.loaderLabel} ${build.loaderVersion} установлен`);
}

async function modpackDownloadLink(build, fallback = false) {
  if (!fallback && build.modpack.mirrorUrl) return build.modpack.mirrorUrl;
  if (build.modpack.type === 'yandex') {
    const url = `https://cloud-api.yandex.net/v1/disk/public/resources/download?public_key=${encodeURIComponent(build.modpack.key)}`;
    const response = await fetch(url, { redirect: 'follow' });
    if (!response.ok) throw new Error(`Не удалось получить ссылку на сборку: ${response.status}`);
    const data = await response.json();
    return data.href;
  }
  return build.modpack.url;
}

async function ensureModpack() {
  const build = activeBuild();
  if (fs.existsSync(MODPACK_MARKER) && fs.readFileSync(MODPACK_MARKER, 'utf8').trim() === build.modpack.sha256) {
    progress('modpack', 100, 'Сборка уже установлена');
    return;
  }
  progress('modpack', 0, filePathFromUrl(build.modpack.mirrorUrl) ? 'Устанавливаю сборку из установщика' : (build.modpack.mirrorUrl ? 'Скачиваю сборку с сервера' : 'Скачиваю сборку'));
  let downloaded = false;
  for (let attempt = 0; attempt < 2 && !downloaded; attempt++) {
    try {
      const link = await modpackDownloadLink(build, attempt === 1);
      await downloadFile(link, MODPACK_FILE, {
        label: build.modpack.name,
        sha256: build.modpack.sha256,
        expectedSize: build.modpack.size,
        onProgress: (done, total) => progress('modpack', (total ? (done / total) * 88 : 0), build.modpack.name)
      });
      downloaded = true;
    } catch (error) {
      log(`Ошибка загрузки сборки: ${error.message}`);
      fs.rmSync(MODPACK_FILE, { force: true });
      if (attempt === 1) throw error;
    }
  }
  progress('modpack', 90, 'Распаковываю сборку');
  const result = await execCommand(get7z(), ['x', MODPACK_FILE, `-o${GAME_DIR}`, '-y', '-bso0', '-bsp0'], {
    timeout: 10 * 60 * 1000
  });
  if (result.code !== 0) throw new Error('Не удалось распаковать сборку');
  fs.writeFileSync(MODPACK_MARKER, build.modpack.sha256, 'utf8');
  progress('modpack', 100, 'Сборка установлена');
  log(`${build.modpack.name} распакована`);
}

function resolveVersion(id, seen = new Set()) {
  if (seen.has(id)) return {};
  seen.add(id);
  const file = path.join(GAME_DIR, 'versions', id, `${id}.json`);
  const json = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!json.inheritsFrom) return json;
  const parent = resolveVersion(json.inheritsFrom, seen);
  return {
    id: json.id,
    mainClass: json.mainClass || parent.mainClass,
    assetIndex: json.assetIndex || parent.assetIndex,
    libraries: [...(parent.libraries || []), ...(json.libraries || [])],
    arguments: {
      jvm: [...(parent.arguments?.jvm || []), ...(json.arguments?.jvm || [])],
      game: [...(parent.arguments?.game || []), ...(json.arguments?.game || [])]
    }
  };
}

function replacePlaceholders(value, vars) {
  if (typeof value === 'string') {
    return value.replace(/\$\{([^}]+)\}/g, (_, key) => (vars[key] !== undefined ? vars[key] : ''));
  }
  if (Array.isArray(value)) {
    const result = [];
    for (let i = 0; i < value.length; i++) {
      const item = value[i];
      if (item && typeof item === 'object' && item.rules && !ruleAllows(item.rules, process.arch)) continue;
      const next = replacePlaceholders(item, vars);
      if (Array.isArray(next)) result.push(...next);
      else result.push(next);
    }
    return result;
  }
  if (value && typeof value === 'object') {
    const result = {};
    for (const [key, item] of Object.entries(value)) result[key] = replacePlaceholders(item, vars);
    return result;
  }
  return value;
}

function playerUuid(nickname) {
  const bytes = crypto.createHash('md5').update(nickname).digest();
  bytes[6] = (bytes[6] & 0x0f) | 0x30;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function nbtString(value) {
  const body = Buffer.from(value, 'utf8');
  const length = Buffer.alloc(2);
  length.writeUInt16BE(body.length, 0);
  return Buffer.concat([length, body]);
}

function writeServersDat(ip, port, name) {
  const server = Buffer.concat([
    Buffer.from([8]), nbtString('icon'), nbtString(''),
    Buffer.from([8]), nbtString('name'), nbtString(name),
    Buffer.from([8]), nbtString('ip'), nbtString(`${ip}:${port}`),
    Buffer.from([1]), nbtString('acceptTextures'), Buffer.from([1]),
    Buffer.from([0])
  ]);
  const count = Buffer.alloc(4);
  count.writeInt32BE(1, 0);
  const list = Buffer.concat([
    Buffer.from([9]), nbtString('servers'), Buffer.from([10]), count, server, Buffer.from([0])
  ]);
  const root = Buffer.concat([Buffer.from([10]), nbtString(''), list, Buffer.from([0])]);
  fs.writeFileSync(path.join(GAME_DIR, 'servers.dat'), zlib.gzipSync(root));
}

async function ensureInstalled(javaBin, onStage) {
  onStage('minecraft');
  await ensureVanilla(javaBin);
  onStage('forge');
  await ensureForge(javaBin);
  await ensureLoaderLibraries(resolveVersion(activeBuild().loaderId));
  onStage('modpack');
  await ensureModpack();
}

async function installAll() {
  if (busy) return { ok: false, error: 'Установка уже идёт' };
  busy = true;
  try {
    const buildId = ACTIVE_BUILD;
    send('running', { value: true, mode: 'install', buildId });
    const javaBin = await ensureJava();
    await ensureInstalled(javaBin, () => {});
    writeBuildConfig(buildId, { javaPath: javaBin });
    log('Всё готово. Можно играть.');
    return { ok: true };
  } catch (error) {
    log(`ОШИБКА: ${error.message}`);
    return { ok: false, error: error.message };
  } finally {
    busy = false;
    send('running', { value: false });
  }
}

async function repairAll() {
  if (busy) return { ok: false, error: 'Дождитесь окончания установки' };
  const buildId = ACTIVE_BUILD;
  const build = activeBuild();
  if (isRunning(serverProcs.get(buildId)) || isRunning(clientProcs.get(buildId))) {
    return { ok: false, error: 'Сначала закрой игру и сервер этой сборки' };
  }
  busy = true;
  try {
    send('running', { value: true, mode: 'repair', buildId });
    const critical = [
      path.join(GAME_DIR, 'versions', build.mc, `${build.mc}.json`),
      path.join(GAME_DIR, 'versions', build.mc, `${build.mc}.jar`),
      path.join(GAME_DIR, 'versions', build.loaderId, `${build.loaderId}.json`),
      path.join(GAME_DIR, build.loaderLibraryRel),
      MODPACK_MARKER
    ];
    for (const file of critical) fs.rmSync(file, { force: true });
    progress('minecraft', 0, 'Восстанавливаю файлы сборки');
    const javaBin = await ensureJava();
    await ensureInstalled(javaBin, () => {});
    writeBuildConfig(buildId, { javaPath: javaBin });
    log(`Восстановление ${build.short} завершено`);
    return { ok: true };
  } catch (error) {
    log(`ОШИБКА ВОССТАНОВЛЕНИЯ: ${error.message}`);
    return { ok: false, error: error.message };
  } finally {
    busy = false;
    send('running', { value: false });
  }
}

async function launchClient() {
  if (busy) return { ok: false, error: 'Дождитесь окончания установки' };
  const buildId = ACTIVE_BUILD;
  if (isRunning(clientProcs.get(buildId))) return { ok: true, already: true };
  busy = true;
  try {
    send('running', { value: true, mode: 'launch', buildId });
    progress('launch', 0, 'Проверяю установку');
    const cfg = readConfig();
    const javaBin = await ensureJava();
    await ensureInstalled(javaBin, () => {});
    progress('launch', 90, 'Собираю команду запуска');
    const nick = cleanNickname(cfg.nickname);
    if (cfg.serverIp) writeServersDat(cfg.serverIp.trim(), Number(cfg.serverPort) || 25565, 'Сервер друга');

    const build = activeBuild();
    const version = resolveVersion(build.loaderId);
    const vars = {
      natives_directory: path.join(GAME_DIR, 'versions', build.mc, 'natives'),
      library_directory: path.join(GAME_DIR, 'libraries'),
      classpath_separator: path.delimiter,
      launcher_name: 'HBZ Launcher',
      launcher_version: '1.0.0',
      auth_player_name: nick,
      auth_uuid: playerUuid(nick),
      auth_access_token: crypto.randomBytes(16).toString('hex'),
      auth_session: 'token',
      user_type: 'legacy',
      version_name: build.loaderId,
      version_type: 'release',
      game_directory: GAME_DIR,
      assets_root: path.join(GAME_DIR, 'assets'),
      assets_index_name: version.assetIndex.id,
      game_assets: path.join(GAME_DIR, 'assets', 'virtual', version.assetIndex.id),
      resolution_width: '1280',
      resolution_height: '720',
      classpath: ''
    };
    const nativesSet = new Set();
    const classpath = [];
    for (const lib of version.libraries || []) {
      if (!ruleAllows(lib.rules, process.arch)) continue;
      if (lib.natives) {
        let key = lib.natives.windows || lib.natives['windows-64'];
        if (key) {
          key = key.replace('${arch}', '64');
          const artifact = lib.downloads && lib.downloads.classifiers && lib.downloads.classifiers[key];
          if (artifact) nativesSet.add(path.join(GAME_DIR, 'libraries', artifact.path));
        }
        continue;
      }
      const artifact = lib.downloads && lib.downloads.artifact;
      if (artifact) classpath.push(path.join(GAME_DIR, 'libraries', artifact.path));
    }
    if (!String(version.mainClass || '').includes('BootstrapLauncher')) {
      classpath.push(path.join(GAME_DIR, 'versions', build.mc, `${build.mc}.jar`));
    }
    vars.classpath = classpath.join(path.delimiter);

    const jvmArgs = replacePlaceholders(version.arguments?.jvm || [], vars).filter((x) => typeof x === 'string');
    const gameArgs = replacePlaceholders(version.arguments?.game || [], vars).filter((x) => typeof x === 'string');
    const jvmJars = [];
    for (let i = 0; i < jvmArgs.length; i++) {
      if (jvmArgs[i] !== '-p' && jvmArgs[i] !== '--module-path') continue;
      const modulePath = String(jvmArgs[i + 1] || '');
      jvmJars.push(...modulePath.split(path.delimiter).filter((part) => part.toLowerCase().endsWith('.jar')));
    }
    const missingJars = [...new Set([...classpath, ...jvmJars].filter((jar) => !fs.existsSync(jar)))];
    if (missingJars.length) {
      throw new Error(`Не хватает библиотек: ${missingJars.map((jar) => path.basename(jar)).join(', ')}`);
    }
    const ram = Math.max(2, Math.min(16, Number(cfg.ram) || 4));
    const args = [
      `-Xms${Math.min(2, ram)}G`, `-Xmx${ram}G`, '-XX:+UseG1GC', '-Dfile.encoding=UTF-8',
      ...jvmArgs,
      '-cp', vars.classpath,
      version.mainClass || 'net.minecraft.client.main.Main',
      ...gameArgs
    ];
    log(`Запуск Minecraft под ником ${nick}, память ${ram} ГБ`);
    const proc = spawn(javaBin, args, { cwd: GAME_DIR, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    clientProcs.set(buildId, proc);
    const pipe = (chunk) => {
      const text = chunk.toString();
      for (const line of text.split(/\r?\n/)) if (line.trim()) log(`MC: ${line.trim()}`);
    };
    proc.stdout.on('data', pipe);
    proc.stderr.on('data', pipe);
    let finished = false;
    const finish = (code) => {
      if (finished) return;
      finished = true;
      log(`Minecraft завершён (код ${code})`);
      if (clientProcs.get(buildId) === proc) clientProcs.delete(buildId);
      send('client-exit', { buildId, code });
    };
    proc.on('error', (error) => finish(`ошибка: ${error.message}`));
    proc.on('exit', finish);
    proc.on('close', finish);
    progress('launch', 100, 'Игра запущена');
    return { ok: true };
  } catch (error) {
    log(`ОШИБКА ЗАПУСКА: ${error.message}`);
    return { ok: false, error: error.message };
  } finally {
    busy = false;
    send('running', { value: false });
  }
}

function serverPropsPath() {
  return path.join(SERVER_DIR, 'server.properties');
}

function defaultServerProps(cfg, id = ACTIVE_BUILD) {
  const build = BUILDS[id] || activeBuild();
  const port = Number(buildConfig(cfg, id).serverPort) || 25565;
  return [
    `server-port=${port}`,
    'online-mode=false',
    'max-players=3',
    `motd=${build.serverMotd}`,
    'difficulty=hard',
    'level-name=world',
    ...(build.worldType ? [`level-type=${build.worldType}`] : []),
    'gamemode=survival',
    'allow-flight=false',
    'view-distance=8',
    'simulation-distance=6'
  ].join('\n') + '\n';
}

function normalizeServerProps(text, build) {
  if (!build.worldType) return text;
  const lines = text.split(/\r?\n/).filter((line) => !/^\s*(?:level-type|generator-settings)\s*=/i.test(line));
  const index = lines.findIndex((line) => /^\s*level-name\s*=/i.test(line));
  lines.splice(index >= 0 ? index + 1 : lines.length, 0, `level-type=${build.worldType}`);
  return lines.join('\n').replace(/\n+$/, '') + '\n';
}

function ensureServerWorldType() {
  const build = activeBuild();
  if (!build.worldType) return;
  const file = serverPropsPath();
  if (!fs.existsSync(file)) return;
  const text = fs.readFileSync(file, 'utf8');
  const next = normalizeServerProps(text, build);
  if (next !== text) fs.writeFileSync(file, next, 'utf8');
}

function ensureServerProps() {
  const file = serverPropsPath();
  const existing = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : defaultServerProps(readConfig());
  const text = normalizeServerProps(existing, activeBuild());
  if (!fs.existsSync(file) || text !== existing) fs.writeFileSync(file, text, 'utf8');
  return text;
}

async function copyDirRecursive(src, dest, filter) {
  if (!fs.existsSync(src)) return;
  await fsp.mkdir(dest, { recursive: true });
  let copied = 0;
  for (const entry of await fsp.readdir(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) await copyDirRecursive(from, to, filter);
    else if (!filter || filter(from)) {
      await fsp.copyFile(from, to);
      if (++copied % 32 === 0) await new Promise((resolve) => setImmediate(resolve));
    }
  }
}

async function syncServerContent() {
  const build = activeBuild();
  const modFilter = (file) => !build.clientOnlyMods.some((pattern) => pattern.test(path.basename(file)));
  const serverMods = path.join(SERVER_DIR, 'mods');
  if (fs.existsSync(serverMods)) {
    for (const entry of await fsp.readdir(serverMods)) {
      const target = path.join(serverMods, entry);
      if ((await fsp.stat(target)).isFile() && !modFilter(target)) await fsp.unlink(target);
    }
  }
  for (const name of build.serverSyncDirs) {
    await copyDirRecursive(path.join(GAME_DIR, name), path.join(SERVER_DIR, name), name === 'mods' ? modFilter : null);
  }
}

async function prepareServer(javaBin) {
  const buildId = ACTIVE_BUILD;
  const cfg = readConfig();
  const build = activeBuild();
  if (!fs.existsSync(LOADER_INSTALLER_FILE)) {
    await downloadFile(build.loaderInstallerUrl, LOADER_INSTALLER_FILE, {
      label: `${build.loaderLabel} installer`,
      sha256: build.loaderInstallerSha256,
      expectedSize: build.loaderInstallerSize || 0
    });
  }
  const installerInServer = path.join(SERVER_DIR, path.basename(LOADER_INSTALLER_FILE));
  fs.copyFileSync(LOADER_INSTALLER_FILE, installerInServer);
  const result = await execCommand(javaBin, ['-jar', installerInServer, '--installServer'], {
    cwd: SERVER_DIR,
    label: `${build.loaderLabel} server`,
    timeout: 10 * 60 * 1000
  });
  if (result.code !== 0) throw new Error(`Не удалось установить сервер ${build.loaderLabel}`);
  const argsPath = path.join(SERVER_DIR, build.serverArgsRel);
  if (!fs.existsSync(argsPath)) throw new Error('Серверный args-файл Forge не найден');
  const jarName = path.relative(SERVER_DIR, argsPath).split(path.sep).join('/');
  writeBuildConfig(buildId, { lastServerJar: jarName });

  fs.writeFileSync(path.join(SERVER_DIR, 'eula.txt'), 'eula=true\n', 'utf8');
  fs.writeFileSync(serverPropsPath(), defaultServerProps(readConfig(), buildId), 'utf8');

  await syncServerContent();
  return path.join(SERVER_DIR, jarName);
}

function localAddress() {
  const interfaces = os.networkInterfaces();
  for (const list of Object.values(interfaces)) {
    for (const item of list || []) {
      if (item.family === 'IPv4' && !item.internal) return item.address;
    }
  }
  return '127.0.0.1';
}

function setProcessPriority(pid, mode) {
  const classes = { above: 'AboveNormal', high: 'High' };
  const priority = classes[mode];
  if (!priority || !pid) return;
  spawn('powershell', [
    '-NoProfile', '-WindowStyle', 'Hidden', '-Command',
    `try { $p = [System.Diagnostics.Process]::GetProcessById(${pid}); $p.PriorityClass = '${priority}' } catch {}`
  ], { windowsHide: true, stdio: 'ignore' });
}

async function startServer() {
  if (busy) return { ok: false, error: 'Дождитесь окончания установки' };
  const buildId = ACTIVE_BUILD;
  if (isRunning(serverProcs.get(buildId))) return { ok: true, already: true };
  busy = true;
  try {
    send('running', { value: true, mode: 'server', buildId });
    const lines = consoleLines(buildId);
    lines.length = 0;
    serverReady.delete(buildId);
    send('server-console-clear', { buildId });
    const cfg = readConfig();
    const bc = buildConfig(cfg, buildId);
    const javaBin = await ensureJava();
    progress('server', 5, 'Устанавливаю сервер Forge');
    let argsFile = null;
    const stored = bc.lastServerJar ? path.join(SERVER_DIR, bc.lastServerJar) : null;
    if (!stored || !fs.existsSync(stored)) argsFile = await prepareServer(javaBin);
    else {
      argsFile = stored;
      await syncServerContent();
    }
    ensureServerWorldType();
    progress('server', 90, 'Запускаю сервер');
    const ram = Math.max(2, Math.min(16, Number(cfg.serverRam) || 4));
    const cpu = Math.max(0, Math.min(16, Number(cfg.serverCpu) || 0));
    const userArgs = path.join(SERVER_DIR, 'user_jvm_args.txt');
    const jvmLines = [
      `-Xms${Math.min(2, ram)}G`,
      `-Xmx${ram}G`,
      '-XX:+UseG1GC',
      '-XX:MaxGCPauseMillis=200'
    ];
    if (cpu > 0) {
      jvmLines.push(`-XX:ActiveProcessorCount=${cpu}`);
      jvmLines.push(`-XX:ParallelGCThreads=${Math.max(2, Math.min(cpu, 8))}`);
    }
    jvmLines.push('-Dfile.encoding=UTF-8');
    fs.writeFileSync(userArgs, jvmLines.join('\n') + '\n', 'utf8');
    const proc = spawn(javaBin, [`@${path.basename(userArgs)}`, `@${path.relative(SERVER_DIR, argsFile).split(path.sep).join('/')}`, 'nogui'], {
      cwd: SERVER_DIR,
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe']
    });
    serverProcs.set(buildId, proc);
    setProcessPriority(proc.pid, cfg.serverPriority);
    log(`Сервер ${BUILDS[buildId].short}: память ${ram} ГБ, потоков CPU ${cpu || 'авто'}, приоритет ${cfg.serverPriority || 'normal'}`);
    const consoleBuffer = [];
    let consoleTimer = null;
    const flushConsole = () => {
      if (consoleTimer) {
        clearTimeout(consoleTimer);
        consoleTimer = null;
      }
      const batch = consoleBuffer.splice(0);
      if (!batch.length) return;
      const stamp = new Date().toLocaleTimeString('ru-RU');
      fs.appendFileSync(LOG_FILE, batch.map((line) => `[${stamp}] SRV: ${line}`).join('\n') + '\n');
      send('server-console', { buildId, lines: batch });
    };
    const pipe = (chunk) => {
      const text = chunk.toString();
      for (const line of text.split(/\r?\n/)) {
        const value = line.trim();
        if (!value) continue;
        lines.push(value);
        if (lines.length > 500) lines.shift();
        consoleBuffer.push(value);
        if (consoleBuffer.length >= 80) flushConsole();
        else if (!consoleTimer) consoleTimer = setTimeout(flushConsole, 120);
        if (/Done \(/i.test(line)) {
          flushConsole();
          const port = Number(buildConfig(readConfig(), buildId).serverPort) || 25565;
          serverReady.set(buildId, true);
          send('server-ready', { buildId, ip: localAddress(), port });
        }
      }
    };
    proc.stdout.on('data', pipe);
    proc.stderr.on('data', pipe);
    let finished = false;
    const finish = (code) => {
      if (finished) return;
      finished = true;
      flushConsole();
      log(`Сервер ${BUILDS[buildId].short} завершён (код ${code})`);
      if (serverProcs.get(buildId) === proc) serverProcs.delete(buildId);
      serverReady.delete(buildId);
      send('server-exit', { buildId, code });
    };
    proc.on('error', (error) => finish(`ошибка: ${error.message}`));
    proc.on('exit', finish);
    proc.on('close', finish);
    progress('server', 100, 'Сервер запущен');
    return { ok: true, buildId, ip: localAddress(), port: Number(bc.serverPort) || 25565 };
  } catch (error) {
    log(`ОШИБКА СЕРВЕРА: ${error.message}`);
    return { ok: false, error: error.message };
  } finally {
    busy = false;
    send('running', { value: false });
  }
}

function stopServer(id = ACTIVE_BUILD) {
  const proc = serverProcs.get(id);
  if (!isRunning(proc)) return { ok: false, error: 'Сервер не запущен' };
  try { proc.stdin.write('stop\n'); } catch { proc.kill(); }
  setTimeout(() => { if (isRunning(proc)) proc.kill(); }, 8000).unref();
  return { ok: true, buildId: id };
}

function installedState(id) {
  const build = BUILDS[id];
  const buildDir = path.join(BUILDS_DIR, id);
  const gameDir = path.join(buildDir, 'game');
  const serverDir = path.join(buildDir, 'server');
  const runtimeDir = path.join(buildDir, 'runtime');
  const vanillaJson = fs.existsSync(path.join(gameDir, 'versions', build.mc, `${build.mc}.json`));
  const vanillaJar = fs.existsSync(path.join(gameDir, 'versions', build.mc, `${build.mc}.jar`));
  const loaderJson = fs.existsSync(path.join(gameDir, 'versions', build.loaderId, `${build.loaderId}.json`));
  const loaderJar = fs.existsSync(path.join(gameDir, build.loaderLibraryRel));
  const marker = path.join(buildDir, '.modpack-installed');
  const cfg = readConfig();
  return {
    java: fs.existsSync(path.join(runtimeDir, 'java', 'bin', 'java.exe')),
    vanilla: vanillaJson && vanillaJar,
    forge: loaderJson && loaderJar,
    loader: loaderJson && loaderJar,
    modpack: fs.existsSync(marker) && fs.readFileSync(marker, 'utf8').trim() === build.modpack.sha256,
    server: fs.existsSync(path.join(serverDir, buildConfig(cfg, id).lastServerJar || 'nothing.jar'))
  };
}

function getState() {
  const cfg = syncActiveConfig(readConfig());
  const build = activeBuild();
  const ids = Object.keys(BUILDS);
  const servers = {};
  const clients = {};
  const installedByBuild = {};
  for (const id of ids) {
    servers[id] = {
      running: isRunning(serverProcs.get(id)),
      ready: !!serverReady.get(id),
      port: buildConfig(cfg, id).serverPort,
      ip: localAddress(),
      consoleLines: consoleLines(id).length
    };
    clients[id] = isRunning(clientProcs.get(id));
    installedByBuild[id] = installedState(id);
  }
  return {
    config: cfg,
    activeBuild: ACTIVE_BUILD,
    build: buildMeta(build),
    builds: ids.map((id) => buildMeta(BUILDS[id])),
    installed: installedByBuild[ACTIVE_BUILD],
    installedByBuild,
    servers,
    clients,
    serverRunning: servers[ACTIVE_BUILD].running,
    clientRunning: clients[ACTIVE_BUILD],
    busy,
    launcherVersion: app.getVersion(),
    update: launcherUpdate,
    localIp: localAddress(),
    paths: {
      data: DATA_DIR,
      builds: BUILDS_DIR,
      game: GAME_DIR,
      server: SERVER_DIR,
      cache: CACHE_DIR,
      runtime: RUNTIME_DIR,
      logs: LOGS_DIR
    },
    versions: { mc: build.mc, loader: build.loaderVersion, forge: build.loaderType === 'forge' ? build.loaderVersion : '' }
  };
}

function redactSecrets(text) {
  return String(text || '').replace(
    /(token|password|passwd|secret|api[_-]?key)\s*[:=]\s*\S+/gi,
    (_, key) => `${key}=[REDACTED]`
  );
}

function expectedAssetList() {
  const rows = [];
  for (const build of Object.values(BUILDS)) {
    rows.push({
      build: build.id,
      file: build.modpack.fileName,
      sha256: build.modpack.sha256,
      size: build.modpack.size
    });
    rows.push({
      build: build.id,
      file: `temurin${build.javaMajor}-jre.zip`,
      sha256: '',
      size: 0
    });
    if (build.loaderInstallerSha256) {
      rows.push({
        build: build.id,
        file: build.loaderInstallerFile,
        sha256: build.loaderInstallerSha256,
        size: build.loaderInstallerSize || 0
      });
    }
  }
  return rows;
}

function buildDiagnostics() {
  let logTail = '';
  try { logTail = fs.readFileSync(LOG_FILE, 'utf8').split('\n').slice(-250).join('\n'); } catch {}
  return {
    createdUtc: new Date().toISOString(),
    launcher: {
      version: app.getVersion(),
      packaged: app.isPackaged,
      activeBuild: ACTIVE_BUILD,
      update: launcherUpdate
    },
    platform: {
      system: os.platform(),
      release: os.release(),
      arch: os.arch(),
      node: process.versions.node,
      electron: process.versions.electron || ''
    },
    paths: getState().paths,
    expectedAssets: expectedAssetList(),
    installed: getState().installedByBuild,
    logTail: redactSecrets(logTail)
  };
}

async function exportDiagnostics() {
  const payload = buildDiagnostics();
  const text = JSON.stringify(payload, null, 2);
  const outDir = path.join(LOGS_DIR, 'diagnostics');
  fs.mkdirSync(outDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const file = path.join(outDir, `diagnostic-${stamp}.json`);
  fs.writeFileSync(file, text, 'utf8');
  log(`Диагностический отчёт сохранён: ${file}`);
  return { ok: true, file, text };
}

async function verifyLocalFiles() {
  let manifest;
  try {
    manifest = await fetchLauncherManifest();
  } catch (error) {
    return { ok: false, error: error.message, results: [] };
  }
  const rows = [];
  const known = new Map(expectedAssetList().map((row) => [row.file, row]));
  for (const [logical, entry] of Object.entries(manifest.files || {})) {
    if (!/^(java|loader|modpacks)\//.test(logical)) continue;
    const file = path.basename(logical);
    const local = path.join(CACHE_DIR, file);
    const expected = known.get(file);
    const sha = (entry && entry.sha256) || (expected && expected.sha256) || '';
    if (!fs.existsSync(local)) {
      rows.push({ name: file, status: 'missing', sha256: sha });
      continue;
    }
    if (!sha) {
      rows.push({ name: file, status: 'skipped', reason: 'нет контрольной суммы' });
      continue;
    }
    const size = fs.statSync(local).size;
    if (entry && entry.size && size !== Number(entry.size)) {
      rows.push({ name: file, status: 'mismatch', reason: `размер ${size} != ${entry.size}` });
      continue;
    }
    const actual = await sha256File(local);
    rows.push({
      name: file,
      status: actual === sha ? 'ok' : 'mismatch',
      size,
      sha256: actual
    });
  }
  const failed = rows.filter((row) => row.status === 'mismatch').length;
  const missing = rows.filter((row) => row.status === 'missing').length;
  log(`Проверка файлов: ${rows.length - failed - missing} OK, ${failed} повреждено, ${missing} отсутствует`);
  return { ok: failed === 0, checked: rows.length, failed, missing, results: rows };
}

function showMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) createWindow();
  else {
    mainWindow.show();
    mainWindow.focus();
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1060,
    minHeight: 700,
    frame: false,
    icon: path.join(__dirname, 'build', 'icon.ico'),
    backgroundColor: activeBuild().theme === 'ftb-evo' ? '#07161b' : activeBuild().theme === 'deceasedcraft' ? '#0b0c10' : '#e9e3d3',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  mainWindow.webContents.on('console-message', (_, level, message) => {
    if (level >= 2) log(`UI: ${message}`);
  });
  mainWindow.loadFile(path.join(__dirname, 'index.html'));
  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.on('close', (event) => {
    if (!quitting) {
      event.preventDefault();
      mainWindow.hide();
      log('Лаунчер свёрнут в трей');
    }
  });
  mainWindow.on('closed', () => { mainWindow = null; });
}

function refreshTrayMenu() {
  if (!tray) return;
  const buildItems = [];
  for (const id of Object.keys(BUILDS)) {
    buildItems.push({
      label: `${BUILDS[id].short}: ${BUILDS[id].name}`,
      click: () => {
        activateBuild(id);
        showMainWindow();
      }
    });
    buildItems.push({
      label: `  ${isRunning(serverProcs.get(id)) ? 'Остановить' : 'Запустить'} сервер`,
      click: () => {
        activateBuild(id);
        showMainWindow();
        if (isRunning(serverProcs.get(id))) stopServer(id);
        else startServer();
      }
    });
  }
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Открыть лаунчер', click: showMainWindow },
    { label: 'Играть', click: () => { showMainWindow(); launchClient(); } },
    { label: `Проверить обновления (${app.getVersion()})`, click: () => { showMainWindow(); checkLauncherUpdate(false); } },
    { type: 'separator' },
    ...buildItems,
    { type: 'separator' },
    { label: 'Выйти из лаунчера', click: () => { quitting = true; app.quit(); } }
  ]));
}

function createTray() {
  const iconPath = path.join(__dirname, 'build', 'icon.ico');
  const icon = fs.existsSync(iconPath) ? nativeImage.createFromPath(iconPath) : nativeImage.createEmpty();
  tray = new Tray(icon);
  tray.setToolTip(`HBZ Launcher — ${activeBuild().name}`);
  refreshTrayMenu();
  tray.on('double-click', showMainWindow);
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', showMainWindow);
  app.whenReady().then(() => {
    initPaths();
    log(`HBZ Launcher запущен. Папка данных: ${DATA_DIR}`);
    createWindow();
    createTray();
    app.on('activate', showMainWindow);
    setTimeout(() => checkLauncherUpdate(false), 1200);
  });
}

app.on('before-quit', () => { quitting = true; });
app.on('window-all-closed', () => {
  if (!quitting) return;
  for (const proc of serverProcs.values()) proc.kill();
  for (const proc of clientProcs.values()) proc.kill();
  app.quit();
});

ipcMain.handle('get-state', () => getState());
ipcMain.handle('save-config', (_, cfg) => {
  const current = readConfig();
  const next = {
    ...current,
    nickname: cleanNickname(cfg.nickname),
    ram: Math.max(2, Math.min(16, Number(cfg.ram) || 4)),
    serverRam: Math.max(2, Math.min(16, Number(cfg.serverRam) || 4)),
    serverCpu: Math.max(0, Math.min(16, Number(cfg.serverCpu) || 0)),
    serverPriority: ['normal', 'above', 'high'].includes(cfg.serverPriority) ? cfg.serverPriority : 'normal'
  };
  next.builds[ACTIVE_BUILD] = {
    ...buildConfig(current, ACTIVE_BUILD),
    serverIp: String(cfg.serverIp || '').trim(),
    serverPort: Math.max(1, Math.min(65535, Number(cfg.serverPort) || 25565))
  };
  writeConfig(syncActiveConfig(next));
  return getState();
});
ipcMain.handle('set-active-build', (_, id) => activateBuild(id));
ipcMain.handle('install', () => installAll());
ipcMain.handle('repair', () => repairAll());
ipcMain.handle('check-update', () => checkLauncherUpdate(false));
ipcMain.handle('apply-update', async () => applyLauncherUpdate(pendingUpdateManifest || await fetchLauncherManifest()));
ipcMain.handle('launch', () => launchClient());
ipcMain.handle('start-server', () => startServer());
ipcMain.handle('stop-server', (_, id) => stopServer(id || ACTIVE_BUILD));
ipcMain.handle('get-server-props', () => ensureServerProps());
ipcMain.handle('save-server-props', (_, text) => {
  const value = String(text || '');
  fs.writeFileSync(serverPropsPath(), value.endsWith('\n') ? value : value + '\n', 'utf8');
  const match = value.match(/^server-port\s*=\s*(\d+)/m);
  if (match) writeBuildConfig(ACTIVE_BUILD, { serverPort: Math.max(1, Math.min(65535, Number(match[1]) || 25565)) });
  return getState();
});
ipcMain.handle('get-server-console', (_, id) => consoleLines(id || ACTIVE_BUILD).join('\n'));
ipcMain.handle('server-command', (_, payload) => {
  const id = (payload && payload.buildId) || ACTIVE_BUILD;
  const command = typeof payload === 'string' ? payload : (payload && payload.command);
  const proc = serverProcs.get(id);
  if (!isRunning(proc)) return { ok: false, error: 'Сервер не запущен' };
  const value = String(command || '').trim();
  if (!value) return { ok: false, error: 'Пустая команда' };
  const text = value.startsWith('/') ? value.slice(1) : value;
  proc.stdin.write(text + '\n');
  log(`SRV CMD [${BUILDS[id].short}]: ${text}`);
  return { ok: true };
});
ipcMain.handle('open-server-props', () => shell.openPath(ensureServerProps()));
ipcMain.handle('open-folder', (_, target) => {
  const state = getState();
  const mapping = {
    data: state.paths.data,
    builds: state.paths.builds,
    game: state.paths.game,
    server: state.paths.server,
    cache: state.paths.cache,
    runtime: state.paths.runtime,
    logs: state.paths.logs
  };
  return shell.openPath(mapping[target] || state.paths.data);
});
ipcMain.handle('get-logs', () => {
  try { return fs.readFileSync(LOG_FILE, 'utf8').split('\n').slice(-250).join('\n'); }
  catch { return ''; }
});
ipcMain.handle('export-diagnostics', () => exportDiagnostics());
ipcMain.handle('verify-files', () => verifyLocalFiles());
ipcMain.on('window-minimize', () => BrowserWindow.getFocusedWindow()?.minimize());
ipcMain.on('window-toggle-maximize', () => {
  const win = BrowserWindow.getFocusedWindow();
  if (!win) return;
  if (win.isMaximized()) win.unmaximize();
  else win.maximize();
});
ipcMain.on('window-close', () => BrowserWindow.getFocusedWindow()?.close());
