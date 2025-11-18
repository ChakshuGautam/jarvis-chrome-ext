// JARVIS Popup - Dynamic UI Generation
// Generates UI based on site configurations

let currentSite = null;
let siteConfigs = {};

// Load sites registry and initialize
document.addEventListener('DOMContentLoaded', async () => {
  // Load sites registry
  const sites = await fetch('sites.json').then(r => r.json());

  // Load each site's config by injecting its script temporarily
  for (const site of sites) {
    const config = await loadSiteConfig(site.script);
    if (config) {
      siteConfigs[config.id] = config;
    }
  }

  // Detect current site
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  detectCurrentSite(tab.url);

  // Load and apply settings
  await loadSettings();

  // Load stats from current tab
  if (currentSite) {
    loadStats();
  }
});

/**
 * Load site config by executing its script in an isolated context
 */
async function loadSiteConfig(scriptPath) {
  try {
    const response = await fetch(scriptPath);
    const scriptText = await response.text();

    // Extract JARVIS_SITE_CONFIG from script
    // (Scripts set window.JARVIS_SITE_CONFIG but we can't execute them directly in popup)
    // Instead, we'll use a simpler approach: import as text and parse

    const configMatch = scriptText.match(/window\.JARVIS_SITE_CONFIG\s*=\s*({[\s\S]*?});/);
    if (configMatch) {
      // Use Function constructor to safely evaluate the config object
      const config = new Function(`return ${configMatch[1]}`)();
      return config;
    }
  } catch (e) {
    console.error('Failed to load site config:', scriptPath, e);
  }
  return null;
}

/**
 * Detect which site the current tab is on
 */
function detectCurrentSite(url) {
  for (const [id, config] of Object.entries(siteConfigs)) {
    if (config.matches.some(pattern => url.includes(pattern))) {
      currentSite = id;
      renderSiteUI(config);
      return;
    }
  }

  // No supported site found
  renderUnsupportedSite();
}

/**
 * Render UI for a supported site
 */
function renderSiteUI(config) {
  const container = document.getElementById('content');
  container.innerHTML = '';

  // Update status
  document.getElementById('statusText').textContent = `Active on ${config.name}`;

  // Render features section
  const featuresDiv = document.createElement('div');
  featuresDiv.className = 'features';
  featuresDiv.innerHTML = `<h3>${config.emoji} ${config.name} Optimizations</h3>`;

  config.features.forEach(feature => {
    const featureItem = document.createElement('div');
    featureItem.className = 'feature-item';
    featureItem.innerHTML = `
      <div class="feature-label">
        <span>${feature.emoji}</span>
        <span>${feature.label}</span>
      </div>
      <label class="feature-toggle">
        <input type="checkbox" class="feature-checkbox"
               data-site="${config.id}"
               data-feature="${feature.id}"
               ${feature.default ? 'checked' : ''}>
        <span class="feature-slider"></span>
      </label>
    `;
    featuresDiv.appendChild(featureItem);
  });

  container.appendChild(featuresDiv);

  // Render stats section
  const statsDiv = document.createElement('div');
  statsDiv.className = 'stats';
  statsDiv.id = `${config.id}Stats`;
  statsDiv.innerHTML = `<h3>📊 Current Session</h3>`;

  config.stats.forEach(stat => {
    const statItem = document.createElement('div');
    statItem.className = 'stat-item';
    statItem.innerHTML = `
      <span>${stat.label}:</span>
      <span class="stat-value" id="${config.id}_${stat.id}">0</span>
    `;
    statsDiv.appendChild(statItem);
  });

  container.appendChild(statsDiv);

  // Attach event listeners to feature toggles
  attachFeatureListeners();
}

/**
 * Render unsupported site message
 */
function renderUnsupportedSite() {
  const container = document.getElementById('content');
  container.innerHTML = '';

  document.getElementById('statusText').textContent = 'Site Not Supported';

  const unsupportedDiv = document.createElement('div');
  unsupportedDiv.className = 'stats';
  unsupportedDiv.innerHTML = `
    <h3>ℹ️ Site Not Supported</h3>
    <p style="font-size: 13px; opacity: 0.9; line-height: 1.5;">
      JARVIS currently supports:
    </p>
    <ul style="font-size: 13px; opacity: 0.9; margin-top: 8px; padding-left: 20px;">
      ${Object.values(siteConfigs).map(config =>
        `<li>${config.matches.join(', ')}</li>`
      ).join('')}
    </ul>
  `;

  container.appendChild(unsupportedDiv);
}

/**
 * Load settings from storage
 */
async function loadSettings() {
  // Build defaults from all site configs
  const defaults = { enabled: true };
  Object.values(siteConfigs).forEach(config => {
    config.features.forEach(feature => {
      defaults[feature.id] = feature.default;
    });
  });

  const settings = await chrome.storage.sync.get(defaults);

  // Set master toggle
  document.getElementById('masterToggle').checked = settings.enabled;

  // Set feature toggles
  document.querySelectorAll('.feature-checkbox').forEach(checkbox => {
    const feature = checkbox.dataset.feature;
    checkbox.checked = settings[feature];
  });

  updateStatusText(settings.enabled);
}

/**
 * Attach event listeners to feature toggles
 */
function attachFeatureListeners() {
  // Master toggle
  document.getElementById('masterToggle').addEventListener('change', async (e) => {
    const enabled = e.target.checked;
    await chrome.storage.sync.set({ enabled });
    updateStatusText(enabled);
    reloadCurrentTab();
  });

  // Feature toggles
  document.querySelectorAll('.feature-checkbox').forEach(checkbox => {
    checkbox.addEventListener('change', async (e) => {
      const feature = e.target.dataset.feature;
      const value = e.target.checked;
      await chrome.storage.sync.set({ [feature]: value });
      reloadCurrentTab();
    });
  });
}

/**
 * Update status text based on enabled state
 */
function updateStatusText(enabled) {
  const statusText = document.getElementById('statusText');

  if (!enabled) {
    statusText.textContent = 'Disabled';
    return;
  }

  if (currentSite && siteConfigs[currentSite]) {
    statusText.textContent = `Active on ${siteConfigs[currentSite].name}`;
  } else {
    statusText.textContent = 'Site Not Supported';
  }
}

/**
 * Reload the current tab
 */
async function reloadCurrentTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const config = siteConfigs[currentSite];

  if (config && config.matches.some(pattern => tab.url.includes(pattern))) {
    chrome.tabs.reload(tab.id);
  }
}

/**
 * Load stats from content script
 */
async function loadStats() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const response = await chrome.tabs.sendMessage(tab.id, { action: 'getStats' });

    if (response && response.stats) {
      updateStatsDisplay(response.stats);
    }
  } catch (error) {
    console.log('Stats not available yet:', error);
  }
}

/**
 * Update stats display with values
 */
function updateStatsDisplay(stats) {
  if (!currentSite) return;

  const config = siteConfigs[currentSite];
  config.stats.forEach(stat => {
    const element = document.getElementById(`${config.id}_${stat.id}`);
    if (element) {
      if (stat.format) {
        element.textContent = stat.format(stats);
      } else {
        element.textContent = stats[stat.id] || 0;
      }
    }
  });
}

// Listen for stats updates from content scripts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'statsUpdate') {
    // Check if stats are for the current site
    if (message.site === currentSite || (!message.site && currentSite === 'hasgeek')) {
      updateStatsDisplay(message.stats);
    }
  }
});
