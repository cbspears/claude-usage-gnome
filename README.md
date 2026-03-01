# Claude Code Usage Monitor

Shows your Claude Code API usage (5-hour rolling window + 7-day) directly in your desktop with color-coded indicators. Supports **Windows** and **Linux (GNOME)**.

## Features

- **System tray / top bar indicator** with live usage percentages
- **Color coding**: green (<50%), yellow (50-80%), red (>=80%)
- **5-hour rolling window** with time-until-reset countdown
- **7-day usage** with Sonnet breakdown when available
- **Auto-refresh** every 30 seconds
- **No API keys stored** — reads your existing Claude Code OAuth credentials

## How It Works

The monitor reads your Claude Code OAuth token from `~/.claude/.credentials.json` (the same file Claude Code creates when you log in) and queries the Anthropic usage API. No additional API keys or configuration needed.

---

## Windows

A Python system tray app that shows a color-coded icon with your current 5h usage %. Right-click for a full breakdown.

### Prerequisites

- [Python 3.10+](https://www.python.org/downloads/) — **check "Add Python to PATH" during install**
- [Claude Code](https://docs.anthropic.com/en/docs/claude-code) installed and logged in

### Quick Start

```
git clone https://github.com/cbspears/claude-usage-gnome.git
cd claude-usage-gnome\windows
setup.bat
python claude_usage_tray.py
```

### Step by step

1. Install [Python](https://www.python.org/downloads/). **Check "Add Python to PATH"** on the first screen of the installer.
2. Download this repo (green **Code** button > **Download ZIP** on GitHub, then extract it).
3. Open the extracted folder, go into the `windows` folder.
4. Double-click **`setup.bat`** — this installs the Python dependencies.
5. Double-click **`claude_usage_tray.py`** to run it. A colored circle appears in your system tray (bottom-right near the clock).
6. Right-click the tray icon to see detailed usage breakdown, refresh, or quit.

### Auto-start with Windows

Double-click **`setup_autostart.bat`** to have it launch automatically when you log in. To undo, just delete the shortcut it tells you about.

### Running without a console window

Use `pythonw` instead of `python`:

```
pythonw claude_usage_tray.py
```

---

## Linux (GNOME Shell Extension)

A native GNOME Shell extension that displays usage in the top panel with click-to-expand progress bars.

![GNOME 46](https://img.shields.io/badge/GNOME-46-blue)

### Prerequisites

- GNOME Shell 46
- Claude Code installed and authenticated
- `curl` in PATH

### Install

```bash
git clone https://github.com/cbspears/claude-usage-gnome.git
cd claude-usage-gnome

mkdir -p ~/.local/share/gnome-shell/extensions/claude-usage@cbspears
cp extension.js metadata.json stylesheet.css \
   ~/.local/share/gnome-shell/extensions/claude-usage@cbspears/

# Restart GNOME Shell (X11: Alt+F2 -> r -> Enter, or log out/in on Wayland)
gnome-extensions enable claude-usage@cbspears
```

### Bash Script (Alternative)

A standalone script for use with the [Executor](https://extensions.gnome.org/extension/2932/executor/) extension or any status bar:

```bash
cp claude-usage-topbar.sh ~/.local/bin/
chmod +x ~/.local/bin/claude-usage-topbar.sh

~/.local/bin/claude-usage-topbar.sh
# Output: 5h 25% (1h42m) | 7d 38%
```

---

## License

MIT
