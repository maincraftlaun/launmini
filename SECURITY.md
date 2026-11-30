# Security policy

## Поддерживаемые версии

| Версия | Статус |
|---|---|
| 1.1.5 | Актуальная, поддерживается |
| < 1.1.5 | Не поддерживается — обновляйся |

## Как проверить скачанный файл

В репозитории есть `SHA256SUMS` и `release-assets/manifest.json`. Проверка в PowerShell:

```powershell
$asset = "HBZ_Launcher_Setup_1.1.5.exe"
$expected = (Get-Content .\SHA256SUMS | Where-Object { $_ -match "  $asset$" }).Split("  ")[0]
$actual = (Get-FileHash .\$asset -Algorithm SHA256).Hash.ToLowerInvariant()
if ($actual -eq $expected) { "OK" } else { throw "SHA-256 не совпал" }
```

Для файлов из `manifest.json` используй `py tools/validate_manifest.py` — он сверит хэши, размеры и наличие всех записей.

## Подпись кода

Сейчас релиз **не подписан** (коммиты и артефакты unsigned). Это известный пробел. Планируемый порядок работ:

1. Включить Authenticode-подпись для обоих `.exe` в сборочном скрипте.
2. Публиковать отдельный `.sig` (Sigstore/cosign) для `manifest.json` и архивов модпаков.
3. Включить проверку подписи в `tools/download_assets.py` как опциональный strict-режим.

Пока подпись не внедрена, единственный источник доверия — SHA-256 из этого репозитория и HTTPS GitHub Releases.

## Сообщить об уязвимости

- Лучше: [GitHub Security Advisory](https://github.com/maincraftlaun/launmini/security/advisories/new) (приватное сообщение).
- Или обычный issue с меткой `security` — **не публикуй** токены, ключи и персональные данные.

Ожидаемый ответ: до 7 дней. Пожалуйста, приложи версию лаунчера, ОС, шаги воспроизведения и diagnostic bundle из `tools/collect_diagnostics.py`.
