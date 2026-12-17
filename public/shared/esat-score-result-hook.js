(function () {
  "use strict";

  var running = false;

  function scoresFromResult(resultRoot) {
    var rawScores = [], sectionOrder = [];
    Array.prototype.slice.call(
      resultRoot.querySelectorAll(".result-mini div"),
      0,
      3
    ).forEach(function (element, position) {
      // Original mocks list cards in storage order. Reordered mocks label each
      // card with its original index so the scoring service always gets M1/C/B.
      var marker = element.getAttribute("data-section-index");
      var index = marker === null ? position : Number(marker);
      if (!Number.isInteger(index) || index < 0 || index > 2 || sectionOrder.includes(index)) return;
      var match = String(element.textContent || "").match(/\d+/);
      sectionOrder.push(index);
      rawScores[index] = match ? Number(match[0]) : NaN;
    });
    return { rawScores: rawScores, sectionOrder: sectionOrder };
  }

  async function enhanceExistingResult() {
    if (running || !window.TS_ESAT_SCORE_ESTIMATES) return;
    var resultCard = document.querySelector(".result-card");
    if (!resultCard || resultCard.querySelector(".ts-esat-estimate")) return;

    var result = scoresFromResult(resultCard);
    if (result.sectionOrder.length !== 3 || result.rawScores.some(function (score) { return !Number.isFinite(score); })) {
      return;
    }

    running = true;
    try {
      var profileTestId = typeof testId === "string" ? testId : "";
      var markup = await window.TS_ESAT_SCORE_ESTIMATES.fetchAndRender({
        testId: profileTestId,
        rawScores: result.rawScores,
        sectionOrder: result.sectionOrder
      });
      var target = resultCard.querySelector(".result-grid");
      if (target && !resultCard.querySelector(".ts-esat-estimate")) {
        target.insertAdjacentHTML("beforebegin", markup);
      }
    } finally {
      running = false;
    }
  }

  var observer = new MutationObserver(function () {
    enhanceExistingResult();
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true
  });
  enhanceExistingResult();
})();

