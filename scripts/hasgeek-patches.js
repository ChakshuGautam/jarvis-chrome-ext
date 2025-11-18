// JARVIS - Hasgeek Performance Patches
// This script runs at document_start to intercept and optimize resource loading

// Site configuration for dynamic UI generation
window.JARVIS_SITE_CONFIG = {
  id: 'hasgeek',
  name: 'Hasgeek',
  emoji: '⚡',
  matches: ['hasgeek.com'],

  features: [
    { id: 'lazyRazorpay', label: 'Lazy Load Razorpay', emoji: '🚀', default: true },
    { id: 'fixRedirects', label: 'Fix Image Redirects', emoji: '🖼️', default: true },
    { id: 'lazyImages', label: 'Lazy Load Images', emoji: '⏳', default: true },
    { id: 'lazyMaps', label: 'Lazy Load Maps', emoji: '🗺️', default: true },
    { id: 'removeImages', label: 'Remove Images', emoji: '📷', default: false },
    { id: 'removeVideos', label: 'Remove Videos', emoji: '🎥', default: false }
  ],

  stats: [
    { id: 'blockedScripts', label: 'Scripts Blocked' },
    { id: 'fixedRedirects', label: 'Redirects Fixed' },
    { id: 'lazyImages', label: 'Images Optimized' },
    { id: 'bandwidth', label: 'Estimated Savings', format: (stats) => `~${(stats.blockedScripts * 50) + (stats.fixedRedirects * 10) + (stats.lazyImages * 20)} KB` }
  ]
};

(async function() {
  'use strict';

  console.log('[JARVIS] Initializing performance patches...');

  // Load settings
  let settings = {
    enabled: true,
    lazyRazorpay: true,
    fixRedirects: true,
    lazyImages: true,
    lazyMaps: true,
    removeImages: false,
    removeVideos: false
  };

  try {
    settings = await chrome.storage.sync.get(settings);
  } catch (e) {
    console.log('[JARVIS] Using default settings');
  }

  if (!settings.enabled) {
    console.log('[JARVIS] Extension disabled');
    return;
  }

  // Stats tracking
  const stats = {
    blockedScripts: 0,
    fixedRedirects: 0,
    lazyImages: 0
  };

  // ============================================
  // PATCH 1: Lazy Load Razorpay Payment Gateway
  // ============================================
  if (settings.lazyRazorpay) {
    console.log('[JARVIS] Patch 1: Lazy Razorpay enabled');

    let razorpayAllowed = false;
    const blockedRazorpayScripts = [];

    // Block existing script tags in HTML before they execute
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          if (node.tagName === 'SCRIPT' && node.src &&
              (node.src.includes('razorpay') || node.src.includes('checkout')) &&
              !razorpayAllowed) {
            console.log('[JARVIS] 🚫 Blocking Razorpay script:', node.src);
            blockedRazorpayScripts.push(node.src);
            stats.blockedScripts++;
            updateStats();

            // Remove the script before it executes
            node.type = 'javascript/blocked';
            node.remove();
          }
        });
      });
    });

    // Start observing immediately
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true
    });

    // Store original createElement for dynamic scripts
    const originalCreateElement = document.createElement.bind(document);

    // Override createElement to intercept dynamically created script tags
    document.createElement = function(tagName) {
      const element = originalCreateElement(tagName);

      if (tagName.toLowerCase() === 'script') {
        const originalSrcSetter = Object.getOwnPropertyDescriptor(
          HTMLScriptElement.prototype,
          'src'
        ).set;

        Object.defineProperty(element, 'src', {
          set: function(value) {
            if (value && (value.includes('razorpay') || value.includes('checkout')) && !razorpayAllowed) {
              console.log('[JARVIS] 🚫 Blocking dynamic Razorpay script:', value);
              blockedRazorpayScripts.push(value);
              stats.blockedScripts++;
              updateStats();
              // Store the script element to load later
              element._blockedSrc = value;
              element.type = 'javascript/blocked';
              return;
            }
            originalSrcSetter.call(this, value);
          },
          get: function() {
            return this.getAttribute('src') || this._blockedSrc;
          }
        });
      }

      return element;
    };

    // Listen for payment button clicks
    document.addEventListener('click', function(e) {
      const target = e.target.closest('button, a');
      if (target && (
        target.textContent.includes('TICKET') ||
        target.textContent.includes('GET TICKETS') ||
        target.textContent.includes('BECOME A MEMBER') ||
        target.textContent.includes('BUY') ||
        target.textContent.includes('REGISTER')
      )) {
        if (!razorpayAllowed) {
          console.log('[JARVIS] 💳 Payment button clicked, loading Razorpay...');
          razorpayAllowed = true;

          // Stop blocking new scripts
          observer.disconnect();

          // Tell background script to unblock Razorpay
          chrome.runtime.sendMessage({ action: 'allowRazorpay' }, (response) => {
            if (response && response.success) {
              console.log('[JARVIS] 💳 Razorpay unblocked, injecting scripts...');

              // Inject Razorpay checkout script
              const script = originalCreateElement('script');
              script.src = 'https://checkout.razorpay.com/v1/checkout.js';
              script.async = true;
              script.onload = () => {
                console.log('[JARVIS] ✅ Razorpay loaded successfully');
                stats.blockedScripts--;
                updateStats();
                // Trigger the button click again to open payment modal
                setTimeout(() => target.click(), 500);
              };
              document.head.appendChild(script);
            }
          });

          // Prevent default action until Razorpay loads
          e.preventDefault();
          e.stopPropagation();
        }
      }
    }, true);
  }

  // ============================================
  // PATCH 2: Fix Image Redirects
  // ============================================
  if (settings.fixRedirects) {
    console.log('[JARVIS] Patch 2: Fix Image Redirects enabled');

    function fixImageUrl(url) {
      if (!url || !url.includes('images.hasgeek.com/embed/file/')) {
        return url;
      }

      // Extract file hash and size from URL
      // Pattern: images.hasgeek.com/embed/file/{hash}?size={size}
      const match = url.match(/file\/([a-f0-9]+)(?:\?size=(\d+))?/);
      if (match) {
        const hash = match[1];
        const size = match[2] || '80';

        // Build direct S3 URL (avoiding 301 redirect)
        // Note: Extension varies (.jpeg, .png). We'll try .jpeg first
        const newUrl = `https://imgee.s3.amazonaws.com/imgee/${hash}_w${size}_h${size}.jpeg`;

        console.log('[JARVIS] 🖼️ Fixed redirect:', url.substring(0, 60) + '... → imgee.s3');
        stats.fixedRedirects++;
        updateStats();

        return newUrl;
      }

      return url;
    }

    // Patch img.src setter
    const originalImgSrcSetter = Object.getOwnPropertyDescriptor(
      HTMLImageElement.prototype,
      'src'
    ).set;

    Object.defineProperty(HTMLImageElement.prototype, 'src', {
      set: function(value) {
        originalImgSrcSetter.call(this, fixImageUrl(value));
      },
      get: function() {
        return this.getAttribute('src');
      }
    });

    // Also patch setAttribute for images
    const originalSetAttribute = Element.prototype.setAttribute;
    Element.prototype.setAttribute = function(name, value) {
      if (this.tagName === 'IMG' && name === 'src') {
        value = fixImageUrl(value);
      }
      return originalSetAttribute.call(this, name, value);
    };
  }

  // ============================================
  // PATCH 3: Add Lazy Loading to Images
  // ============================================
  if (settings.lazyImages) {
    console.log('[JARVIS] Patch 3: Lazy Load Images enabled');

    function addLazyLoading() {
      const images = document.querySelectorAll('img:not([loading])');
      let count = 0;

      images.forEach((img, index) => {
        // Skip first 3 images (likely above fold)
        if (index >= 3) {
          img.setAttribute('loading', 'lazy');
          count++;
        }
      });

      if (count > 0) {
        console.log(`[JARVIS] ⏳ Added lazy loading to ${count} images`);
        stats.lazyImages = count;
        updateStats();
      }
    }

    // Run when DOM is ready
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', addLazyLoading);
    } else {
      addLazyLoading();
    }

    // Also watch for dynamically added images
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          if (node.tagName === 'IMG' && !node.hasAttribute('loading')) {
            node.setAttribute('loading', 'lazy');
            stats.lazyImages++;
          }
        });
      });
    });

    document.addEventListener('DOMContentLoaded', () => {
      observer.observe(document.body, { childList: true, subtree: true });
    });
  }

  // ============================================
  // PATCH 4: Lazy Load OpenStreetMap Tiles
  // ============================================
  if (settings.lazyMaps) {
    console.log('[JARVIS] Patch 4: Lazy Load Maps enabled');

    const originalFetch = window.fetch;
    let mapTilesBlocked = 0;
    let mapLoadingAllowed = false;

    window.fetch = function(...args) {
      const url = typeof args[0] === 'string' ? args[0] : args[0].url;

      // Block OpenStreetMap tiles initially
      if (url && url.includes('openstreetmap.org') && !mapLoadingAllowed) {
        console.log('[JARVIS] 🗺️ Blocking map tile (will load on scroll)');
        mapTilesBlocked++;
        stats.blockedScripts++;
        updateStats();
        // Return empty promise that never resolves (map will retry later)
        return new Promise(() => {});
      }

      return originalFetch.apply(this, args);
    };

    // Allow map loading when user scrolls near venue
    const checkVenueInView = () => {
      const venueSection = document.querySelector('h2');
      if (venueSection && venueSection.textContent.includes('Venue')) {
        const observer = new IntersectionObserver((entries) => {
          entries.forEach(entry => {
            if (entry.isIntersecting && !mapLoadingAllowed) {
              console.log('[JARVIS] 🗺️ Venue visible, allowing map tiles');
              mapLoadingAllowed = true;
              window.fetch = originalFetch; // Restore fetch
              observer.disconnect();
            }
          });
        }, { rootMargin: '100px' });

        observer.observe(venueSection);
      }
    };

    document.addEventListener('DOMContentLoaded', checkVenueInView);
    setTimeout(checkVenueInView, 1000); // Retry in case DOM changes
  }

  // ============================================
  // PATCH 5: Remove Images (Optional)
  // ============================================
  if (settings.removeImages) {
    console.log('[JARVIS] Patch 5: Remove Images enabled');

    function removeImages() {
      let removed = 0;
      document.querySelectorAll('img').forEach(img => {
        console.log('[JARVIS] 🗑️ Removed image');
        img.remove();
        removed++;
      });

      // Also remove picture elements
      document.querySelectorAll('picture').forEach(pic => {
        console.log('[JARVIS] 🗑️ Removed picture element');
        pic.remove();
        removed++;
      });

      return removed;
    }

    // Run immediately
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', removeImages);
    } else {
      removeImages();
    }

    // Watch for new images
    const imageObserver = new MutationObserver(() => {
      removeImages();
    });

    imageObserver.observe(document.documentElement, {
      childList: true,
      subtree: true
    });
  }

  // ============================================
  // PATCH 6: Remove Videos (Optional)
  // ============================================
  if (settings.removeVideos) {
    console.log('[JARVIS] Patch 6: Remove Videos enabled');

    function removeVideos() {
      let removed = 0;

      // Remove video elements
      document.querySelectorAll('video').forEach(video => {
        console.log('[JARVIS] 🗑️ Removed video element');
        video.remove();
        removed++;
      });

      // Remove YouTube/Vimeo iframes
      document.querySelectorAll('iframe').forEach(iframe => {
        const src = iframe.src || '';
        if (src.includes('youtube.com') || src.includes('vimeo.com') ||
            src.includes('youtu.be')) {
          console.log('[JARVIS] 🗑️ Removed video iframe');
          iframe.remove();
          removed++;
        }
      });

      // Remove video containers
      document.querySelectorAll('[class*="video"]').forEach(videoDiv => {
        if (videoDiv.querySelector('video') || videoDiv.querySelector('iframe[src*="youtube"]')) {
          console.log('[JARVIS] 🗑️ Removed video container');
          videoDiv.remove();
          removed++;
        }
      });

      return removed;
    }

    // Run immediately
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', removeVideos);
    } else {
      removeVideos();
    }

    // Watch for new videos
    const videoObserver = new MutationObserver(() => {
      removeVideos();
    });

    videoObserver.observe(document.documentElement, {
      childList: true,
      subtree: true
    });
  }

  // ============================================
  // Stats Communication
  // ============================================
  function updateStats() {
    try {
      chrome.runtime.sendMessage({
        action: 'statsUpdate',
        stats: stats
      });
    } catch (e) {
      // Ignore if popup not open
    }
  }

  // Listen for stats requests from popup
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'getStats') {
      sendResponse({ stats: stats });
    }
  });

  // Report final stats on page load
  window.addEventListener('load', () => {
    console.log('[JARVIS] 📊 Final stats:', stats);
    console.log(`[JARVIS] 🎉 Estimated bandwidth saved: ~${
      (stats.blockedScripts * 50) + (stats.fixedRedirects * 10) + (stats.lazyImages * 20)
    } KB`);
    updateStats();
  });

  console.log('[JARVIS] ✅ All patches initialized successfully!');
})();
