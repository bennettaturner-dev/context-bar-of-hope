#!/bin/bash
# Builds "Context Bar of Hope.app" (the Cursor helper) into ~/Applications and (re)starts it.
set -euo pipefail
cd "$(dirname "$0")"
APP="$HOME/Applications/Context Bar of Hope.app"
pkill -f "Cursor Context Bar.app" 2>/dev/null || true
rm -rf "$HOME/Applications/Cursor Context Bar.app"
pkill -x CursorContextBar 2>/dev/null || true
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
swiftc -O -o "$APP/Contents/MacOS/CursorContextBar" ContextBar.swift -lsqlite3
cp handoff.py "$APP/Contents/Resources/handoff.py"
cat > "$APP/Contents/Info.plist" <<'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>Context Bar of Hope</string>
  <key>CFBundleIdentifier</key><string>dev.bennettaturner.context-bar-of-hope</string>
  <key>CFBundleExecutable</key><string>CursorContextBar</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>1.0.0</string>
  <key>LSUIElement</key><true/>
  <key>LSMinimumSystemVersion</key><string>13.0</string>
</dict></plist>
EOF
codesign --force -s - "$APP" >/dev/null 2>&1 || true
open "$APP"
echo "Built and started: $APP"
