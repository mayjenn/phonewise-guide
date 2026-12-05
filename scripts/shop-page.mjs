import { models } from "../public/shop/models.mjs";
export function shopPage() {
  const tiles = models
    .map(
      (m, i) =>
        `<button class="shop-tile" data-pick="${i}"><span class="mini-case ${m.skin}" style="--finish:${m.color}"><i></i></span><span><small>${m.brand}</small><strong>${m.name}</strong></span><span aria-hidden="true">↗</span></button>`,
    )
    .join("");
  return `<div class="wrap shop-page"><div class="shop-heading"><a class="crumb" href="/">Phonewise</a> / <span>3D phone shop</span><h1>The phone showroom</h1><p>Walk up to a display, turn a phone in your hands, and try its screen.</p></div>
  <section aria-label="Store floor"><div id="shop-scene" tabindex="0" aria-label="Virtual store floor. Use W A S D to walk and left and right arrows to turn. Pick up a phone by clicking its stand, or use the display list below."><div class="room-status" role="status">Opening the showroom…</div></div>
  <div class="shop-bar"><div class="station-buttons" aria-label="Jump to display"><button data-station="-1" aria-pressed="true">Entrance</button><button data-station="0">Apple</button><button data-station="1">Google</button><button data-station="2">Samsung</button><button data-station="-2">Buying tools</button></div><div class="walk-buttons" aria-label="Movement controls"><button data-move="left" aria-label="Turn left">↶</button><button data-move="forward" aria-label="Walk forward">↑</button><button data-move="back" aria-label="Walk back">↓</button><button data-move="right" aria-label="Turn right">↷</button></div></div><p class="shop-hint">Drag to look around. Use the arrows to walk and turn, or jump to a brand’s display.</p></section>
  <div class="sectionline"><h2>On the floor</h2></div><div class="shop-tiles">${tiles}</div><p class="shop-hint">The six display models use manufacturer body dimensions. Finishes, camera housings and screen demos are illustrated approximations.</p><noscript>Enable JavaScript to handle the phones, or <a href="/phones/">browse the catalog</a>.</noscript>
  <dialog id="shop-bench" aria-labelledby="bench-title"><div class="bench-top"><div><small>Inspection table</small><h2 id="bench-title"></h2></div><button class="secondary" id="put-back" autofocus>Put back</button></div>
  <div id="bench-stage" aria-label="Phone inspection view"></div>
  <div class="bench-controls"><label>Rotate phones<input type="range" id="rotation" min="-180" max="180" step="1" value="0"></label><button id="flip" class="secondary">Show back</button><label>Compare at the same scale<select id="bench-compare"></select></label></div><div id="bench-info"></div><p class="shop-hint">Drag the backdrop to rotate. Face the screens forward to open the demos. The previews illustrate layout and relative size. Actual software, color and performance vary.</p></dialog></div><script type="module" src="/shop/bench.mjs"></script>`;
}
