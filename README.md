# HBZ Launcher

Лаунчер и сборка для Minecraft: установщик, портативная версия, кэш Minecraft одним архивом и набор модпаков.

> Исходный код лаунчера извлечён из установленного приложения и лежит в [`launcher/`](launcher/) (Electron + JS). Инструкции по сборке — в [docs/LAUNCHER_SOURCE.md](docs/LAUNCHER_SOURCE.md). Полный NSIS-установщик собирается командой `py tools/build_installer.py` (см. [docs/PACKAGING.md](docs/PACKAGING.md)).

## Скачать

| Тип | Файл | Размер |
|---|---|---:|
| Установщик (пересобран) | [HBZ_Launcher_Setup_1.1.6.exe](https://github.com/maincraftlaun/launmini/releases/download/hbz-1.1.5/HBZ_Launcher_Setup_1.1.6.exe) | 112 МБ |
| Портативная версия (пересобрана) | [launcher__HBZ_Launcher.exe](https://github.com/maincraftlaun/launmini/releases/download/hbz-1.1.5/launcher__HBZ_Launcher.exe) | 239 МБ |
| Все файлы релиза | [hbz-1.1.5](https://github.com/maincraftlaun/launmini/releases/tag/hbz-1.1.5) | — |

Лаунчер **полностью пересобран** как версия **1.1.6**: новый NSIS-установщик, портативная версия и `app.asar` собраны из исходников `launcher/`. Игровые ассеты (Java, модпаки, `minecraft-bundle.zip`) не менялись и остаются в том же релизе.

Кэш Minecraft загружается одним архивом `minecraft-bundle.zip` (~1.37 ГБ) вместо 8427 мелких файлов. Недостающие файлы докачиваются с официальных источников Mojang.

## Состав релиза 1.1.6

- **Java:** Temurin 17 и Temurin 25 (JRE, zip).
- **Загрузчики:** Forge `1.20.1-47.4.0`, Forge `1.20.1-47.4.28`, NeoForge `26.1.2.121`.
- **Модпаки:** DeceasedCraft `Beta-5.10.161`, FTB Evolution 2 RU, HotBloxZombies `v3.0`.
- **Метаданные:** `manifest.json` с SHA-256 и размерами всех файлов, `update-manifest.json` для самого лаунчера, `SHA256SUMS`.
- **Обновление кода:** `launcher__app.asar` — исправленный код лаунчера, который можно заменить в установленной программе без переустановки.

Подробности — в [CHANGELOG.md](CHANGELOG.md). Точные хэши и размеры — в [release-assets/manifest.json](release-assets/manifest.json) и [SHA256SUMS](SHA256SUMS).

## Требования

- Windows 10/11 (64-bit); установщик собран NSIS, поэтому старые версии Windows могут работать, но не гарантируются.
- Доступ в интернет при первой загрузке кэша/модпаков.
- Свободное место: минимум ~2 ГБ под кэш, плюс ~0.5–0.7 ГБ на каждый модпак.
- Для Forge 1.20.1 используй Java 17; для сборок NeoForge 26.x — Java 25. Точные требования смотри в описании конкретного модпака.

## Проверка скачанных файлов

```powershell
# Проверить все файлы из manifest.json (скачает недостающие во временную папку .cache)
py tools/validate_manifest.py
py tools/download_assets.py --dest .cache

# Или проверить один файл вручную по SHA256SUMS
Get-FileHash .\HBZ_Launcher_Setup_1.1.6.exe -Algorithm SHA256
```

`tools/download_assets.py` умеет продолжать прерванную загрузку через HTTP Range и проверяет SHA-256 до того, как считать файл готовым. Проверить уже скачанные файлы на диске можно так:

```powershell
py tools/verify_assets.py --dest .cache
```

Подробнее — [SECURITY.md](SECURITY.md) и [FAQ](docs/FAQ.md).

## Обновление и откат

1. Перед обновлением скопируй папку с профилями/модпаками лаунчера.
2. Установи новую версию поверх старой или запусти портативный `.exe`.
3. Если что-то пошло не так, восстанови копию и верни предыдущий `.exe` из старого релиза.
4. При расхождении хэшей повторно скачай файл — докачивать "по кускам" можно через `tools/download_assets.py`.

## Диагностика

```powershell
py tools/collect_diagnostics.py --log-dir "$env:APPDATA\HBZ Launcher\logs"
```

Скрипт создаст `diagnostic-<дата>.json` и `.zip` с версиями, хэшем манифеста и хвостами логов. Секреты и переменные окружения не собираются. Что именно включать в отчёт — [docs/DIAGNOSTICS.md](docs/DIAGNOSTICS.md).

В самом лаунчере есть кнопки «Проверить файлы» и «Сохранить диагностику» на вкладке «Журнал» — они работают через те же проверки, но без запуска Python. Чтобы получить эти кнопки в уже установленной программе, скачай `launcher__app.asar` из релиза и замени файл по инструкции в [docs/PACKAGING.md](docs/PACKAGING.md).

## Для разработчиков

```powershell
# Перегенерировать манифест из GitHub Release (после выгрузки новых ассетов)
py tools/sync_manifest.py --repo maincraftlaun/launmini --tag hbz-1.1.5

# Проверить локально и сравнить с релизом на GitHub
py tools/validate_manifest.py --check-remote

# Собрать диагностический bundle
py tools/collect_diagnostics.py
```

Порядок выпуска релиза описан в [docs/RELEASE_PROCESS.md](docs/RELEASE_PROCESS.md). Исходники лаунчера и сборка `app.asar` — [docs/LAUNCHER_SOURCE.md](docs/LAUNCHER_SOURCE.md). Рекомендации по UI — [docs/UI_GUIDELINES.md](docs/UI_GUIDELINES.md); интерактивный прототип — [docs/UI_PROTOTYPE.md](docs/UI_PROTOTYPE.md) и `web/`. Автоматизация через MCP/агентов — [docs/AUTOMATION.md](docs/AUTOMATION.md). Правила участия — [CONTRIBUTING.md](CONTRIBUTING.md).

## Лицензия

Собственные скрипты и документация — [MIT](LICENSE). Бинарники, JRE, Forge/NeoForge и модпаки — сторонние компоненты, см. [NOTICE.md](NOTICE.md).
