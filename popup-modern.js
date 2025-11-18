// JARVIS Modern Popup - Dynamic UI Generation with Modern Design

let currentSite = null;
let siteConfigs = {};

// Load sites registry and initialize
document.addEventListener('DOMContentLoaded', async () => {
  // Load sites registry
  const sites = await fetch('sites.json').then(r => r.json());

  // Load each site's config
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

  // Attach event listeners
  attachEventListeners();
});

/**
 * Load site config by parsing JARVIS_SITE_CONFIG from script
 */
async function loadSiteConfig(scriptPath) {
  try {
    const response = await fetch(scriptPath);
    const scriptText = await response.text();

    const configMatch = scriptText.match(/window\.JARVIS_SITE_CONFIG\s*=\s*({[\s\S]*?});/);
    if (configMatch) {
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
      updateSiteInfo(config, url);
      renderSiteUI(config);
      return;
    }
  }

  // No supported site found
  renderUnsupportedSite(url);
}

/**
 * Update the site info section in header
 */
function updateSiteInfo(config, url) {
  document.getElementById('siteIcon').textContent = config.emoji;
  document.getElementById('siteName').textContent = config.name;

  // Truncate URL if too long
  const domain = new URL(url).hostname;
  document.getElementById('siteUrl').textContent = domain;
}

/**
 * Render UI for a supported site
 */
function renderSiteUI(config) {
  const container = document.getElementById('content');
  container.innerHTML = '';

  // Features Section
  if (config.features.length > 0) {
    const featuresSection = document.createElement('div');
    featuresSection.innerHTML = `
      <div class="section-title">
        🛠️ Optimizations
      </div>
    `;

    const featureList = document.createElement('div');
    featureList.className = 'feature-list';

    config.features.forEach(feature => {
      const featureItem = document.createElement('div');
      featureItem.className = 'feature-item';
      featureItem.innerHTML = `
        <div class="feature-label">
          <span class="feature-emoji">${feature.emoji}</span>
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
      featureList.appendChild(featureItem);
    });

    featuresSection.appendChild(featureList);
    container.appendChild(featuresSection);
  }

  // Stats Section
  if (config.stats.length > 0) {
    const statsSection = document.createElement('div');
    statsSection.innerHTML = `
      <div class="section-title">
        📊 Current Session
      </div>
    `;

    const statsGrid = document.createElement('div');
    statsGrid.className = 'stats-grid';

    config.stats.forEach(stat => {
      const statCard = document.createElement('div');
      statCard.className = 'stat-card';
      statCard.innerHTML = `
        <div class="stat-value" id="${config.id}_${stat.id}">0</div>
        <div class="stat-label">${stat.label}</div>
      `;
      statsGrid.appendChild(statCard);
    });

    statsSection.appendChild(statsGrid);
    container.appendChild(statsSection);
  }
}

/**
 * Render unsupported site message
 */
function renderUnsupportedSite(url) {
  const domain = new URL(url).hostname;

  document.getElementById('siteIcon').textContent = '🌐';
  document.getElementById('siteName').textContent = domain;
  document.getElementById('siteUrl').textContent = 'Not supported';
  document.getElementById('statusBadge').classList.add('inactive');
  document.getElementById('statusText').textContent = 'Inactive';

  const container = document.getElementById('content');
  container.innerHTML = `
    <div class="unsupported">
      <div class="unsupported-icon">ℹ️</div>
      <h3>Site Not Supported</h3>
      <p>JARVIS doesn't have optimizations for this website yet.</p>
      <div class="supported-sites">
        ${Object.values(siteConfigs).map(config => `
          <div class="supported-site">
            <span>${config.emoji}</span>
            <span>${config.name}</span>
          </div>
        `).join('')}
      </div>
    </div>
  `;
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

  updateStatusBadge(settings.enabled);
}

/**
 * Attach event listeners
 */
function attachEventListeners() {
  // Master toggle
  document.getElementById('masterToggle').addEventListener('change', async (e) => {
    const enabled = e.target.checked;
    await chrome.storage.sync.set({ enabled });
    updateStatusBadge(enabled);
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
 * Update status badge based on enabled state
 */
function updateStatusBadge(enabled) {
  const badge = document.getElementById('statusBadge');
  const text = document.getElementById('statusText');

  if (!enabled) {
    badge.classList.add('inactive');
    text.textContent = 'Disabled';
  } else if (currentSite) {
    badge.classList.remove('inactive');
    text.textContent = 'Active';
  } else {
    badge.classList.add('inactive');
    text.textContent = 'Inactive';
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
