# Как участвовать

Спасибо за интерес к HBZ Launcher! Ниже — краткие правила для этого репозитория.

## Перед началом

- Прочитай [README.md](README.md), [SECURITY.md](SECURITY.md) и [docs/RELEASE_PROCESS.md](docs/RELEASE_PROCESS.md).
- Исходники JS-кода лаунчера лежат в `launcher/` (извлечены из `app.asar`). Правила сборки — [docs/LAUNCHER_SOURCE.md](docs/LAUNCHER_SOURCE.md). Сборочного скрипта NSIS для `.exe` в репозитории нет.

## Сообщить об ошибке

1. Проверь [FAQ](docs/FAQ.md).
2. Собери диагностику:
   ```powershell
   py tools/collect_diagnostics.py --log-dir "$env:APPDATA\HBZ Launcher\logs"
   ```
3. Создай issue по шаблону **Bug report** и приложи `diagnostic-*.zip`.

## Предложить улучшение

Используй шаблон **Feature request**. Укажи, какой сценарий пользователя улучшается и какие файлы/ассеты затрагиваются.

## Изменение инструментов или документации

1. Сделай fork и ветку от `main`.
2. Не редактируй `manifest.json`, `update-manifest.json` и `SHA256SUMS` вручную — они генерируются `tools/sync_manifest.py`.
3. После правок запусти:
   ```powershell
   py -m unittest discover -s tests -t .
   py tools/validate_manifest.py
   py tools/validate_manifest.py --check-remote
   ```
4. Открой PR. CI должен быть зелёным.

## Формат коммитов

Короткая строка в императиве, например:

- `Fix release manifest size fields`
- `Add resume-capable downloader`
- `Document UI guidelines`

## Лицензия

PR с собственными скриптами/документацией считается переданным под [MIT](LICENSE). Сторонние материалы — по [NOTICE.md](NOTICE.md).
