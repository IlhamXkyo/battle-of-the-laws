(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.BattleOfLaws = root.BattleOfLaws || {};
    root.BattleOfLaws.Portraits = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const CACHE_KEY = 'battle_of_laws_wiki_portraits_v1';
  let portraitMap = {};
  let loadPromise = null;

  function loadCache() {
    try {
      const raw = sessionStorage.getItem(CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          portraitMap = parsed;
        }
      }
    } catch (e) {
      // Ignore storage access restrictions
    }
  }

  function saveCache() {
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify(portraitMap));
    } catch (e) {
      // Ignore storage quota restrictions
    }
  }

  function fetchAllPortraits(scientists) {
    if (loadPromise) return loadPromise;
    loadCache();

    const missing = scientists.filter(function (s) {
      return !portraitMap[s.id];
    });
    if (missing.length === 0) {
      loadPromise = Promise.resolve(portraitMap);
      return loadPromise;
    }

    const titles = missing.map(function (s) {
      return s.wiki_query;
    });

    const params = new URLSearchParams({
      action: 'query',
      titles: titles.join('|'),
      prop: 'pageimages',
      format: 'json',
      pithumbsize: '320',
      redirects: '1',
      origin: '*'
    });

    const endpoint = 'https://en.wikipedia.org/w/api.php?' + params.toString();

    loadPromise = fetch(endpoint, { mode: 'cors' })
      .then(function (res) {
        if (!res.ok) throw new Error('Wikipedia API status ' + res.status);
        return res.json();
      })
      .then(function (data) {
        const query = data && data.query ? data.query : {};
        const normalizedMap = {};
        const redirectMap = {};

        (query.normalized || []).forEach(function (n) {
          normalizedMap[n.from] = n.to;
        });
        (query.redirects || []).forEach(function (r) {
          redirectMap[r.from] = r.to;
        });

        const titleToThumb = {};
        const pages = query.pages || {};
        Object.keys(pages).forEach(function (pid) {
          const page = pages[pid];
          if (page && page.title && page.thumbnail && page.thumbnail.source) {
            titleToThumb[page.title] = page.thumbnail.source;
          }
        });

        missing.forEach(function (sci) {
          let resolved = sci.wiki_query;
          if (normalizedMap[resolved]) resolved = normalizedMap[resolved];
          if (redirectMap[resolved]) resolved = redirectMap[resolved];
          if (titleToThumb[resolved]) {
            portraitMap[sci.id] = titleToThumb[resolved];
          }
        });

        saveCache();
        return portraitMap;
      })
      .catch(function () {
        return portraitMap;
      });

    return loadPromise;
  }

  function getPortraitUrl(id) {
    return portraitMap[id] || null;
  }

  function hydratePortraitContainers(rootEl) {
    const scope = rootEl || document;
    const nodes = scope.querySelectorAll('[data-portrait-id]');
    nodes.forEach(function (slot) {
      const id = slot.getAttribute('data-portrait-id');
      const name = slot.getAttribute('data-portrait-name') || 'Scientist';
      const priority = slot.getAttribute('data-portrait-priority') || 'lazy';
      const url = getPortraitUrl(id);
      if (!url) {
        slot.classList.remove('is-loading');
        return;
      }
      const existing = slot.querySelector('img.portrait-img');
      if (existing && existing.getAttribute('src') === url) {
        slot.classList.remove('is-loading');
        return;
      }

      const img = document.createElement('img');
      img.className = 'portrait-img';
      img.alt = 'Historical portrait of ' + name;
      img.referrerPolicy = 'no-referrer';
      img.decoding = 'async';
      img.width = 160;
      img.height = 160;

      if (priority === 'high') {
        img.setAttribute('fetchpriority', 'high');
      } else if (priority === 'low') {
        img.setAttribute('fetchpriority', 'low');
      } else {
        img.loading = 'lazy';
      }

      img.addEventListener('load', function () {
        slot.classList.remove('is-loading');
        slot.setAttribute('data-portrait-state', 'loaded');
      });
      img.addEventListener('error', function () {
        img.remove();
        slot.classList.remove('is-loading');
        slot.setAttribute('data-portrait-state', 'fallback');
      });

      img.src = url;
      const oldImg = slot.querySelector('img.portrait-img');
      if (oldImg) oldImg.remove();
      slot.appendChild(img);
    });
  }

  return {
    fetchAllPortraits: fetchAllPortraits,
    getPortraitUrl: getPortraitUrl,
    hydratePortraitContainers: hydratePortraitContainers
  };
});
