(function (WX) {
  'use strict';
  window.addEventListener('DOMContentLoaded', () => {
    WX.FX.init();
    const game = new WX.Game();
    WX.game = game; // 디버깅용
    WX.UI.init(game);
  });
})(globalThis.WX = globalThis.WX || {});
