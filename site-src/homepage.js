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

  function initAll() {
    initHeaderSearchMessage();
    initSearchHighlightSync();
    initHomePage();
    syncLayoutMetrics();
  }

  window.addEventListener("resize", syncLayoutMetrics);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(syncLayoutMetrics);
  }

  if (window.document$ && typeof window.document$.subscribe === "function") {
    window.document$.subscribe(initAll);
  } else if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAll);
  } else {
    initAll();
  }
})();
