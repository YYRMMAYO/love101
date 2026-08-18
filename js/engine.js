/* ============================================================
   《第101种理由》—— 游戏引擎（重构版）
   状态机 / 场景渲染 / 打字机对话 / 双选项 / 记忆卡片导航 /
   覆盖层 / 转场 / Ken Burns / 粒子接入 / 配音联动 / Web Audio 合成音频
   依赖全局：STORY / CHARACTERS / VOICE_BY_NAME / BG_IMAGES (data.js)
             Voice (voice.js) / FX (fx.js)
   ============================================================ */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const SAVE_KEY = 'love101_progress';

  /* ===================== 工具 ===================== */
  function make(tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  /* 数字转中文（章节序号） */
  function cn(n) {
    const s = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
    return s[n] || String(n);
  }

  const OVERLAY_IDS = ['opening', 'titleScreen', 'hub', 'intro', 'transition', 'finale', 'credits', 'egg', 'dialogue', 'choices', 'endCard', 'topbar', 'settings'];
  function hideAll(keep) {
    OVERLAY_IDS.forEach((id) => { if (!keep.includes(id)) $(id).classList.add('hidden'); });
    document.querySelectorAll('.overlay, .choice-toast').forEach((e) => e.remove());
  }

  /* ===================== 参数化人物 SVG =====================
     绘制顺序：后发 → 脖子 → 躯干 → 衣领 → 头颅 → 耳朵 → 刘海 → 鬓发 → 五官 → 附件
     ========================================================= */
  const INK = 'rgba(46,32,24,0.40)';

  function shade(hex, amt) {
    let h = String(hex || '#888888').replace('#', '');
    if (h.length === 3) h = h.split('').map((x) => x + x).join('');
    const n = parseInt(h, 16);
    if (isNaN(n)) return hex;
    const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
    const r = clamp(((n >> 16) & 255) + amt);
    const g = clamp(((n >> 8) & 255) + amt);
    const b = clamp((n & 255) + amt);
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  }

  function normExpr(e) {
    switch (e) {
      case 'calm': case 'peace': case 'quiet': case undefined: case null: case '': return 'neutral';
      default: return e;
    }
  }

  function normHair(h) {
    switch (h) {
      case 'white': case 'gray': case 'grey': return 'short';
      case 'ponytail': case 'tail': return 'ponytail';
      case 'long': case 'bun': case 'bald': case 'short': case 'braid': return h;
      default: return 'short';
    }
  }

  function charSVG(cfg) {
    const c = Object.assign(
      { gender: 'f', age: 'young', hair: 'long', hairColor: '#2b2320', skin: '#f6c9a8', outfit: '#5b6ea8', expr: 'neutral', pose: 'stand', silhouette: false, wrinkles: false },
      cfg || {}
    );
    if (c.lying || c.pose === 'lying') return lyingSVG(c);
    if (c.silhouette) return silhouetteSVG(c);

    const expr = normExpr(c.expr);
    const hairType = normHair(c.hair);
    const skin = c.skin, hair = c.hairColor, outfit = c.outfit;
    const child = c.age === 'child';
    const male = c.gender === 'm';
    const old = c.age === 'old';

    /* ---------- 骨架尺寸 ---------- */
    const CX = 100, BOT = 340;
    const headR = child ? 34 : 40;
    const faceRy = headR * 1.14;
    const headCy = child ? 84 : 76;
    const chinY = headCy + faceRy;
    const neckW = child ? 18 : (male ? 26 : 21);
    const shoulderY = chinY + (child ? 19 : 25);
    const shoulderW = child ? 48 : (male ? 74 : 63);

    /* ---------- 五官锚点 ---------- */
    const eyeY = headCy + headR * 0.24;
    const eyeDX = headR * 0.42;
    const browY = eyeY - headR * 0.30;
    const noseY = headCy + faceRy * 0.32;
    const mouthY = headCy + faceRy * 0.58;
    const capY = browY - 8;

    /* ---------- 睫毛 ---------- */
    const lash = male ? '' :
      `<path d="M${CX - eyeDX - 8},${eyeY - 5} q7,-4 15,-1" stroke="#2b2420" stroke-width="2.4" fill="none" stroke-linecap="round"/>
       <path d="M${CX + eyeDX - 7},${eyeY - 6} q7,-3 15,1" stroke="#2b2420" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;

    /* 睁眼：眼白 + 虹膜 + 瞳孔 + 高光（更生动的眼睛） */
    function openEyes(ry, look) {
      const px = look === 'left' ? -1.4 : look === 'right' ? 1.4 : 0;
      const rx = ry + 0.8, irx = ry * 0.62, prx = ry * 0.34;
      let s = '';
      [-1, 1].forEach((side) => {
        const cx = CX + side * eyeDX;
        s += `<ellipse cx="${cx}" cy="${eyeY}" rx="${rx}" ry="${ry}" fill="#ffffff" opacity="0.97"/>
              <ellipse cx="${cx + px}" cy="${eyeY}" rx="${irx}" ry="${ry * 0.9}" fill="#8a5a3a"/>
              <ellipse cx="${cx + px}" cy="${eyeY}" rx="${prx}" ry="${ry * 0.94}" fill="#241b16"/>
              <circle cx="${cx + px + prx * 0.4}" cy="${eyeY - ry * 0.42}" r="${Math.max(1.3, ry * 0.24)}" fill="#fff" opacity="0.95"/>`;
      });
      return `<g class="eyes">${s}${lash}</g>`;
    }

    /* 弯月眼（笑/睡/哭） */
    function arcEyes(dip, dash) {
      const d = dash ? ' stroke-dasharray="6 4"' : '';
      return `<g class="eyes"><path d="M${CX - eyeDX - 8},${eyeY + 1} q8,${dip} 16,0" stroke="#2b2420" stroke-width="3.4" fill="none" stroke-linecap="round"${d}/>
       <path d="M${CX + eyeDX - 8},${eyeY + 1} q8,${dip} 16,0" stroke="#2b2420" stroke-width="3.4" fill="none" stroke-linecap="round"${d}/>${lash}</g>`;
    }

    /* 爱心眼（love） */
    function heartEyes(s) {
      const heart = (cx) => `<path d="M${cx},${eyeY + s * 0.4} C${cx - s},${eyeY - s * 0.3} ${cx - s * 0.5},${eyeY - s} ${cx},${eyeY - s * 0.2} C${cx + s * 0.5},${eyeY - s} ${cx + s},${eyeY - s * 0.3} ${cx},${eyeY + s * 0.4} Z" fill="#d94b5a"/>`;
      return `<g class="eyes">${heart(CX - eyeDX)}${heart(CX + eyeDX)}<circle cx="${CX - eyeDX - 3}" cy="${eyeY - s * 0.5}" r="1.6" fill="#fff" opacity="0.9"/><circle cx="${CX + eyeDX - 3}" cy="${eyeY - s * 0.5}" r="1.6" fill="#fff" opacity="0.9"/>${lash}</g>`;
    }

    const brow = (lDy, lCurve, rDy, rCurve) =>
      `<path d="M${CX - eyeDX - 10},${browY + lDy} q10,${lCurve} 20,${-lCurve * 0.25}" stroke="${shade(hair, 26)}" stroke-width="2.8" fill="none" stroke-linecap="round"/>
       <path d="M${CX + eyeDX - 10},${browY + rDy} q10,${rCurve} 20,${-rCurve * 0.25}" stroke="${shade(hair, 26)}" stroke-width="2.8" fill="none" stroke-linecap="round"/>`;

    let eyes, brows, mouth, blush = false, tear = false;
    switch (expr) {
      case 'smile':
        eyes = arcEyes(-8); brows = brow(-2, -4, -2, -4);
        mouth = `<path d="M${CX - 12},${mouthY - 2} q12,11 24,0" stroke="#a4514a" stroke-width="3" fill="none" stroke-linecap="round"/>`;
        blush = true; break;
      case 'shy':
        eyes = arcEyes(-7); brows = brow(-1, -3, -1, -3);
        mouth = `<path d="M${CX - 8},${mouthY} q8,6 16,0" stroke="#a4514a" stroke-width="2.8" fill="none" stroke-linecap="round"/>`;
        blush = true; break;
      case 'sad':
        eyes = openEyes(6.2, 'center'); brows = brow(0, 5, 0, 5);
        mouth = `<path d="M${CX - 10},${mouthY + 4} q10,-8 20,0" stroke="#a4514a" stroke-width="3" fill="none" stroke-linecap="round"/>`;
        tear = true; break;
      case 'cry':
        eyes = arcEyes(7, true); brows = brow(0, 6, 0, 6);
        mouth = `<path d="M${CX - 11},${mouthY + 3} q11,-9 22,0" stroke="#a4514a" stroke-width="3.2" fill="none" stroke-linecap="round"/>`;
        tear = true; break;
      case 'surprised':
        eyes = openEyes(9.2, 'center'); brows = brow(-6, -3, -6, -3);
        mouth = `<ellipse cx="${CX}" cy="${mouthY + 2}" rx="6.5" ry="8.5" fill="#8d443f"/>`; break;
      case 'angry':
        eyes = openEyes(5.6, 'center'); brows = brow(3, 6, 3, -6);
        mouth = `<path d="M${CX - 11},${mouthY + 3} q11,7 22,0" stroke="#a4514a" stroke-width="3.2" fill="none" stroke-linecap="round"/>`; break;
      case 'thinking':
        eyes = openEyes(5.8, 'right'); brows = brow(-2, -4, 2, 3);
        mouth = `<path d="M${CX - 9},${mouthY} q9,3 18,-2" stroke="#a4514a" stroke-width="2.8" fill="none" stroke-linecap="round"/>`; break;
      case 'sleep':
        eyes = arcEyes(8); brows = brow(0, -2, 0, -2);
        mouth = `<path d="M${CX - 7},${mouthY} q7,4 14,0" stroke="#a4514a" stroke-width="2.6" fill="none" stroke-linecap="round"/>`; break;
      case 'love':
        eyes = heartEyes(7.5); brows = brow(-3, -4, -3, -4);
        mouth = `<path d="M${CX - 10},${mouthY - 2} q10,10 20,0" stroke="#a4514a" stroke-width="3" fill="none" stroke-linecap="round"/>`;
        blush = true; break;
      case 'tender':
        eyes = arcEyes(-5); brows = brow(-1, -3, -1, -3);
        mouth = `<path d="M${CX - 10},${mouthY - 1} q10,8 20,0" stroke="#a4514a" stroke-width="2.8" fill="none" stroke-linecap="round"/>`;
        blush = true; break;
      case 'grief':
        eyes = openEyes(5.8, 'center'); brows = brow(2, 7, 2, 7);
        mouth = `<path d="M${CX - 10},${mouthY + 2} q10,-2 10,-6 q10,4 10,6" stroke="#a4514a" stroke-width="2.8" fill="none" stroke-linecap="round"/>`;
        tear = true; break;
      case 'fear':
        eyes = openEyes(8.4, 'left'); brows = brow(-5, 4, -5, 4);
        mouth = `<ellipse cx="${CX}" cy="${mouthY + 1}" rx="4.5" ry="6.5" fill="#8d443f"/>`; break;
      default: /* neutral */
        eyes = openEyes(6.2, 'center'); brows = brow(0, -3, 0, -3);
        mouth = `<path d="M${CX - 9},${mouthY} q9,4 18,0" stroke="#a4514a" stroke-width="2.8" fill="none" stroke-linecap="round"/>`;
    }

    const blushSVG = blush
      ? `<ellipse cx="${CX - headR * 0.66}" cy="${eyeY + 15}" rx="9" ry="5" fill="#e6928f" opacity="0.42"/>
         <ellipse cx="${CX + headR * 0.66}" cy="${eyeY + 15}" rx="9" ry="5" fill="#e6928f" opacity="0.42"/>` : '';
    const tearSVG = tear
      ? `<path d="M${CX + eyeDX},${eyeY + 5} q-3.5,11 0,19" stroke="#9ecbea" stroke-width="3.2" fill="none" stroke-linecap="round" opacity="0.92"/>
         <circle cx="${CX + eyeDX}" cy="${eyeY + 25}" r="3" fill="#9ecbea" opacity="0.92"/>` : '';
    const wrinkSVG = c.wrinkles
      ? `<path d="M${CX - eyeDX - 14},${eyeY + 1} q5,4 10,1" stroke="#b3906c" stroke-width="1.5" fill="none" opacity="0.65"/>
         <path d="M${CX + eyeDX + 4},${eyeY + 1} q5,3 10,-1" stroke="#b3906c" stroke-width="1.5" fill="none" opacity="0.65"/>
         <path d="M${CX - 15},${mouthY - 9} q-4,9 -1,15" stroke="#b3906c" stroke-width="1.4" fill="none" opacity="0.5"/>
         <path d="M${CX + 15},${mouthY - 9} q4,9 1,15" stroke="#b3906c" stroke-width="1.4" fill="none" opacity="0.5"/>` : '';

    /* ---------- 头发：后发 ---------- */
    const HL = old ? 84 : 116;
    const longBack = `<path d="M${CX - headR - 10},${headCy}
        a${headR + 10},${faceRy + 9} 0 0 1 ${(headR + 10) * 2},0
        L${CX + headR + 10},${headCy + HL}
        q-10,16 -26,10
        q-${headR - 6},14 -${(headR + 10) * 2 - 52},-10
        q-16,6 -26,-10 Z" fill="${shade(hair, -14)}"/>`;

    let backHair = '';
    if (hairType === 'long') {
      backHair = longBack;
    } else if (hairType === 'braid') {
      const lobes = [0, 1, 2, 3, 4, 5].map((i) =>
        `<ellipse cx="${CX - headR - 8}" cy="${headCy + 40 + i * 26}" rx="11" ry="14" fill="${shade(hair, -8)}" opacity="0.96"/>`).join('');
      backHair = longBack + `<g>${lobes}</g>`;
    } else if (hairType === 'ponytail') {
      backHair = `<path d="M${CX - headR - 7},${headCy}
        a${headR + 7},${faceRy + 7} 0 0 1 ${(headR + 7) * 2},0
        L${CX + headR + 7},${headCy + 26} q-${headR + 7},14 -${(headR + 7) * 2},0 Z" fill="${shade(hair, -14)}"/>
        <path d="M${CX + headR - 2},${headCy - 14} q34,16 26,58 q-4,26 -20,32 l-12,-9 q17,-8 18,-28 q2,-30 -20,-44 z" fill="${shade(hair, -8)}"/>`;
    } else if (hairType === 'bun') {
      backHair = `<circle cx="${CX}" cy="${headCy - faceRy - 9}" r="17" fill="${shade(hair, -10)}"/>
        <ellipse cx="${CX}" cy="${headCy - faceRy - 9}" rx="17" ry="17" fill="none" stroke="${shade(hair, -30)}" stroke-width="1.6"/>
        <path d="M${CX - headR - 7},${headCy}
        a${headR + 7},${faceRy + 7} 0 0 1 ${(headR + 7) * 2},0
        L${CX + headR + 7},${headCy + 20} q-${headR + 7},12 -${(headR + 7) * 2},0 Z" fill="${shade(hair, -14)}"/>`;
    } else { /* short */
      backHair = `<path d="M${CX - headR - 6},${headCy}
        a${headR + 6},${faceRy + 6} 0 0 1 ${(headR + 6) * 2},0
        L${CX + headR + 6},${headCy + 16} q-${headR + 6},11 -${(headR + 6) * 2},0 Z" fill="${shade(hair, -14)}"/>`;
    }

    /* ---------- 头发：刘海 ---------- */
    let frontHair = '';
    if (hairType === 'bald') {
      frontHair = `<path d="M${CX - headR - 1},${headCy + 8} q1,-26 15,-34" stroke="${hair}" stroke-width="9" fill="none" stroke-linecap="round" opacity="0.95"/>
                   <path d="M${CX + headR + 1},${headCy + 8} q-1,-26 -15,-34" stroke="${hair}" stroke-width="9" fill="none" stroke-linecap="round" opacity="0.95"/>
                   <path d="M${CX - 22},${headCy - faceRy + 6} q22,-14 44,0 q-2,-14 -22,-14 q-20,0 -22,14 z" fill="${hair}" opacity="0.55"/>`;
    } else {
      const sweep = male ? 10 : 16;
      frontHair = `<path d="M${CX - headR - 3},${headCy + 2}
        a${headR + 3},${faceRy + 6} 0 0 1 ${(headR + 3) * 2},0
        L${CX + headR - 2},${capY}
        q-${sweep},-11 -${headR * 0.8},-4
        q-${headR * 0.55},-8 -${headR * 0.86},${male ? 5 : 8} Z" fill="${hair}"/>
        <path d="M${CX - headR * 0.30},${headCy - faceRy + 3} q${headR * 0.5},-6 ${headR * 0.86},4 q-${headR * 0.42},-1 -${headR * 0.8},6 z" fill="${shade(hair, 34)}" opacity="0.5"/>`;
    }

    /* ---------- 头发：鬓发 ---------- */
    let sideHair = '';
    if (hairType === 'long' || hairType === 'bun' || hairType === 'ponytail' || hairType === 'braid') {
      const topY = headCy - faceRy * 0.42;
      const botY = headCy + faceRy + (hairType === 'long' || hairType === 'braid' ? 52 : 18);
      const xL = CX - headR - 1, xR = CX + headR + 1;
      sideHair = `<path d="M${xL - 3},${topY} q-9,${(botY - topY) * 0.6} -4,${botY - topY} l12,3 q-3,-${(botY - topY) * 0.55} 6,-${(botY - topY) * 0.92} z" fill="${hair}"/>
                  <path d="M${xR + 3},${topY} q9,${(botY - topY) * 0.6} 4,${botY - topY} l-12,3 q3,-${(botY - topY) * 0.55} -6,-${(botY - topY) * 0.92} z" fill="${hair}"/>`;
    }

    /* ---------- 脖子 / 躯干 / 衣领 ---------- */
    const neck = `<rect x="${CX - neckW / 2}" y="${chinY - 16}" width="${neckW}" height="${shoulderY - chinY + 22}" rx="${neckW * 0.42}" fill="${shade(skin, -14)}"/>
                  <rect x="${CX - neckW / 2}" y="${chinY - 16}" width="${neckW * 0.62}" height="${shoulderY - chinY + 22}" rx="${neckW * 0.32}" fill="${shade(skin, -30)}" opacity="0.55"/>`;

    const armX = shoulderW + (child ? 4 : 7);
    const torso = `
      <path d="M${CX - armX},${BOT}
               q-2,-${(BOT - shoulderY) * 0.62} ${armX - shoulderW * 0.72},-${BOT - shoulderY - 8}
               L${CX + shoulderW * 0.72 - 0},${shoulderY + 6}
               q${armX - shoulderW * 0.72},${(BOT - shoulderY) * 0.34} ${armX - shoulderW * 0.72},${BOT - shoulderY - 6}
               Z" fill="${shade(outfit, -26)}"/>
      <path d="M${CX - shoulderW},${BOT}
               L${CX - shoulderW + 3},${shoulderY + 30}
               Q${CX - shoulderW + 6},${shoulderY + 2} ${CX - shoulderW * 0.50},${shoulderY - 3}
               L${CX + shoulderW * 0.50},${shoulderY - 3}
               Q${CX + shoulderW - 6},${shoulderY + 2} ${CX + shoulderW - 3},${shoulderY + 30}
               L${CX + shoulderW},${BOT} Z"
            fill="${outfit}" stroke="${INK}" stroke-width="1.6"/>
      <path d="M${CX - shoulderW + 3},${shoulderY + 30} Q${CX - shoulderW + 6},${shoulderY + 2} ${CX - shoulderW * 0.50},${shoulderY - 3}
               l10,14 q-16,6 -20,30 z" fill="rgba(255,255,255,0.10)"/>`;

    const collar = male
      ? `<path d="M${CX - 17},${shoulderY - 4} L${CX},${shoulderY + 30} L${CX + 17},${shoulderY - 4} Z" fill="${shade(skin, -6)}"/>
         <path d="M${CX - 18},${shoulderY - 5} L${CX},${shoulderY + 31} L${CX + 18},${shoulderY - 5}" fill="none" stroke="${shade(outfit, 34)}" stroke-width="3.4" stroke-linejoin="round"/>`
      : `<path d="M${CX - 15},${shoulderY - 4} q15,20 30,0 q-4,20 -15,22 q-11,-2 -15,-22 z" fill="${shade(skin, -6)}"/>
         <path d="M${CX - 16},${shoulderY - 5} q16,22 32,0" fill="none" stroke="${shade(outfit, 30)}" stroke-width="3" stroke-linecap="round"/>`;

    const head = `
      <ellipse cx="${CX}" cy="${headCy}" rx="${headR}" ry="${faceRy}" fill="${skin}" stroke="${INK}" stroke-width="1.5"/>
      <ellipse cx="${CX - headR + 2}" cy="${headCy + headR * 0.18}" rx="5.5" ry="8" fill="${skin}" stroke="${INK}" stroke-width="1.2"/>
      <ellipse cx="${CX + headR - 2}" cy="${headCy + headR * 0.18}" rx="5.5" ry="8" fill="${skin}" stroke="${INK}" stroke-width="1.2"/>
      <ellipse cx="${CX}" cy="${chinY - 9}" rx="${neckW * 0.72}" ry="6.5" fill="rgba(90,58,40,0.16)"/>`;

    const nose = `<path d="M${CX - 3},${noseY - 4} q4,7 7,1" stroke="${shade(skin, -52)}" stroke-width="2.1" fill="none" stroke-linecap="round"/>`;

    return `<svg viewBox="0 0 200 340" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMax meet">
      ${backHair}
      ${neck}
      ${torso}
      ${collar}
      ${head}
      ${frontHair}
      ${sideHair}
      ${brows}${eyes}${nose}<g class="mouth">${mouth}</g>
      ${blushSVG}${tearSVG}${wrinkSVG}
    </svg>`;
  }

  function silhouetteSVG(c) {
    const col = c.outfit || '#15151a';
    const rim = shade(col, 46);
    return `<svg viewBox="0 0 200 340" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMax meet">
      <path d="M26,340 q-2,-118 44,-176 L130,164 q46,58 44,176 Z" fill="${col}"/>
      <path d="M100,120 q-30,10 -30,44 L130,164 q0,-34 -30,-44 z" fill="${col}"/>
      <ellipse cx="100" cy="80" rx="40" ry="46" fill="${col}"/>
      <path d="M64,58 q36,-34 72,0 q-6,-30 -36,-30 q-30,0 -36,30 z" fill="${col}"/>
      <path d="M138,52 q10,26 4,52" stroke="${rim}" stroke-width="2.4" fill="none" opacity="0.55"/>
      <path d="M150,200 q10,60 6,140" stroke="${rim}" stroke-width="2.4" fill="none" opacity="0.4"/>
    </svg>`;
  }

  function lyingSVG(c) {
    const skin = c.skin || '#e8c4a0';
    const outfit = c.outfit || '#d8d2c8';
    const hair = c.hairColor || '#3a2a22';
    return `<svg viewBox="0 0 200 340" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMax meet">
      <rect x="2" y="206" width="196" height="112" rx="12" fill="#b9c6cd"/>
      <rect x="2" y="206" width="196" height="16" rx="8" fill="#cfdae0"/>
      <rect x="14" y="300" width="10" height="34" rx="4" fill="#8e9ba3"/>
      <rect x="176" y="300" width="10" height="34" rx="4" fill="#8e9ba3"/>
      <rect x="8" y="190" width="184" height="26" rx="13" fill="#eef4f6"/>
      <ellipse cx="56" cy="196" rx="42" ry="19" fill="#f8fbfc"/>
      <path d="M22,186 q6,-40 40,-40 q34,0 38,34 q-38,16 -78,6 z" fill="${shade(hair, -12)}"/>
      <ellipse cx="60" cy="172" rx="29" ry="31" fill="${skin}" stroke="${INK}" stroke-width="1.4"/>
      <path d="M30,168 q4,-34 32,-34 q28,0 30,28 q-14,-14 -34,-10 q-20,2 -28,16 z" fill="${hair}"/>
      <g class="eyes"><path d="M46,172 q7,6 14,0" stroke="#2b2420" stroke-width="2.6" fill="none" stroke-linecap="round"/>
      <path d="M68,171 q7,6 14,0" stroke="#2b2420" stroke-width="2.6" fill="none" stroke-linecap="round"/></g>
      <path d="M58,184 q4,5 7,0" stroke="${shade(skin, -50)}" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      <g class="mouth"><path d="M56,194 q8,4 15,-1" stroke="#a4514a" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>
      <path d="M92,190 q76,-14 100,20 q6,26 -4,42 q-52,10 -100,2 q-14,-34 4,-64 z" fill="${outfit}" stroke="${INK}" stroke-width="1.4"/>
      <path d="M96,214 q52,-8 92,6" stroke="${shade(outfit, -30)}" stroke-width="2" fill="none" opacity="0.7"/>
      <ellipse cx="112" cy="206" rx="13" ry="8" fill="${skin}" stroke="${INK}" stroke-width="1.2" transform="rotate(-14 112 206)"/>
    </svg>`;
  }

  /* 牵手剪影（终章意象） */
  function holdHandsSVG() {
    return `<svg viewBox="0 0 200 340" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMax meet">
      <ellipse cx="64" cy="78" rx="32" ry="38" fill="#15121f"/>
      <ellipse cx="136" cy="78" rx="32" ry="38" fill="#15121f"/>
      <path d="M32,112 q0,120 40,156 q-14,18 -4,40 l18,4 q-4,-24 8,-34 q10,22 6,30 l18,4 q0,-24 6,-32 q30,-34 34,-96 q2,-60 -6,-104 q-56,0 -120,0 z" fill="#15121f"/>
      <circle cx="100" cy="196" r="9" fill="#d94b5a"/>
      <path d="M100,205 q0,40 0,80" stroke="#d94b5a" stroke-width="2" fill="none" opacity="0.7"/>
    </svg>`;
  }

  /* ===================== 背景（CSS/SVG 兜底，AI 图优先） ===================== */
  function silhouetteFor(key) {
    switch (key) {
      case 'classroom': return `
        <g opacity="0.9">
          <rect x="0" y="120" width="200" height="80" fill="#ffe9b0" opacity="0.5"/>
          <rect x="20" y="60" width="60" height="60" rx="4" fill="#fff3d0"/>
          <line x1="50" y1="60" x2="50" y2="120" stroke="#caa46a" stroke-width="2"/>
          <g fill="#5a3f2a">${[150,175,200,225,250].map(y=>`<rect x="20" y="${y}" width="44" height="20" rx="3"/><rect x="20" y="${y}" width="44" height="14" fill="#caa46a"/>`).join('')}</g>
          <g fill="#5a3f2a">${[150,175,200,225,250].map(y=>`<rect x="136" y="${y}" width="44" height="20" rx="3"/><rect x="136" y="${y}" width="44" height="14" fill="#caa46a"/>`).join('')}</g>
        </g>`;
      case 'citynight': return `
        <g>
          <rect x="6" y="90" width="70" height="170" fill="#0d1530"/>
          <rect x="124" y="70" width="70" height="190" fill="#0d1530"/>
          ${grid(14,100,70,160,'#f2c879')}
          ${grid(132,80,70,180,'#9fd0ff')}
          <circle cx="170" cy="50" r="16" fill="#f2e2a0" opacity="0.8"/>
        </g>`;
      case 'cafe': return `
        <g>
          <rect x="0" y="120" width="200" height="80" fill="#e8d3a8" opacity="0.5"/>
          <rect x="120" y="40" width="70" height="90" rx="4" fill="#cfe0e8" opacity="0.5"/>
          <rect x="40" y="210" width="120" height="14" rx="4" fill="#7a5230"/>
          <rect x="60" y="190" width="80" height="22" rx="4" fill="#8a5a36"/>
          <ellipse cx="100" cy="190" rx="14" ry="6" fill="#fff"/>
        </g>`;
      case 'airport': return `
        <g>
          <rect x="0" y="40" width="200" height="120" fill="#cfe0f0" opacity="0.4"/>
          <line x1="0" y1="160" x2="200" y2="160" stroke="#b8c8d8" stroke-width="2"/>
          <path d="M120,70 q20,-14 60,-6 q-10,8 -30,10 q14,4 24,14 l-8,6 q-22,-12 -40,-8 z" fill="#9fb8d0"/>
          <rect x="20" y="200" width="60" height="40" rx="6" fill="#3a4a5a"/>
        </g>`;
      case 'room': return `
        <g>
          <rect x="0" y="120" width="200" height="80" fill="#caa46a" opacity="0.35"/>
          <rect x="120" y="150" width="60" height="80" rx="6" fill="#5a3f30"/>
          <g fill="#e8dcc0">${[158,166,174,182,190].map(y=>`<rect x="128" y="${y}" width="44" height="5" rx="2"/>`).join('')}</g>
          <circle cx="60" cy="180" r="22" fill="#e8c060" opacity="0.6"/>
        </g>`;
      case 'graveyard': return `
        <g>
          <rect x="70" y="180" width="60" height="80" rx="6" fill="#8a9098"/>
          <rect x="92" y="150" width="16" height="40" fill="#8a9098"/>
          <text x="100" y="220" font-size="11" fill="#4a4e54" text-anchor="middle" font-family="serif">25</text>
          <line x1="0" y1="260" x2="200" y2="260" stroke="#5a6068" stroke-width="2"/>
        </g>`;
      case 'village': return `
        <g>
          <path d="M0,200 q50,-40 100,0 q50,40 100,0 l0,60 l-200,0 z" fill="#2a3340"/>
          <path d="M40,170 l30,-30 l30,30 z" fill="#1a2230"/>
          <path d="M120,176 l26,-26 l26,26 z" fill="#1a2230"/>
          <rect x="50" y="170" width="20" height="20" fill="#f2c879" opacity="0.7"/>
        </g>`;
      case 'staircase': return `
        <g>
          <path d="M0,260 l200,0 l0,40 l-200,0 z" fill="#3a5a3a"/>
          ${[0,1,2,3,4,5].map(i=>`<path d="M${20+i*30},${250-i*8} l40,0 l0,8 l-40,0 z" fill="#6a7a5a"/>`).join('')}
        </g>`;
      case 'summit': return `
        <g>
          <path d="M0,180 q60,-50 120,-10 q60,40 80,-10 l0,120 l-200,0 z" fill="#4a6a5a"/>
          <circle cx="160" cy="60" r="18" fill="#f2e2a0" opacity="0.7"/>
          <g fill="#3a4a3a"><ellipse cx="80" cy="210" rx="10" ry="18"/><ellipse cx="120" cy="210" rx="10" ry="18"/></g>
        </g>`;
      case 'hospital': return `
        <g>
          <rect x="0" y="60" width="200" height="120" fill="#e8f0f4" opacity="0.5"/>
          <rect x="120" y="40" width="60" height="90" rx="4" fill="#cfe0e8"/>
          <rect x="130" y="50" width="6" height="40" fill="#7aa86a"/><rect x="146" y="50" width="6" height="40" fill="#7aa86a"/><rect x="162" y="50" width="6" height="40" fill="#7aa86a"/>
          <circle cx="160" cy="120" r="3" fill="#7aa86a"/>
        </g>`;
      case 'livingroom': return `
        <g>
          <rect x="0" y="160" width="200" height="120" fill="#8a5a3a" opacity="0.4"/>
          <rect x="20" y="210" width="90" height="40" rx="10" fill="#6a4a30"/>
          <rect x="120" y="190" width="50" height="50" rx="4" fill="#caa46a" opacity="0.7"/>
          <rect x="130" y="150" width="30" height="40" fill="#5a3f2a"/>
        </g>`;
      case 'kitchen': return `
        <g>
          <rect x="0" y="150" width="200" height="130" fill="#9a6a44" opacity="0.4"/>
          <rect x="0" y="200" width="200" height="22" fill="#6a4a30"/>
          <rect x="40" y="170" width="50" height="40" rx="4" fill="#b88a5a"/>
          <ellipse cx="100" cy="150" rx="16" ry="8" fill="#d8d8d8"/>
        </g>`;
      case 'courtyard': return `
        <g>
          <rect x="0" y="150" width="200" height="130" fill="#e89a4a" opacity="0.4"/>
          <rect x="90" y="40" width="20" height="170" fill="#6a4a2a"/>
          <circle cx="100" cy="60" r="60" fill="#5a7a3a" opacity="0.7"/>
          <line x1="60" y1="120" x2="60" y2="200" stroke="#6a4a2a" stroke-width="3"/>
          <line x1="140" y1="120" x2="140" y2="200" stroke="#6a4a2a" stroke-width="3"/>
          <rect x="54" y="190" width="20" height="8" rx="3" fill="#8a5a3a"/>
        </g>`;
      default: return '';
    }
  }

  function grid(x, y, w, h, color) {
    let s = '';
    for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) {
      if (Math.random() > 0.35) s += `<rect x="${x + 8 + c * 16}" y="${y + 8 + r * 24}" width="8" height="12" fill="${color}" opacity="0.8"/>`;
    }
    return s;
  }

  const PALETTES = {
    classroom: ['#3a2a4a', '#a85a4a', '#f6c98a'],
    citynight: ['#070b1c', '#16224e', '#2a3a6e'],
    cafe:      ['#2a1c12', '#5a3a24', '#caa46a'],
    airport:   ['#0e1830', '#27406a', '#5a7aa8'],
    room:      ['#1a120c', '#3a2a1e', '#6a4a32'],
    graveyard: ['#181b20', '#2a2e35', '#3a424a'],
    village:   ['#0c1018', '#1a2230', '#33404e'],
    staircase: ['#16301e', '#2e5a3a', '#4a7a4a'],
    summit:    ['#1a2433', '#33485a', '#6a7e8e'],
    hospital:  ['#9fb0bc', '#cdd8e0', '#eef4f7'],
    livingroom:['#2a1a10', '#5a3a24', '#9a6a44'],
    kitchen:   ['#2a1c12', '#6a4a30', '#a87a50'],
    courtyard: ['#3a1e2a', '#9a4a3a', '#f0a85a']
  };

  const KENBURNS = {
    sweet: 'kb-zoom-in', dark: 'kb-pan-lr', reunion: 'kb-zoom-out', pain: 'kb-pan-tb',
    obsession: 'kb-zoom-in', hope: 'kb-zoom-out', real: 'kb-pan-lr', complete: 'kb-pan-tb'
  };

  function buildBG(key, parallax, mood) {
    const bgLayer = $('bgLayer');
    bgLayer.innerHTML = '';
    bgLayer.classList.toggle('parallax-on', !!parallax);
    const pal = PALETTES[key] || ['#222', '#444', '#666'];

    const imgSrc = (typeof BG_IMAGES !== 'undefined' && BG_IMAGES[key]);
    if (imgSrc) {
      // 真实背景插画存在时，不再叠加 SVG 剪影前景层（silhouetteFor）——
      // 否则方块/三角形/月亮等图形会盖在插画上方显得突兀，只保留插画本身。
      const img = make('div', 'bg-photo');
      img.setAttribute('data-depth', '4');
      img.style.setProperty('--depth', '4');
      const inner = make('div', 'bg-photo-inner' + (mood && KENBURNS[mood] ? ' ' + KENBURNS[mood] : ''));
      inner.style.backgroundImage = `url('${imgSrc}')`;
      img.appendChild(inner);
      bgLayer.appendChild(img);
      return;
    }

    const base = make('div', 'bg-base');
    base.style.background = `linear-gradient(180deg, ${pal[0]} 0%, ${pal[1]} 55%, ${pal[2]} 100%)`;
    base.setAttribute('data-depth', '2');
    base.style.setProperty('--depth', '2');
    bgLayer.appendChild(base);

    const mid = make('div', 'bg-mid');
    mid.innerHTML = `<svg viewBox="0 0 200 340" preserveAspectRatio="xMidYMid slice" style="width:100%;height:100%">${silhouetteFor(key)}</svg>`;
    mid.setAttribute('data-depth', '8');
    mid.style.setProperty('--depth', '8');
    bgLayer.appendChild(mid);

    const near = make('div', 'bg-near');
    near.innerHTML = `<svg viewBox="0 0 200 340" preserveAspectRatio="xMidYMid slice" style="width:100%;height:100%"><rect x="0" y="300" width="200" height="40" fill="rgba(0,0,0,0.45)"/></svg>`;
    near.setAttribute('data-depth', '16');
    near.style.setProperty('--depth', '16');
    bgLayer.appendChild(near);

    if (parallax) bgLayer.classList.add('parallax-on');
    else bgLayer.classList.remove('parallax-on');
  }

  /* ===================== 背景音乐（用户提供曲目，全局顺序播放） =====================
     使用 assets/music/track1.mp3 + track2.mp3（构建期内联为 window.MUSIC_DATA，
     folder 形态读相对路径）。全局循环：title/hub/scene/finale/credits 全程播放，
     朗读时 duck 到 0.25，读完恢复。Web Audio 合成 BGM 保留为兜底（MUSIC_DATA 为空时）。
     ===================================================================== */
  const Audio = {
    ctx: null, master: null, muted: false, _ducking: false,
    bgmTimer: null, bgmMood: null, padTimer: null, _nb: null,
    ambient: [], ambientTimer: null,
    musicEl: null, musicIdx: 0, musicPlaying: false,
    bgmBackground: false, _bgPausedByHide: false, _bgMoodBeforeHide: null,

    ensure() {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.9;
      this.master.connect(this.ctx.destination);
    },
    setMuted(m) {
      this.muted = m;
      if (this.master) this.master.gain.value = m ? 0 : (this._ducking ? 0.25 : 0.9);
      if (this.musicEl) {
        try { this.musicEl.muted = m; } catch (e) {}
      }
    },
    /* 朗读时把音乐压低，读完恢复 */
    duck(on) {
      if (this._ducking === on) return;
      this._ducking = on;
      if (this.musicEl) {
        try {
          this.musicEl.volume = on ? 0.25 : 0.85;
        } catch (e) {}
        return;
      }
      if (!this.master || this.muted) return;
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.linearRampToValueAtTime(on ? 0.35 : 0.9, t + 0.3);
    },

    /* ---- 用户音乐：全局顺序播放 ---- */
    _musicSrcs() {
      if (window.MUSIC_DATA && window.MUSIC_DATA.track1) {
        return [window.MUSIC_DATA.track1, window.MUSIC_DATA.track2 || window.MUSIC_DATA.track1];
      }
      if (window.SINGLE_FILE) return [];
      return ['assets/music/track1.mp3', 'assets/music/track2.mp3'];
    },
    _musicMeta() {
      if (window.MUSIC_META && window.MUSIC_META.track1) return window.MUSIC_META;
      return { track1: { title: '特别的人' }, track2: { title: '静音恋人' } };
    },
    playMusic() {
      const srcs = this._musicSrcs();
      if (!srcs.length) { this.playBGM('sweet'); return; } // 兜底：合成 BGM
      this.stopBGM();
      if (this.musicEl) {
        if (!this.musicEl.paused) return;
        this.musicEl.play().catch(() => { this._musicFallback(); });
        return;
      }
      this.musicIdx = 0;
      this.musicPlaying = true;
      const srcsFull = this._musicSrcs();
      const fail = () => { this._musicFallback(); };
      const playNext = () => {
        if (!this.musicPlaying) return;
        this.musicIdx = (this.musicIdx + 1) % srcsFull.length;
        const next = new window.Audio(srcsFull[this.musicIdx]);
        next.loop = false;
        next.volume = this._ducking ? 0.25 : 0.85;
        next.muted = this.muted;
        next.addEventListener('ended', playNext);
        next.play().catch(fail);
        this.musicEl = next;
      };
      const a = new window.Audio(srcsFull[0]);
      this.musicEl = a;
      a.loop = false;
      a.volume = this._ducking ? 0.25 : 0.85;
      a.muted = this.muted;
      a.addEventListener('ended', playNext);
      a.play().catch(fail);
    },
    /* 音乐加载/播放失败：清理并回退到合成 BGM，避免静音死循环 */
    _musicFallback() {
      this.stopMusic();
      this.playBGM('sweet');
    },
    stopMusic() {
      this.musicPlaying = false;
      if (this.musicEl) {
        try { this.musicEl.pause(); this.musicEl.src = ''; } catch (e) {}
        this.musicEl = null;
      }
    },

    /* ---- 后台播放音乐开关（App/页面切到后台时是否继续播放 BGM） ---- */
    loadBackgroundMusic() {
      try { this.bgmBackground = localStorage.getItem('love101_bgm_background') === '1'; }
      catch (e) { this.bgmBackground = false; }
    },
    setBackgroundMusic(on) {
      this.bgmBackground = !!on;
      try { localStorage.setItem('love101_bgm_background', on ? '1' : '0'); } catch (e) {}
    },
    pauseForBackground() {
      if (this.bgmBackground) return;              // 用户选择后台继续 → 不暂停
      if (this._bgPausedByHide) return;
      if (this.musicEl && !this.musicEl.paused) {
        this._bgPausedByHide = true;
        try { this.musicEl.pause(); } catch (e) {}
      }
      if (this.bgmTimer) {                         // 合成兜底 BGM：记住 mood 一并停
        this._bgMoodBeforeHide = this.bgmMood;
        this.stopBGM();
      }
    },
    resumeForBackground() {
      if (this.bgmBackground) return;
      if (this._bgPausedByHide && this.musicEl && this.musicPlaying) {
        this._bgPausedByHide = false;
        this.musicEl.play().catch(() => { this._musicFallback(); });
      } else if (this._bgMoodBeforeHide) {         // 合成兜底 BGM：恢复
        const mood = this._bgMoodBeforeHide;
        this._bgMoodBeforeHide = null;
        this.playBGM(mood);
      }
    },
    /* playBGM 保留为合成兜底（无用户音乐时用） */

    noiseBuffer() {
      if (this._nb) return this._nb;
      const ctx = this.ctx, len = ctx.sampleRate * 2;
      const b = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this._nb = b; return b;
    },
    pluck(freq, dur, vol) {
      if (!this.ctx) return;
      vol = vol == null ? 1 : vol;
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = freq;
      const o2 = this.ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = freq * 2;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.06 * vol, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      const g2 = this.ctx.createGain(); g2.gain.value = 0.3;
      o.connect(g); o2.connect(g2); g2.connect(g); g.connect(this.master);
      o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
    },
    /* 低音 pad：每 4s 呼吸一次，让 BGM 更饱满 */
    pad(freq) {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator(); o.type = 'sine'; o.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.03, t + 1.2);
      g.gain.linearRampToValueAtTime(0.0001, t + 3.6);
      o.connect(g); g.connect(this.master);
      o.start(t); o.stop(t + 3.8);
    },
    SCALES: {
      sweet: [261.63, 293.66, 329.63, 392.00, 440.00],
      dark: [220.00, 261.63, 293.66, 329.63, 392.00],
      reunion: [261.63, 311.13, 349.23, 392.00, 466.16],
      pain: [146.83, 174.61, 196.00, 220.00, 261.63],
      obsession: [196.00, 233.08, 261.63, 293.66, 349.23],
      hope: [261.63, 329.63, 392.00, 440.00, 523.25],
      real: [261.63, 293.66, 349.23, 392.00, 440.00],
      complete: [261.63, 329.63, 392.00, 440.00, 523.25]
    },
    PAD: { sweet: 130.81, dark: 110.00, reunion: 130.81, pain: 98.00, obsession: 98.00, hope: 130.81, real: 130.81, complete: 130.81 },
    TEMPO: { sweet: 620, dark: 820, reunion: 660, pain: 1050, obsession: 720, hope: 560, real: 640, complete: 680 },
    playBGM(mood) {
      this.ensure();
      if (!this.ctx) return;
      if (this.bgmMood === mood && this.bgmTimer) return;
      this.stopBGM();
      this.bgmMood = mood;
      const scale = this.SCALES[mood] || this.SCALES.sweet;
      const tempo = this.TEMPO[mood] || 640;
      const padFreq = this.PAD[mood];
      const tick = () => {
        if (this.ctx && !this.muted) {
          const f = scale[Math.floor(Math.random() * scale.length)] * (Math.random() < 0.3 ? 0.5 : 1);
          this.pluck(f, tempo / 1000 * 0.9);
          if (Math.random() < 0.5) {
            const f2 = scale[Math.floor(Math.random() * scale.length)];
            setTimeout(() => this.pluck(f2, tempo / 1000 * 0.9, 0.5), tempo * 0.4);
          }
        }
        this.bgmTimer = setTimeout(tick, tempo);
      };
      tick();
      if (padFreq) this.padTimer = setInterval(() => this.pad(padFreq), 4000);
    },
    stopBGM() {
      if (this.bgmTimer) { clearTimeout(this.bgmTimer); this.bgmTimer = null; }
      if (this.padTimer) { clearInterval(this.padTimer); this.padTimer = null; }
      this.bgmMood = null;
    },

    startAmbient(name) {
      this.ensure();
      this.stopAmbient();
      if (!this.ctx || !name || name === 'none') return;
      if (name === 'monitor') {
        this.ambientTimer = setInterval(() => this.pluck(880, 0.12, 0.4), 1300);
        return;
      }
      const map = {
        cicada: [4000, 'bandpass', 0.05, 5], rain: [1400, 'lowpass', 0.045, 0],
        wind: [500, 'lowpass', 0.05, 0.15], city: [400, 'lowpass', 0.03, 0],
        cafe: [350, 'bandpass', 0.022, 0], airport: [300, 'lowpass', 0.04, 0]
      };
      const cfg = map[name]; if (!cfg) return;
      const [freq, type, vol, lfoF] = cfg;
      const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer(); src.loop = true;
      const filt = this.ctx.createBiquadFilter(); filt.type = type; filt.frequency.value = freq; filt.Q.value = type === 'bandpass' ? 6 : 0.7;
      const out = this.ctx.createGain(); out.gain.value = 0;
      src.connect(filt); filt.connect(out); out.connect(this.master); src.start();
      out.gain.linearRampToValueAtTime(vol, this.ctx.currentTime + 1.5);
      let lfo = null;
      if (lfoF > 0) { lfo = this.ctx.createOscillator(); lfo.frequency.value = lfoF; const lg = this.ctx.createGain(); lg.gain.value = vol * 0.6; lfo.connect(lg); lg.connect(out.gain); lfo.start(); }
      this.ambient.push(src, out); if (lfo) this.ambient.push(lfo);
    },
    stopAmbient() {
      this.ambient.forEach(n => { try { n.stop && n.stop(); n.disconnect && n.disconnect(); } catch (e) {} });
      this.ambient = [];
      if (this.ambientTimer) { clearInterval(this.ambientTimer); this.ambientTimer = null; }
    },
    sfx(name) {
      this.ensure(); if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      if (name === 'piano_key') { this.pluck(880, 0.6, 1); setTimeout(() => this.pluck(1175, 0.5, 0.6), 60); }
      else if (name === 'tick') { this.pluck(2400, 0.05, 0.18); }
      else if (name === 'page') {
        const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer();
        const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2200;
        const g = this.ctx.createGain(); g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
        src.connect(f); f.connect(g); g.connect(this.master); src.start(t); src.stop(t + 0.2);
      } else if (name === 'door') {
        const o = this.ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(50, t + 0.25);
        const g = this.ctx.createGain(); g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
        o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.32);
      } else if (name === 'heart') {
        this.pluck(523.25, 0.5, 0.8); setTimeout(() => this.pluck(659.25, 0.6, 0.8), 120); setTimeout(() => this.pluck(783.99, 0.9, 0.8), 260);
      }
    }
  };

  /* ===================== 游戏主逻辑 ===================== */
  const Game = {
    state: 'boot', progress: 0, chapterIndex: -1, sceneIndex: 0,
    steps: [], stepIndex: 0, currentKind: '', typing: false, twTimer: null, fullText: '',
    activeTextEl: null, actorEls: [], openingDone: false, eggTimer: null, _finaleTimer: null,
    _overlayEl: null, tickCounter: 0, typeSfx: true, _sceneAdvancing: false, _sceneParallax: false, _sceneMood: '',

    init() {
      try { this.progress = parseInt(localStorage.getItem(SAVE_KEY) || '0', 10) || 0; } catch (e) { this.progress = 0; }
      if (window.Voice) Voice.init();
      Audio.loadBackgroundMusic();
      this.bindUI();
      this.bindInput();
      this.bindVoiceHooks();
      this.bindVisibility();
      this.syncMenuLabels();
      this.startOpening();
    },

    bindVoiceHooks() {
      if (!window.Voice) return;
      Voice.onSpeakStart = () => { Audio.duck(true); this.setActorVoicing(true); };
      Voice.onSpeakEnd = () => { Audio.duck(false); this.setActorVoicing(false); };
    },

    /* App/页面切后台时按设置暂停/恢复 BGM（Android WebView 场景） */
    bindVisibility() {
      const onHidden = () => Audio.pauseForBackground();
      const onVisible = () => Audio.resumeForBackground();
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) onHidden(); else onVisible();
      });
      window.addEventListener('pagehide', onHidden);
      window.addEventListener('pageshow', onVisible);
    },

    setActorVoicing(on) {
      this.actorEls.forEach((a) => {
        if (a.el.classList.contains('speak')) a.el.classList.toggle('voicing', on);
      });
    },

    bindUI() {
      $('menuBtn').addEventListener('click', (e) => { e.stopPropagation(); this.toggleMenu(); });
      $('closeMenuBtn').addEventListener('click', () => this.toggleMenu(false));
      $('continueBtn').addEventListener('click', () => this.toggleMenu(false));
      $('restartBtn').addEventListener('click', () => { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} this.progress = 0; this.toggleMenu(false); Voice && Voice.stop(); this.showHub(); });
      $('muteBtn').addEventListener('click', () => { Audio.setMuted(!Audio.muted); this.syncMenuLabels(); });

      const voiceBtn = $('voiceBtn');
      if (voiceBtn) voiceBtn.addEventListener('click', () => {
        const enabled = !(window.Voice && Voice.enabled);
        if (window.Voice) Voice.setEnabled(enabled);
        this.syncMenuLabels();
      });
      const bgmBtn = $('bgmBtn');
      if (bgmBtn) bgmBtn.addEventListener('click', () => { Audio.setBackgroundMusic(!Audio.bgmBackground); this.syncMenuLabels(); });
      const introBtn = $('introBtn');
      if (introBtn) introBtn.addEventListener('click', () => { this.toggleMenu(false); this.showIntro(true); });
      const startBtn = $('startBtn');
      if (startBtn) startBtn.addEventListener('click', (e) => { e.stopPropagation(); this.showHub(); });
      const aboutBtn = $('aboutBtn');
      if (aboutBtn) aboutBtn.addEventListener('click', (e) => { e.stopPropagation(); this.showIntro(false); });
      const settingsBtn = $('settingsBtn');
      if (settingsBtn) settingsBtn.addEventListener('click', (e) => { e.stopPropagation(); this.toggleSettings(true); });
      const settingsCloseBtn = $('settingsCloseBtn');
      if (settingsCloseBtn) settingsCloseBtn.addEventListener('click', () => this.toggleSettings(false));
      const settingsMusicBtn = $('settingsMusicBtn');
      if (settingsMusicBtn) settingsMusicBtn.addEventListener('click', () => { Audio.setMuted(!Audio.muted); this.syncMenuLabels(); });
      const settingsVoiceBtn = $('settingsVoiceBtn');
      if (settingsVoiceBtn) settingsVoiceBtn.addEventListener('click', () => {
        const enabled = !(window.Voice && Voice.enabled);
        if (window.Voice) Voice.setEnabled(enabled);
        this.syncMenuLabels();
      });
      const settingsBgmBtn = $('settingsBgmBtn');
      if (settingsBgmBtn) settingsBgmBtn.addEventListener('click', () => { Audio.setBackgroundMusic(!Audio.bgmBackground); this.syncMenuLabels(); });
      const backFromIntro = $('introBackBtn');
      if (backFromIntro) backFromIntro.addEventListener('click', (e) => { e.stopPropagation(); this.toTitle(); });
    },

    bindInput() {
      document.addEventListener('click', (e) => this.onClick(e));
      const stage = $('stage');
      stage.addEventListener('pointermove', (e) => {
        const r = stage.getBoundingClientRect();
        const x = ((e.clientX - r.left) / r.width - 0.5) * 30;
        const y = ((e.clientY - r.top) / r.height - 0.5) * 18;
        $('bgLayer').style.setProperty('--px', x.toFixed(1));
        $('bgLayer').style.setProperty('--py', y.toFixed(1));
      });
    },

    onClick(e) {
      if (e.target.closest('.choice-btn')) return;
      if (e.target.closest('.mem-card')) return;
      if (e.target.closest('.title-btn')) return;
      if (e.target.closest('#menu') || e.target.closest('#menuBtn')) return;
      if (e.target.closest('#settings')) return;
      if (!$('settings').classList.contains('hidden')) { this.toggleSettings(false); return; }
      switch (this.state) {
        case 'opening':
          if (this.openingDone) this.toTitle();
          else { this.finishTyping(); this.openingDone = true; $('openingText').insertAdjacentHTML('beforeend', '<span class="cursor"></span>'); }
          break;
        case 'title': this.showHub(); break;
        case 'scene': this.advance(); break;
        case 'transition': this.advanceTransition(); break;
        case 'egg': this.restart(); break;
        default: break;
      }
    },

    /* ---- 开屏手写 ---- */
    startOpening() {
      this.state = 'opening'; this.openingDone = false;
      hideAll(['opening']);
      FX && FX.stop();
      $('openingText').innerHTML = '';
      const lines = STORY.opening.lines.join('\n');
      if (window.Voice) Voice.speak('opening_0', lines, '');
      this.typeWriter($('openingText'), lines, 90, () => {
        this.openingDone = true;
        $('openingText').insertAdjacentHTML('beforeend', '<span class="cursor"></span>');
      }, true);
    },
    toTitle() {
      Audio.ensure();
      this.state = 'title';
      Audio.playMusic();
      FX && FX.start('title');
      hideAll(['titleScreen']);
      $('titleScreen').classList.remove('hidden');
      $('titleBadge').textContent = STORY.qixiBadge || '';
      const tb = $('titleBg');
      if (tb && typeof UI_IMAGES !== 'undefined' && UI_IMAGES.title) {
        tb.style.backgroundImage = `url('${UI_IMAGES.title}')`;
      }
    },

    /* ---- 游戏介绍页 ---- */
    showIntro(fromMenu) {
      this.state = 'intro';
      FX && FX.setTheme('intro');
      hideAll(['intro']);
      $('intro').classList.remove('hidden');
      const intro = STORY.intro || {};
      $('introBadge').textContent = intro.badge || STORY.qixiBadge || '';
      $('introHeading').textContent = intro.heading || '';
      $('introAbout').innerHTML = (intro.about || []).map((p) => `<p>${p}</p>`).join('');
      $('introTips').innerHTML = (intro.playTips || []).map((p) => `<li>${p}</li>`).join('');
      $('introVoice').innerHTML = (intro.voiceNote || []).map((p) => `<li>${p}</li>`).join('');
      $('introThanks').textContent = (intro.thanks || []).join('　');
      // 九故事一览
      const cards = STORY.prologue.cards;
      $('introStories').innerHTML = cards.map((c) =>
        `<div class="intro-story"><span class="is-year">${c.year}</span><span class="is-place">${c.place}</span><span class="is-title">${c.title}</span></div>`).join('');
      // Q 版画廊
      const qBox = $('introQ');
      if (qBox && typeof Q_GALLERY !== 'undefined') {
        qBox.innerHTML = Q_GALLERY.map((q) => {
          const src = (typeof CHAR_IMAGES !== 'undefined' && CHAR_IMAGES[q.img])
            || (typeof CHAR_EXPR_IMAGES !== 'undefined' && CHAR_EXPR_IMAGES[q.img]) || '';
          return `<div class="intro-q-item"><img src="${src}" alt="${q.name}" draggable="false"/><span>${q.name}</span></div>`;
        }).join('') || '';
      }
    },

    /* ---- 记忆卡片 hub ---- */
    showHub() {
      this.state = 'hub';
      Audio.stopAmbient();
      FX && FX.start('hub');
      if (window.Voice) Voice.speak('prologue', STORY.prologue.narration, '');
      hideAll(['hub']);
      $('hub').classList.remove('hidden');
      $('hubNarration').textContent = STORY.prologue.narration;
      const grid = $('cardGrid'); grid.innerHTML = '';
      const allDone = this.progress >= STORY.chapters.length;
      STORY.prologue.cards.forEach((card, i) => {
        const elc = make('div', 'mem-card');
        if (card.mystery) {
          if (allDone) {
            elc.classList.add('done', 'reveal');
            elc.innerHTML = `<div class="card-year">${card.year && card.year !== '？？' ? card.year : '终章'}</div><div class="card-title">${card.title && card.title !== '？？' ? card.title : '第101种理由'}</div>`;
            elc.addEventListener('click', () => this.showFinale());
          } else {
            elc.classList.add('locked');
            elc.innerHTML = `<div class="card-year">？？</div><div class="card-title">？？</div>`;
          }
        } else {
          if (i < this.progress) elc.classList.add('done');
          else if (i === this.progress) elc.classList.add('active');
          else elc.classList.add('locked');
          elc.innerHTML = `<div class="card-year">${card.year}</div><div class="card-title">${card.title}</div>`;
          if (i <= this.progress) elc.addEventListener('click', () => this.startChapter(i));
        }
        elc.style.animationDelay = (i * 0.06) + 's';
        grid.appendChild(elc);
      });
      $('topbar').classList.add('hidden');
    },

    /* ---- 章节 ---- */
    startChapter(i) {
      this.chapterIndex = i;
      // 注意：这里不再把 progress 降为 i —— 通关进度只增不减，
      // 重玩已通关章节不会回退 localStorage 存档（已解锁卡片/终章保持解锁）。
      const ch = STORY.chapters[i];
      hideAll(['topbar']);
      $('topbar').classList.remove('hidden');
      $('chapterLabel').textContent = `第${cn(ch.id)}章 · ${ch.title}`;
      this.sceneIndex = 0;
      this.runScene(ch.scenes[0]);
    },

    runScene(scene) {
      this.state = 'scene';
      this._sceneParallax = !!scene.parallax;
      this._sceneMood = scene.mood || STORY.chapters[this.chapterIndex].mood;
      buildBG(scene.bg, this._sceneParallax, this._sceneMood);
      const bgLayer = $('bgLayer');
      bgLayer.classList.remove('semi-stair', 'scene-enter');
      if (scene.semi3d === 'staircase') bgLayer.classList.add('semi-stair');
      void bgLayer.offsetWidth;
      bgLayer.classList.add('scene-enter');
      Audio.startAmbient(scene.sfx);
      this.placeActors(scene.actors || []);
      if (window.Voice) Voice.setActors(scene.actors || []);
      FX && FX.setTheme(scene.mood || STORY.chapters[this.chapterIndex].mood);

      // voiceId 打标：与 tools/story_parser.py 完全一致的走查（lines→lines2→lines3 扁平累加）
      const lineVoiceMap = new Map();
      let k = 0;
      ['lines', 'lines2', 'lines3'].forEach((key) => {
        (scene[key] || []).forEach((l) => lineVoiceMap.set(l, `ch${this.chapterIndex}_s${this.sceneIndex}_l${k++}`));
      });

      this.steps = [];
      Object.keys(scene).forEach((key) => {
        if (key === 'lines' || key === 'lines2' || key === 'lines3') {
          scene[key].forEach((l) => {
            // 台词自带 bg 属性时，先切换背景再显示该句（实现单场景多张插画）
            if (l.bg) this.steps.push({ kind: 'bg', bg: l.bg });
            this.steps.push({ kind: 'line', line: l, voiceId: lineVoiceMap.get(l) });
          });
        } else if (key === 'note') {
          this.steps.push({ kind: 'note', text: scene[key] });
        } else if (key === 'extras' || key === 'extras2') {
          scene[key].forEach((ex) => this.steps.push({ kind: 'extra', extra: ex }));
        } else if (key === 'choice') {
          this.steps.push({ kind: 'choice', choice: scene[key] });
        } else if (key === 'endCard') {
          this.steps.push({ kind: 'endcard', text: scene[key] });
        }
      });
      this.stepIndex = 0;
      this.nextStep();
    },

    nextStep() {
      if (this.stepIndex >= this.steps.length) { this.sceneDone(); return; }
      const step = this.steps[this.stepIndex];
      this.currentKind = step.kind;
      if (step.kind === 'bg') {
        // 背景切换与紧随其后的台词原子化：切完背景立即显示该句（不产生额外点击空档）
        this.showBG(step.bg);
        this.stepIndex++;
        this.nextStep();
        return;
      }
      if (step.kind === 'line') this.showLine(step.line, step.voiceId);
      else if (step.kind === 'note') this.showNote(step.text);
      else if (step.kind === 'extra') this.showExtra(step.extra);
      else if (step.kind === 'choice') this.showChoice(step.choice);
      else if (step.kind === 'endcard') this.showEndCard(step.text);
    },

    /* 单场景多插画：在台词行进中切换背景图（保留 parallax / 情绪主题，触发 Ken Burns 过渡） */
    showBG(bg) {
      buildBG(bg, this._sceneParallax, this._sceneMood);
      const bgLayer = $('bgLayer');
      bgLayer.classList.remove('semi-stair', 'scene-enter');
      void bgLayer.offsetWidth;
      bgLayer.classList.add('scene-enter');
    },

    showLine(line, voiceId) {
      const d = $('dialogue'); d.classList.remove('hidden');
      $('speaker').textContent = line.speaker || '';
      const txt = $('dialogueText');
      txt.className = 'dialogue-text' + (line.mono ? ' mono' : '');
      this.actorEls.forEach((a) => {
        a.el.classList.remove('speak', 'dim', 'voicing');
        if (line.speaker && a.name === line.speaker) a.el.classList.add('speak');
        else if (line.speaker) a.el.classList.add('dim');
      });
      Audio.sfx('page');
      if (window.Voice) Voice.speak(voiceId, line.text, line.speaker, line.emotion);
      this.typeWriter(txt, line.text, 28);
    },

    showNote(text) {
      if (window.Voice) Voice.stop();
      $('dialogue').classList.add('hidden');
      const ov = make('div', 'overlay overlay-note');
      ov.innerHTML = `<div class="note-paper"><div class="note-text"></div></div>`;
      $('game').appendChild(ov);
      this.typeWriter(ov.querySelector('.note-text'), text, 34);
      this._overlayEl = ov;
    },

    showExtra(extra) {
      if (window.Voice) Voice.stop();
      $('dialogue').classList.add('hidden');
      let cls = 'overlay overlay-extra';
      if (extra.type === 'tweet') cls += ' overlay-tweet';
      else if (extra.type === 'flash') cls += ' overlay-flash flip-card';
      else cls += ' overlay-caption';
      const ov = make('div', cls);
      const title = extra.title ? `<div class="extra-title">${extra.title}</div>` : '';
      ov.innerHTML = `<div class="extra-body">${title}<div class="extra-text"></div></div>`;
      $('game').appendChild(ov);
      this.typeWriter(ov.querySelector('.extra-text'), extra.text, 30);
      this._overlayEl = ov;
    },

    showChoice(choice) {
      if (window.Voice) Voice.stop();
      const box = $('choices'); box.innerHTML = '';
      box.classList.remove('hidden');
      if (choice.prompt) { const p = make('div', 'choice-prompt', choice.prompt); box.appendChild(p); }
      choice.options.forEach((opt, oi) => {
        const b = make('button', 'choice-btn', opt.text);
        b.style.animationDelay = (oi * 0.12) + 's';
        b.addEventListener('click', () => {
          Audio.sfx('heart');
          box.classList.add('hidden'); box.innerHTML = '';
          // 分叉结果：把该选项的独立剧情行插入到当前步骤之后（最终仍收敛到同一 endCard）
          const result = opt.result;
          if (result && result.length) {
            const seqSteps = [];
            result.forEach((line, k) => {
              // 结果行同样支持 bg 属性（先切背景再显示该句，与主台词一致）
              if (line.bg) seqSteps.push({ kind: 'bg', bg: line.bg });
              seqSteps.push({ kind: 'line', line: line, voiceId: `ch${this.chapterIndex}_s${this.sceneIndex}_c${oi}_l${k}` });
            });
            this.steps.splice(this.stepIndex + 1, 0, ...seqSteps);
          }
          this.stepIndex++;
          this.nextStep();
        });
        box.appendChild(b);
      });
    },

    showEndCard(text) {
      const ec = $('endCard');
      if (!text) { this.stepIndex++; this.nextStep(); return; }
      if (window.Voice) Voice.stop();
      ec.textContent = text;
      ec.classList.remove('hidden');
      this.currentKind = 'endcard';
    },

    advance() {
      if (this.currentKind === 'choice') return;
      if (this.typing) { this.finishTyping(); return; }
      if (window.Voice) Voice.stop();
      if (this._overlayEl) { this._overlayEl.remove(); this._overlayEl = null; }
      if (this.currentKind === 'endcard') { $('endCard').classList.add('hidden'); }
      this.stepIndex++;
      this.nextStep();
    },

    sceneDone() {
      if (this._sceneAdvancing) return;  // 防止过渡窗口内重复触发（快速点击会跳过场景）
      this._sceneAdvancing = true;
      Audio.stopAmbient();
      if (this._overlayEl) { this._overlayEl.remove(); this._overlayEl = null; }
      if (window.Voice) Voice.stop();
      $('dialogue').classList.add('hidden');
      $('endCard').classList.add('hidden');
      const ch = STORY.chapters[this.chapterIndex];
      if (this.sceneIndex < ch.scenes.length - 1) {
        this.sceneIndex++;
        setTimeout(() => {
          this._sceneAdvancing = false;
          this.runScene(ch.scenes[this.sceneIndex]);
        }, 650);
      } else {
        this._sceneAdvancing = false;
        this.chapterDone();
      }
    },

    chapterDone() {
      const ch = STORY.chapters[this.chapterIndex];
      this.state = 'transition';
      Audio.stopAmbient();
      if (window.Voice) Voice.speak(`ch${this.chapterIndex}_trans`, ch.transition.narration, '');
      const tr = $('transition'); tr.classList.remove('hidden');
      this.typeWriter($('transitionText'), ch.transition.narration, 40, () => {}, false);
      this._pendingProgress = this.chapterIndex + 1;
    },
    advanceTransition() {
      if (this.typing) { this.finishTyping(); return; }
      if (window.Voice) Voice.stop();
      $('transition').classList.add('hidden');
      // 通关进度取最大值：重玩已通关章节时进度只增不减，不会丢解锁状态
      const prev = this.progress;
      this.progress = Math.max(this.progress, this._pendingProgress);
      try { localStorage.setItem(SAVE_KEY, String(this.progress)); } catch (e) {}
      // 仅"第一次"通关最后一章时自动进入终章；之后重玩任意章节都回到 hub（保持全部解锁）
      if (prev < STORY.chapters.length && this.progress >= STORY.chapters.length) this.showFinale();
      else this.showHub();
    },

    /* ---- 终章心形 ---- */
    showFinale() {
      this.state = 'finale';
      clearTimeout(this._finaleTimer);
      Audio.stopAmbient();
      FX && FX.start('finale');
      hideAll(['finale']);
      $('finale').classList.remove('hidden');
      const wrap = $('heartWrap'); wrap.innerHTML = '';
      // 重播时移除旧的心形留白/操作层，避免重复叠加
      const prevHold = $('finale').querySelector('.hold-hands');
      if (prevHold) prevHold.remove();
      const cards = STORY.prologue.cards;
      cards.forEach((c, i) => {
        const ang = (i / cards.length) * Math.PI * 2 - Math.PI / 2;
        const rx = 38, ry = 38;
        const x = 50 + rx * Math.cos(ang);
        const y = 50 + ry * Math.sin(ang);
        const elc = make('div', 'heart-card');
        elc.style.left = `calc(${x}% - 13%)`;
        elc.style.top = `calc(${y}% - 16%)`;
        elc.style.transform = `rotate(${ang}rad)`;
        elc.textContent = c.mystery ? '❤' : c.title;
        wrap.appendChild(elc);
      });
      const hh = make('div', 'hold-hands', holdHandsSVG());
      $('finale').appendChild(hh);
      this.playFinaleText();
    },
    playFinaleText() {
      const f = STORY.finale;
      const ft = $('finaleText');
      const seq = [].concat(f.narration, [''], f.second);
      let i = 0;
      const showNext = () => {
        if (i >= seq.length) { this.showCredits(); return; }
        const text = seq[i];
        ft.innerHTML = text.split('\n').map((s) => `<div>${s}</div>`).join('');
        ft.style.opacity = 0; ft.style.transition = 'opacity 1.2s';
        requestAnimationFrame(() => { ft.style.opacity = 1; });
        // 终章旁白配音
        if (window.Voice && text && text.trim()) {
          const isSecond = i > f.narration.length;
          const idx = isSecond ? i - f.narration.length - 1 : i;
          Voice.speak(isSecond ? `finale2_${idx}` : `finale_${idx}`, text, '');
        }
        i++;
        this._finaleTimer = setTimeout(showNext, 3600);
      };
      $('finale').onclick = () => { clearTimeout(this._finaleTimer); showNext(); };
      showNext();
    },

    showCredits() {
      this.state = 'credits';
      Audio.sfx('heart');
      if (window.Voice) Voice.speak('thanks_0', (STORY.finale.thanks || []).filter((s) => s && s.trim()).join('，'), '');
      hideAll(['credits']);
      $('credits').classList.remove('hidden');
      const ct = $('creditsText');
      ct.innerHTML = STORY.finale.thanks.map((s, i) => `<p style="animation-delay:${i * 0.4}s">${s}</p>`).join('');
      // 原型溯源 · 延伸观看（真实报道的具体出处链接）
      const links = STORY.finale.links || [];
      if (links.length) {
        const lw = make('div', 'credits-links');
        lw.innerHTML = '<div class="credits-links-title">原型溯源 · 延伸观看</div>' +
          links.map((l) => {
            const href = l.url || ('https://www.baidu.com/s?wd=' + encodeURIComponent(l.keyword || l.title));
            return `<div class="credit-link">
              <div class="cl-title">${l.title}</div>
              <div class="cl-src">${l.src || ''}</div>
              <div class="cl-btns">
                <a href="${href}" target="_blank" rel="noopener">查看出处</a>
              </div>
            </div>`;
          }).join('');
        ct.appendChild(lw);
      }
      // 点击进入彩蛋（链接/操作按钮点击不触发；阻止冒泡避免误触 restart）
      $('credits').onclick = (e) => {
        e.stopPropagation();
        if (e.target.closest('a') || e.target.closest('.end-actions')) return;
        this.showEgg();
      };
      this.appendEndActions($('credits'), [
        { text: '重新播放终章', fn: () => this.showFinale() },
        { text: '查看彩蛋', fn: () => this.showEgg() }
      ]);
    },

    /* 终章/片尾/彩蛋的底部操作条（复用 title-btn 样式，点击不触发外层跳转） */
    appendEndActions(host, items) {
      let bar = host.querySelector('.end-actions');
      if (bar) bar.remove();
      bar = make('div', 'end-actions');
      items.forEach((it) => {
        const b = make('button', 'title-btn', it.text);
        b.addEventListener('click', (e) => { e.stopPropagation(); it.fn(); });
        bar.appendChild(b);
      });
      host.appendChild(bar);
    },

    showEgg() {
      this.state = 'egg';
      FX && FX.setTheme('title');
      hideAll(['egg']);
      $('egg').classList.remove('hidden');
      this.typeWriter($('eggText'), STORY.egg, 50, () => {}, true);
      this.appendEndActions($('egg'), [
        { text: '查看原型链接', fn: () => this.showCredits() },
        { text: '重新播放终章', fn: () => this.showFinale() },
        { text: '返回标题', fn: () => this.restart() }
      ]);
    },

    restart() {
      clearTimeout(this.eggTimer); clearTimeout(this._finaleTimer);
      if (window.Voice) Voice.stop();
      hideAll([]);
      this.toTitle();
    },

    toggleMenu(force) {
      const m = $('menu');
      if (force === false) { m.classList.add('hidden'); return; }
      m.classList.toggle('hidden');
    },

    toggleSettings(force) {
      const s = $('settings');
      if (force === true) { s.classList.remove('hidden'); this.syncMenuLabels(); return; }
      if (force === false) { s.classList.add('hidden'); return; }
      s.classList.toggle('hidden');
      if (!s.classList.contains('hidden')) this.syncMenuLabels();
    },

    /* 同步所有音乐/配音/后台音乐开关文案到真实状态 */
    syncMenuLabels() {
      const setText = (id, txt) => { const el = $(id); if (el) el.textContent = txt; };
      const music = Audio.muted ? '关' : '开';
      setText('muteBtn', '音乐：' + music);
      setText('settingsMusicBtn', '音乐：' + music);
      const voice = (window.Voice && Voice.enabled) ? '开' : '关';
      setText('voiceBtn', '配音：' + voice);
      setText('settingsVoiceBtn', '配音：' + voice);
      const bgm = Audio.bgmBackground ? '开' : '关';
      setText('bgmBtn', '后台音乐：' + bgm);
      setText('settingsBgmBtn', '后台音乐：' + bgm);
    },

    /* ---- 打字机 ---- */
    typeWriter(el, text, speed, onDone, keepNewline) {
      if (this.twTimer) clearTimeout(this.twTimer);
      this.typing = true; this.fullText = text; this.activeTextEl = el;
      this.tickCounter = 0;
      el.textContent = '';
      let i = 0;
      const tick = () => {
        if (i <= text.length) {
          el.textContent = text.slice(0, i);
          if (this.typeSfx && i % 3 === 0 && i > 0) Audio.sfx('tick');
          i++;
          this.twTimer = setTimeout(tick, speed);
        } else { this.typing = false; if (onDone) onDone(); }
      };
      tick();
    },
    finishTyping() {
      if (this.twTimer) clearTimeout(this.twTimer);
      if (this.activeTextEl) this.activeTextEl.textContent = this.fullText;
      this.typing = false;
    },

    placeActors(actors) {
      const layer = $('actorLayer'); layer.innerHTML = '';
      this.actorEls = [];
      const sideOrder = { left: 0, right: 0, center: 0 };
      const leftOffsets = [3, 20, 36];
      const rightOffsets = [3, 18, 32];
      actors.forEach((a, i) => {
        const cfg = Object.assign({}, CHARACTERS[a.char] || {}, a);
        const side = a.side || 'center';
        const idx = sideOrder[side]++;
        const div = make('div', 'actor ' + side + (a.far ? ' far' : '') + ' actor-enter');
        div.style.transitionDelay = (i * 0.12) + 's';
        // 同侧多角色错位，避免重叠
        if (side === 'left') div.style.left = (leftOffsets[idx] || 3) + '%';
        else if (side === 'right') div.style.right = (rightOffsets[idx] || 3) + '%';
        div.style.zIndex = a.far ? 2 : (side === 'center' ? 30 : 20);
        const body = make('div', 'actor-body');
        // 表情变体优先：<char>_<expr>（单文件形态在 CHAR_IMAGES 内，folder 形态在 CHAR_EXPR_IMAGES）
        let img = (typeof CHAR_IMAGES !== 'undefined' && CHAR_IMAGES[a.char]) || null;
        const expr = normExpr(a.expr);
        const exprKey = a.char + '_' + expr;
        if (img) {
          if (typeof CHAR_IMAGES !== 'undefined' && CHAR_IMAGES[exprKey]) img = CHAR_IMAGES[exprKey];
          else if (typeof CHAR_EXPR_IMAGES !== 'undefined' && CHAR_EXPR_IMAGES[exprKey]) img = CHAR_EXPR_IMAGES[exprKey];
        }
        if (img && !cfg.silhouette) {
          body.innerHTML = `<img class="char-img" src="${img}" alt="${cfg.name}" draggable="false"/>`;
        } else {
          body.innerHTML = charSVG(cfg);
        }
        div.appendChild(body);
        layer.appendChild(div);
        this.actorEls.push({ name: cfg.name, el: div });
      });
    }
  };

  window.Game = Game;
  window.AudioCtl = Audio;
  window.charSVG = charSVG;

  /* PWA（可安装 Web App）：仅文件夹形态注册，单文件形态跳过 */
  function setupPWA() {
    if (window.SINGLE_FILE) return;
    if (!('serviceWorker' in navigator)) return;
    if (!document.querySelector('link[rel="manifest"]')) {
      const m = document.createElement('link');
      m.rel = 'manifest';
      m.href = 'manifest.webmanifest';
      document.head.appendChild(m);
    }
    try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) {}
  }
  if (!window.NO_AUTOSTART) window.addEventListener('DOMContentLoaded', () => { Game.init(); setupPWA(); });
})();
