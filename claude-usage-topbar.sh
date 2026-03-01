#!/bin/bash
# Claude Code usage monitor for GNOME top bar (Executor extension)
# Reads OAuth token from Claude credentials and queries the usage API

CRED_FILE="$HOME/.claude/.credentials.json"

if [ ! -f "$CRED_FILE" ]; then
    echo "CC: no creds"
    exit 0
fi

TOKEN=$(python3 -c "import json; print(json.load(open('$CRED_FILE'))['claudeAiOauth']['accessToken'])" 2>/dev/null)

if [ -z "$TOKEN" ]; then
    echo "CC: auth err"
    exit 0
fi

RESPONSE=$(curl -s --max-time 5 -X GET "https://api.anthropic.com/api/oauth/usage" \
    -H "Accept: application/json" \
    -H "Content-Type: application/json" \
    -H "User-Agent: claude-code" \
    -H "Authorization: Bearer $TOKEN" \
    -H "anthropic-beta: oauth-2025-04-20" 2>/dev/null)

if [ -z "$RESPONSE" ]; then
    echo "CC: offline"
    exit 0
fi

python3 -c "
import json, sys

try:
    d = json.loads('''$RESPONSE''')
except:
    print('CC: parse err')
    sys.exit(0)

from datetime import datetime, timezone

five = d.get('five_hour', {})
seven = d.get('seven_day', {})

u5 = five.get('utilization', 0) if five else 0
u7 = seven.get('utilization', 0) if seven else 0

# Compute time remaining in 5h window
remaining = ''
if five and five.get('resets_at'):
    try:
        resets = datetime.fromisoformat(five['resets_at'])
        now = datetime.now(timezone.utc)
        delta = resets - now
        secs = int(delta.total_seconds())
        if secs > 0:
            h, m = divmod(secs // 60, 60)
            remaining = f' ({h}h{m:02d}m)'
    except:
        pass

print(f'5h {u5:.0f}%{remaining} | 7d {u7:.0f}%')
" 2>/dev/null || echo "CC: err"
