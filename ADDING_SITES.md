# Adding New Sites to JARVIS

Quick guide to add optimization support for a new website using Claude Code.

## Using the Site Analyzer Subagent (Recommended)

The easiest way to add a new site is to use Claude Code's `site-analyzer` subagent, which automates the entire process.

### Simple Command

```bash
# In Claude Code, just ask:
"Add support for example.com to JARVIS"
```

The `site-analyzer` subagent will automatically:
1. Open the site in Chrome DevTools MCP
2. Analyze network requests and page structure
3. Identify optimization opportunities
4. Create the site script with JARVIS_SITE_CONFIG
5. Update sites.json and manifest.json
6. Test the implementation
7. Report performance impact

### What the Subagent Does

**Site Analysis:**
- Opens site using `mcp__chrome-devtools__new_page`
- Takes snapshot using `mcp__chrome-devtools__take_snapshot`
- Analyzes network requests using `mcp__chrome-devtools__list_network_requests`
- Identifies large scripts, ads, tracking, redirects, and media
- Tests patches using `mcp__chrome-devtools__evaluate_script`

**Implementation:**
- Creates `scripts/{sitename}-patches.js` with proper structure
- Implements common optimizations (lazy loading, ad blocking, etc.)
- Updates `sites.json` registry
- Updates `manifest.json` permissions and content scripts
- Adds stats tracking and settings integration

**Testing:**
- Verifies patches in Chrome DevTools
- Checks console logs for errors
- Validates network blocking
- Measures performance impact

### Example Workflow

```bash
# Add a new site
You: "Add support for reddit.com to JARVIS"

# The subagent analyzes and implements everything
# Then provides a summary of optimizations and performance gains

# Update an existing site
You: "Add video removal feature to The Sun optimization"

# The subagent updates the existing site script
```

## Manual Process (Alternative)

If you prefer to add sites manually or need custom control:

### 1. Create Site Script

Create `scripts/yoursite-patches.js`:

```javascript
window.JARVIS_SITE_CONFIG = {
  id: 'yoursite',
  name: 'Your Site Name',
  emoji: '🌐',
  matches: ['yoursite.com'],

  features: [
    { id: 'blockAds', label: 'Block Ads', emoji: '🚫', default: true }
  ],

  stats: [
    { id: 'blockedAds', label: 'Ads Blocked' }
  ]
};

(async function() {
  'use strict';
  const settings = await chrome.storage.sync.get({
    enabled: true,
    blockAds: true
  });

  if (!settings.enabled) return;

  const stats = { blockedAds: 0 };

  // Your optimization code here

  // Send stats to popup
  setInterval(() => {
    chrome.runtime.sendMessage({
      action: 'statsUpdate',
      site: 'yoursite',
      stats: stats
    });
  }, 1000);

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.action === 'getStats') {
      sendResponse({ stats });
    }
  });
})();
```

### 2. Register Site

Add to `sites.json`:
```json
{
  "id": "yoursite",
  "script": "scripts/yoursite-patches.js"
}
```

### 3. Update Manifest

Add to `manifest.json`:
```json
{
  "host_permissions": ["https://yoursite.com/*"],
  "content_scripts": [{
    "matches": ["https://yoursite.com/*"],
    "js": ["scripts/yoursite-patches.js"],
    "run_at": "document_start"
  }]
}
```

### 4. Test

1. Reload extension: `chrome://extensions/` → Reload
2. Visit site and check popup
3. Inspect console for `[JARVIS]` logs

## Common Optimizations

**Block Scripts:**
```javascript
const observer = new MutationObserver(mutations => {
  mutations.forEach(m => {
    m.addedNodes.forEach(node => {
      if (node.tagName === 'SCRIPT' && node.src.includes('ads')) {
        node.remove();
        stats.blockedAds++;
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

**Override Fetch:**
```javascript
const originalFetch = window.fetch;
window.fetch = function(...args) {
  if (args[0].includes('analytics')) {
    return Promise.resolve(new Response());
  }
  return originalFetch.apply(this, args);
};
```

## Tips

- Use the `site-analyzer` subagent for fastest results
- Run patches at `document_start` to intercept early
- Always track stats for the popup
- Test in incognito to avoid cache issues
