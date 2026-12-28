#!/bin/sh
# Builds "Bird Cursor.app" in this folder.
set -eu
cd "$(dirname "$0")"
app="Bird Cursor.app"
rm -rf "$app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
swiftc -O -target "$(uname -m)-apple-macos14.0" -o "$app/Contents/MacOS/BirdCursor" main.swift
cp -R web LICENSE "$app/Contents/Resources/"
cat > "$app/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>Bird Cursor</string>
  <key>CFBundleIdentifier</key><string>local.bird-cursor</string>
  <key>CFBundleExecutable</key><string>BirdCursor</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>0.1</string>
  <key>LSMinimumSystemVersion</key><string>14.0</string>
  <key>LSUIElement</key><true/>
</dict></plist>
PLIST
codesign --force --sign - "$app"
echo "Built $app"
