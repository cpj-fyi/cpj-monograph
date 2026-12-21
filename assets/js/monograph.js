/**
 * Monograph: small enhancements for the new design.
 * - Footer clocks (today, moon, week, years of writing).
 * Leaves moon disc rotation to main.js, which uses moonphase.js.
 */
(function () {
    'use strict';

    function weekOfYear(now) {
        var start = new Date(now.getFullYear(), 0, 1);
        var day = Math.floor((now - start) / 86400000);
        return Math.min(52, Math.floor((day + start.getDay()) / 7) + 1);
    }

    function setText(selector, text) {
        document.querySelectorAll(selector).forEach(function (el) { el.textContent = text; });
    }

    function updateClocks() {
        var now = new Date();
        setText('[data-clock="today"]', now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }));
        setText('[data-clock="week"]', String(weekOfYear(now)));
        setText('[data-clock="years"]', String(now.getFullYear() - 2006));
        setText('[data-clock="year"]', String(now.getFullYear()));

        var M = window.CPJMoonphase;
        if (M) {
            var phase = M.getLunarPhase(now);
            var name = M.getPhaseName(phase);
            var lit = Math.round(M.getIllumination(phase) * 100) + '% lit';
            setText('[data-clock="moon-name"]', name);
            setText('[data-clock="moon-lit"]', lit);
            document.querySelectorAll('[data-clock="moon"]').forEach(function (el) {
                el.setAttribute('aria-label', name + ', ' + lit);
            });
        }
    }

    function init() {
        if (!document.querySelector('[data-clock]')) return;
        updateClocks();
        setInterval(updateClocks, 3600000);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
