/* ===== intro.js 国共对峙开场彩蛋 =====
 * 触发条件（game.js 构造时判定）：一方戴国军头盔/军帽（M35、M1、布罗迪、阿德里安、国军军便帽），
 *   另一方戴共产党军帽（抗联狗皮帽、八路军军帽、红军八角帽）。两边缺一不可；同阵营或带普通头盔都不触发。
 * 阵营对应：共产党一方 → 毛泽东（assets/img/fig_ccp.png）；国民党一方 → 蒋介石（assets/img/fig_kmt.png）。
 * 流程：暗场 + 电影黑边 → 两人各从己方一侧扑入画面、隔着中线对峙 → 气势相撞（枪声 / 闪白 / 冲击波 / 毛笔大字「殊途同归」）
 *       → 人物下方写出名言并署名 → 两人（连同身后的党徽）退回各自一侧，降低不透明度，之后整场战斗都作为淡淡的背景立在各自一方。
 * 党徽：共产党=镰刀锤头，国民党=青天白日（用户提供的图片），画在人物身后，与人物同步移动/缩放/同一不透明度。
 * 所有音效（枪声）在 audio.js 合成；毛笔字优先使用网络毛笔字体（Ma Shan Zheng），离线时退回系统行楷/楷体，并叠加"飞白/墨晕"效果。
 * 跳过：按 P / Esc，或点击屏幕（开场 0.8 秒后生效）。
 */
window.SD = window.SD || {};

/* ---------- 数据 ---------- */
SD.Intro = class {
  constructor(game, redSide) {
    this.game = game;
    this.redSide = redSide;             // 戴共产党军帽的玩家所在一侧：1=左 2=右
    this.t = 0; this.waitT = 0;
    this.done = false;
    this.cue = {};
    this.parts = [];
    this.skipLock = 0.8;
    const L = SD.Intro.layout(redSide);
    this.L = L;
    SD.Intro.load(); if (SD.IntroSfx) SD.IntroSfx.load();
    this._onPtr = () => { if (this.t > this.skipLock) this.skip(); };
    const tu = document.getElementById('touchUI'); if (tu) tu.classList.add('intro-hide');   // 开场期间隐藏触屏按键
    window.addEventListener('pointerdown', this._onPtr);
  }

  get ready() { const F = SD.Intro.FIG, E = SD.Intro.EMBLEM; return F.ccp.img.complete && F.kmt.img.complete && E.ccp.img.complete && E.kmt.img.complete; }
  skip() { if (!this.done) this.end(); }
  end() {
    this.done = true;
    window.removeEventListener('pointerdown', this._onPtr);
    const tu = document.getElementById('touchUI'); if (tu) tu.classList.remove('intro-hide');
  }

  /* 当前整体进度（秒）里的各个时间点 */
  static get T() { return { fade: 0.5, in0: 0.55, in1: 1.55, clash: 2.55, name: 3.45, out0: 5.7, end: 7.0 }; }

  update(dt) {
    if (this.done) return;
    const T = SD.Intro.T;
    // 图片没加载完先等（最多 4 秒），避免出现空白对峙
    if (!this.ready && this.waitT < 4) { this.waitT += dt; return; }
    this.t += dt;
    const t = this.t, A = SD.AudioMan;
    const once = (key, at, fn) => { if (!this.cue[key] && t >= at) { this.cue[key] = 1; fn(); } };

    // 音效只有三声（真实感合成的单发步枪声 → 拉栓 → 弹壳落地），见 introsfx.js：
    //   相撞瞬间一声枪响；随后一声拉栓；再一声弹壳掉在地上
    once('clash', T.clash, () => {
      this.shake(16); this.flash = 1; this.ring = 0;
      for (let i = 0; i < 70; i++) this.spark(640, 120 + Math.random() * 480, 1);
      SD.IntroSfx.play('shot', 1);
    });
    once('land', T.in1, () => { this.shake(7); this.dust(); });
    once('bolt', T.clash + 1.0, () => SD.IntroSfx.play('bolt', 0.9));
    once('casing', T.clash + 1.55, () => SD.IntroSfx.play('casing', 0.8));
    once('nameL', T.name, () => this.shake(5));
    once('nameR', T.name + 0.4, () => this.shake(5));

    // 余震 / 闪白 / 冲击波
    this.shakeV = Math.max(0, (this.shakeV || 0) - dt * 22);
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 2.2);
    if (this.ring != null) this.ring += dt;

    // 氛围粒子：共产党一侧升起红色火星，国民党一侧飘落冷色尘雪；对峙中线不断迸出火花
    if (t > 0.3) {
      const f = this.frame = (this.frame || 0) + 1;
      if (f % 2 === 0) this.ember(this.L.redX);
      if (f % 3 === 0) this.snow(this.L.kmtX);
      if (t > T.clash && t < T.out0 && f % 3 === 0) this.spark(640 + (Math.random() - 0.5) * 8, 100 + Math.random() * 520, 0);
    }
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.t += dt; p.x += p.vx * dt * 60; p.y += p.vy * dt * 60; p.vy += (p.g || 0) * dt * 60; p.vx *= p.drag || 1;
      if (p.t >= p.life) this.parts.splice(i, 1);
    }
    if (this.parts.length > 420) this.parts.splice(0, this.parts.length - 420);

    if (t >= T.end) this.end();
  }

  shake(m) { this.shakeV = Math.max(this.shakeV || 0, m); }
  dust() {
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1;
      this.parts.push({ kind: 'dust', x: 640 + side * (130 + Math.random() * 380), y: 660 + Math.random() * 20, vx: side * Math.random() * 2.2, vy: -Math.random() * 2.2, g: 0.02, drag: 0.97,
        life: 1.1 + Math.random() * 0.6, t: 0, r: 8 + Math.random() * 16, col: 'rgba(210,200,185,' });
    }
  }
  ember(x0) {
    this.parts.push({ kind: 'dot', x: x0 + (Math.random() - 0.5) * 360, y: 640 + Math.random() * 40, vx: (Math.random() - 0.5) * 0.6, vy: -1 - Math.random() * 2.2, g: -0.005,
      life: 2 + Math.random() * 1.5, t: 0, r: 1.5 + Math.random() * 2.5, col: Math.random() < 0.5 ? '255,120,50' : '255,200,90' });
  }
  snow(x0) {
    this.parts.push({ kind: 'dot', x: x0 + (Math.random() - 0.5) * 420, y: 60 + Math.random() * 40, vx: -0.4 + Math.random() * 0.8, vy: 0.5 + Math.random() * 1.2, g: 0,
      life: 3 + Math.random() * 1.5, t: 0, r: 1.5 + Math.random() * 2.2, col: '200,225,255' });
  }
  spark(x, y, burst) {
    const a = Math.random() * 6.283, sp = burst ? 3 + Math.random() * 11 : 1 + Math.random() * 3.5;
    this.parts.push({ kind: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (burst ? 1 : 0), g: 0.12, drag: 0.985,
      life: 0.5 + Math.random() * 0.7, t: 0, r: 1.4 + Math.random() * 2, col: Math.random() < 0.5 ? '255,236,170' : '255,255,255' });
  }

  /* ---------- 每个人物当前的画面参数 ---------- */
  figState(which) {
    const T = SD.Intro.T, t = this.t, L = this.L, F = SD.Intro.FIG[which];
    const isRed = which === 'ccp';
    const cx0 = isRed ? L.redX : L.kmtX;                 // 对峙时的中心 x
    const dir = cx0 < 640 ? -1 : 1;                       // 在中线哪一侧（-1 左 / +1 右）
    const toward = -dir;                                  // 朝中线的方向
    const ease = SD.Intro.ease;
    // 入场：从屏幕外滑入并略微倾斜回正
    const pin = Math.min(1, Math.max(0, (t - T.in0) / (T.in1 - T.in0)));
    let x = cx0 + dir * (1 - ease.outCubic(pin)) * 760;
    let rot = dir * (1 - ease.outCubic(pin)) * 0.05;
    let h = F.h, alpha = Math.min(1, pin * 2.2);
    // 对峙：缓缓逼近（放大） + 呼吸
    const push = ease.smooth((t - T.in1) / (T.clash - T.in1));
    let zoom = 1 + 0.05 * push + 0.006 * Math.sin(t * 2.2 + (isRed ? 0 : 1.5));
    // 相撞：先向后蓄势，再猛然前冲，随后回弹
    if (t > T.clash - 0.28 && t < T.clash) x += dir * 16 * ease.smooth((t - (T.clash - 0.28)) / 0.28);
    if (t >= T.clash) { const d = t - T.clash; x += toward * 44 * Math.exp(-d * 5.5); }
    // 退场：回到各自一侧、缩小、降低不透明度
    const pout = ease.inOut(Math.min(1, Math.max(0, (t - T.out0) / (T.end - T.out0))));
    const dec = SD.Intro.decorParams(which, this.redSide);
    const fx = x + (dec.x - x) * pout, fh = h * zoom + (dec.h - h * zoom) * pout;
    const by = L.bottom + (dec.bottom - L.bottom) * pout;
    alpha = alpha + (SD.Intro.DECOR_ALPHA - alpha) * pout;
    const gl = (14 + 26 * (t >= T.clash && t < T.out0 ? Math.exp(-(t - T.clash) * 1.2) + 0.25 : 0.2)) * (1 - pout);
    return { x: fx, h: fh, bottom: by, rot: rot * (1 - pout), alpha, flip: SD.Intro.flipFor(which, this.redSide), glow: gl, glowColor: SD.Intro.rgba(F.color, 0.85) };
  }

  /* ---------- 绘制（叠在地图背景之上）---------- */
  draw(ctx) {
    const T = SD.Intro.T, t = this.t, W = SD.W, H = SD.H, ease = SD.Intro.ease;
    const red = '#e8392e', blue = '#5f9bff';
    const redLeft = this.redSide === 1;
    const lc = redLeft ? red : blue, rc = redLeft ? blue : red;       // 左右两侧的阵营色

    if (!this.ready && this.waitT < 4) {      // 等图片
      ctx.fillStyle = '#05040a'; ctx.fillRect(0, 0, W, H); return;
    }

    ctx.save();
    // 整体震动
    const sv = this.shakeV || 0;
    if (sv > 0.2) ctx.translate((Math.random() - 0.5) * sv, (Math.random() - 0.5) * sv);

    // ① 暗场：把地图压暗；开场从全黑淡入，退场时淡出露出战场
    const pout = ease.inOut(Math.min(1, Math.max(0, (t - T.out0) / (T.end - T.out0))));
    const dark = (t < T.fade ? 1 - 0.16 * (t / T.fade) : 0.84) * (1 - pout);
    ctx.fillStyle = 'rgba(5,3,9,' + dark.toFixed(3) + ')';
    ctx.fillRect(-30, -30, W + 60, H + 60);

    // ② 两侧阵营光晕（红 / 蓝）+ 暗角
    const pulse = 0.85 + 0.15 * Math.sin(t * 3);
    const glowA = Math.min(1, t / 1.2) * (1 - pout) * pulse;
    const gl = ctx.createRadialGradient(this.L.leftX, 420, 20, this.L.leftX, 420, 520);
    gl.addColorStop(0, SD.Intro.rgba(lc, 0.42 * glowA)); gl.addColorStop(1, SD.Intro.rgba(lc, 0));
    ctx.fillStyle = gl; ctx.fillRect(0, 0, W, H);
    const gr = ctx.createRadialGradient(this.L.rightX, 420, 20, this.L.rightX, 420, 520);
    gr.addColorStop(0, SD.Intro.rgba(rc, 0.42 * glowA)); gr.addColorStop(1, SD.Intro.rgba(rc, 0));
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    const vg = ctx.createRadialGradient(W / 2, H / 2, 260, W / 2, H / 2, 780);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,' + (0.7 * (1 - pout)).toFixed(3) + ')');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);

    // ③ 氛围粒子（火星 / 冷尘）
    this.drawParts(ctx, 'dot');

    // ④ 中线：气势相撞的裂痕 + 两侧能量
    if (t >= T.clash - 0.05 && t < T.out0 + 0.4) this.drawClash(ctx, lc, rc, pout);

    // ⑤ 人物（先画远的，再画近的；相撞时两人重叠在中线附近）
    for (const which of ['ccp', 'kmt']) this.drawFig(ctx, which);

    // ⑥ 地面雾气
    const fog = ctx.createLinearGradient(0, H - 260, 0, H);
    fog.addColorStop(0, 'rgba(10,8,16,0)'); fog.addColorStop(1, 'rgba(10,8,16,' + (0.55 * (1 - pout)).toFixed(3) + ')');
    ctx.fillStyle = fog; ctx.fillRect(0, H - 260, W, 260);
    this.drawParts(ctx, 'dust');
    this.drawParts(ctx, 'spark');

    // ⑦ 冲击波与闪白
    if (this.ring != null && this.ring < 0.8) {
      const k = this.ring / 0.8, r = 40 + 760 * ease.outCubic(k);
      ctx.save(); ctx.translate(640, 360); ctx.scale(1, 0.62);
      ctx.strokeStyle = 'rgba(255,245,210,' + (0.9 * (1 - k)).toFixed(3) + ')'; ctx.lineWidth = 16 * (1 - k) + 2;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.283); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,120,80,' + (0.4 * (1 - k)).toFixed(3) + ')'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.82, 0, 6.283); ctx.stroke();
      ctx.restore();
    }

    // ⑧ 毛笔字
    this.drawTexts(ctx, lc, rc, pout);

    // ⑨ 闪白
    if (this.flash > 0) { ctx.fillStyle = 'rgba(255,250,235,' + (this.flash * 0.85).toFixed(3) + ')'; ctx.fillRect(-30, -30, W + 60, H + 60); }

    ctx.restore();

    // ⑩ 电影黑边 + 跳过提示（不随震动）
    this.drawBars(ctx, pout);
  }

  drawParts(ctx, kind) {
    for (const p of this.parts) {
      if (p.kind !== kind) continue;
      const k = p.t / p.life, a = Math.max(0, 1 - k);
      if (kind === 'dust') {
        ctx.fillStyle = p.col + (0.22 * a).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 + k * 1.6), 0, 6.283); ctx.fill();
      } else if (kind === 'spark') {
        ctx.strokeStyle = 'rgba(' + p.col + ',' + a.toFixed(3) + ')'; ctx.lineWidth = p.r; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 1.6, p.y - p.vy * 1.6); ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(' + p.col + ',' + (0.8 * a * Math.min(1, p.t * 3)).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
      }
    }
  }

  /* 中线裂痕：一条锯齿状的白热闪电，从上贯穿到下，两侧各带本阵营颜色的光 */
  drawClash(ctx, lc, rc, pout) {
    const T = SD.Intro.T, t = this.t, H = SD.H;
    const grow = Math.min(1, (t - (T.clash - 0.05)) / 0.18), a = (1 - pout) * Math.min(1, (T.out0 + 0.4 - t) / 0.4);
    const seed = Math.floor(t * 24);
    const pts = []; let x = 640;
    for (let y = -10; y <= H + 10; y += 26) {
      const r = SD.Intro.rnd(seed * 131 + y);
      x = 640 + (r - 0.5) * 36 * (0.4 + 0.6 * Math.sin(y * 0.02 + t * 3) ** 2 + 0.3);
      pts.push([x, y]);
    }
    const draw = (col, w, blur) => {
      ctx.save(); ctx.globalAlpha = Math.max(0, a); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.shadowColor = col; ctx.shadowBlur = blur;
      ctx.beginPath();
      const n = Math.max(2, Math.floor(pts.length * grow));
      for (let i = 0; i < n; i++) i ? ctx.lineTo(pts[i][0], pts[i][1]) : ctx.moveTo(pts[i][0], pts[i][1]);
      ctx.stroke(); ctx.restore();
    };
    // 左右各一条错开的彩色电弧（左侧用左边阵营色，右侧用右边阵营色），中间一条白芯
    ctx.save(); ctx.translate(-9, 0); draw(lc, 6, 22); ctx.restore();
    ctx.save(); ctx.translate(9, 0); draw(rc, 6, 22); ctx.restore();
    draw('#ffffff', 3.2, 14);
  }

  drawFig(ctx, which) {
    const F = SD.Intro.FIG[which], img = F.img;
    if (!img.complete || !img.naturalWidth) return;
    const s = this.figState(which);
    if (s.alpha <= 0.002) return;
    SD.Intro.drawEmblem(ctx, which, s);       // 党徽先画（在人物身后），位置/缩放/透明度与人物同步
    SD.Intro.drawFigure(ctx, img, s);
  }

  drawTexts(ctx, lc, rc, pout) {
    const T = SD.Intro.T, t = this.t, ease = SD.Intro.ease, S = SD.Intro.sprite;
    // 「殊途同归」——相撞瞬间砸出，墨色爆开（立场不同，却是同一个国家的人）
    if (t >= T.clash && t < T.out0 + 0.5) {
      const d = t - T.clash;
      const pop = d < 0.3 ? ease.outCubic(d / 0.3) : 1;
      const sc = 2.5 - 1.5 * pop + (d > 0.3 ? 0.012 * Math.sin(d * 3) : 0);
      const fade = t > T.out0 ? Math.max(0, 1 - (t - T.out0) / 0.5) : 1;
      const spr = S(SD.Intro.TITLE, 150, [lc === '#e8392e' ? '#ff5a46' : '#79adff', '#fbf3df', lc === '#e8392e' ? '#6aa2ff' : '#ff5a46'], { spacing: 0.12, glow: 'rgba(255,255,255,0.35)' });
      // 墨团
      const ink = SD.Intro.inkBlot();
      ctx.save(); ctx.translate(640, 372);
      ctx.globalAlpha = Math.min(1, d * 6) * 0.82 * fade;
      const ik = (0.7 + 0.5 * pop) * (sc > 1 ? 1 + (sc - 1) * 0.3 : 1);
      ctx.drawImage(ink, -ink.width * ik / 2, -ink.height * ik / 2, ink.width * ik, ink.height * ik);
      ctx.restore();
      ctx.save(); ctx.translate(640, 372); ctx.scale(sc, sc);
      ctx.globalAlpha = Math.min(1, d * 12) * fade;
      if (d < 0.6) ctx.translate((Math.random() - 0.5) * 6 * (1 - d / 0.6), (Math.random() - 0.5) * 6 * (1 - d / 0.6));
      ctx.drawImage(spr, -spr.width / 2, -spr.height / 2);
      ctx.restore();
    }
    // 名言：人物下方先"写"出名言，名言下面再署名（毛泽东 ↔ 共产党一侧，蒋介石 ↔ 国民党一侧，按人物自带的 quote / name 字段取，不会串）
    if (t > T.name - 0.02 && t < T.out0 + 0.4) {
      const fade = t > T.out0 ? Math.max(0, 1 - (t - T.out0) / 0.4) : 1;
      const items = [
        { which: 'ccp', delay: this.redSide === 1 ? 0 : 0.4 },
        { which: 'kmt', delay: this.redSide === 1 ? 0.4 : 0 },
      ];
      for (const it of items) {
        const F = SD.Intro.FIG[it.which], x = it.which === 'ccp' ? this.L.redX : this.L.kmtX;
        const p = Math.min(1, Math.max(0, (t - T.name - it.delay) / 0.7));
        if (p <= 0) continue;
        const q = S(F.quote, 44, ['#fff4dc', '#ffffff', '#ffe6bd'], { spacing: 0.1, glow: F.glowSoft });
        const nm = S('——' + F.name, 32, [F.color, '#ffffff', F.color], { spacing: 0.25 });
        ctx.save(); ctx.globalAlpha = fade;
        // 压一条渐暗的色带，保证文字在人物衣服上也读得清
        const bandA = 0.6 * Math.min(1, p * 2) * fade, hw = Math.max(q.width / 2 + 40, 300);
        const bg = ctx.createLinearGradient(x - hw, 0, x + hw, 0);
        bg.addColorStop(0, SD.Intro.rgba(F.color, 0)); bg.addColorStop(0.5, SD.Intro.rgba('#000000', bandA)); bg.addColorStop(1, SD.Intro.rgba(F.color, 0));
        ctx.fillStyle = bg; ctx.fillRect(x - hw, 522, hw * 2, 118);
        // 名言由左向右写出
        ctx.save();
        ctx.beginPath(); ctx.rect(x - q.width / 2 - 4, 500, (q.width + 8) * ease.outCubic(Math.min(1, p / 0.75)), 160); ctx.clip();
        ctx.drawImage(q, x - q.width / 2, 566 - q.height / 2);
        ctx.restore();
        // 署名稍后淡入
        ctx.globalAlpha = fade * ease.smooth((p - 0.6) / 0.4);
        ctx.drawImage(nm, x - nm.width / 2, 614 - nm.height / 2);
        ctx.restore();
      }
    }
  }

  drawBars(ctx, pout) {
    const T = SD.Intro.T, t = this.t, W = SD.W, H = SD.H, ease = SD.Intro.ease;
    const bar = 76 * ease.outCubic(Math.min(1, t / 0.6)) * (1 - pout);
    ctx.fillStyle = '#000';
    ctx.fillRect(-30, -30, W + 60, bar + 30); ctx.fillRect(-30, H - bar, W + 60, bar + 30);
    if (bar > 20) {
      ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(0, bar, W, 1); ctx.fillRect(0, H - bar - 1, W, 1);
      if (t > 0.8 && t < T.out0) {
        ctx.font = '600 15px "Microsoft YaHei",sans-serif'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(255,255,255,' + (0.28 + 0.12 * Math.sin(t * 3)).toFixed(3) + ')';
        ctx.fillText('按 P / Esc 或点击屏幕跳过 ▶', W - 28, H - bar / 2);
      }
    }
  }

  /* 本帧是否应该把战场（角色/HUD）画出来：开场的大部分时间只显示地图背景，退场时才露出战场 */
  get revealScene() { return this.t >= SD.Intro.T.out0 - 0.15; }
};

/* ---------- 静态工具 ---------- */
SD.Intro.TITLE = '殊途同归';     // 开场中央的四字成语：想换别的成语，改这一行即可
SD.Intro.DECOR_ALPHA = 0.3;      // 开场结束后，人物留在各自一侧的不透明度

SD.Intro.FIG = {
  ccp: { src: 'assets/img/fig_ccp.png', h: 560, name: '毛泽东', camp: '中国共产党', quote: '打过长江去，解放全中国！', color: '#ff4a3c', glowSoft: 'rgba(255,70,50,0.5)', decorH: 300, img: new Image(), started: false },
  kmt: { src: 'assets/img/fig_kmt.png', h: 480, name: '蒋介石', camp: '中国国民党', quote: '80万对60万，优势在我！', color: '#6fa8ff', glowSoft: 'rgba(80,140,255,0.5)', decorH: 250, img: new Image(), started: false },
};
SD.Intro.load = function () {
  const F = SD.Intro.FIG;
  SD.Intro.preloadEmblems();
  ['ccp', 'kmt'].forEach(k => { if (!F[k].started) { F[k].started = true; F[k].img.src = F[k].src + '?v=20261219intro'; } });
};

SD.Intro.preloadEmblems = function () {
  const E = SD.Intro.EMBLEM; for (const k in E) if (!E[k].started) { E[k].started = true; E[k].img.src = E[k].src + '?v=20261219emb'; }
};

/* 判定彩蛋：返回共产党一方的玩家号（1/2），不满足条件返回 0 */
SD.Intro.detect = function (cfg) {
  const a = SD.campOfHelmet(cfg.p1 && cfg.p1.helmet), b = SD.campOfHelmet(cfg.p2 && cfg.p2.helmet);
  if (a === 'ccp' && b === 'kmt') return 1;
  if (a === 'kmt' && b === 'ccp') return 2;
  return 0;
};

/* 对峙布局：共产党一方的人物在其玩家所在一侧 */
SD.Intro.layout = function (redSide) {
  const lx = 330, rx = 950;
  return { leftX: lx, rightX: rx, redX: redSide === 1 ? lx : rx, kmtX: redSide === 1 ? rx : lx, bottom: 690 };
};
/* 原图中两人都朝画面左侧：位于左边的人物需镜像，才会面向对手 */
SD.Intro.flipFor = function (which, redSide) {
  const onLeft = (which === 'ccp') === (redSide === 1);
  return onLeft;
};
/* 开场结束后（以及整场战斗中）留在各自一侧的位置 */
SD.Intro.decorParams = function (which, redSide) {
  const left = (which === 'ccp') === (redSide === 1);
  return { x: left ? 168 : SD.W - 168, h: SD.Intro.FIG[which].decorH, bottom: 468 };
};

SD.Intro.drawFigure = function (ctx, img, s) {
  const w = s.h * img.naturalWidth / img.naturalHeight;
  ctx.save();
  ctx.globalAlpha = s.alpha;
  ctx.translate(s.x, s.bottom);
  if (s.rot) ctx.rotate(s.rot);
  if (s.flip) ctx.scale(-1, 1);
  if (s.glow > 0 && s.glowColor) { ctx.shadowColor = s.glowColor; ctx.shadowBlur = s.glow; }
  ctx.drawImage(img, -w / 2, -s.h, w, s.h);
  ctx.restore();
};

/* ---------- 党徽（用户提供的图片：assets/img/emblem_ccp.png 共产党 / emblem_kmt.png 国民党）----------
 * 画在人物身后，中心落在躯干，位置、缩放、透明度全部取自人物当前状态 s（不随人物镜像）。 */
SD.Intro.EMBLEM = {
  ccp: { src: 'assets/img/emblem_ccp.png', k: 0.50, img: new Image(), started: false },
  kmt: { src: 'assets/img/emblem_kmt.png', k: 0.44, img: new Image(), started: false },
};
SD.Intro.drawEmblem = function (ctx, which, s) {
  const E = SD.Intro.EMBLEM[which], img = E.img;
  if (!E.started) { E.started = true; img.src = E.src + '?v=20261219emb'; }
  if (!img.complete || !img.naturalWidth) return;
  const d = s.h * E.k;                              // 比上一版缩小
  ctx.save();
  ctx.globalAlpha = s.alpha;
  // 落在人物身后偏上、偏外侧一点（外侧 = 远离中线的一边），这样既在背后又不会被人物完全挡住
  ctx.translate(s.x + (s.x < SD.W / 2 ? -1 : 1) * s.h * 0.22, s.bottom - s.h * 0.76);
  if (s.rot) ctx.rotate(s.rot);
  ctx.drawImage(img, -d / 2, -d / 2, d, d * img.naturalHeight / img.naturalWidth);
  ctx.restore();
};

/* 战斗中的背景人物（game.js 在平台之后、角色之前调用） */
SD.Intro.drawDecor = function (ctx, game) {
  const fo = game.faceoff;
  if (!fo) return;
  const t = game.t;
  for (const which of ['ccp', 'kmt']) {
    const F = SD.Intro.FIG[which];
    if (!F.img.complete || !F.img.naturalWidth) continue;
    const d = SD.Intro.decorParams(which, fo.redSide);
    const st = {
      x: d.x, h: d.h * (1 + 0.006 * Math.sin(t * 1.6 + (which === 'ccp' ? 0 : 2))), bottom: d.bottom + 3 * Math.sin(t * 1.3 + (which === 'ccp' ? 0 : 1.7)),
      rot: 0, alpha: SD.Intro.DECOR_ALPHA, flip: SD.Intro.flipFor(which, fo.redSide), glow: 0,
    };
    SD.Intro.drawEmblem(ctx, which, st);      // 党徽在人物身后，不透明度与人物一致（DECOR_ALPHA）
    SD.Intro.drawFigure(ctx, F.img, st);
  }
};

/* ---------- 数学 / 小工具 ---------- */
SD.Intro.ease = {
  outCubic: x => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3),
  inOut: x => { x = Math.min(1, Math.max(0, x)); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; },
  smooth: x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); },
};
SD.Intro.rnd = function (n) { const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };
SD.Intro.rgba = function (hex, a) {
  let h = hex.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h, 16);
  return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a.toFixed(3) + ')';
};

/* ---------- 毛笔字 ----------
 * 字体：先用网络毛笔字体 Ma Shan Zheng（index.html 里引入），没有网络就依次退到 华文行楷 / 楷体 等系统字体。
 * 不论用哪种字体，都做同样的"毛笔化"处理：描边加粗（笔画更厚重）+ 墨晕（深色柔边）+ 飞白（干笔划痕）+ 飞溅的墨点。 */
SD.Intro.FONT = '"Ma Shan Zheng","Zhi Mang Xing","STXingkai","华文行楷","Xingkai SC","Kaiti SC","STKaiti","KaiTi","楷体","DFKai-SB","Noto Serif CJK SC","Songti SC",serif';
SD.Intro.fontVer = 0;
SD.Intro._sp = {};
SD.Intro.preloadFont = function () {
  try {
    if (document.fonts && document.fonts.load) {
      const txt = '殊途同归打过长江去解放全中国80万对60万优势在我毛泽东蒋介石';
      Promise.race([document.fonts.load('100px "Ma Shan Zheng"', txt), new Promise(r => setTimeout(r, 8000))])
        .then(() => { SD.Intro.fontVer++; SD.Intro._sp = {}; }).catch(() => {});
    }
  } catch (e) {}
};
SD.Intro.sprite = function (str, size, stops, o) {
  o = o || {};
  const key = str + '|' + size + '|' + stops.join(',') + '|' + (o.spacing || 0) + '|' + (o.glow || '') + '|' + SD.Intro.fontVer;
  const hit = SD.Intro._sp[key];
  if (hit) return hit;
  const font = '900 ' + size + 'px ' + SD.Intro.FONT;
  const m = document.createElement('canvas').getContext('2d'); m.font = font;
  const chars = Array.from(str), gap = size * (o.spacing || 0.1);
  const ws = chars.map(c => m.measureText(c).width);
  const tw = ws.reduce((a, b) => a + b, 0) + gap * (chars.length - 1);
  const pad = Math.ceil(size * 0.45);
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(tw + pad * 2); cv.height = Math.ceil(size * 1.45 + pad * 2);
  const c = cv.getContext('2d');
  c.font = font; c.textBaseline = 'middle'; c.textAlign = 'left'; c.lineJoin = 'round'; c.lineCap = 'round';
  const midY = cv.height / 2, x0 = pad;
  const grad = c.createLinearGradient(x0, 0, x0 + tw, 0);
  stops.forEach((col, i) => grad.addColorStop(stops.length === 1 ? 0 : i / (stops.length - 1), col));
  const drawChars = fn => { let x = x0; chars.forEach((ch, i) => { fn(ch, x); x += ws[i] + gap; }); };
  // 1) 墨晕：深色柔边 + 可选发光
  c.save(); c.shadowColor = 'rgba(0,0,0,0.9)'; c.shadowBlur = size * 0.16; c.fillStyle = '#000';
  c.strokeStyle = '#000'; c.lineWidth = size * 0.09;
  drawChars((ch, x) => { c.strokeText(ch, x, midY); c.fillText(ch, x, midY); });
  c.restore();
  if (o.glow) { c.save(); c.shadowColor = o.glow; c.shadowBlur = size * 0.25; c.fillStyle = 'rgba(0,0,0,0.01)'; drawChars((ch, x) => c.fillText(ch, x, midY)); c.restore(); }
  // 2) 笔画加粗 + 填色
  c.strokeStyle = grad; c.lineWidth = size * 0.035;
  drawChars((ch, x) => c.strokeText(ch, x, midY));
  c.fillStyle = grad;
  drawChars((ch, x) => c.fillText(ch, x, midY));
  // 3) 飞白：干笔划痕（擦掉细长的横向条纹）
  let seed = 0; for (let i = 0; i < key.length; i++) seed = (seed * 31 + key.charCodeAt(i)) % 100003;
  const R = () => { seed = (seed * 16807 + 12345) % 2147483647; return seed / 2147483647; };
  c.globalCompositeOperation = 'destination-out';
  const nStreak = Math.round(tw / size * 9);
  for (let i = 0; i < nStreak; i++) {
    const y = midY - size * 0.5 + R() * size, xs = x0 + R() * tw, len = size * (0.15 + R() * 0.7);
    c.strokeStyle = 'rgba(0,0,0,' + (0.35 + R() * 0.55).toFixed(2) + ')'; c.lineWidth = 0.7 + R() * size * 0.012;
    c.beginPath(); c.moveTo(xs, y); c.lineTo(xs + len, y + (R() - 0.5) * size * 0.03); c.stroke();
  }
  c.globalCompositeOperation = 'source-over';
  // 4) 飞溅墨点
  for (let i = 0; i < Math.round(tw / size * 3); i++) {
    const ang = R() * 6.283, rr = size * (0.55 + R() * 0.4), r = size * (0.012 + R() * 0.03);
    c.fillStyle = 'rgba(' + (stops[0].indexOf('#') === 0 ? '30,20,20' : '30,20,20') + ',0.85)';
    c.beginPath(); c.arc(cv.width / 2 + Math.cos(ang) * tw * 0.5 * (0.7 + R() * 0.4), midY + Math.sin(ang) * rr, r, 0, 6.283); c.fill();
  }
  SD.Intro._sp[key] = cv;
  return cv;
};
/* 标题后面的大墨团（只画一次） */
SD.Intro.inkBlot = function () {
  if (SD.Intro._ink) return SD.Intro._ink;
  const cv = document.createElement('canvas'); cv.width = 920; cv.height = 340;
  const c = cv.getContext('2d');
  let seed = 7; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 46; i++) {
    const x = 460 + (R() - 0.5) * 700 * (0.4 + R() * 0.6), y = 170 + (R() - 0.5) * 190, r = 30 + R() * 90;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(8,4,6,0.78)'); g.addColorStop(0.65, 'rgba(8,4,6,0.45)'); g.addColorStop(1, 'rgba(8,4,6,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fill();
  }
  for (let i = 0; i < 40; i++) {   // 飞溅的小墨点
    const a = R() * 6.283, d = 280 + R() * 190, x = 460 + Math.cos(a) * d * 1.25, y = 170 + Math.sin(a) * d * 0.42, r = 2 + R() * 7;
    c.fillStyle = 'rgba(8,4,6,0.7)'; c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fill();
  }
  SD.Intro._ink = cv;
  return cv;
};
