#!/bin/bash
set -e # Stop immediately if any command fails

# 1. Get the directory where this script actually lives
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" &> /dev/null && pwd)"

# 2. Dynamically extract the configured user from wsl.conf
TARGET_USER=$(grep -oP '(?<=default=).*' /etc/wsl.conf | tr -d '\r')
TARGET_USER=${TARGET_USER:-developer}

echo ">>> Starting toolchain bootstrap for user: $TARGET_USER"

echo ">>> Executing dotnetSetup.sh..."
bash "$SCRIPT_DIR/dotnetSetup.sh" "$TARGET_USER"

echo ">>> Executing dockerSetup.sh..."
bash "$SCRIPT_DIR/dockerSetup.sh" "$TARGET_USER"

echo ">>> Executing k3dSetup.sh..."
bash "$SCRIPT_DIR/k3dSetup.sh" "$TARGET_USER"

echo ">>> Executing k9sSetup.sh..."
bash "$SCRIPT_DIR/k9sSetup.sh"

echo ">>> Executing gitSetup.sh..."
bash "$SCRIPT_DIR/gitSetup.sh" "$TARGET_USER"

echo ">>> Toolchain bootstrap successfully completed!"