# Changelog

Все значимые изменения проекта фиксируются здесь. Формат: [Keep a Changelog](https://keepachangelog.com/ru/1.1.0/), версии по [SemVer](https://semver.org/lang/ru/).

## [1.1.6] — 2026-11-30

Полная пересборка лаунчера: новый NSIS-установщик, портативная версия и `app.asar` собраны из исходников `launcher/`. Игровые ассеты не менялись.

### Added
- `launcher/` — исходный код Electron-лаунчера, извлечённый из `app.asar` установленной версии 1.1.5: `main.js`, `renderer.js`, `preload.js`, `index.html`, `styles.css`, ресурсы и 7-Zip.
- Встроенные кнопки «Проверить файлы» и «Сохранить диагностику» во вкладке «Журнал».
- `tools/build_launcher.py` — сборка и проверка `dist/app.asar` через `npx @electron/asar`.
- `tools/package_launcher.py` — сборка портативной версии из уже установленного Electron-рантайма.
- `tools/apply_asar_patch.py` — безопасная установка `app.asar` из релиза с проверкой SHA-256 и бэкапом.
- `tools/sign_release.py` — подготовка Authenticode-подписи (требует сертификат; в репозитории его нет).
- `docs/LAUNCHER_SOURCE.md`, `docs/PACKAGING.md`, `docs/SIGNING.md`.
- `build/installer.nsi` и `tools/build_installer.py` — полная сборка NSIS-установщика (NSIS 3.13) из переиспользованного Electron-рантайма.
- Пересобранные релизные ассеты: `HBZ_Launcher_Setup_1.1.6.exe` (SHA-256 `7a3a2bcf…`), `launcher__HBZ_Launcher.exe` (SHA-256 `d96364e5…`), `launcher__app.asar` (SHA-256 `f141a5a1…`). Манифест перегенерирован, `launcherVersion` = `1.1.6`.
- Исправлен встроенный автоапдейт: теперь он скачивает и заменяет **и** `HBZ_Launcher.exe`, **и** `resources/app.asar` (иначе код оставался старым при новом exe). Оба файла проверяются по SHA-256, перед заменой делаются `.bak`.

### Changed
- Иконки навигации переведены на inline SVG, добавлены `aria-current`, `aria-live` и ограничение длины журнала.
- Версия в `launcher/package.json` поднята с `1.1.5` до `1.1.6`.
- `tools/sync_manifest.py` теперь берёт версию из newest `HBZ_Launcher_Setup_X.Y.Z.exe`, переспрашивает GitHub API с cache-buster'ом и поддерживает `--version` override.
- Расширены `NOTICE.md` (Electron, 7-Zip), `README.md` и CI (проверка синтаксиса JS лаунчера).

## [1.1.5] — 2026-11-29

### Added
- Установщик `HBZ_Launcher_Setup_1.1.5.exe` и портативная версия `launcher__HBZ_Launcher.exe`.
- Сборка кэша Minecraft одним архивом `minecraft-bundle.zip` вместо 8427 мелких файлов.
- Модпаки: `DeceasedCraft Beta-5.10.161`, `FTB-Evolution-2-RU`, `HotBloxZombies v3.0`.
- JRE: Temurin 17 и Temurin 25; загрузчики Forge 1.20.1 (47.4.0 / 47.4.28) и NeoForge 26.1.2.121.
- `manifest.json` с SHA-256 и размерами файлов.

### Changed
- Недостающие файлы кэша докачиваются напрямую из официальных источников Minecraft.

### Infrastructure (добавлено в этом репозитории 2026-11-30)
- `tools/sync_manifest.py` — генерация `manifest.json`, `update-manifest.json` и `SHA256SUMS` из метаданных GitHub Release.
- `tools/validate_manifest.py` — локальная и удалённая проверка целостности манифеста.
- `tools/download_assets.py` — загрузка с возобновлением через HTTP Range и проверкой SHA-256.
- `tools/collect_diagnostics.py` — сбор диагностическогоbundle без переменных окружения и секретов.
- CI-проверка манифеста и контрольных сумм в `.github/workflows/validate-assets.yml`.
- Документация: README, SECURITY.md, docs/UI_GUIDELINES.md, docs/AUTOMATION.md, docs/RELEASE_PROCESS.md.

[1.1.5]: https://github.com/maincraftlaun/launmini/releases/tag/hbz-1.1.5
