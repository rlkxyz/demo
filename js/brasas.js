/* Brasas soltando da chapa, na frente do burger do topo.
   Canvas leve: poucas brasas, cada uma um risquinho quente que sobe e apaga.
   Com "menos movimento" ligado elas não andam sozinhas: só com o scroll. */
(function () {
  'use strict';
  const cv = document.getElementById('brasas');
  const sticky = cv && cv.closest('.stage-sticky');
  if (!cv || !sticky || !cv.getContext) return;
  const ctx = cv.getContext('2d');
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rnd = (a, b) => a + Math.random() * (b - a);

  let W = 0, H = 0, dpr = 1, mob = false;
  function size() {
    const r = sticky.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, 1.5);
    W = r.width; H = r.height; mob = innerWidth < 900;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /* cada brasa nasce na chapa, perto do burger, e sobe tremendo */
  const N = () => (mob ? 16 : 30);
  let list = [];
  function nova(b, idade) {
    const spread = mob ? Math.min(W * .42, 170) : Math.min(W * .26, 380);
    const lado = Math.random() < .5 ? -1 : 1;
    b.x0 = W / 2 + lado * spread * Math.pow(Math.random(), .7);
    b.vy = rnd(36, 96);
    b.vx = rnd(-14, 14) + lado * rnd(0, 10);
    b.wob = rnd(.6, 1.8); b.wa = rnd(4, 16); b.ph = rnd(0, 6.28);
    b.life = rnd(2.6, 6.2);
    b.r = rnd(.7, mob ? 1.8 : 2.3);
    b.hue = rnd(16, 40);
    b.age = idade == null ? 0 : idade;
    return b;
  }
  function popula() {
    list = [];
    for (let i = 0; i < N(); i++) list.push(nova({}, rnd(0, 6)));
  }

  function chao() {
    const v = parseFloat(sticky.style.getPropertyValue('--chao'));
    return isFinite(v) && v > 0 ? v : H * .78;
  }

  function desenha(dtScroll) {
    ctx.clearRect(0, 0, W, H);
    const y0 = chao() - (mob ? 10 : 18);
    ctx.globalCompositeOperation = 'lighter';
    for (const b of list) {
      let t = b.age + (dtScroll || 0);
      if (t > b.life) { if (REDUCED) t = t % b.life; else { nova(b, 0); t = 0; } }
      const k = t / b.life;
      const x = b.x0 + b.vx * t + Math.sin(t * b.wob + b.ph) * b.wa;
      const y = y0 - b.vy * t - 10 * t * t;
      if (y < -10) continue;
      /* acende rápido, apaga devagar, e pisca um pouco */
      const a = Math.min(1, k * 8) * (1 - k) * (.75 + .25 * Math.sin(t * 23 + b.ph));
      if (a <= 0) continue;
      const len = 4 + b.vy * .05;
      const g = ctx.createLinearGradient(x, y, x - b.vx * .05, y + len);
      g.addColorStop(0, `hsla(${b.hue},100%,${62 + 20 * (1 - k)}%,${a})`);
      g.addColorStop(1, `hsla(${b.hue - 8},100%,45%,0)`);
      ctx.strokeStyle = g; ctx.lineWidth = b.r; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - b.vx * .05, y + len); ctx.stroke();
      ctx.fillStyle = `hsla(${b.hue + 6},100%,70%,${a * .16})`;
      ctx.beginPath(); ctx.arc(x, y, b.r * 3.2, 0, 6.283); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  let visivel = true, last = performance.now();
  new IntersectionObserver(es => { visivel = es[0].isIntersecting; }, { threshold: 0 }).observe(sticky);
  new ResizeObserver(() => { size(); if (REDUCED) desenha(scrollY * .004); }).observe(sticky);
  size(); popula();

  if (REDUCED) {
    /* parado: um quadro bonito, que só anda quando a pessoa rola */
    desenha(0);
    addEventListener('scroll', () => { if (visivel) desenha(scrollY * .004); }, { passive: true });
    return;
  }
  (function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!visivel || document.hidden) return;
    for (const b of list) b.age += dt;
    desenha(0);
  })(last);
})();
