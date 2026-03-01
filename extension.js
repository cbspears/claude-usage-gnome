import St from 'gi://St';
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import Clutter from 'gi://Clutter';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

const REFRESH_SECONDS = 30;
const API_URL = 'https://api.anthropic.com/api/oauth/usage';
const CRED_REL_PATH = '/.claude/.credentials.json';

export default class ClaudeUsageExtension extends Extension {
    enable() {
        this._destroyed = false;
        this._indicator = new PanelMenu.Button(0.0, 'Claude Usage', false);

        this._panelBox = new St.BoxLayout({style_class: 'panel-status-indicators-box'});
        this._panelLabel = new St.Label({
            text: ' CC: ... ',
            y_expand: true,
            y_align: Clutter.ActorAlign.CENTER,
            style_class: 'claude-panel-text',
        });
        this._panelBox.add_child(this._panelLabel);
        this._indicator.add_child(this._panelBox);

        this._buildMenu();

        Main.panel.addToStatusArea(this.uuid, this._indicator);

        this._refresh();
        this._timerId = GLib.timeout_add_seconds(
            GLib.PRIORITY_DEFAULT, REFRESH_SECONDS, () => {
                if (this._destroyed) return GLib.SOURCE_REMOVE;
                this._refresh();
                return GLib.SOURCE_CONTINUE;
            }
        );
    }

    _buildMenu() {
        let menu = this._indicator.menu;

        // Header
        let headerItem = new PopupMenu.PopupMenuItem('  Claude Code Usage', {reactive: false});
        headerItem.label.add_style_class_name('claude-menu-header');
        menu.addMenuItem(headerItem);

        menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

        // --- 5-hour section ---
        let title5h = new PopupMenu.PopupMenuItem('  5-HOUR WINDOW', {reactive: false});
        title5h.label.add_style_class_name('claude-section-title');
        menu.addMenuItem(title5h);

        this._5hBarMenuItem = new PopupMenu.PopupBaseMenuItem({reactive: false});
        this._5hBarWidget = this._createBarWidget();
        this._5hBarMenuItem.add_child(this._5hBarWidget.box);
        menu.addMenuItem(this._5hBarMenuItem);

        this._5hResetItem = new PopupMenu.PopupMenuItem('   Resets in: --', {reactive: false});
        this._5hResetItem.label.add_style_class_name('claude-detail-text');
        menu.addMenuItem(this._5hResetItem);

        menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

        // --- 7-day section ---
        let title7d = new PopupMenu.PopupMenuItem('  7-DAY USAGE', {reactive: false});
        title7d.label.add_style_class_name('claude-section-title');
        menu.addMenuItem(title7d);

        // Overall
        this._7dBarMenuItem = new PopupMenu.PopupBaseMenuItem({reactive: false});
        this._7dBarWidget = this._createBarWidget('Overall');
        this._7dBarMenuItem.add_child(this._7dBarWidget.box);
        menu.addMenuItem(this._7dBarMenuItem);

        // Sonnet
        this._7dSonnetMenuItem = new PopupMenu.PopupBaseMenuItem({reactive: false});
        this._7dSonnetWidget = this._createBarWidget('Sonnet');
        this._7dSonnetMenuItem.add_child(this._7dSonnetWidget.box);
        menu.addMenuItem(this._7dSonnetMenuItem);
        this._7dSonnetMenuItem.visible = false;

        this._7dResetItem = new PopupMenu.PopupMenuItem('   Resets: --', {reactive: false});
        this._7dResetItem.label.add_style_class_name('claude-detail-text');
        menu.addMenuItem(this._7dResetItem);

        menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

        // Refresh button
        let refreshItem = new PopupMenu.PopupMenuItem('  ↻  Refresh Now');
        refreshItem.label.add_style_class_name('claude-refresh-btn');
        refreshItem.connect('activate', () => {
            this._refresh();
        });
        menu.addMenuItem(refreshItem);

        // Last updated
        this._lastUpdateItem = new PopupMenu.PopupMenuItem('   Updated: --', {reactive: false});
        this._lastUpdateItem.label.add_style_class_name('claude-dim-text');
        menu.addMenuItem(this._lastUpdateItem);
    }

    _createBarWidget(label) {
        let box = new St.BoxLayout({
            style_class: 'claude-bar-row',
            x_expand: true,
            style: 'padding: 0 12px; spacing: 8px;',
        });

        let labelWidget = null;
        if (label) {
            labelWidget = new St.Label({
                text: label,
                style_class: 'claude-bar-label',
                y_align: Clutter.ActorAlign.CENTER,
            });
            box.add_child(labelWidget);
        }

        let track = new St.Widget({
            style_class: 'claude-bar-track',
            x_expand: true,
            y_align: Clutter.ActorAlign.CENTER,
            style: 'min-width: 160px; min-height: 12px;',
        });

        let fill = new St.Widget({
            style_class: 'claude-bar-fill claude-bar-fill-green',
            style: 'min-height: 12px; min-width: 0px;',
        });
        track.add_child(fill);

        box.add_child(track);

        let pctLabel = new St.Label({
            text: '--%',
            style_class: 'claude-pct-label claude-pct-green',
            y_align: Clutter.ActorAlign.CENTER,
        });
        box.add_child(pctLabel);

        return {box, track, fill, pctLabel, labelWidget};
    }

    _updateBar(widget, pct) {
        let p = Math.max(0, Math.min(100, pct));

        // Update fill width as percentage of track
        let trackWidth = 160;
        let fillWidth = Math.round((p / 100) * trackWidth);

        // Determine color tier
        let colorClass, pctColorClass;
        if (p >= 80) {
            colorClass = 'claude-bar-fill-red';
            pctColorClass = 'claude-pct-red';
        } else if (p >= 50) {
            colorClass = 'claude-bar-fill-yellow';
            pctColorClass = 'claude-pct-yellow';
        } else {
            colorClass = 'claude-bar-fill-green';
            pctColorClass = 'claude-pct-green';
        }

        widget.fill.style_class = `claude-bar-fill ${colorClass}`;
        widget.fill.style = `min-height: 12px; min-width: ${fillWidth}px; border-radius: 3px;`;
        widget.pctLabel.text = `${p.toFixed(0)}%`;
        widget.pctLabel.style_class = `claude-pct-label ${pctColorClass}`;
    }

    _getDot(pct) {
        if (pct >= 80) return '\u{1F534}';  // red circle
        if (pct >= 50) return '\u{1F7E1}';  // yellow circle
        return '\u{1F7E2}';                  // green circle
    }

    _formatTimeRemaining(resetsAt) {
        try {
            let resets = new Date(resetsAt);
            let now = new Date();
            let diffMs = resets - now;
            if (diffMs <= 0) return 'now';
            let totalMins = Math.floor(diffMs / 60000);
            let h = Math.floor(totalMins / 60);
            let m = totalMins % 60;
            if (h > 0) return `${h}h ${m.toString().padStart(2, '0')}m`;
            return `${m}m`;
        } catch (e) {
            return '--';
        }
    }

    _formatResetDate(resetsAt) {
        try {
            let d = new Date(resetsAt);
            let months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
            return `${months[d.getMonth()]} ${d.getDate()}`;
        } catch (e) {
            return '--';
        }
    }

    _refresh() {
        try {
            let credPath = GLib.get_home_dir() + CRED_REL_PATH;
            let file = Gio.File.new_for_path(credPath);

            if (!file.query_exists(null)) {
                this._panelLabel.set_text(' CC: no creds ');
                return;
            }

            let [ok, contents] = file.load_contents(null);
            if (!ok) {
                this._panelLabel.set_text(' CC: read err ');
                return;
            }

            let creds = JSON.parse(new TextDecoder().decode(contents));
            let token = creds.claudeAiOauth?.accessToken;

            if (!token) {
                this._panelLabel.set_text(' CC: no token ');
                return;
            }

            let proc = Gio.Subprocess.new(
                [
                    'curl', '-s', '--max-time', '5',
                    '-X', 'GET', API_URL,
                    '-H', 'Accept: application/json',
                    '-H', 'Content-Type: application/json',
                    '-H', 'User-Agent: claude-code',
                    '-H', `Authorization: Bearer ${token}`,
                    '-H', 'anthropic-beta: oauth-2025-04-20',
                ],
                Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_PIPE
            );

            proc.communicate_utf8_async(null, null, (proc, res) => {
                if (this._destroyed) return;
                try {
                    let [, stdout] = proc.communicate_utf8_finish(res);
                    if (stdout && stdout.trim()) {
                        let data = JSON.parse(stdout);
                        this._updateDisplay(data);
                    } else {
                        this._panelLabel.set_text(' CC: offline ');
                    }
                } catch (e) {
                    this._panelLabel.set_text(' CC: err ');
                    console.log(`Claude Usage: ${e.message}`);
                }
            });
        } catch (e) {
            this._panelLabel.set_text(' CC: err ');
            console.log(`Claude Usage: ${e.message}`);
        }
    }

    _updateDisplay(data) {
        let five = data.five_hour || {};
        let seven = data.seven_day || {};
        let sonnet = data.seven_day_sonnet || null;

        let u5 = five.utilization || 0;
        let u7 = seven.utilization || 0;
        let uS = sonnet?.utilization || 0;

        // Top bar: dot + 5h% + time remaining + separator + 7d%
        let dot = this._getDot(Math.max(u5, u7));
        let timeLeft = five.resets_at ? this._formatTimeRemaining(five.resets_at) : '';
        let timeStr = timeLeft ? ` ${timeLeft}` : '';
        this._panelLabel.set_text(` ${dot} ${u5.toFixed(0)}%${timeStr} \u00B7 ${u7.toFixed(0)}% `);

        // 5-hour bar
        this._updateBar(this._5hBarWidget, u5);
        this._5hResetItem.label.set_text(
            `   Resets in: ${five.resets_at ? this._formatTimeRemaining(five.resets_at) : '--'}`
        );

        // 7-day overall bar
        this._updateBar(this._7dBarWidget, u7);
        this._7dResetItem.label.set_text(
            `   Resets: ${seven.resets_at ? this._formatResetDate(seven.resets_at) : '--'}`
        );

        // Sonnet breakdown
        if (sonnet && uS > 0) {
            this._updateBar(this._7dSonnetWidget, uS);
            this._7dSonnetMenuItem.visible = true;
        } else {
            this._7dSonnetMenuItem.visible = false;
        }

        // Last updated timestamp
        let now = new Date();
        let hh = now.getHours().toString().padStart(2, '0');
        let mm = now.getMinutes().toString().padStart(2, '0');
        let ss = now.getSeconds().toString().padStart(2, '0');
        this._lastUpdateItem.label.set_text(`   Updated: ${hh}:${mm}:${ss}`);
    }

    disable() {
        this._destroyed = true;
        if (this._timerId) {
            GLib.Source.remove(this._timerId);
            this._timerId = null;
        }
        this._indicator?.destroy();
        this._indicator = null;
    }
}
