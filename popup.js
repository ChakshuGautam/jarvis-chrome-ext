// JARVIS Popup - Minimal Toggle-Based UI

let currentSite = null;
let siteConfigs = {};

// Initialize
document.addEventListener('DOMContentLoaded', async () => {
  try {
    // Load site configs
    console.log('[JARVIS Popup] Loading sites.json...');
    const sites = await fetch('sites.json').then(r => r.json());
    console.log('[JARVIS Popup] Found sites:', sites);

    for (const site of sites) {
      console.log('[JARVIS Popup] Loading config for:', site.id);
      const config = await loadSiteConfig(site.script);
      if (config) {
        console.log('[JARVIS Popup] Loaded config:', config.id, config);
        siteConfigs[config.id] = config;
      } else {
        console.warn('[JARVIS Popup] Failed to load config for:', site.id);
      }
    }

    console.log('[JARVIS Popup] All configs loaded:', Object.keys(siteConfigs));

    // Detect current site
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    console.log('[JARVIS Popup] Current URL:', tab.url);
    detectSite(tab.url);

    // Load settings
    await loadSettings();

    // Attach listeners
    attachListeners();

    // Load stats
    if (currentSite) loadStats();
  } catch (error) {
    console.error('[JARVIS Popup] Initialization error:', error);
  }
});

/**
 * Load site config from script
 */
async function loadSiteConfig(scriptPath) {
  try {
    console.log('[JARVIS Popup] Fetching script:', scriptPath);
    const response = await fetch(scriptPath);
    console.log('[JARVIS Popup] Fetch response status:', response.status);
    const text = await response.text();
    console.log('[JARVIS Popup] Script text length:', text.length);

    const match = text.match(/window\.JARVIS_SITE_CONFIG\s*=\s*({[\s\S]*?});/);
    console.log('[JARVIS Popup] Config regex match:', match ? 'found' : 'not found');

    if (match) {
      console.log('[JARVIS Popup] Matched config text:', match[1].substring(0, 100) + '...');
      const config = new Function(`return ${match[1]}`)();
      console.log('[JARVIS Popup] Parsed config:', config);
      return config;
    }
  } catch (e) {
    console.error('[JARVIS Popup] Failed to load config:', scriptPath, e);
  }
  return null;
}

/**
 * Detect current site
 */
function detectSite(url) {
  console.log('[JARVIS Popup] Detecting site for URL:', url);
  console.log('[JARVIS Popup] Available configs:', Object.keys(siteConfigs));

  for (const [id, config] of Object.entries(siteConfigs)) {
    console.log('[JARVIS Popup] Checking config:', id, 'matches:', config.matches);
    if (config.matches.some(pattern => {
      const matches = url.includes(pattern);
      console.log('[JARVIS Popup] Pattern', pattern, 'matches:', matches);
      return matches;
    })) {
      console.log('[JARVIS Popup] Site detected:', id);
      currentSite = id;
      renderSite(config, url);
      return;
    }
  }
  console.log('[JARVIS Popup] No site detected, showing unsupported');
  renderUnsupported(url);
}

/**
 * Render supported site
 */
function renderSite(config, url) {
  // Update header
  document.getElementById('siteName').textContent = config.name;
  document.getElementById('siteUrl').textContent = new URL(url).hostname;

  const content = document.getElementById('content');
  content.innerHTML = '';

  // Features section
  if (config.features.length > 0) {
    const section = createSection('Optimizations', config.features.map(f => ({
      id: f.id,
      label: f.label,
      emoji: f.emoji,
      default: f.default
    })));
    content.appendChild(section);
  }

  // Stats section
  if (config.stats.length > 0) {
    const stats = document.createElement('div');
    stats.className = 'stats';
    config.stats.forEach(stat => {
      const statEl = document.createElement('div');
      statEl.className = 'stat';
      statEl.innerHTML = `
        <div class="stat-value" id="${config.id}_${stat.id}">0</div>
        <div class="stat-label">${stat.label}</div>
      `;
      stats.appendChild(statEl);
    });
    content.appendChild(stats);
  }
}

/**
 * Create a toggle section
 */
function createSection(title, items) {
  const section = document.createElement('div');
  section.className = 'section';

  const header = document.createElement('div');
  header.className = 'section-header';
  header.innerHTML = `
    <div class="section-title">${title}</div>
    <div class="section-toggle">▼</div>
  `;

  const body = document.createElement('div');
  body.className = 'section-body expanded';

  items.forEach(item => {
    const toggle = document.createElement('div');
    toggle.className = 'toggle-item';
    toggle.innerHTML = `
      <div class="toggle-label">
        <span class="toggle-emoji">${item.emoji}</span>
        <span>${item.label}</span>
      </div>
      <label class="small-toggle">
        <input type="checkbox" class="feature-checkbox"
               data-feature="${item.id}"
               ${item.default ? 'checked' : ''}>
        <span class="small-track"></span>
      </label>
    `;
    body.appendChild(toggle);
  });

  section.appendChild(header);
  section.appendChild(body);

  // Toggle expand/collapse
  header.addEventListener('click', () => {
    body.classList.toggle('expanded');
    header.querySelector('.section-toggle').textContent =
      body.classList.contains('expanded') ? '▼' : '▶';
  });

  return section;
}

/**
 * Render unsupported site
 */
function renderUnsupported(url) {
  const domain = new URL(url).hostname;
  document.getElementById('siteName').textContent = domain;
  document.getElementById('siteUrl').textContent = 'Not supported';

  const content = document.getElementById('content');
  content.innerHTML = `
    <div class="unsupported">
      <div class="unsupported-icon">ℹ️</div>
      <div class="unsupported-title">Site Not Supported</div>
      <div class="unsupported-text">
        JARVIS currently supports:<br>
        ${Object.values(siteConfigs).map(c => c.name).join(', ')}
      </div>
    </div>
  `;
}

/**
 * Load settings
 */
async function loadSettings() {
  const defaults = { enabled: true };
  Object.values(siteConfigs).forEach(config => {
    config.features.forEach(f => defaults[f.id] = f.default);
  });

  const settings = await chrome.storage.sync.get(defaults);
  document.getElementById('masterToggle').checked = settings.enabled;

  document.querySelectorAll('.feature-checkbox').forEach(cb => {
    cb.checked = settings[cb.dataset.feature];
  });
}

/**
 * Attach listeners
 */
function attachListeners() {
  // Master toggle
  document.getElementById('masterToggle').addEventListener('change', async (e) => {
    await chrome.storage.sync.set({ enabled: e.target.checked });
    reloadTab();
  });

  // Feature toggles
  document.querySelectorAll('.feature-checkbox').forEach(cb => {
    cb.addEventListener('change', async (e) => {
      await chrome.storage.sync.set({ [e.target.dataset.feature]: e.target.checked });
      reloadTab();
    });
  });
}

/**
 * Reload current tab
 */
async function reloadTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (currentSite) chrome.tabs.reload(tab.id);
}

/**
 * Load stats
 */
async function loadStats() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const response = await chrome.tabs.sendMessage(tab.id, { action: 'getStats' });
    if (response?.stats) updateStats(response.stats);
  } catch (e) {
    // Stats not available yet
  }
}

/**
 * Update stats display
 */
function updateStats(stats) {
  if (!currentSite) return;

  const config = siteConfigs[currentSite];
  config.stats.forEach(stat => {
    const el = document.getElementById(`${config.id}_${stat.id}`);
    if (el) {
      el.textContent = stat.format ? stat.format(stats) : (stats[stat.id] || 0);
    }
  });
}

// Listen for stats updates
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.action === 'statsUpdate') {
    if (msg.site === currentSite || (!msg.site && currentSite === 'hasgeek')) {
      updateStats(msg.stats);
    }
  }
});
