#!/bin/sh
# Active les hooks versionnés (.githooks) sur ce clone.
set -e
cd "$(git rev-parse --show-toplevel)"
chmod +x .githooks/commit-msg .githooks/pre-push
git config core.hooksPath .githooks
echo "Hooks installés : $(git config core.hooksPath) (commit-msg, pre-push)"
