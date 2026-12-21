/**
 * The pedaling cyclist in the footer.
 *
 * Clay's original drawing is cut into thigh, shin and shoe pieces that hinge
 * at hip, knee and pedal. A two-bone IK solve keeps each foot on its pedal as
 * the crank turns. The rider crosses the full-width rule every 56 seconds.
 * Respects prefers-reduced-motion and pauses when the footer is off screen.
 */
(function (root) {
    'use strict';

    var BB = [441, 642];
    var R = 31.385;
    var TH0 = -0.3923;
    var H0 = [392, 392], K0 = [522, 428], A0 = [492, 560], P0 = [470, 630];
    var L1 = Math.hypot(K0[0] - H0[0], K0[1] - H0[1]);
    var L2 = Math.hypot(A0[0] - K0[0], A0[1] - K0[1]);
    var A10 = Math.atan2(K0[1] - H0[1], K0[0] - H0[0]);
    var A20 = Math.atan2(A0[1] - K0[1], A0[0] - K0[0]);
    var DEG = 180 / Math.PI;
    var CADENCE = 1.3; // seconds per crank turn
    var CROSSING = 56; // seconds to cross the page

    function f(n) { return n.toFixed(2); }

    function leg(a, hx, hy) {
        var H = [H0[0] + hx, H0[1] + hy];
        var P = [BB[0] + R * Math.cos(a), BB[1] + R * Math.sin(a)];
        var fa = -0.15 * Math.sin(a - TH0);
        var vx = A0[0] - P0[0], vy = A0[1] - P0[1];
        var A = [P[0] + vx * Math.cos(fa) - vy * Math.sin(fa), P[1] + vx * Math.sin(fa) + vy * Math.cos(fa)];
        var dx = A[0] - H[0], dy = A[1] - H[1];
        var d = Math.min(Math.hypot(dx, dy), L1 + L2 - 0.5);
        var g = Math.atan2(dy, dx) - Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
        var K = [H[0] + L1 * Math.cos(g), H[1] + L1 * Math.sin(g)];
        return {
            thigh: 'translate(' + f(H[0]) + ' ' + f(H[1]) + ') rotate(' + f((g - A10) * DEG) + ') translate(' + (-H0[0]) + ' ' + (-H0[1]) + ')',
            shin: 'translate(' + f(K[0]) + ' ' + f(K[1]) + ') rotate(' + f((Math.atan2(A[1] - K[1], A[0] - K[0]) - A20) * DEG) + ') translate(' + (-K0[0]) + ' ' + (-K0[1]) + ')',
            shoe: 'translate(' + f(P[0]) + ' ' + f(P[1]) + ') rotate(' + f(fa * DEG) + ') translate(' + (-P0[0]) + ' ' + (-P0[1]) + ')',
            px: f(P[0]),
            py: f(P[1])
        };
    }

    /** Pose at time t (seconds): both legs and the rider's position (percent). */
    function pose(t) {
        var th = TH0 + t * 2 * Math.PI / CADENCE;
        return {
            near: leg(th, 0, 0),
            far: leg(th + Math.PI, -8, -6),
            left: -10 + ((t / CROSSING) % 1) * 120
        };
    }

    var api = { pose: pose, REST: 0.3 };

    if (typeof module === 'object' && module.exports) {
        module.exports = api;
        return;
    }
    root.CPJCyclist = api;

    function init() {
        var svg = document.querySelector('[data-cyclist]');
        if (!svg) return;
        var parts = {};
        ['near', 'far'].forEach(function (side) {
            parts[side] = {
                thigh: svg.querySelector('[data-leg="' + side + '-thigh"]'),
                shin: svg.querySelector('[data-leg="' + side + '-shin"]'),
                shoe: svg.querySelector('[data-leg="' + side + '-shoe"]'),
                crank: svg.querySelector('[data-leg="' + side + '-crank"]')
            };
        });

        function apply(p, moveAcross) {
            ['near', 'far'].forEach(function (side) {
                var s = parts[side], l = p[side];
                if (s.thigh) s.thigh.setAttribute('transform', l.thigh);
                if (s.shin) s.shin.setAttribute('transform', l.shin);
                if (s.shoe) s.shoe.setAttribute('transform', l.shoe);
                if (s.crank) { s.crank.setAttribute('x2', l.px); s.crank.setAttribute('y2', l.py); }
            });
            if (moveAcross) svg.style.left = p.left.toFixed(3) + '%';
        }

        var raf = null, startAt = 0, elapsed = 0, t = 0, last = 0, visible = true;
        var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

        function step(now) {
            raf = requestAnimationFrame(step);
            if (now - last < 33) return; // about 30 frames a second is plenty
            last = now;
            t = elapsed + (now - startAt) / 1000;
            apply(pose(t), true);
        }
        function start() {
            if (raf || !visible || (mq && mq.matches)) return;
            startAt = performance.now();
            raf = requestAnimationFrame(step);
        }
        function stop() {
            if (raf) { cancelAnimationFrame(raf); elapsed = t; }
            raf = null;
        }
        function rest() {
            stop();
            apply(pose(api.REST), false);
            svg.style.left = '';
        }

        if ('IntersectionObserver' in window) {
            new IntersectionObserver(function (entries) {
                visible = entries[0].isIntersecting;
                if (visible) start(); else stop();
            }).observe(svg.parentNode);
        }
        if (mq) {
            var onChange = function () { if (mq.matches) rest(); else start(); };
            if (mq.addEventListener) mq.addEventListener('change', onChange);
            else if (mq.addListener) mq.addListener(onChange);
        }
        if (mq && mq.matches) rest(); else start();
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})(this);
