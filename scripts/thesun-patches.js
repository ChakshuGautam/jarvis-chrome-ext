// JARVIS - The Sun Ad Blocker
// This script runs at document_start to block ads and tracking

// Site configuration for dynamic UI generation
window.JARVIS_SITE_CONFIG = {
  id: 'thesun',
  name: 'The Sun',
  emoji: '☀️',
  matches: ['thesun.co.uk'],

  features: [
    { id: 'blockAds', label: 'Block Advertisements', emoji: '🚫', default: true },
    { id: 'removeImages', label: 'Remove Images', emoji: '🖼️', default: false },
    { id: 'removeVideos', label: 'Remove Videos', emoji: '🎬', default: false }
  ],

  stats: [
    { id: 'blockedAds', label: 'Ads Blocked' },
    { id: 'blockedScripts', label: 'Scripts Blocked' },
    { id: 'blockedTrackers', label: 'Trackers Blocked' }
  ]
};

(async function() {
  'use strict';

  console.log('[JARVIS] Initializing The Sun ad blocker...');

  // Load settings
  let settings = {
    enabled: true,
    blockAds: true,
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
    blockedAds: 0,
    blockedScripts: 0,
    blockedTrackers: 0
  };

  // ============================================
  // PATCH 1: Block Ad Scripts
  // ============================================
  if (settings.blockAds) {
    console.log('[JARVIS] Patch 1: Block Ads enabled');

    const adDomains = [
      'ads.thesun.co.uk',
      'doubleclick.net',
      'googlesyndication.com',
      'googletagmanager.com',
      'imasdk.googleapis.com',
      'amazon-adsystem.com',
      'tiqcdn.com',
      'facebook.net',
      'ads-twitter.com',
      'tiktok.com',
      'quantserve.com',
      'scorecardresearch.com',
      'permutive.com',
      'brandmetrics.com',
      'dotmetrics.net',
      'parsely.com',
      'onesignal.com',
      'sail-horizon.com',
      'ebxcdn.com',
      'mrf.io'
    ];

    // Block scripts via MutationObserver
    const scriptObserver = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          if (node.tagName === 'SCRIPT' && node.src) {
            const shouldBlock = adDomains.some(domain => node.src.includes(domain));
            if (shouldBlock) {
              console.log('[JARVIS] 🚫 Blocked ad script:', node.src.substring(0, 60) + '...');
              node.type = 'javascript/blocked';
              node.remove();
              stats.blockedScripts++;
              updateStats();
            }
          }
        });
      });
    });

    scriptObserver.observe(document.documentElement, {
      childList: true,
      subtree: true
    });

    // ============================================
    // PATCH 2: Remove Ad Containers
    // ============================================
    function removeAdContainers() {
      let removed = 0;

      // Remove iframes (most video/display ads)
      document.querySelectorAll('iframe').forEach(iframe => {
        const src = iframe.src || '';
        const shouldBlock = adDomains.some(domain => src.includes(domain)) ||
                           iframe.id?.includes('google_ads') ||
                           iframe.id?.includes('ad-') ||
                           iframe.className?.includes('advertisement');

        if (shouldBlock) {
          console.log('[JARVIS] 🗑️ Removed iframe ad');
          iframe.remove();
          removed++;
        }
      });

      // Remove ad divs and containers
      const adSelectors = [
        '[id*="ad-"]',
        '[class*="ad-"]',
        '[data-google-query-id]',
        '[class*="advertisement"]',
        '[id*="google_ads"]',
        '.advert',
        '#ad-wrapper',
        '[class*="dfp-"]'
      ];

      adSelectors.forEach(selector => {
        document.querySelectorAll(selector).forEach(el => {
          // Only remove if it looks like an ad (has minimal content, large height)
          const isLikelyAd = el.offsetHeight > 50 &&
                            el.offsetHeight < 800 &&
                            el.querySelectorAll('img, iframe').length < 5;

          if (isLikelyAd) {
            console.log('[JARVIS] 🗑️ Removed ad container:', selector);
            el.remove();
            removed++;
          }
        });
      });

      if (removed > 0) {
        stats.blockedAds += removed;
        updateStats();
      }

      return removed;
    }

    // Run immediately
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', removeAdContainers);
    } else {
      removeAdContainers();
    }

    // Re-run periodically to catch late-loading ads
    setInterval(removeAdContainers, 3000);

    // Watch for new ad containers
    const adObserver = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType === 1) { // Element node
            const isAd = node.id?.includes('google_ads') ||
                        node.id?.includes('ad-') ||
                        node.className?.includes('ad-') ||
                        node.className?.includes('advertisement') ||
                        node.getAttribute?.('data-google-query-id');

            if (isAd) {
              console.log('[JARVIS] 🗑️ Blocked new ad container');
              node.remove();
              stats.blockedAds++;
              updateStats();
            }
          }
        });
      });
    });

    adObserver.observe(document.documentElement, {
      childList: true,
      subtree: true
    });

    // ============================================
    // PATCH 3: Remove ALL Link Sections (Clean Reading Mode)
    // ============================================
    function removeAllLinkSections() {
      let removed = 0;

      // Find all container elements that have multiple links (likely recommendation sections)
      const allContainers = document.querySelectorAll('div, section, aside, article, nav, ul, ol');

      allContainers.forEach(container => {
        // Skip the main article content
        if (container.classList.contains('article-content') ||
            container.classList.contains('article__content') ||
            container.classList.contains('single--article') ||
            container.classList.contains('article__body') ||
            container.getAttribute('itemprop') === 'articleBody') {
          return;
        }

        // Skip if container IS the article or contains the article/content
        const isArticleContainer = container.querySelector('.single--article') !== null ||
                                    container.querySelector('.article__content') !== null ||
                                    container.querySelector('[itemprop="articleBody"]') !== null;
        if (isArticleContainer) {
          return;
        }

        // Count links in this container
        const links = container.querySelectorAll('a[href]');
        const linksToOtherPages = Array.from(links).filter(link => {
          const href = link.getAttribute('href') || '';
          // Filter out social share links, same-page anchors
          return href.startsWith('http') || href.startsWith('/');
        });

        // If container has multiple links to other pages, it's likely a recommendation/navigation section
        if (linksToOtherPages.length >= 2) {
          // Additional check: make sure it's not the main navigation
          const isNavigation = container.tagName === 'NAV' ||
                               container.getAttribute('role') === 'navigation' ||
                               container.classList.contains('nav') ||
                               container.id.includes('nav');

          const isSidebar = container.classList.contains('sidebar') ||
                           container.classList.contains('rail') ||
                           container.tagName === 'ASIDE';

          const isFooter = container.tagName === 'FOOTER' ||
                          container.classList.contains('footer');

          const isRecommendation = container.textContent?.includes('READ MORE') ||
                                  container.textContent?.includes('MOST READ') ||
                                  container.textContent?.includes('YOU MIGHT LIKE') ||
                                  container.textContent?.includes('RECOMMENDED') ||
                                  container.textContent?.includes('MORE FOR YOU') ||
                                  container.classList.contains('digital-personalisation') ||
                                  container.classList.contains('article-readmore');

          // Remove sidebars, footers, and recommendation sections, but keep main navigation
          if ((isSidebar || isFooter || isRecommendation) && !isNavigation) {
            console.log('[JARVIS] 🗑️ Removed link section with', linksToOtherPages.length, 'links');
            container.remove();
            removed++;
          }
        }
      });

      // Also remove specific known sections
      const specificSelectors = [
        '.digital-personalisation',
        '.article-readmore',
        '.single__sidebar',
        '.widget-sticky',
        '.widget-height',
        '.rail--classic',
        'aside.single__sidebar',
        '.article-boxout',  // Injected promotional boxes within articles
        '.inline-module--newsletter'  // Newsletter signup forms
      ];

      specificSelectors.forEach(selector => {
        document.querySelectorAll(selector).forEach(el => {
          console.log('[JARVIS] 🗑️ Removed known section:', selector);
          el.remove();
          removed++;
        });
      });

      // Remove affiliate/promotional links from article paragraphs
      const articleContent = document.querySelector('.article__content');
      if (articleContent) {
        const promoPatterns = [
          /BEST ONLINE CASINOS/i,
          /TOP SITES IN THE UK/i,
          /BETTING OFFERS/i,
          /CLAIM YOUR FREE BET/i
        ];

        articleContent.querySelectorAll('p').forEach(p => {
          const text = p.textContent;
          if (promoPatterns.some(pattern => pattern.test(text))) {
            // Check if paragraph is ONLY promotional content (short and all caps)
            if (text.trim().length < 100 && text === text.toUpperCase()) {
              console.log('[JARVIS] 🗑️ Removed promotional paragraph');
              p.remove();
              removed++;
            }
          }
        });
      }

      if (removed > 0) {
        console.log(`[JARVIS] 🗑️ Removed ${removed} link sections for clean reading`);
      }

      return removed;
    }

    // Run immediately
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', removeAllLinkSections);
    } else {
      removeAllLinkSections();
    }

    // Re-run periodically to catch late-loading sections
    setInterval(removeAllLinkSections, 3000);

    // Watch for new sections being added
    const linkSectionObserver = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType === 1) { // Element node
            // Check if it's a known recommendation section
            const className = node.className?.toLowerCase() || '';

            if (className.includes('digital-personalisation') ||
                className.includes('readmore') ||
                className.includes('sidebar') ||
                className.includes('widget') ||
                className.includes('rail')) {
              console.log('[JARVIS] 🗑️ Blocked new link section');
              node.remove();
            }
          }
        });
      });
    });

    linkSectionObserver.observe(document.documentElement, {
      childList: true,
      subtree: true
    });
  }

  // ============================================
  // PATCH 4: Remove Images (Optional)
  // ============================================
  if (settings.removeImages) {
    console.log('[JARVIS] Patch 4: Remove Images enabled');

    function removeImages() {
      const articleContent = document.querySelector('.article__content');
      if (!articleContent) return 0;

      let removed = 0;
      articleContent.querySelectorAll('img').forEach(img => {
        console.log('[JARVIS] 🗑️ Removed image');
        img.remove();
        removed++;
      });

      // Also remove picture elements
      articleContent.querySelectorAll('picture').forEach(pic => {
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
  // PATCH 5: Remove Videos (Optional)
  // ============================================
  if (settings.removeVideos) {
    console.log('[JARVIS] Patch 5: Remove Videos enabled');

    function removeVideos() {
      const articleContent = document.querySelector('.article__content');
      if (!articleContent) return 0;

      let removed = 0;

      // Remove video elements
      articleContent.querySelectorAll('video').forEach(video => {
        console.log('[JARVIS] 🗑️ Removed video element');
        video.remove();
        removed++;
      });

      // Remove Brightcove video players
      articleContent.querySelectorAll('.brightcove').forEach(player => {
        console.log('[JARVIS] 🗑️ Removed video player');
        player.remove();
        removed++;
      });

      // Remove ITV Football video embeds
      articleContent.querySelectorAll('[class*="video"]').forEach(videoDiv => {
        if (videoDiv.querySelector('video') || videoDiv.querySelector('.brightcove')) {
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
        site: 'thesun',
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
    console.log(`[JARVIS] 🎉 Blocked ${stats.blockedAds} ads, ${stats.blockedScripts} scripts`);
    updateStats();
  });

  console.log('[JARVIS] ✅ The Sun ad blocker initialized!');
})();
