/* ============================================================
   《第101种理由》—— 粒子系统（fx.js）
   Canvas 对象池粒子：按 mood 主题（花瓣/爱心/雨/星光/落叶/萤火/星屑）
   暴露 window.FX：start / setTheme / stop / pause / resume
   性能：DPR 适配、document.hidden 暂停、prefers-reduced-motion 关闭
   ============================================================ */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);

  const THEMES = {
    sweet:     { kind: 'petal',   colors: ['#f7a8c4', '#f6c98a', '#e88ab0', '#ffd9e6'], count: 70 },
    dark:      { kind: 'rain',    colors: ['#9fc4e8', '#7fa8d8'], count: 90 },
    reunion:   { kind: 'spark',   colors: ['#f2c879', '#ffd98c', '#fff3c0'], count: 55 },
    pain:      { kind: 'rain',    colors: ['#8aa0b0', '#cfd8de', '#6a7a8a'], count: 100 },
    obsession: { kind: 'leaf',    colors: ['#6a8a5a', '#8aa86a', '#9abb7a'], count: 60 },
    hope:      { kind: 'firefly', colors: ['#ffe9a0', '#fff3c0', '#fff8d8'], count: 45 },
    real:      { kind: 'ember',   colors: ['#f2c879', '#e8a87c', '#f7d8a8'], count: 50 },
    complete:  { kind: 'leaf',    colors: ['#e8b25a', '#d98c5a', '#f2c879'], count: 60 },
    title:     { kind: 'heart',   colors: ['#e88ab0', '#f2c879', '#ff9db4'], count: 40 },
    hub:       { kind: 'heart',   colors: ['#e88ab0', '#f2c879'], count: 28 },
    finale:    { kind: 'heart',   colors: ['#f2c879', '#e88ab0', '#ffd98c'], count: 55 },
    intro:     { kind: 'petal',   colors: ['#f7a8c4', '#f6c98a'], count: 40 }
  };

  let canvas, ctx, dpr = 1, W = 0, H = 0;
  let running = false, raf = null, lastT = 0;
  let particles = [];
  let theme = THEMES.title;
  let reduceMotion = false;
  try { reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  function ensureCanvas() {
    canvas = canvas || $('fxCanvas');
    if (!canvas) return false;
    ctx = canvas.getContext('2d');
    return true;
  }

  function resize() {
    if (!canvas) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth || window.innerWidth;
    H = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function makeParticle(init) {
    return Object.assign({
      x: 0, y: 0, vx: 0, vy: 0, size: 3, alpha: 0, life: 0, maxLife: 1,
      color: '#fff', rot: 0, vr: 0, sway: 0, phase: 0
    }, init);
  }

  function spawn() {
    const t = theme;
    const p = makeParticle({
      x: Math.random() * W,
      y: H + 10 + Math.random() * 40,
      color: t.colors[(Math.random() * t.colors.length) | 0],
      phase: Math.random() * Math.PI * 2
    });
    switch (t.kind) {
      case 'petal':
        p.size = 3 + Math.random() * 5;
        p.vy = -(0.4 + Math.random() * 0.8);
        p.vx = 0.3 + Math.random() * 0.5;
        p.maxLife = 12 + Math.random() * 8;
        p.rot = Math.random() * Math.PI * 2;
        p.vr = (Math.random() - 0.5) * 2;
        p.y = H + 10; p.vy = -(0.4 + Math.random() * 0.8);
        break;
      case 'heart':
        p.size = 4 + Math.random() * 7;
        p.y = H + 10; p.vy = -(0.5 + Math.random() * 1.0);
        p.vx = (Math.random() - 0.5) * 0.4;
        p.maxLife = 14 + Math.random() * 10;
        break;
      case 'rain':
        p.size = 6 + Math.random() * 8;
        p.y = -10 - Math.random() * H;
        p.vy = 6 + Math.random() * 5;
        p.vx = -0.5;
        p.maxLife = (H / p.vy) * 1.4;
        p.alpha = 0.5 + Math.random() * 0.4;
        break;
      case 'spark':
        p.size = 1 + Math.random() * 2.4;
        p.x = Math.random() * W; p.y = Math.random() * H;
        p.maxLife = 4 + Math.random() * 6;
        break;
      case 'leaf':
        p.size = 4 + Math.random() * 6;
        p.y = H + 10; p.vy = -(0.5 + Math.random() * 0.7);
        p.vx = (Math.random() - 0.5) * 0.8;
        p.maxLife = 14 + Math.random() * 10;
        p.rot = Math.random() * Math.PI * 2; p.vr = (Math.random() - 0.5) * 3;
        break;
      case 'ember':
        p.size = 1.2 + Math.random() * 2.6;
        p.y = H * (0.6 + Math.random() * 0.4);
        p.x = Math.random() * W;
        p.vy = -(0.3 + Math.random() * 0.6);
        p.vx = (Math.random() - 0.5) * 0.4;
        p.maxLife = 8 + Math.random() * 8;
        break;
      case 'firefly':
        p.size = 1.5 + Math.random() * 2.5;
        p.x = Math.random() * W; p.y = Math.random() * H;
        p.vx = (Math.random() - 0.5) * 0.3;
        p.vy = (Math.random() - 0.5) * 0.3;
        p.maxLife = 6 + Math.random() * 8;
        break;
      default:
        p.size = 2 + Math.random() * 4;
        p.y = H + 10; p.vy = -0.6;
        p.maxLife = 12;
    }
    p.life = 0;
    return p;
  }

  function seed() {
    particles = [];
    const count = Math.min(theme.count, Math.round((W * H) / 16000) + 20);
    for (let i = 0; i < count; i++) {
      const p = spawn();
      p.life = Math.random() * p.maxLife; // 让初始画面已满
      particles.push(p);
    }
  }

  function drawHeart(x, y, s, color, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.35);
    ctx.bezierCurveTo(-s, -s * 0.4, -s * 0.5, -s, 0, -s * 0.3);
    ctx.bezierCurveTo(s * 0.5, -s, s, -s * 0.4, 0, s * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function update(dt) {
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.life += dt;
      if (p.life >= p.maxLife || p.y < -30 || p.y > H + 30) {
        particles[i] = spawn();
        continue;
      }
      p.phase += dt * 2;
      switch (theme.kind) {
        case 'petal':
        case 'leaf':
          p.x += (p.vx + Math.sin(p.phase) * 0.6) * dt * 30;
          p.y += p.vy * dt * 30;
          p.rot += p.vr * dt;
          break;
        case 'rain':
          p.y += p.vy * dt * 30;
          p.x += p.vx * dt * 30;
          break;
        case 'heart':
          p.y += p.vy * dt * 30;
          p.x += (p.vx + Math.sin(p.phase) * 0.5) * dt * 30;
          break;
        case 'spark':
        case 'firefly':
          p.x += p.vx * dt * 30;
          p.y += p.vy * dt * 30;
          break;
        case 'ember':
          p.y += p.vy * dt * 30;
          p.x += (p.vx + Math.sin(p.phase) * 0.4) * dt * 30;
          break;
      }
    }
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    for (const p of particles) {
      const k = p.life / p.maxLife;
      const alpha = (1 - k) * (theme.kind === 'firefly' || theme.kind === 'spark'
        ? 0.4 + 0.6 * Math.abs(Math.sin(p.phase)) : 0.9);
      if (alpha <= 0.02) continue;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      switch (theme.kind) {
        case 'heart':
          drawHeart(p.x, p.y, p.size, p.color, alpha);
          break;
        case 'rain':
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 4, p.y - p.size * 1.4);
          ctx.stroke();
          break;
        case 'leaf':
        case 'petal':
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          break;
        default:
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function loop(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastT) / 1000 || 0.016);
    lastT = ts;
    update(dt);
    draw();
    raf = requestAnimationFrame(loop);
  }

  window.FX = {
    start(mood) {
      if (reduceMotion) return;
      if (!ensureCanvas()) return;
      theme = THEMES[mood] || THEMES.title;
      resize();
      seed();
      running = true;
      lastT = performance.now();
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
    },
    setTheme(mood) {
      theme = THEMES[mood] || theme;
      if (running) seed();
    },
    stop() {
      running = false;
      if (raf) { cancelAnimationFrame(raf); raf = null; }
      if (ctx) ctx.clearRect(0, 0, W, H);
    },
    pause() { running = false; if (raf) { cancelAnimationFrame(raf); raf = null; } },
    resume() { if (!running && theme) { running = true; lastT = performance.now(); raf = requestAnimationFrame(loop); } },
    _resize: resize
  };

  window.addEventListener('resize', () => { if (running) resize(); });
  document.addEventListener('visibilitychange', () => {
    if (!running) return;
    if (document.hidden) window.FX.pause();
    else window.FX.resume();
  });
})();
