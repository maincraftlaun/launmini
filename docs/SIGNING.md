# Политика подписи релизов

## Текущее состояние

Релиз `hbz-1.1.5` **не подписан**. На ПК, где выполнялась доработка, нет сертификата кода (`Cert:\CurrentUser\My` и `Cert:\LocalMachine\My`), `signtool.exe`, `makensis` и `cosign`. Поэтому подпись не может быть применена автоматически — подготовлены только инструменты и инструкции.

Пока подписи нет, источник доверия — HTTPS GitHub Releases + `SHA256SUMS` + `release-assets/manifest.json`.

## 1. Authenticode (обязательный минимум)

Нужен сертификат Code Signing (OV/EV) с закрытым ключом. Рекомендуется EV: он сразу даёт репутацию в SmartScreen.

```powershell
# Список доступных сертификатов
Get-ChildItem Cert:\CurrentUser\My | Where-Object { $_.HasPrivateKey } |
  Select-Object Subject,NotAfter,Thumbprint

# Подпись через сертификат из хранилища
py tools/sign_release.py --file "dist\HBZ-Launcher-portable\HBZ Launcher.exe" --thumbprint <SHA1>

# Подпись через PFX (пароль НЕ пишется в аргументах)
$env:HBZ_SIGNING_PASSWORD = Read-Host "Пароль PFX" -AsSecureString
# precaution: use ConvertFrom-SecureString only for storage; for the script export plainly in-process
$plain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR(
  [Runtime.InteropServices.Marshal]::SecureStringToBSTR($env:HBZ_SIGNING_PASSWORD))
$env:HBZ_SIGNING_PASSWORD = $plain
py tools/sign_release.py --file "dist\HBZ-Launcher-portable\HBZ Launcher.exe" --pfx "cert.pfx"
```

Скрипт сам находит `signtool.exe` из Windows Kits 10, подписывает SHA-256 с timestamp и проверяет результат через `signtool verify /pa`.

## 2. Sigstore / cosign (желательно)

Подписывать нужно `manifest.json` и `app.asar` — маленькие файлы, которые легко проверить:

```powershell
cosign sign-blob --yes release-assets/manifest.json --output-signature manifest.json.sig
cosign sign-blob --yes dist/app.asar --output-signature app.asar.sig
cosign verify-blob release-assets/manifest.json --signature manifest.json.sig --certificate manifest.json.pem
```

Для публичных репозиториев можно использовать keyless-режим через GitHub OIDC. Секреты в репозиторий не кладутся.

## 3. Что делать после подписи

1. Пересобрать манифест: `py tools/sync_manifest.py --repo maincraftlaun/launmini --tag hbz-X.Y.Z`.
2. Загрузить `.sig`/`.pem` как ассеты релиза.
3. Добавить проверку подписи в `tools/download_assets.py` как опциональный strict-режим.
4. Обновить `SECURITY.md` и снять статус «unsigned».

## Проверка пользователем

```powershell
Get-AuthenticodeSignature "C:\Program Files\HBZ Launcher\HBZ Launcher.exe" |
  Select-Object Status,StatusMessage,SignerCertificate
```
