# NOTICE — сторонние компоненты

Репозиторий `launmini` публикует готовые бинарные файлы. Лицензия `LICENSE` распространяется только на собственные скрипты, конфигурацию и документацию этого репозитория. Ниже — компоненты, поставляемые в релизе `hbz-1.1.5`.

| Компонент | Ассет в релизе | Происхождение | Лицензия / статус |
|---|---|---|---|
| HBZ Launcher (EXE) | `HBZ_Launcher_Setup_1.1.5.exe`, `launcher__HBZ_Launcher.exe` | maincraftlaun | Проприетарный бинарник; исходники не опубликованы |
| Кэш Minecraft | `minecraft-bundle.zip` | Официальные серверы Minecraft / Mojang | Собственность Mojang/Microsoft; используется по [Minecraft EULA](https://aka.ms/MinecraftEULA) |
| Манифест версий | `minecraft__version_manifest_v2.json` | `piston-meta.mojang.com` | Данные Mojang |
| JRE 17 / 25 | `java__temurin17-jre.zip`, `java__temurin25-jre.zip` | [Eclipse Temurin / Adoptium](https://adoptium.net/) | GPL-2.0-with-classpath-exception |
| Forge 1.20.1 | `loader__forge-1.20.1-47.4.0-installer.jar`, `loader__forge-1.20.1-47.4.28-installer.jar` | [Minecraft Forge](https://files.minecraftforge.net/) | LGPL-2.1 (проверять в комплекте дистрибутива) |
| NeoForge 26.1.2.121 | `loader__neoforge-26.1.2.121-installer.jar` | [NeoForge](https://neoforged.net/) | LGPL-2.1 (проверять в комплекте дистрибутива) |
| Модпак DeceasedCraft | `modpacks__DeceasedCraft_Beta-5.10.161.zip` | CurseForge / автора модпака | Лицензии входят в состав архива |
| Модпак FTB Evolution 2 RU | `modpacks__FTB-Evolution-2-RU.zip` | CurseForge / FTB | Лицензии входят в состав архива |
| Модпак HotBloxZombies | `modpacks__HotBloxZombies_v3.0.rar` | CurseForge / автора модпака | Лицензии входят в состав архива |
| Упаковщик установщика | встроен в EXE | [Nullsoft Install System 3.04](https://nsis.sourceforge.io/) | zlib/libpng-подобная лицензия NSIS |
| Каркас лаунчера | `HBZ Launcher.exe` | [Electron](https://www.electronjs.org/) | MIT; тексты лицензий включены в установку (`LICENSE.electron.txt`, `LICENSES.chromium.html`) |
| Распаковка архивов | `tools/7z.exe`, `tools/7z.dll` | [7-Zip](https://www.7-zip.org/) | LGPL / GPL; компонент уже входил в релиз |

Если ты разработчик/modpack-автор и хочешь уточнить или изменить условия распространения своего архива — открой issue в этом репозитории.
