# Antigravity Russian (RU)

Минимальный плагин русификации интерфейса **Google Antigravity** (без тем, маскотов и лишних модулей).

Основан на движке локализации `host-i18n` из проекта [Obsidian Prism](https://github.com/RMvdesi/obsidian-prism) (лицензия `GPL-3.0-only`, уведомления сохранены в `LICENSE` и `NOTICE`).

---

## Что переводится

- Основной интерфейс Antigravity (верхнее меню, настройки, кнопки, подсказки, диалоги и разрешения агента) — через словарь [`vendor/host-i18n/ru.json`](vendor/host-i18n/ru.json) (4 804 фразы + шаблоны).
- Панель Swarm — через [`vendor/host-i18n/swarm-ru.json`](vendor/host-i18n/swarm-ru.json) (201 фраза + шаблоны).
- Содержимое переписки, код, терминал и пути к файлам не изменяются.

---

## Установка (Windows)

### 1. Скопировать плагин в папку плагинов Antigravity

```powershell
git clone https://github.com/seme4ko4/antigravity-ru.git "$env:USERPROFILE\.gemini\config\plugins\antigravity-ru"
```

### 2. Запускать Antigravity с отладочным портом (`--remote-debugging-port=0`)

Создайте ярлык (или измените существующий) на:

```text
"C:\Users\Галина\AppData\Local\Programs\antigravity\Antigravity.exe" --remote-debugging-port=0
```

*(Замените путь к `Antigravity.exe` на свой, если имя пользователя отличается: `%LOCALAPPDATA%\Programs\antigravity\Antigravity.exe`.)*

Перед запуском через ярлык полностью закройте Antigravity (включая значок в системном трее).

### 3. Включить плагин в Antigravity

Откройте **Customizations** (или перейдите по ссылке `customization://antigravity-ru`) и убедитесь, что **Antigravity Russian (RU)** включён.

### 4. Запуск фонового демона

- **Если установлен Node.js (22+):** встроенный sidecar Antigravity подхватывает `sidecars/daemon/sidecar.json` автоматически.
- **Если Node.js не установлен:** можно запускать демон через встроенный рантайм Antigravity:

```powershell
$env:ELECTRON_RUN_AS_NODE="1"
& "$env:LOCALAPPDATA\Programs\antigravity\Antigravity.exe" "$env:USERPROFILE\.gemini\config\plugins\antigravity-ru\sidecars\daemon\main.mjs"
```

---

## Структура

```text
antigravity-ru/
├── plugin.json
├── LICENSE
├── NOTICE
├── sidecars/daemon/
│   ├── sidecar.json
│   └── main.mjs
└── vendor/host-i18n/
    ├── host-i18n-runtime.js
    ├── swarm-i18n-runtime.js
    ├── ru.json
    └── swarm-ru.json
```

---

## Совместимость и перевод Obsidian Prism

- Движок `antigravity-ru` изолирован в собственном пространстве имён (`__agRuHostI18n`, `__agRuSwarmI18n`), поэтому не сбрасывается при совместной работе с **Obsidian Prism**.
- В папке [`obsidian-prism-ru/`](obsidian-prism-ru/) лежат:
  - `files/` — полный русский перевод интерфейса Obsidian Prism (настройки, Sidebar Studio, Thought Translator, обои, подсказчик промптов, таблица моделей, контекстное меню и телеметрия);
  - `obsidian-prism-config.json` — готовый экспорт настроек Obsidian Prism (без API-ключей);
  - `apply-ru.ps1` — скрипт применения перевода (и настроек с флагом `-ApplyConfig`) к установленному плагину:

```powershell
powershell -ExecutionPolicy Bypass -File "$env:USERPROFILE\.gemini\config\plugins\antigravity-ru\obsidian-prism-ru\apply-ru.ps1" -ApplyConfig
```
