(function () {
  "use strict";

  var ARABIC_RE = /[\u0600-\u06FF]/;

  // Keep the parsed lab index between instant-navigation re-renders. The home
  // page content is replaced on every Material instant navigation, so the
  // <template> holding the JSON is re-read each time, and this cache makes the
  // repeat initialization cheap (and protects against a missing node).
  var labsCache = null;

  function normalize(value) {
    return String(value || "")
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670]/g, "")
      .replace(/[أإآٱ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/ة/g, "ه")
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim();
  }

  // Search is English-only: drop Arabic keywords so an Arabic query cannot
  // match a whole topic and flood the results.
  function englishOnly(value) {
    return String(value || "")
      .split(/\s+/)
      .filter(function (word) {
        return word && !ARABIC_RE.test(word);
      })
      .join(" ");
  }

  // Reads the lab index from the inert <template id="hpLabsData">. Returns
  // null when the node is missing or the JSON is malformed, so the caller can
  // fall back to the cache.
  function readLabsData() {
    var holder = document.getElementById("hpLabsData");
    if (!holder) return null;
    var text = holder.content ? holder.content.textContent : holder.textContent;
    try {
      return JSON.parse(String(text || "").trim() || "[]");
    } catch (error) {
      return null;
    }
  }

  // حقل البحث في الهيدر: إزالة رسالة المتصفح الإنجليزية ("Please fill out
  function initHeaderSearchMessage() {
    var input = document.querySelector(".md-search__input");
    if (!input || input.dataset.hpHint === "1") return;
    input.dataset.hpHint = "1";

    input.required = false;
    input.removeAttribute("required");

    function syncHint() {
      if (String(input.value || "").trim()) {
        input.removeAttribute("title");
      } else {
        input.title = "بحث شامل داخل الحلول";
      }
    }

    input.addEventListener("input", syncHint);
    input.addEventListener("change", syncHint);
    input.addEventListener("search", syncHint);

    if (input.form) {
      input.form.addEventListener("reset", function () {
        window.setTimeout(syncHint, 0);
      });
    }

    syncHint();
  }

  // Material stores the search-highlight term in the URL (?h=...) and injects
  // <mark data-md-highlight> nodes into the page. It never removes them when
  // the search box is emptied, so the highlight would stick around. Keep the
  // search box and the URL in sync: when the box is empty, drop the "h"
  // parameter and unwrap the highlight marks.
  function clearSearchHighlight() {
    var url = new URL(window.location.href);
    if (url.searchParams.has("h")) {
      url.searchParams.delete("h");
      try {
        history.replaceState(
          history.state,
          "",
          url.pathname + url.search + url.hash
        );
      } catch (error) {
        // Some embedded browsers block history updates; the marks are still
        // removed below, which is the important part.
      }
    }

    var marks = document.querySelectorAll("mark[data-md-highlight]");
    for (var i = marks.length - 1; i >= 0; i--) {
      var mark = marks[i];
      var parent = mark.parentNode;
      if (!parent) continue;
      while (mark.firstChild) parent.insertBefore(mark.firstChild, mark);
      parent.removeChild(mark);
      parent.normalize();
    }
  }

  function initSearchHighlightSync() {
    var input = document.querySelector(".md-search__input");
    if (!input || input.dataset.hpHighlightSync === "1") return;
    input.dataset.hpHighlightSync = "1";

    function syncHighlight() {
      if (!String(input.value || "").trim()) clearSearchHighlight();
    }

    input.addEventListener("input", syncHighlight);
    input.addEventListener("change", syncHighlight);
    input.addEventListener("search", syncHighlight);
    // Landing from a search result leaves the box empty (Material clears it),
    // so focusing the empty box is also treated as "I am done with that
    // search" and the old highlight is removed.
    input.addEventListener("focus", syncHighlight);

    if (input.form) {
      input.form.addEventListener("reset", function () {
        window.setTimeout(clearSearchHighlight, 0);
      });
    }
  }

  function initHomePage() {
    var input = document.getElementById("hpSearchInput");
    if (!input) return;
    if (input.dataset.hpReady === "1") return;
    input.dataset.hpReady = "1";

    var cards = document.getElementById("hpCards");
    var labResults = document.getElementById("hpLabResults");
    var labList = document.getElementById("hpLabList");
    var labCount = document.getElementById("hpLabCount");
    var resultCount = document.getElementById("hpResultCount");
    var resultLabel = document.getElementById("hpResultLabel");
    var empty = document.getElementById("hpEmpty");
    var live = document.getElementById("hpLiveStatus");

    var labs = labsCache;
    if (!labs) {
      var parsed = readLabsData();
      if (parsed) {
        labs = parsed;
        labsCache = parsed;
      } else {
        labs = [];
      }
    }

    var labItems = labs.map(function (lab) {
      var title = String(lab.t || "");
      var category = String(lab.c || "");
      var keywords = englishOnly(lab.k);
      return {
        title: title,
        url: String(lab.u || ""),
        category: category,
        titleText: normalize(title),
        // Also match the category name and the English keywords, so searching
        // "Business Logic" or "sqli" finds every lab in that topic.
        metaText: normalize(category + " " + keywords),
        searchText: normalize(title + " " + category + " " + keywords),
      };
    });

    var defaultCount = resultCount ? resultCount.textContent : "";

    function relevance(item, query) {
      if (item.titleText === query) return 0;
      if (item.titleText.indexOf(query) === 0) return 1;
      if (item.titleText.indexOf(query) !== -1) return 2;
      return 3;
    }

    function renderLabs(matches, query) {
      if (!labResults || !labList) return;

      if (!query) {
        labResults.hidden = true;
        labList.textContent = "";
        if (labCount) labCount.textContent = "";
        return;
      }

      labResults.hidden = false;
      labList.textContent = "";

      var fragment = document.createDocumentFragment();

      matches.forEach(function (item) {
        var li = document.createElement("li");
        li.className = "lab-result";

        var link = document.createElement("a");
        link.className = "lab-result__link";
        link.href = item.url;

        var title = document.createElement("span");
        title.className = "lab-result__title";
        title.dir = "ltr";
        title.textContent = item.title;

        var category = document.createElement("span");
        category.className = "lab-result__cat";
        category.dir = "ltr";
        category.textContent = item.category;

        link.append(title, category);
        li.appendChild(link);
        fragment.appendChild(li);
      });

      labList.appendChild(fragment);

      if (labCount) {
        labCount.textContent = matches.length + " لاب";
      }
    }

    function applyFilter() {
      var query = normalize(input.value);
      var terms = query.split(" ").filter(Boolean);
      var matches = [];

      if (query && labItems.length) {
        matches = labItems.filter(function (item) {
          return terms.every(function (term) {
            return item.searchText.indexOf(term) !== -1;
          });
        });

        matches.sort(function (a, b) {
          return relevance(a, query) - relevance(b, query);
        });
      }

      if (cards) cards.hidden = Boolean(query);
      renderLabs(matches, query);

      if (resultCount) {
        resultCount.textContent = query ? String(matches.length) : defaultCount;
      }
      if (resultLabel) resultLabel.textContent = query ? "لاب" : "قسم";
      if (empty) empty.hidden = !(query && matches.length === 0);
      if (live) {
        live.textContent = query ? matches.length + " نتيجة للبحث" : "";
      }
    }

    input.addEventListener("input", applyFilter);
    input.addEventListener("search", applyFilter);
    applyFilter();
  }

  /* ------------------------------------------------------------------ */
  /* Table of contents: clicking and highlighting                        */
  /*                                                                     */
  /* Material's instant navigation intercepts in-page anchor links and    */
  /* calls history.back() when the hash is already in the URL. The click  */
  /* then does nothing (the address bar can even lose the hash), and the  */
  /* scroll-spy only repaints after a noticeable delay. This section      */
  /* takes over in-page anchors in the capture phase, scrolls             */
  /* synchronously and repaints the TOC from the real scroll position, so  */
  /* a clicked entry always moves the page and turns brass immediately.   */
  /* ------------------------------------------------------------------ */

  // The last entry clicked in the TOC. Kept until the reader scrolls away,
  // so a short section clamped by the viewport bottom still stays highlighted.
  var pinnedToc = null;

  // Cached scroll-margin-top values: reading computed styles on every scroll
  // event for every heading is unnecessarily expensive.
  var tocOffsetCache = typeof WeakMap === "function" ? new WeakMap() : null;

  // Material's instant navigation rewrites the TOC links to absolute URLs
  // (e.g. "/Lab/#%D8%A7%D9%84%D9%87%D8%AF%D9%81"), so checking for a leading
  // "#" silently matched nothing and the custom highlighting never ran. Accept
  // both "#id" and a full URL that points back to the current page.
  function tocHash(anchor) {
    var href = anchor.getAttribute("href") || "";
    var marker = href.indexOf("#");
    if (marker === -1 || marker === href.length - 1) return "";

    var base = href.slice(0, marker);
    if (base) {
      var target;
      try {
        target = new URL(href, window.location.href);
      } catch (error) {
        return "";
      }
      var targetPath = target.pathname.replace(/\/+$/, "");
      var herePath = window.location.pathname.replace(/\/+$/, "");
      if (targetPath !== herePath) return "";
    }

    try {
      return decodeURIComponent(href.slice(marker + 1));
    } catch (error) {
      return href.slice(marker + 1);
    }
  }

  function tocTarget(anchor) {
    var id = tocHash(anchor);
    return id ? document.getElementById(id) : null;
  }

  // Use the theme's own scroll-margin-top so we land where the browser and
  // Material's scroll-spy expect a heading to be after an anchor jump.
  function tocOffset(target) {
    if (target && tocOffsetCache && tocOffsetCache.has(target)) {
      return tocOffsetCache.get(target);
    }
    var offset = 0;
    if (target) {
      offset = parseFloat(window.getComputedStyle(target).scrollMarginTop) || 0;
    }
    if (!offset) {
      var header = document.querySelector(".md-header");
      offset = (header ? header.offsetHeight : 0) + 24;
    }
    if (target && tocOffsetCache) tocOffsetCache.set(target, offset);
    return offset;
  }

  function tocLinks() {
    return document.querySelectorAll(".md-nav--secondary a.md-nav__link[href]");
  }

  function updateTocClasses(currentId) {
    var links = tocLinks();
    for (var i = 0; i < links.length; i++) {
      var active = tocHash(links[i]) === currentId;
      links[i].classList.toggle("md-nav__link--active", active);
    }
  }

  function syncTocActive() {
    var links = tocLinks();
    if (!links.length) return;

    var targets = [];
    var seen = {};
    for (var i = 0; i < links.length; i++) {
      var id = tocHash(links[i]);
      if (!id || seen[id]) continue;
      var target = document.getElementById(id);
      if (!target) continue;
      seen[id] = true;
      targets.push({ id: id, el: target });
    }
    if (!targets.length) return;

    var y = window.pageYOffset;

    // A click wins over the normal scroll-spy until the reader scrolls away.
    if (pinnedToc) {
      if (Math.abs(y - pinnedToc.y) > 16) {
        pinnedToc = null;
      } else if (seen[pinnedToc.id]) {
        updateTocClasses(pinnedToc.id);
        return;
      }
    }

    var max = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight
    );
    var atBottom = y >= max - 2;
    var current = null;

    for (var t = 0; t < targets.length; t++) {
      var target = targets[t];
      var docTop =
        target.el.getBoundingClientRect().top + y - tocOffset(target.el);
      if (docTop <= y + 1) {
        current = target.id;
      } else {
        break;
      }
    }

    // Material also activates the last entry once the page is fully scrolled.
    if (atBottom) current = targets[targets.length - 1].id;

    updateTocClasses(current);
  }

  function scrollToTocTarget(anchor, updateHash) {
    if (!tocTarget(anchor)) return false;

    var target = tocTarget(anchor);
    var top =
      target.getBoundingClientRect().top + window.pageYOffset -
      tocOffset(target);
    var max = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight
    );

    window.scrollTo(0, Math.round(Math.min(Math.max(top, 0), max)));

    var id = tocHash(anchor);
    if (updateHash) {
      var hash = "#" + encodeURIComponent(id);
      if (window.location.hash === hash) {
        history.replaceState(history.state, "", hash);
      } else {
        history.pushState(null, "", hash);
      }
    }

    pinnedToc = { id: id, y: window.pageYOffset };
    syncTocActive();

    // Material's scroll-spy may repaint shortly after; keep the clicked entry
    // highlighted while we are still at the same scroll position.
    window.setTimeout(syncTocActive, 120);
    window.setTimeout(syncTocActive, 420);
    return true;
  }

  function ensureHashTarget() {
    if (!window.location.hash) {
      syncTocActive();
      return;
    }
    var id;
    try {
      id = decodeURIComponent(window.location.hash.slice(1));
    } catch (error) {
      id = window.location.hash.slice(1);
    }
    var target = document.getElementById(id);
    if (!target) {
      syncTocActive();
      return;
    }
    var rect = target.getBoundingClientRect();
    var offset = tocOffset(target);
    if (rect.top < offset - 4 || rect.top > window.innerHeight - 40) {
      var top = rect.top + window.pageYOffset - offset;
      var max = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      window.scrollTo(0, Math.round(Math.min(Math.max(top, 0), max)));
      pinnedToc = { id: id, y: window.pageYOffset };
    }
    syncTocActive();
  }

  function initTocNavigation() {
    var root = document.documentElement;
    if (root.dataset.hpToc !== "1") {
      root.dataset.hpToc = "1";

      window.addEventListener("hashchange", function () {
        window.requestAnimationFrame(ensureHashTarget);
      });

      document.addEventListener(
        "click",
        function (event) {
          if (event.defaultPrevented) return;
          if (
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey
          ) {
            return;
          }

          var node = event.target;
          if (!node || !node.closest) return;
          var anchor = node.closest(
            ".md-nav--secondary a[href], .md-content a[href]"
          );
          if (!anchor || anchor.target || !tocTarget(anchor)) return;

          // Stop Material's instant navigation handler from treating this as
          // a page navigation (and from running its history.back() trick).
          event.preventDefault();
          event.stopImmediatePropagation();

          // Choosing an entry must dismiss the whole mobile drawer, not just
          // step back to the page list. Reset the nested TOC toggle first, then
          // close the primary drawer so the article is visible immediately.
          var tocToggle = document.getElementById("__toc");
          if (tocToggle && tocToggle.checked) tocToggle.checked = false;
          var drawerToggle = document.getElementById("__drawer");
          if (drawerToggle && drawerToggle.checked) drawerToggle.checked = false;

          scrollToTocTarget(anchor, true);
        },
        true
      );

      // Cheap (one query plus a few rect reads): update synchronously so the
      // brass highlight never lags behind a click or a wheel scroll.
      window.addEventListener("scroll", syncTocActive, { passive: true });

      window.addEventListener("resize", function () {
        if (tocOffsetCache) tocOffsetCache = new WeakMap();
        syncTocActive();
      });
    }

    // Re-run after instant navigation swapped the article and its TOC.
    if (tocOffsetCache) tocOffsetCache = new WeakMap();
    pinnedToc = null;
    syncTocActive();
    window.setTimeout(ensureHashTarget, 0);
  }

  // Publish the real header/footer heights to CSS. The desktop layout pins
  // the footer to the bottom of the viewport and sizes the sidebar scroll
  // areas from these values, so a taller footer (wrapped links, larger font)
  // never hides the end of the table of contents.
  function syncLayoutMetrics() {
    var root = document.documentElement;
    var header = document.querySelector(".md-header");
    var footer = document.querySelector(".md-footer");

    if (header) {
      root.style.setProperty("--site-header-h", header.offsetHeight + "px");
    }
    if (footer) {
      root.style.setProperty("--site-footer-h", footer.offsetHeight + "px");
    }
  }

  // Material fetches the repository's stars/forks once and writes them into
  // the header source link. Instant navigation replaces the sidebar (and its
  // own source link) but keeps the header, so the drawer lost the stats until
  // a full reload. Re-apply the already-fetched facts to every empty source
  // link after each navigation, cloning the markup Material itself generated.
  function buildRepoFacts() {
    var existing = document.querySelector(
      ".md-source__repository .md-source__facts"
    );
    if (existing) return existing.cloneNode(true);

    // Fallback for a direct landing where our code runs before Material has
    // populated its source link: reuse the facts Material cached in
    // sessionStorage (same key its __md_get helper uses).
    var stored = null;
    try {
      if (typeof window.__md_get === "function") {
        stored = window.__md_get("__source", window.sessionStorage);
      }
    } catch (error) {
      stored = null;
    }
    if (!stored || typeof stored !== "object") return null;

    var keys = Object.keys(stored);
    if (!keys.length) return null;

    var list = document.createElement("ul");
    list.className = "md-source__facts";

    keys.forEach(function (key) {
      var value = stored[key];
      var item = document.createElement("li");
      item.className = "md-source__fact md-source__fact--" + key;
      if (typeof value === "number" && value > 999) {
        var digits = +((value - 950) % 1000 > 99);
        value = ((value + 1e-6) / 1000).toFixed(digits) + "k";
      }
      item.textContent = String(value);
      list.appendChild(item);
    });

    return list;
  }

  function initRepoFacts() {
    var repos = document.querySelectorAll(".md-source__repository");
    if (!repos.length) return;

    var empty = [];
    for (var i = 0; i < repos.length; i++) {
      if (!repos[i].querySelector(".md-source__facts")) empty.push(repos[i]);
    }
    if (!empty.length) return;

    var facts = buildRepoFacts();
    if (!facts) return;

    for (var r = 0; r < empty.length; r++) {
      empty[r].appendChild(facts.cloneNode(true));
      empty[r].classList.add("md-source__repository--active");
    }
  }

  // The header link survives instant navigation, so watch it once: when
  // Material finally receives the stats, fill in the sidebar copy as well.
  function initRepoFactsObserver() {
    var headerRepo = document.querySelector(
      ".md-header .md-source__repository"
    );
    if (!headerRepo || headerRepo.dataset.hpRepoObserver === "1") return;
    headerRepo.dataset.hpRepoObserver = "1";

    if (typeof MutationObserver !== "function") return;
    new MutationObserver(initRepoFacts).observe(headerRepo, {
      childList: true,
    });
  }

  // Desktop reading controls: two header buttons that hide/show the primary
  // navigation and the table of contents. The choice is remembered in
  // localStorage and the hidden classes live on <html>, so instant navigation
  // (which replaces the sidebars) keeps the same state.
  var SIDEBAR_STATE_KEY = "hpHiddenSidebars";
  var hiddenSidebars = null;

  function getHiddenSidebars() {
    if (hiddenSidebars) return hiddenSidebars;
    hiddenSidebars = { nav: false, toc: false };
    try {
      var raw = window.localStorage.getItem(SIDEBAR_STATE_KEY);
      if (raw) {
        var stored = JSON.parse(raw);
        hiddenSidebars.nav = Boolean(stored && stored.nav);
        hiddenSidebars.toc = Boolean(stored && stored.toc);
      }
    } catch (error) {
      // Storage can be blocked in private/embedded browsers; keep the defaults.
    }
    return hiddenSidebars;
  }

  function saveHiddenSidebars() {
    try {
      window.localStorage.setItem(
        SIDEBAR_STATE_KEY,
        JSON.stringify(getHiddenSidebars())
      );
    } catch (error) {
      // The toggle still works for this page even if saving fails.
    }
  }

  function syncSidebarButtons() {
    var state = getHiddenSidebars();
    var buttons = document.querySelectorAll(".hp-sidebar-toggle");
    for (var i = 0; i < buttons.length; i++) {
      var key = buttons[i].getAttribute("data-hp-sidebar");
      var hidden = Boolean(state[key]);
      var name = key === "nav" ? "قائمة التصفح" : "فهرس المحتويات";
      var label = (hidden ? "إظهار " : "إخفاء ") + name;
      buttons[i].title = label;
      buttons[i].setAttribute("aria-label", label);
      buttons[i].setAttribute("aria-pressed", hidden ? "true" : "false");
    }
  }

  function applyHiddenSidebars() {
    var state = getHiddenSidebars();
    var root = document.documentElement;
    root.classList.toggle("hp-hide-nav", state.nav);
    root.classList.toggle("hp-hide-toc", state.toc);
    syncSidebarButtons();
  }

  function sidebarButton(target, path) {
    var button = document.createElement("button");
    button.type = "button";
    button.className = "md-header__button md-icon hp-sidebar-toggle";
    button.setAttribute("data-hp-sidebar", target);
    button.setAttribute("aria-pressed", "false");
    button.innerHTML =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true"><path d="' +
      path +
      '"/></svg>';
    return button;
  }

  function sidebarControlsHost(side) {
    var host = document.createElement("div");
    host.className = "hp-sidebar-controls hp-sidebar-controls--" + side;
    return host;
  }

  function initSidebarControls() {
    var header = document.querySelector(".md-header__inner");
    if (!header) return;

    // Navigation lives on the right side and the table of contents on the
    // left, so put each button on its own edge of the header. That makes it
    // obvious which sidebar every button hides: the one directly below it.
    var navHost = header.querySelector(".hp-sidebar-controls--nav");
    if (!navHost) {
      navHost = sidebarControlsHost("nav");
      navHost.appendChild(
        sidebarButton("nav", "M3 6h18v2H3zm0 5h18v2H3zm0 5h18v2H3z")
      );
      header.insertBefore(navHost, header.firstChild);
    }

    var tocHost = header.querySelector(".hp-sidebar-controls--toc");
    if (!tocHost) {
      tocHost = sidebarControlsHost("toc");
      tocHost.appendChild(
        sidebarButton(
          "toc",
          "M3 9h14V7H3zm0 4h14v-2H3zm0 4h14v-2H3zm16 0h2v-2h-2zm0-10v2h2V7zm0 6h2v-2h-2z"
        )
      );
      header.appendChild(tocHost);
    }

    if (header.dataset.hpSidebarControls !== "1") {
      header.dataset.hpSidebarControls = "1";

      header.addEventListener("click", function (event) {
        var node = event.target;
        var button =
          node && node.closest ? node.closest(".hp-sidebar-toggle") : null;
        if (!button) return;

        var key = button.getAttribute("data-hp-sidebar");
        var state = getHiddenSidebars();
        state[key] = !state[key];
        saveHiddenSidebars();
        applyHiddenSidebars();
      });
    }

    applyHiddenSidebars();
  }

  function initAll() {
    initHeaderSearchMessage();
    initSearchHighlightSync();
    initHomePage();
    initTocNavigation();
    syncLayoutMetrics();
    initRepoFactsObserver();
    initRepoFacts();
    initSidebarControls();
  }

  window.addEventListener("resize", syncLayoutMetrics);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () {
      syncLayoutMetrics();
      syncTocActive();
    });
  }

  if (window.document$ && typeof window.document$.subscribe === "function") {
    window.document$.subscribe(initAll);
  } else if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAll);
  } else {
    initAll();
  }
})();
