# Сборка и доставка обновлённого лаунчера

Лаунчер пересобран полностью как версия **1.1.6**. Оригинального `electron-builder`-скрипта в релизе не было, поэтому используется собственный `build/installer.nsi` и NSIS 3.13. Electron-рантайм переиспользуется из уже установленной версии 1.1.5 — он не менялся.

## Вариант A — полный NSIS-установщик (рекомендуется)

```powershell
py tools/build_installer.py
```

Скрипт за один запуск:
1. собирает `dist/app.asar` из `launcher/` через `tools/build_launcher.py`;
2. собирает `dist/HBZ-Launcher-portable` через `tools/package_launcher.py`;
3. компилирует `dist/HBZ_Launcher_Setup_1.1.6.exe` через `makensis.exe`.

Готовый установщик загружен в релиз `hbz-1.1.5`:

| Файл | SHA-256 | Размер |
|---|---|---:|
| `HBZ_Launcher_Setup_1.1.6.exe` | `7a3a2bcf296c83fd6881f4c4a5e6fdd1599bd3cd4a0fe235555580f4db2761be` | 116 864 594 |
| `launcher__HBZ_Launcher.exe` | `d96364e598d26f86e6304179e56f8d815d6d39968f1241d5a00fc8ec73e3a298` | 250 417 152 |
| `launcher__app.asar` | `f141a5a1d2f468102b232ae4f9ddd02d63500672d68c796945db6ab753b475da` | 2 639 852 |

Тихая установка/удаление:

```powershell
& '.\dist\HBZ_Launcher_Setup_1.1.6.exe' /S
& 'C:\Program Files\HBZ Launcher\Uninstall HBZ Launcher.exe' /S
```

Установщик пишет x64-ветку реестра (`SetRegView 64`) и ставит программу в `C:\Program Files\HBZ Launcher`.

## Вариант B — патч `app.asar`

Самый маленький обновляемый файл. Если менять установщик не нужно:

```powershell
py tools/apply_asar_patch.py --dry-run
py tools/apply_asar_patch.py --install-dir "C:\Program Files\HBZ Launcher"
```

Скрипт:
1. читает `launcher/app.asar` из манифеста релиза;
2. скачивает ассет и сверяет SHA-256 **до** замены;
3. создаёт `app.asar.bak`, если его ещё нет;
4. копирует файл в `resources/app.asar`;
5. печатает команду отката.

Если нужны права администратора — запусти PowerShell «от имени администратора».

## Вариант C — портативная сборка

```powershell
py tools/build_launcher.py
py tools/package_launcher.py --zip
```

Результат — `dist/HBZ-Launcher-portable.zip` с полным содержимым `C:\Program Files\HBZ Launcher`, но с обновлённым кодом. Распаковка в любую папку → запуск `HBZ Launcher.exe`.

## Подпись

Подпись пока не применена: на ПК нет сертификата Code Signing. Готовый скрипт `tools/sign_release.py` и инструкции — в [SIGNING.md](SIGNING.md).

## Проверка после установки

1. Запустить лаунчер.
2. Открыть «Журнал».
3. Нажать «Проверить файлы» — все локальные JRE/загрузчики/модпаки должны быть `OK` (отсутствующие файлы помечаются `ОТСУТСТВУЕТ`, это не ошибка до установки сборки).
4. Нажать «Сохранить диагностику» — файл появится в `%APPDATA%\HBZ Launcher\data\logs\diagnostics\`.

## Версионирование

`package.json` в `launcher/` содержит `1.1.6`. При следующем патче подними версию и в `build/installer.nsi` (`APP_VERSION`) — иначе встроенная проверка обновлений будет считать лаунчер актуальным. После изменения ассетов перегенерируй метаданные:

```powershell
py tools/sync_manifest.py
py tools/validate_manifest.py --check-remote
```
