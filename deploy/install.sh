#!/usr/bin/env bash
# One-time setup on the hosting machine: clone the repo into ~/opencity-docs/repo and install the systemd user timer.
set -eu
BASE="${DOCS_BASE:-$HOME/opencity-docs}"
mkdir -p "$BASE" "$HOME/.config/systemd/user"
[ -d "$BASE/repo/.git" ] || git clone https://github.com/kblood/OpenCity-docs.git "$BASE/repo"
cp "$BASE/repo/deploy/opencity-docs-update.service" "$BASE/repo/deploy/opencity-docs-update.timer" "$HOME/.config/systemd/user/"
# ~/opencity-docs/update.sh is a stable entry point that runs the copy in the repo
printf '#!/usr/bin/env bash\nexec "%s/repo/deploy/update.sh" "$@"\n' "$BASE" > "$BASE/update.sh"; chmod +x "$BASE/update.sh" "$BASE/repo/deploy/update.sh"
systemctl --user daemon-reload
systemctl --user enable --now opencity-docs-update.timer
loginctl enable-linger "$USER" 2>/dev/null || true
systemctl --user list-timers opencity-docs-update.timer --no-pager
