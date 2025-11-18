# JARVIS Chrome Extension

Chrome extension for intelligent site performance optimization.

## Supported Sites

- **Hasgeek.com** - Lazy loading, image redirect fixes, map optimization
- **The Sun** - Ad blocking, content cleanup

## Install

1. Open `chrome://extensions/`
2. Enable "Developer mode"
3. Click "Load unpacked"
4. Select this directory

## Add New Sites

1. Create `scripts/yoursite-patches.js` with `JARVIS_SITE_CONFIG`
2. Add entry to `sites.json`
3. Update `manifest.json` with host permissions and content script

See existing site scripts for examples.

## Debug

Open popup → Right-click → Inspect → Check console for `[JARVIS Popup]` logs
