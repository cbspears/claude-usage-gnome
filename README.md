# Claude Code Usage - GNOME Shell Extension

A GNOME Shell extension that displays your Claude Code API usage directly in the top panel. Shows real-time 5-hour rolling window and 7-day usage percentages with color-coded progress bars.

![GNOME 46](https://img.shields.io/badge/GNOME-46-blue)

## Features

- **Top bar indicator** with 5h/7d usage percentages and time until rate limit reset
- **Click-to-expand dropdown** with detailed breakdown and color-coded progress bars
- **Color coding**: green (<50%), yellow (50-80%), red (>=80%)
- **Sonnet breakdown** shown when Sonnet-specific usage data is available
- **Auto-refresh** every 30 seconds
- **Manual refresh** button in the dropdown menu

## Prerequisites

- GNOME Shell 46
- Claude Code installed and authenticated (`~/.claude/.credentials.json` must exist with a valid OAuth token)
- `curl` available in PATH

## Installation

### From source

```bash
# Clone the repo
git clone https://github.com/cbspears/claude-usage-gnome.git

# Copy to GNOME extensions directory
mkdir -p ~/.local/share/gnome-shell/extensions/claude-usage@cbspears
cp extension.js metadata.json stylesheet.css \
   ~/.local/share/gnome-shell/extensions/claude-usage@cbspears/

# Restart GNOME Shell (X11: Alt+F2 -> r -> Enter, or log out/in on Wayland)
# Then enable the extension
gnome-extensions enable claude-usage@cbspears
```

## Bash Script (Alternative)

A lightweight bash script (`claude-usage-topbar.sh`) is also included for use with the [Executor](https://extensions.gnome.org/extension/2932/executor/) GNOME extension or any status bar that supports script output.

```bash
# Install
cp claude-usage-topbar.sh ~/.local/bin/
chmod +x ~/.local/bin/claude-usage-topbar.sh

# Test
~/.local/bin/claude-usage-topbar.sh
# Output: 5h 25% (1h42m) | 7d 38%
```

## How It Works

The extension reads your Claude Code OAuth token from `~/.claude/.credentials.json` and queries the Anthropic usage API (`https://api.anthropic.com/api/oauth/usage`) to fetch current utilization data. No API keys are stored in the extension — it uses the same OAuth credentials that Claude Code creates when you authenticate.

## License

MIT
