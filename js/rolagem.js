/* ============================================================
   Rolagem suave da rodinha do mouse (skill rolagem-suave).
   Cada dente da rodinha anda 100 px num deslize de 1 s, que
   arranca rápido e freia devagar; girando rápido, acelera (até 3x).
   Setas, espaço e Page Down deslizam do mesmo jeito.
   Mesmos números do site de referência que o André escolheu
   (bqhost.com.br/sitesradoox/edgar-site-para-engenheiro-e-escrito).
   Precisa vir DEPOIS do SmoothScroll.js, os dois com defer.
   No celular e no touchpad não faz nada: o dedo já é liso.
   ============================================================ */
(function () {
  if (typeof window.SmoothScroll !== 'function') return;
  window.SmoothScroll({
    frameRate: 150,          // passos por segundo do deslize
    animationTime: 1000,     // quanto dura cada deslize (ms). Menos = mais seco
    stepSize: 100,           // quanto anda por dente da rodinha (px)
    pulseAlgorithm: true,    // arranca rápido e freia devagar
    pulseScale: 4,
    pulseNormalize: 1,
    accelerationDelta: 50,   // dentes seguidos em menos disso (ms) aceleram
    accelerationMax: 3,      // até 3x mais longe
    keyboardSupport: true,   // setas, espaço, Page Up/Down, Home/End
    arrowScroll: 50          // quanto anda cada seta (px)
  });
})();
