// JARVIS Background Service Worker

console.log('[JARVIS] Background service worker started');

// Initialize default settings on install
chrome.runtime.onInstalled.addListener(async () => {
  console.log('[JARVIS] Extension installed/updated');

  await chrome.storage.sync.set({
    enabled: true,
    lazyRazorpay: true,
    fixRedirects: true,
    lazyImages: true,
    lazyMaps: true,
    blockAds: true,
    removeImages: false,
    removeVideos: false
  });

  // Enable blocking rules by default
  await updateBlockingRules({ enabled: true, lazyRazorpay: true });

  // Show welcome notification
  chrome.notifications.create({
    type: 'basic',
    iconUrl: 'icons/icon128.png',
    title: 'JARVIS Activated',
    message: 'Performance optimizations enabled for Hasgeek.com and The Sun'
  });
});

// Update blocking rules based on settings
async function updateBlockingRules(settings) {
  const shouldBlock = settings.enabled && settings.lazyRazorpay;

  if (shouldBlock) {
    await chrome.declarativeNetRequest.updateEnabledRulesets({
      enableRulesetIds: ['razorpay_blocker']
    });
    console.log('[JARVIS] Razorpay blocking enabled');
  } else {
    await chrome.declarativeNetRequest.updateEnabledRulesets({
      disableRulesetIds: ['razorpay_blocker']
    });
    console.log('[JARVIS] Razorpay blocking disabled');
  }
}

// Listen for settings changes
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'sync') {
    chrome.storage.sync.get(['enabled', 'lazyRazorpay'], (settings) => {
      updateBlockingRules(settings);
    });
  }
});

// Handle messages from content scripts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'statsUpdate') {
    console.log('[JARVIS] Stats update from tab:', sender.tab.id, message.stats);

    // Forward to popup if open
    chrome.runtime.sendMessage(message).catch(() => {
      // Popup not open, ignore
    });
  }

  // Allow Razorpay when payment button clicked
  if (message.action === 'allowRazorpay') {
    console.log('[JARVIS] Payment button clicked, unblocking Razorpay...');

    // Disable the blocking rules
    chrome.declarativeNetRequest.updateEnabledRulesets({
      disableRulesetIds: ['razorpay_blocker']
    }).then(() => {
      console.log('[JARVIS] Razorpay unblocked');
      sendResponse({ success: true });

      // Re-enable blocking after 60 seconds
      setTimeout(() => {
        chrome.declarativeNetRequest.updateEnabledRulesets({
          enableRulesetIds: ['razorpay_blocker']
        });
        console.log('[JARVIS] Razorpay blocking re-enabled');
      }, 60000);
    });

    return true; // Keep channel open for async response
  }
});

// Monitor navigation to supported sites
chrome.webNavigation.onCommitted.addListener((details) => {
  if (details.url.includes('hasgeek.com')) {
    console.log('[JARVIS] Navigated to Hasgeek:', details.url);
  } else if (details.url.includes('thesun.co.uk')) {
    console.log('[JARVIS] Navigated to The Sun:', details.url);
  }
}, {
  url: [
    { hostContains: 'hasgeek.com' },
    { hostContains: 'thesun.co.uk' }
  ]
});
