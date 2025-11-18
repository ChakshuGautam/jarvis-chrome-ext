# Adding New Sites to JARVIS

Quick guide to add optimization support for a new website.

## Step 1: Analyze the Site with Chrome DevTools MCP

Use Claude Code's Chrome DevTools MCP to inspect the site:

```bash
# In Claude Code, use these MCP tools:
mcp__chrome-devtools__new_page          # Open the target site
mcp__chrome-devtools__take_snapshot     # Get page structure
mcp__chrome-devtools__list_network_requests  # See what's loading
mcp__chrome-devtools__list_console_messages  # Check for errors
mcp__chrome-devtools__evaluate_script   # Test optimizations
```

**Example workflow:**

1. **Open site**: `mcp__chrome-devtools__new_page` with URL
2. **Inspect structure**: `mcp__chrome-devtools__take_snapshot` to see DOM elements
3. **Find bloat**: `mcp__chrome-devtools__list_network_requests` to identify:
   - Large scripts to lazy-load
   - Ad/tracking scripts to block
   - Redirect chains to fix
   - Images/videos to optimize
4. **Test patches**: `mcp__chrome-devtools__evaluate_script` to verify your optimizations work
5. **Monitor impact**: `mcp__chrome-devtools__list_console_messages` for errors

## Step 2: Create Site Script

Create `scripts/yoursite-patches.js`:

```javascript
// Site configuration for dynamic UI generation
window.JARVIS_SITE_CONFIG = {
  id: 'yoursite',
  name: 'Your Site Name',
  emoji: '🌐',
  matches: ['yoursite.com'],

  features: [
    { id: 'blockAds', label: 'Block Ads', emoji: '🚫', default: true },
    { id: 'lazyImages', label: 'Lazy Load Images', emoji: '🖼️', default: true }
  ],

  stats: [
    { id: 'blockedAds', label: 'Ads Blocked' },
    { id: 'savedBytes', label: 'Bandwidth Saved',
      format: (stats) => `~${stats.savedBytes} KB` }
  ]
};

(async function() {
  'use strict';

  // Load settings
  const settings = await chrome.storage.sync.get({
    enabled: true,
    blockAds: true,
    lazyImages: true
  });

  if (!settings.enabled) return;

  // Track stats
  const stats = { blockedAds: 0, savedBytes: 0 };

  // Your optimization code here
  if (settings.blockAds) {
    // Block ad scripts with MutationObserver
    const observer = new MutationObserver(mutations => {
      mutations.forEach(mutation => {
        mutation.addedNodes.forEach(node => {
          if (node.tagName === 'SCRIPT' && node.src.includes('ads')) {
            node.remove();
            stats.blockedAds++;
          }
        });
      });
    });
    observer.observe(document, { childList: true, subtree: true });
  }

  // Send stats to popup
  setInterval(() => {
    chrome.runtime.sendMessage({
      action: 'statsUpdate',
      site: 'yoursite',
      stats: stats
    });
  }, 1000);

  // Respond to getStats requests
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.action === 'getStats') {
      sendResponse({ stats });
    }
  });
})();
```

## Step 3: Register the Site

Add to `sites.json`:

```json
{
  "id": "yoursite",
  "script": "scripts/yoursite-patches.js"
}
```

## Step 4: Update Manifest

Add to `manifest.json`:

```json
{
  "host_permissions": [
    "https://yoursite.com/*"
  ],
  "content_scripts": [
    {
      "matches": ["https://yoursite.com/*"],
      "js": ["scripts/yoursite-patches.js"],
      "run_at": "document_start"
    }
  ]
}
```

## Step 5: Test

1. Reload extension: `chrome://extensions/` → Reload
2. Visit your site
3. Open popup → Should show your site config
4. Right-click popup → Inspect → Check console logs

## Common Optimizations

**Block Scripts:**
```javascript
const observer = new MutationObserver(mutations => {
  mutations.forEach(m => {
    m.addedNodes.forEach(node => {
      if (node.tagName === 'SCRIPT' &&
          node.src.includes('tracker.com')) {
        node.remove();
      }
    });
  });
});
observer.observe(document, { childList: true, subtree: true });
```

**Lazy Load Images:**
```javascript
document.querySelectorAll('img').forEach((img, i) => {
  if (i > 2) img.setAttribute('loading', 'lazy');
});
```

**Remove Elements:**
```javascript
document.querySelectorAll('.ad-container').forEach(el => el.remove());
```

**Override fetch:**
```javascript
const originalFetch = window.fetch;
window.fetch = function(...args) {
  if (args[0].includes('analytics')) {
    return Promise.resolve(new Response());
  }
  return originalFetch.apply(this, args);
};
```

## Using Claude Code for Development

Tell Claude Code:

```
"Add support for [site.com] to JARVIS extension.
Use Chrome DevTools MCP to analyze the site and identify:
1. Large scripts that can be lazy-loaded
2. Ad/tracking scripts to block
3. Images/videos to optimize

Then create the site script with JARVIS_SITE_CONFIG."
```

Claude will:
1. Use MCP to inspect the site
2. Identify optimization opportunities
3. Create the site script
4. Update manifest and sites.json
5. Test the implementation

## Tips

- Run patches at `document_start` to intercept early
- Use MutationObserver for dynamic content
- Always track stats for the popup
- Test in incognito to avoid cache issues
- Check console for errors after patches apply
