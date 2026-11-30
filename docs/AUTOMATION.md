# Автоматизация: MCP-серверы и агенты

Все проекты ниже проверены через GitHub API 30.11.2026 и имеют **≥ 10 000 звёзд**. Проекты с меньшим числом звёзд не скачивались и не рекомендуются.

## MCP-серверы

| Проект | Звёзд | Зачем HBZ Launcher |
|---|---:|---|
| [github/github-mcp-server](https://github.com/github/github-mcp-server) | 34 859 | Генерация release notes из коммитов/PR, создание issue по провальным проверкам, работа с ассетами релиза. |
| [modelcontextprotocol/servers](https://github.com/modelcontextprotocol/servers) | 92 372 | Шаблон собственного сервера: `list_modpacks`, `validate_jre_zip`, проверка манифеста. |
| [microsoft/playwright-mcp](https://github.com/microsoft/playwright-mcp) | 40 339 | Агентские E2E-проверки страницы скачивания и UI будущего лаунчера. |
| [microsoft/playwright](https://github.com/microsoft/playwright) | 101 379 | Скриншот-регрессия и детерминированные E2E-тесты. |
| [modelcontextprotocol/python-sdk](https://github.com/modelcontextprotocol/python-sdk) | 25 012 | Реализация кастомного MCP-сервера на Python. |
| [modelcontextprotocol/inspector](https://github.com/modelcontextprotocol/inspector) | 11 390 | Проверка контракта кастомного MCP-сервера перед релизом. |

## Агенты и skills

| Проект | Звёзд | Зачем |
|---|---:|---|
| [obra/superpowers](https://github.com/obra/superpowers) | 330 341 | Оформить release/QA-процедуры как повторяемые `SKILL.md`. |
| [github/awesome-copilot](https://github.com/github/awesome-copilot) | 41 685 | Паттерны инструкций для поддержания README и документации. |
| [openai/openai-agents-python](https://github.com/openai/openai-agents-python) | 30 947 | QA-агент с guardrails для проверки содержимого модпак-архивов. |
| [langchain-ai/langchain](https://github.com/langchain-ai/langchain) | 150 182 | Агент-помощник по документации и известным ошибкам. |

### Осторожно

- `microsoft/autogen` (61 964) — **архивирован**, использовать только как идею.
- `QwenLM/Qwen-Agent` (17 295) — последний push 2026-03-04, считается неактивным.
- У `anthropics/skills` и `anthropics/claude-code` GitHub API не показывает лицензию; у `modelcontextprotocol/servers`, TypeScript SDK и inspector — `NOASSERTION`. Перед копированием кода проверь `LICENSE` вручную.

## Пример конфигурации

Файл [mcp-config.example.json](../mcp-config.example.json) содержит пример подключения:

- GitHub MCP через Docker (нужен `GITHUB_PERSONAL_ACCESS_TOKEN`);
- filesystem MCP для каталога релиза;
- Playwright MCP для E2E;
- локальный кастомный сервер на базе Python SDK.

Секреты в конфиг **не пишутся** — используй переменные окружения.

## Типовой сценарий после выгрузки ассетов

1. GitHub MCP читает коммиты и черновик релиза → генерирует `CHANGELOG.md`.
2. `tools/sync_manifest.py` обновляет манифест и контрольные суммы.
3. `tools/validate_manifest.py --check-remote` сравнивает локальные данные с GitHub.
4. Playwright MCP проверяет, что страница релиза открывается и ссылки ведут к нужным файлам.
5. QA-агент проверяет целостность архивов (что внутри `.zip`/`.rar` есть ожидаемые папки) перед публикацией.
