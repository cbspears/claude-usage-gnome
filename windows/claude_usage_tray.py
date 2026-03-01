"""
Claude Code Usage Monitor - Windows System Tray
Shows your Claude Code API usage (5h rolling + 7d) in the system tray.
"""

import json
import os
import sys
import time
import threading
from datetime import datetime, timezone
from pathlib import Path

import requests
from PIL import Image, ImageDraw, ImageFont
from pystray import Icon, MenuItem, Menu

API_URL = "https://api.anthropic.com/api/oauth/usage"
REFRESH_SECONDS = 30
CRED_PATH = Path.home() / ".claude" / ".credentials.json"


def get_token():
    """Read OAuth token from Claude Code credentials."""
    if not CRED_PATH.exists():
        return None
    try:
        creds = json.loads(CRED_PATH.read_text(encoding="utf-8"))
        return creds.get("claudeAiOauth", {}).get("accessToken")
    except Exception:
        return None


def fetch_usage(token):
    """Query the Anthropic usage API."""
    resp = requests.get(
        API_URL,
        headers={
            "Accept": "application/json",
            "Content-Type": "application/json",
            "User-Agent": "claude-code",
            "Authorization": f"Bearer {token}",
            "anthropic-beta": "oauth-2025-04-20",
        },
        timeout=10,
    )
    resp.raise_for_status()
    return resp.json()


def format_time_remaining(resets_at):
    """Format time until rate limit reset."""
    try:
        resets = datetime.fromisoformat(resets_at)
        now = datetime.now(timezone.utc)
        diff = resets - now
        secs = int(diff.total_seconds())
        if secs <= 0:
            return "now"
        h, rem = divmod(secs, 3600)
        m = rem // 60
        if h > 0:
            return f"{h}h {m:02d}m"
        return f"{m}m"
    except Exception:
        return "--"


def format_reset_date(resets_at):
    """Format the 7-day reset date."""
    try:
        d = datetime.fromisoformat(resets_at)
        return d.strftime("%b %d")
    except Exception:
        return "--"


def pick_color(pct):
    """Return (r, g, b) based on usage percentage."""
    if pct >= 80:
        return (244, 67, 54)     # red
    if pct >= 50:
        return (255, 152, 0)     # yellow/amber
    return (76, 175, 80)         # green


def make_icon(text, color):
    """Generate a 64x64 tray icon with a colored circle and text."""
    img = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Colored circle background
    draw.ellipse([2, 2, 62, 62], fill=color)

    # Draw percentage text centered
    try:
        font = ImageFont.truetype("arial.ttf", 26)
    except OSError:
        try:
            font = ImageFont.truetype("C:\\Windows\\Fonts\\arial.ttf", 26)
        except OSError:
            font = ImageFont.load_default()

    bbox = draw.textbbox((0, 0), text, font=font)
    tw = bbox[2] - bbox[0]
    th = bbox[3] - bbox[1]
    x = (64 - tw) // 2
    y = (64 - th) // 2 - 2
    draw.text((x, y), text, fill=(255, 255, 255), font=font)

    return img


class ClaudeUsageTray:
    def __init__(self):
        self.u5 = 0
        self.u7 = 0
        self.u_sonnet = 0
        self.resets_5h = ""
        self.resets_7d = ""
        self.last_update = "never"
        self.status = "Starting..."
        self.running = True

        self.icon = Icon(
            "claude-usage",
            icon=make_icon("--", (100, 100, 100)),
            title="Claude Code Usage",
            menu=Menu(
                MenuItem(lambda t: self.status, None, enabled=False),
                Menu.SEPARATOR,
                MenuItem(lambda t: f"5-Hour:  {self.u5:.0f}%", None, enabled=False),
                MenuItem(lambda t: f"  Resets in: {self.resets_5h}", None, enabled=False),
                Menu.SEPARATOR,
                MenuItem(lambda t: f"7-Day:   {self.u7:.0f}%", None, enabled=False),
                MenuItem(
                    lambda t: f"  Sonnet:  {self.u_sonnet:.0f}%" if self.u_sonnet > 0 else "",
                    None,
                    enabled=False,
                    visible=lambda t: self.u_sonnet > 0,
                ),
                MenuItem(lambda t: f"  Resets: {self.resets_7d}", None, enabled=False),
                Menu.SEPARATOR,
                MenuItem("Refresh Now", self.on_refresh),
                MenuItem(lambda t: f"Updated: {self.last_update}", None, enabled=False),
                Menu.SEPARATOR,
                MenuItem("Quit", self.on_quit),
            ),
        )

    def on_refresh(self, icon=None, item=None):
        """Trigger an immediate refresh."""
        threading.Thread(target=self.refresh, daemon=True).start()

    def on_quit(self, icon=None, item=None):
        """Exit the app."""
        self.running = False
        self.icon.stop()

    def refresh(self):
        """Fetch usage data and update the icon."""
        token = get_token()
        if not token:
            self.status = "No credentials found"
            self.icon.icon = make_icon("?", (100, 100, 100))
            self.icon.title = "Claude Usage: no credentials"
            return

        try:
            data = fetch_usage(token)
        except Exception as e:
            self.status = f"Error: {e}"
            self.icon.icon = make_icon("!", (100, 100, 100))
            self.icon.title = "Claude Usage: error"
            return

        five = data.get("five_hour") or {}
        seven = data.get("seven_day") or {}
        sonnet = data.get("seven_day_sonnet")

        self.u5 = five.get("utilization", 0)
        self.u7 = seven.get("utilization", 0)
        self.u_sonnet = (sonnet or {}).get("utilization", 0)

        self.resets_5h = format_time_remaining(five.get("resets_at", ""))
        self.resets_7d = format_reset_date(seven.get("resets_at", ""))

        now = datetime.now()
        self.last_update = now.strftime("%H:%M:%S")

        worst = max(self.u5, self.u7)
        color = pick_color(worst)
        label = f"{self.u5:.0f}"
        self.status = f"5h: {self.u5:.0f}%  |  7d: {self.u7:.0f}%"

        self.icon.icon = make_icon(label, color)
        self.icon.title = f"Claude: 5h {self.u5:.0f}% ({self.resets_5h}) · 7d {self.u7:.0f}%"

    def poll_loop(self):
        """Background loop that refreshes on an interval."""
        while self.running:
            self.refresh()
            for _ in range(REFRESH_SECONDS):
                if not self.running:
                    return
                time.sleep(1)

    def run(self):
        """Start the tray icon and background polling."""
        thread = threading.Thread(target=self.poll_loop, daemon=True)
        thread.start()
        self.icon.run()


if __name__ == "__main__":
    ClaudeUsageTray().run()
