# Changelog

Все значимые изменения проекта фиксируются здесь. Формат: [Keep a Changelog](https://keepachangelog.com/ru/1.1.0/), версии по [SemVer](https://semver.org/lang/ru/).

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
