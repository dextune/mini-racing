/**
 * Offscreen-Cached Stage Minimap (blits static track image + active fleet dots at 20 Hz!)
 * Supports dynamic live fleet swapping via `setFleet(newFleet)`.
 */
window.MRC = window.MRC || {};

(function (MRC) {
  'use strict';

  function createMinimap(canvasEl, track, initialFleet, onJumpToU) {
    const ctx = canvasEl.getContext('2d');
    const { trackCurve } = track;
    const { makeCanvas } = MRC.Math;

    let fleet = initialFleet || [];

    const miniPts = [];
    for (let i = 0; i <= 140; i++) {
      const p = trackCurve.getPointAt(i / 140);
      miniPts.push({ mx: 78 + p.x * 0.88, my: 78 + p.z * 0.88, u: i / 140 });
    }

    // Pre-bake static track outline once onto an offscreen canvas!
    const bgCanvas = makeCanvas(156, 156);
    const bgCtx = bgCanvas.getContext('2d');
    bgCtx.strokeStyle = 'rgba(244,241,234,0.28)';
    bgCtx.lineWidth = 4.5;
    bgCtx.lineCap = 'round';
    bgCtx.beginPath();
    for (let i = 0; i < miniPts.length; i++) {
      if (i === 0) bgCtx.moveTo(miniPts[i].mx, miniPts[i].my);
      else bgCtx.lineTo(miniPts[i].mx, miniPts[i].my);
    }
    bgCtx.closePath();
    bgCtx.stroke();

    function setFleet(newFleet) {
      fleet = newFleet || [];
      accum = 0.1;
    }

    let accum = 0.1;
    function draw(states, dt) {
      accum += (dt || 0.016);
      if (accum < 0.05) return; // 20 Hz update throttle saves 66% of 2D canvas blits
      accum = 0;
      ctx.clearRect(0, 0, 156, 156);
      ctx.drawImage(bgCanvas, 0, 0);
      const len = Math.min(fleet.length, states ? states.length : 0);
      for (let i = 0; i < len; i++) {
        const st = states[i];
        if (!st || !st.pos) continue;
        ctx.fillStyle = fleet[i].color;
        ctx.beginPath();
        ctx.arc(78 + st.pos.x * 0.88, 78 + st.pos.z * 0.88, i < 2 ? 4.2 : 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    canvasEl.addEventListener('click', function (e) {
      const rect = canvasEl.getBoundingClientRect();
      const mx = (e.clientX - rect.left) * (156 / rect.width), my = (e.clientY - rect.top) * (156 / rect.height);
      let bestU = 0, bestD = Infinity;
      for (let i = 0; i < miniPts.length; i++) {
        const dx = mx - miniPts[i].mx, dy = my - miniPts[i].my, d2 = dx * dx + dy * dy;
        if (d2 < bestD) { bestD = d2; bestU = miniPts[i].u; }
      }
      if (onJumpToU) onJumpToU(bestU);
    });

    return { draw, setFleet };
  }

  MRC.Minimap = { createMinimap };
})(window.MRC);
