# Xpace

PC care and system information for Windows: health check, junk cleaning, disk space,
drivers, startup programs and apps, in the spirit of CCleaner, TreeSize and Driver Booster, plus
hardware information, live sensors and benchmarks in the spirit of AIDA64. Installed as a regular
Windows application, with no kernel driver; administrator rights only for the actions that need them. 🇧🇷
[Português](#português) · 🇪🇸 [Español](#español)

Made by **[Skale Club](https://skale.club)**. Xpace now includes what used to be
[Xcare](https://github.com/Skale-Club/xcare) and [Xpecs](https://github.com/Skale-Club/xpecs).

## Availability

Windows setup packages are published through [Releases](https://github.com/Skale-Club/xpace/releases).
Use `Xpace-Setup.exe` for new installations; the standalone signed executable is an internal update payload.
See [internal update details](docs/INTERNAL_UPDATES.md) for the update endpoint and release process.

Once running, the app updates itself: it checks GitHub Releases when it opens and every 6 hours,
downloads a newer signed version in the background and installs it when you close the app. The
version button at the foot of the sidebar opens the updates panel, with **Check now** and
**Restart now**. Your settings and app data are kept.

## Run it

Run `Xpace-Setup.exe`, then open **Xpace** from the Start Menu or Desktop shortcut.
Setup installs for the current Windows user, registers **Xpace** in **Settings → Apps → Installed apps**
and provides a standard uninstaller. Setup checks the Microsoft Edge WebView2 Runtime dependency.

Settings and data live in `%LOCALAPPDATA%\club.skale.xpace`, independently of the program folder:
`xpace.json` (language and recent scans), `reports`, `exports`, `driver-backup` and `startup-backup`.
On first run, legacy `Data` contents beside the old executable are imported without overwriting
newer files; originals are kept as a migration backup. New builds do not use portable storage.
Uninstall from Windows Settings; app data is retained unless you explicitly choose to delete it.

Language: the selector at the bottom left (English, Português, Español). The badge at the top right
says whether Xpace runs as administrator; pages with actions that need it offer **Restart as
administrator**.

## Pages

| Group | Page | What it does |
|---|---|---|
| PC care | Overview | Shows prioritized read-only checks with evidence, impact, next steps and explicit criteria. Partial or unavailable readings remain visible. Cleanup opportunities, startup count, uptime and power choice are context; no synthetic health score is assigned. |
| | Cleaner | Scans and shows the size of each category, then deletes only what you ticked, after a confirmation. |
| | Disk space | Which folders and files take the space on a drive: search box, your folders, recent scans and drives; folder tree with a treemap, largest files, file types; Recycle Bin or reviewed permanent deletion. |
| | Duplicates | Finds identical file contents inside a chosen folder and its subfolders; review grouped copies, keep at least one per group and move selected extras to the Recycle Bin. |
| | Startup | Turns programs that start with Windows on and off. |
| | Apps | Programs found in supported uninstall registry entries, with size/date when provided; opens the program's own uninstaller. |
| | Drivers | Devices with problems, driver updates from Windows Update, the graphics driver with a link to its maker's app, every installed driver, and a backup of all of them. |
| | Optimize | Power plan (including adding Ultimate Performance) and shortcuts to Windows' own tools: repair system files (DISM + SFC), restore point, optimize drives, visual effects, Game Mode, Storage Sense, Windows Update, Task Manager, Disk Cleanup, Device Manager. |
| Hardware | Hardware | Summary and one tab per part: processor, motherboard, memory, graphics, storage, network, operating system. |
| | Sensors | Available live readings with current, min, max and a 60-second graph. |
| | Benchmarks | Memory read, write, copy and latency; CPU integer and floating point, single thread and all threads; stress test. |
| Tools | Force Delete | Reviews explicitly selected local files/folders, identifies blocking apps, deletes reviewed items, optionally terminates eligible apps or schedules removal at restart. |

## Cleaning behavior

- Categories cover caches, temporary files and diagnostic leftovers: temp folders, thumbnail cache,
  error reports, Windows Update downloads, Delivery Optimization, memory dumps and browser caches
  (Chrome, Edge, Brave, Opera, Firefox). Browser categories target cache directories, not password,
  cookie or history databases.
- Temp folders keep anything from the last 24 hours, to reduce interference with current work.
- File-based categories delete the scanned files within their allowed roots, skipping
  links/junctions and files they cannot delete. Close relevant apps before scanning so caches are
  less likely to change or stay locked.
- Shader caches and the Recycle Bin are off by default. Rebuilding shaders may delay a game's next
  launch. The Recycle Bin action empties the bin through Windows at execution time, including items
  added after the scan; it is not a per-file scan snapshot. Deletion is permanent.
- Clearing browser caches can remove offline cached website resources. The next visit may need to
  download them again.

## Disk space

To pick what to scan, type or paste a path in the search box (it completes folder names like
Explorer's address bar; `~` and `%VARIABLES%` work), or type part of a folder's name to find it
anywhere on your local drives. ↑ ↓ choose, **Enter** scans, **Tab** goes into the folder, and
**Ctrl+L** brings the box back from any page. **Browse…** opens Windows' folder picker, and you can
also click one of your folders (Desktop, Documents, Downloads…), a recent scan, a drive, or drop a
folder from Explorer on the window. The first name search builds a list of folder names in the
background (up to 250,000 folders or 45 seconds); results appear right away and fill in as it goes.

The tabs move between **Scan**, **Folders**, **Largest files** (the 250 largest of the scan) and
**File types**. Click a folder (in the tree or in the treemap) to open it; the trail above the
treemap leads back up. Double-click a row, or use its arrow button, to show it in Explorer.
**Export CSV** saves the current list. **Rescan** reads the same place again.

Drag the right edge of any column header to change its width, including the size
bar and the last column. Each tab remembers its own widths when folders expand or
the app reopens. Wider tables scroll horizontally. You can also focus a divider
with Tab and use Left/Right (Shift for larger steps); Home sets the minimum width.

How it counts:

- Sizes are file sizes, as Explorer's "Size" shows them, not the space allocated on disk.
  Compressed files and OneDrive files that are online-only count at their full size.
- Junctions and symbolic links to folders are listed but not followed, so nothing is counted twice
  and a link can't take the scan outside the chosen folder. OneDrive and other cloud folders are
  scanned.
- Folders Windows doesn't let a normal user read (for example `System Volume Information`) are
  marked and count as empty. Running Xpace as administrator reads more of them.
- Hard links count once per name, as in Explorer.

Scanning only reads. Deleting happens only for what you select and confirm, in **Folders** and
**Largest files**:

- Tick the box on a row (or several), or use a row's trash button. A bar shows how many items and
  how much space are selected.
- **Move to Recycle Bin** is the default and can be undone from the Bin. If something is too big
  for the Bin, Windows asks before deleting it for good.
- **Delete permanently…** first reviews the selection: files, folders, total size and which apps
  have the files open. Then you choose to delete, to **close those apps and delete** (only apps that
  are safe to close), or to **delete at the next restart** (needs administrator). This is the same
  reviewed engine as [Force Delete](#force-delete): every item is checked again just before it is
  deleted, and anything that changed since the review is kept.
- Protected: the scanned folder itself, drive roots, Windows, Program Files, ProgramData, your
  profile folders themselves (Desktop, Documents, Downloads… but not what is inside them), system
  files such as `pagefile.sys`, junctions and links, and hard-linked files. Only items inside the
  scanned folder can be deleted.
- After deleting, the tree, the treemap and the largest files update without a rescan, and the
  summary shows the space freed. File types only drop deleted files until the next scan.

## Duplicates

Open **Duplicates**, paste a full local folder path or choose **Browse…**, and select
**Find duplicates**. Files are grouped by size, a content sample and full SHA-256, so names
and extensions can differ. Search only reads files and can be cancelled. Empty files,
hard links, symbolic links/junctions, offline cloud files and protected files are excluded.
Unreadable items are skipped. Searches stop at 250,000 entries and label partial results.

Results show every copy's path, groups, extra copies and potential recoverable size. Filter
by name/path and review pages of groups. Nothing is selected automatically. **Select extra
copies** keeps the first path in each group; review those choices or select copies manually.
At least one copy per group must stay unselected. Up to 5,000 copies can be removed per operation.

**Move to Recycle Bin** asks for confirmation with the selected paths. Xpace verifies file
identity and contents again, compares bytes, and holds an unchanged surviving copy open
while processing each group. Changed, unavailable or locked files are kept and reported.
Successful removals update the results. Windows may ask before permanent deletion if a file
cannot go into the Bin. Space is only reclaimed on disk after the Bin is emptied; displayed
sizes are logical file sizes, not allocated space.

## Drivers

Drivers come only from **Windows Update**: the same signed drivers Windows offers in *Optional
updates*. Xpace never downloads drivers from other sites.

- **Devices with problems** lists what Device Manager marks with a warning, with the reason (no
  driver installed, disabled, stopped after a problem…). Disabled and disconnected devices are
  listed but do not create active-device alerts in Overview.
- **Search for updates** asks Windows Update (10 to 60 seconds, no administrator needed). Tick the
  updates and **Install**: Xpace, running as administrator, first creates a restore point, then
  downloads and installs them and shows the result of each. If Windows can't create a restore point
  (System Restore turned off, for example), it asks before installing without one. If Windows made
  one in the last day, that one covers the install. Devices may flicker or reconnect, and Windows
  may ask to restart. Updates that need a license accepted are left to Windows Update.
- **Graphics driver** shows the installed version. Graphics drivers reach Windows Update late, so
  there is a button for the maker's own app (NVIDIA, AMD or Intel).
- **Installed drivers** lists manufacturers' drivers by class, or all of them including Windows'
  own, with provider, version and date, and a search box. An old date doesn't mean a driver is
  outdated: many are final versions.
- **Back up drivers** (administrator) copies every manufacturer driver with Windows' `pnputil` to
  the app data directory's `driver-backup\<date>` folder, to put back after reinstalling Windows (Device Manager › Update
  driver › Browse my computer).

## Force Delete

Choose files, choose a folder, drop local files/folders into the page, or paste an absolute local
path. Select **Review selection** before choosing an action. The tool supports up to 100 selections
and 5,000 total items per review.

- **Delete now** permanently removes reviewed items, bypassing the Recycle Bin. Read-only attributes
  can be cleared; ownership and access-control permissions are not rewritten.
- **Terminate apps & delete** explicitly confirms the blocking apps reported by Windows Restart
  Manager. Eligible apps in the current user session can be terminated; unsaved work may be lost.
  Windows processes, services, Explorer, critical processes and Xpace itself are protected. Apps
  are not automatically reopened. Restart Manager does not detect every possible lock.
- **Delete on restart** requires administrator access and registers paths with Windows. It does not
  restart the PC. Registration persists after Xpace closes and does not guarantee removal. Windows
  acts on paths at restart, so a replacement at the same path may also be affected. Folder entries
  are registered after their children and removed only if empty at restart.

Reviews expire after 10 minutes and are consumed by an execution attempt. Immediate deletion checks
file identity and changes since review; new files are not added automatically. Partial results show
deleted, scheduled and failed counts separately. Refresh the review before retrying.

The tool refuses drive roots, network/device paths, symbolic links/junctions, Windows and installed
program trees, and main profile containers. It is intended for stubborn user files and disposable
folders. It does not bypass every Windows restriction. See [implementation and validation
notes](docs/FORCE_DELETE.md).

## Startup switch

Turning a program off writes the same "StartupApproved" flag the Task Manager uses. The program's
own entry stays, so you can turn it back on anytime, here or in Task Manager. The list covers
supported Run registry entries and Startup folders; it does not enumerate every service or scheduled
task.

Each Startup row also has **Remove**. After confirmation, Xpace backs up the selected
registry value (including its approval flag), or the individual file in the Startup
folder, to the app data directory's `startup-backup` folder, then removes only that entry. Registry entries that
changed since the list was loaded are kept. Startup files use the same handle-based
identity and link protections as reviewed deletion. The installed program stays in
place. All-user entries require administrator rights. Programs can recreate startup
entries through their own preferences or installers; services and scheduled tasks
are outside this list.

## What the overview means

Overview counts actionable alerts from the readings available; it does not assign a
0–100 health score. Each finding explains the evidence, impact and next step.
Expand an item to read its rationale. Alert criteria are visible on the relevant item:
system drive priority below 10 GB; attention below 30 GB when less than 10% is free;
memory attention from 90% in the current reading. These are Xpace review criteria,
not proof of persistent slowness or a complete hardware test.

Drive health distinguishes pending/unavailable/partial provider data from a successful
reading. Missing measurements are not zeros or all-clears. Driver inventory errors
are not treated as zero problems. Startup count, uptime and the selected power plan
are context; cache size represents a cleanup opportunity, not a performance score.
Buttons open review pages or a named Windows tool. Checking does not clean, install,
disable startup programs or change the power plan. See [diagnostics](docs/DIAGNOSTICS.md).

## Hardware

| Tab | Contents |
|---|---|
| Summary | Everything at a glance, plus live CPU, memory, GPU and drive readings |
| Processor | Name, cores (performance + efficient), threads, base clock, caches, instruction sets; live usage and clock per thread |
| Motherboard | Board, BIOS version and date, system model |
| Memory | Installed/usable, slots, and every module: size, type, speed, maker, part number, voltage |
| Graphics | GPU, VRAM, drivers, PCIe link, clocks and power limit (NVIDIA via NVML); monitors with model and size |
| Storage | Every drive (interface, type, capacity, firmware, health) with live temperature, read/write speed and activity; volumes with free space |
| Network | Adapters with status, link speed, MAC, IP addresses, gateway, DNS; live traffic |
| Operating system | Edition, version, build, install date, last boot, audio devices |

Click any value to copy it. **Export report** saves everything (including a sensor snapshot and
benchmark results) as one HTML file and opens it. Live sensors start the first time a hardware page
is opened.

### About temperatures

Without a kernel driver Xpace cannot generally read CPU package temperature, fans or motherboard
voltages directly. Xpace does not ship a kernel driver. What you get without a driver:

- GPU temperature, load, clocks, power and fan (NVIDIA)
- Drive temperatures when exposed by the device and Windows storage APIs
- The ACPI thermal zone (on many desktops a fixed board value, not the CPU)

For the rest, open **LibreHardwareMonitor** (free, portable): while it runs, Xpace reads the
supported sensors it exposes through WMI and lists them on the Sensors page.

### Benchmarks

- Memory read/write: a 512 MiB buffer partitioned among workers. Copy uses separate 256 MiB source
  and destination buffers. Bandwidth is reported in GB/s. Latency uses a single random pointer chase
  through 256 MiB and is reported in nanoseconds. These are Xpace tests, not directly comparable to
  another tool's scores.
- CPU: about a second of 64-bit integer hashing and FP64 Mandelbrot iterations, on one thread and on
  all threads. "Scaling" is all threads ÷ one thread.
- Stress test: loads every thread at 100% until you stop it, with live usage, clocks and
  temperatures beside it.

Close other heavy programs for steadier numbers. Results depend on workload, thermal conditions and
system activity. Sensors vary by device, driver and permissions; an unavailable reading is not a
zero value. LibreHardwareMonitor may need elevation to expose hardware sensors.

## Left out on purpose

Registry cleaning, forced RAM clearing, automatic network tuning and drivers from outside Windows
Update are not implemented. The Optimize page changes supported power settings or opens Windows
tools; availability and elevation requirements depend on the system.

## Use with Claude Code and Codex

`Xpace.exe --mcp` runs Xpace as a local [MCP](https://modelcontextprotocol.io) server, with no
window, so AI assistants such as Claude Code and Codex can use its engine on this PC. Xpace itself
sends nothing over the network; what the assistant reads goes to its AI provider, as with anything
else you share with it. It only reads: cleaning, startup changes, uninstalling, deleting and
installing drivers stay in the window. `benchmark` loads the CPU or memory for a few seconds while
it runs. Run the assistant as administrator to measure the cleaning categories that need it.

Claude Code (available in every project):

```bash
claude mcp add --scope user xpace -- "C:\Users\<user>\AppData\Local\Programs\Xpace\xpace.exe" --mcp
```

Codex, in `%USERPROFILE%\.codex\config.toml`:

```toml
[mcp_servers.xpace]
command = 'C:\Users\<user>\AppData\Local\Programs\Xpace\xpace.exe'
args = ["--mcp"]
```

Use the path of the installed `xpace.exe` (the shortcut's target). Tools:

- `app_info`: version, where the exe and app data folder are, and the saved settings.
- PC care: `status` (system drive space, uptime, memory load, Recycle Bin size, unhealthy drives,
  administrator or not), `junk_files` (what each cleaning category would free; deletes nothing),
  `startup_items`, `installed_apps`, `power_plans`.
- Disk space: `list_drives`; `scan_folder` (`path`, `limit`) scans and keeps the result;
  `list_folder` (`path`, `limit`), `largest_files` (`limit`) and `file_types` (`limit`) read it.
- Drivers: `drivers` (`all`): every device's driver and the devices with a problem;
  `driver_updates`: what Windows Update offers (10 to 60 seconds).
- Hardware: `system_info` (`section`), `sensors` (one set of live readings), `benchmark` (`test`).

## Development

Tauri 2, Rust and plain HTML/CSS/JavaScript. See the [development and release
guide](docs/DEVELOPMENT.md) for prerequisites, clone, build, tests and signed-release instructions.
A push to `main` alone does not publish an executable.

---

## Português

**Disponibilidade:** instalador `Xpace-Setup.exe` em [Releases](https://github.com/Skale-Club/xpace/releases). As atualizações são baixadas e aplicadas pelo próprio app.

O Xpace cuida do PC e mostra o hardware: verificação de saúde, limpeza, espaço em disco, drivers,
programas de inicialização e apps, no estilo do CCleaner, TreeSize e Driver Booster, mais
informações do sistema, sensores ao vivo e benchmarks, no estilo do AIDA64. É instalado no Windows e não inclui
driver próprio; só pede administrador nas ações que precisam. Ele junta o que eram o Xcare
e o Xpecs.

- Instale com `Xpace-Setup.exe` e abra **Xpace** pelo menu Iniciar. O idioma fica no canto inferior esquerdo; o selo no alto à direita mostra se
  ele roda como administrador.
- **Visão geral** mostra prioridades com evidência, impacto e próximo passo, indicando leituras indisponíveis. **Limpeza** mede cada categoria e
  apaga só o que você marcar, depois de confirmar.
- **Espaço em disco**: digite um caminho ou parte do nome de uma pasta (Ctrl+L), clique nas suas
  pastas, numa análise recente ou num disco. Árvore com treemap, maiores arquivos e tipos; mover
  para a Lixeira ou excluir definitivamente após revisão. Pastas do sistema e do perfil em si são
  protegidas.
- **Duplicados**: compara o conteúdo de arquivos em pastas e subpastas, agrupa as cópias e
  move para a Lixeira somente as selecionadas e confirmadas, mantendo pelo menos uma por grupo.
- **Drivers**: dispositivos com problema, atualizações do Windows Update (os mesmos drivers
  assinados das Atualizações opcionais), instaladas como administrador depois de um ponto de
  restauração; driver de vídeo com botão para o app do fabricante; lista de todos os drivers e
  backup. O Xpace nunca baixa drivers de outros sites.
- **Hardware**, **Sensores** e **Benchmarks**: clique em qualquer valor para copiar; **Exportar
  relatório** salva tudo num HTML na pasta `reports` dos dados do app. Temperatura da CPU, ventoinhas e voltagens
  aparecem com o **LibreHardwareMonitor** (gratuito e portátil) aberto.
- **Exclusão forçada** apaga arquivos teimosos depois de revisar quais programas os usam, com opção
  de fechar esses programas ou excluir ao reiniciar.
- **Claude Code e Codex**: `Xpace.exe --mcp` roda o Xpace como servidor MCP local, sem janela, para
  assistentes de IA lerem o estado do PC, o espaço em disco, os drivers e o hardware (só leitura).
  Veja [Use with Claude Code and Codex](#use-with-claude-code-and-codex).

## Español

**Disponibilidad:** instalador `Xpace-Setup.exe` en [Releases](https://github.com/Skale-Club/xpace/releases). La propia app descarga y aplica las actualizaciones.

Xpace cuida el PC y muestra el hardware: revisión de salud, limpieza, espacio en disco,
controladores, programas de inicio y apps, al estilo de CCleaner, TreeSize y Driver Booster, más
información del sistema, sensores en vivo y benchmarks, al estilo de AIDA64. Se instala en Windows, sin
controlador propio; solo pide administrador en las acciones que lo necesitan.
Reúne lo que eran Xcare y Xpecs.

- Instala con `Xpace-Setup.exe` y abre **Xpace** desde Inicio. El idioma está en la esquina inferior izquierda; la etiqueta arriba a la
  derecha indica si se ejecuta como administrador.
- **Vista general** muestra prioridades con evidencia, impacto y siguiente paso, indicando lecturas no disponibles. **Limpieza** mide cada categoría y
  borra solo lo que marques, tras confirmar.
- **Espacio en disco**: escribe una ruta o parte del nombre de una carpeta (Ctrl+L), o haz clic en
  tus carpetas, un análisis reciente o una unidad. Árbol con treemap, archivos más grandes y tipos;
  mover a la Papelera o eliminar definitivamente tras revisar. Las carpetas del sistema y del perfil
  en sí están protegidas.
- **Duplicados**: compara el contenido de archivos en carpetas y subcarpetas, agrupa las copias
  y mueve a la Papelera solo las seleccionadas y confirmadas, conservando al menos una por grupo.
- **Controladores**: dispositivos con problemas, actualizaciones de Windows Update (los mismos
  controladores firmados de Actualizaciones opcionales), instaladas como administrador tras un punto
  de restauración; controlador de gráficos con botón a la app del fabricante; lista de todos los
  controladores y copia de seguridad. Xpace nunca descarga controladores de otros sitios.
- **Hardware**, **Sensores** y **Benchmarks**: haz clic en cualquier valor para copiarlo; **Exportar
  informe** guarda todo en un HTML en la carpeta `reports` de los datos de la app. La temperatura de la CPU, los ventiladores y
  los voltajes aparecen con **LibreHardwareMonitor** (gratuito y portátil) abierto.
- **Eliminación forzada** borra archivos rebeldes tras revisar qué programas los usan, con opción de
  cerrarlos o eliminar al reiniciar.
- **Claude Code y Codex**: `Xpace.exe --mcp` ejecuta Xpace como servidor MCP local, sin ventana,
  para que asistentes de IA lean el estado del PC, el espacio en disco, los controladores y el
  hardware (solo lectura). Consulta [Use with Claude Code and Codex](#use-with-claude-code-and-codex).

## Skale Club apps

These Windows apps belong to the [Skale-Club organization](https://github.com/Skale-Club).
They share navy interfaces, individual signal colors, family product marks, and English,
Portuguese and Spanish UI text. Xpace uses a Windows installer and user-scoped app data. Other apps retain their own distribution formats.

| App | Purpose |
| --- | --- |
| [Xpace](https://github.com/Skale-Club/xpace) | Care for the PC (disk space, cleaning, drivers, startup, apps) and inspect hardware, live sensors and benchmarks |
| [Xink](https://github.com/Skale-Club/xink) | Draw over the screen during presentations or recordings |
| [Xnote](https://github.com/Skale-Club/xnote) | Transcribe meetings and turn notes into summaries and tasks |
| [Xvert](https://github.com/Skale-Club/xvert) | Convert videos, music and pictures between formats |

Repository access may be required depending on project visibility. Report problems through the
relevant repository, including app version, Windows version and reproduction steps. Remove
personal information from reports and transcripts before sharing.


---

© 2026 [Skale Club](https://skale.club)
