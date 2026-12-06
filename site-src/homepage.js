(function () {
  "use strict";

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

  function initHomePage() {
    var input = document.getElementById("hpSearchInput");
    var cards = Array.prototype.slice.call(
      document.querySelectorAll("#hpCards .card")
    );
    if (!input || !cards.length) return;
    if (input.dataset.hpReady === "1") return;
    input.dataset.hpReady = "1";

    var resultCount = document.getElementById("hpResultCount");
    var resultLabel = document.getElementById("hpResultLabel");
    var empty = document.getElementById("hpEmpty");
    var live = document.getElementById("hpLiveStatus");

    var items = cards.map(function (card) {
      return {
        el: card,
        text: normalize((card.dataset.keywords || "") + " " + card.textContent),
      };
    });

    function applyFilter() {
      var query = normalize(input.value);
      var visible = 0;

      items.forEach(function (item) {
        var match = !query || item.text.indexOf(query) !== -1;
        item.el.hidden = !match;
        if (match) visible += 1;
      });

      if (resultCount) resultCount.textContent = String(visible);
      if (resultLabel) resultLabel.textContent = query ? "نتيجة" : "قسم";
      if (empty) empty.hidden = visible !== 0;
      if (live) live.textContent = query ? visible + " نتيجة للبحث" : "";
    }

    input.addEventListener("input", applyFilter);
    input.addEventListener("search", applyFilter);
    applyFilter();
  }

  if (window.document$ && typeof window.document$.subscribe === "function") {
    window.document$.subscribe(initHomePage);
  } else if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initHomePage);
  } else {
    initHomePage();
  }
})();
