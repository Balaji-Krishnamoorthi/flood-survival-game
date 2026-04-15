let lastDiff = 'normal';

// Responsive canvas sizing
const container = document.getElementById('gameContainer');
const canvas = document.getElementById('gameCanvas');

function resizeCanvas() {
  const mw = Math.min(window.innerWidth, 900);
  const mh = Math.min(window.innerHeight, window.innerWidth < 600 ? window.innerHeight : 580);
  const aspect = 900 / 580;
  let cw = mw, ch = mw / aspect;
  if (ch > mh) { ch = mh; cw = ch * aspect; }
  canvas.width = 900; canvas.height = 580;
  canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px';
  container.style.width = cw + 'px'; container.style.height = ch + 'px';
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

const W = 900, H = 580;

const DIFF = {
  easy: { water: 0.03, damage: 0.12, time: 120, health: 250, wInc: 0.015, label: 'Easy' },
  normal: { water: 0.06, damage: 0.2, time: 90, health: 200, wInc: 0.022, label: 'Normal' },
  hard: { water: 0.12, damage: 0.35, time: 75, health: 150, wInc: 0.035, label: 'Hard' }
};

// ─── Audio ──────────────────────────────────────────────────────────────────
class AudioSystem {
  constructor() { this.enabled = true; this.ctx = null; this.init = false; }
  start() {
    if (this.init) return;
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); this.init = true; }
    catch (e) { this.enabled = false; }
  }
  tone(f, d, t = 'sine', v = 0.25) {
    if (!this.enabled || !this.ctx) return;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.connect(g); g.connect(this.ctx.destination);
    o.type = t; o.frequency.value = f;
    g.gain.setValueAtTime(v, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + d);
    o.start(); o.stop(this.ctx.currentTime + d);
  }
  jump() { this.tone(320, 0.08, 'sine', 0.15); setTimeout(() => this.tone(420, 0.08, 'sine', 0.1), 50); }
  rescue() { this.tone(523, 0.1, 'sine', 0.25); setTimeout(() => this.tone(659, 0.1, 'sine', 0.25), 100); setTimeout(() => this.tone(784, 0.12, 'sine', 0.25), 200); }
  combo() { this.tone(900, 0.1, 'sine', 0.3); setTimeout(() => this.tone(1100, 0.15, 'sine', 0.3), 80); }
  damage() { this.tone(140, 0.18, 'sawtooth', 0.2); }
  powerup() { [440, 550, 660, 880].forEach((f, i) => setTimeout(() => this.tone(f, 0.1, 'sine', 0.25), i * 60)); }
  win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.tone(f, 0.25, 'sine', 0.3), i * 140)); }
  over() { this.tone(280, 0.3, 'sawtooth', 0.3); setTimeout(() => this.tone(180, 0.5, 'sawtooth', 0.3), 300); }
  toggle() { this.enabled = !this.enabled; return this.enabled; }
}
const audio = new AudioSystem();

// ─── Particle ────────────────────────────────────────────────────────────────
class Particle {
  constructor(x, y, vx, vy, color, life) {
    this.x = x; this.y = y; this.vx = vx; this.vy = vy;
    this.color = color; this.life = life; this.maxLife = life;
  }
  update() { this.x += this.vx; this.y += this.vy; this.vy += 0.15; this.life--; }
  draw(ctx) {
    const a = this.life / this.maxLife;
    ctx.globalAlpha = a;
    ctx.fillStyle = this.color;
    ctx.beginPath(); ctx.arc(this.x, this.y, 3, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
}

// ─── Player ──────────────────────────────────────────────────────────────────
class Player {
  constructor(x, y) {
    this.x = x; this.y = y; this.w = 34; this.h = 48;
    this.vx = 0; this.vy = 0; this.grounded = false; this.jumping = false;
    this.facingRight = true; this.af = 0; this.at = 0;
    this.speedBoost = 0; this.vest = 0; this.tank = 0;
  }
  speed() { return 5 + (this.speedBoost > 0 ? 3 : 0); }
  update(keys, platforms) {
    if (keys.left) { this.vx = -this.speed(); this.facingRight = false; }
    else if (keys.right) { this.vx = this.speed(); this.facingRight = true; }
    else { this.vx *= 0.75; }

    if ((keys.up || keys.space) && this.grounded && !this.jumping) {
      this.vy = -15; this.grounded = false; this.jumping = true; audio.jump();
    }
    if (!keys.up && !keys.space) this.jumping = false;

    this.vy += 0.62;
    this.x += this.vx; this.y += this.vy;
    this.grounded = false;

    for (const p of platforms) {
      if (this.hits(p)) {
        if (this.vy > 0 && this.y + this.h - this.vy <= p.y) { this.y = p.y - this.h; this.vy = 0; this.grounded = true; }
        else if (this.vy < 0 && this.y - this.vy >= p.y + p.h) { this.y = p.y + p.h; this.vy = 0; }
        else if (this.vx > 0) this.x = p.x - this.w;
        else if (this.vx < 0) this.x = p.x + p.w;
      }
    }

    if (this.x < 0) this.x = 0;
    if (this.x + this.w > W) this.x = W - this.w;
    if (this.y + this.h > H) { this.y = H - this.h; this.grounded = true; this.vy = 0; }

    if (this.speedBoost > 0) this.speedBoost--;
    if (this.vest > 0) this.vest--;
    if (this.tank > 0) this.tank--;

    this.at++; if (this.at > 8) { this.at = 0; this.af = (this.af + 1) % 4; }
  }
  hits(r) { return this.x < r.x + r.w && this.x + this.w > r.x && this.y < r.y + r.h && this.y + this.h > r.y; }
  draw(ctx) {
    ctx.save();
    const cx = this.x + this.w / 2;
    if (!this.facingRight) { ctx.translate(cx, 0); ctx.scale(-1, 1); ctx.translate(-cx, 0); }

    if (this.vest > 0) {
      ctx.fillStyle = 'rgba(30,144,255,0.25)';
      ctx.beginPath(); ctx.ellipse(cx, this.y + this.h / 2, this.w * 0.9, this.h * 0.6, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#FF6B35'; ctx.fillRect(this.x + 5, this.y + 14, this.w - 10, this.h - 22);
    ctx.fillStyle = '#FFDBAC'; ctx.beginPath(); ctx.arc(cx, this.y + 9, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFD700'; ctx.beginPath(); ctx.ellipse(cx, this.y + 4, 13, 7, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#333';
    ctx.fillRect(this.x + 8, this.y + this.h - 11, 7, 11);
    ctx.fillRect(this.x + this.w - 15, this.y + this.h - 11, 7, 11);

    const aw = Math.abs(this.vx) > 0.5 ? Math.sin(this.af * Math.PI / 2) * 10 : 0;
    ctx.fillStyle = '#FF6B35';
    ctx.fillRect(this.x - 3, this.y + 17 + aw, 7, 18);
    ctx.fillRect(this.x + this.w - 4, this.y + 17 - aw, 7, 18);

    if (this.tank > 0) {
      ctx.fillStyle = '#888'; ctx.fillRect(this.x + this.w - 2, this.y + 8, 6, 14);
      ctx.fillStyle = '#aaa'; ctx.fillRect(this.x + this.w + 1, this.y + 6, 3, 3);
    }
    ctx.restore();
  }
}

// ─── Platform ────────────────────────────────────────────────────────────────
class Platform {
  constructor(x, y, w, h, type = 'normal', moving = false, mx = 0, mRange = 0) {
    this.x = x; this.y = y; this.w = w; this.h = h;
    this.type = type; this.moving = moving;
    this.ox = x; this.mx = mx; this.mRange = mRange; this.mt = 0;
  }
  update() { if (this.moving) { this.mt += 0.02; this.x = this.ox + Math.sin(this.mt) * this.mRange; } }
  draw(ctx) {
    if (this.moving) {
      ctx.strokeStyle = 'rgba(255,200,0,0.4)'; ctx.lineWidth = 1; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(this.ox - this.mRange, this.y + this.h / 2);
      ctx.lineTo(this.ox + this.mRange, this.y + this.h / 2); ctx.stroke(); ctx.setLineDash([]);
    }
    if (this.type === 'normal') {
      ctx.fillStyle = '#5D4E37'; ctx.fillRect(this.x, this.y, this.w, this.h);
      ctx.fillStyle = '#6B5B45'; ctx.fillRect(this.x, this.y, this.w, 5);
    } else {
      ctx.fillStyle = '#666'; ctx.fillRect(this.x, this.y, this.w, this.h);
      ctx.strokeStyle = '#444'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(this.x + 10, this.y); ctx.lineTo(this.x + 20, this.y + this.h);
      ctx.moveTo(this.x + this.w - 15, this.y); ctx.lineTo(this.x + this.w - 25, this.y + this.h);
      ctx.stroke();
    }
    if (this.moving) {
      ctx.strokeStyle = 'rgba(255,200,0,0.6)'; ctx.lineWidth = 2;
      ctx.setLineDash([]); ctx.strokeRect(this.x, this.y, this.w, this.h);
    }
  }
}

// ─── Survivor ────────────────────────────────────────────────────────────────
class Survivor {
  constructor(x, y, type = 'normal') {
    this.x = x; this.y = y; this.w = 24; this.h = 38;
    this.collected = false; this.wo = Math.random() * Math.PI * 2;
    this.arm = 0; this.type = type;
  }
  update() { if (!this.collected) this.arm = Math.sin(Date.now() / 200 + this.wo) * 15; }
  draw(ctx) {
    if (this.collected) return;
    const by = Math.sin(Date.now() / 300 + this.wo) * 3;
    const col = this.type === 'vip' ? '#FF6B35' : this.type === 'child' ? '#4FC3F7' : '#FFE135';

    ctx.fillStyle = col; ctx.fillRect(this.x + 5, this.y + 11 + by, 14, 17);
    ctx.fillStyle = '#FFDBAC'; ctx.beginPath(); ctx.arc(this.x + this.w / 2, this.y + 7 + by, 7, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    ctx.translate(this.x + this.w - 4, this.y + 14 + by);
    ctx.rotate((-45 + this.arm) * Math.PI / 180);
    ctx.fillStyle = col; ctx.fillRect(0, 0, 4, 13);
    ctx.restore();

    ctx.fillStyle = col; ctx.fillRect(this.x, this.y + 14 + by, 4, 11);
    ctx.fillStyle = '#FF0000'; ctx.font = 'bold 9px Arial'; ctx.textAlign = 'center';
    ctx.fillText(this.type === 'vip' ? 'VIP!' : 'HELP!', this.x + this.w / 2, this.y - 4 + by);
    if (this.type === 'vip') { ctx.fillStyle = '#FFD700'; ctx.font = '10px Arial'; ctx.fillText('★', this.x + this.w / 2, this.y - 14 + by); }
  }
  hits(p) { return !this.collected && p.x < this.x + this.w && p.x + p.w > this.x && p.y < this.y + this.h && p.y + p.h > this.y; }
}

// ─── PowerUp ─────────────────────────────────────────────────────────────────
class PowerUp {
  constructor(x, y, type) { this.x = x; this.y = y; this.w = 28; this.h = 28; this.type = type; this.collected = false; this.t = 0; }
  draw(ctx) {
    if (this.collected) return;
    this.t++;
    const by = Math.sin(this.t * 0.07) * 4;
    const colors = { speed: '#FFD700', vest: '#4FC3F7', tank: '#90A4AE' };
    const emoji = { speed: '👟', vest: '🦺', tank: '🪖' };
    ctx.save();
    ctx.fillStyle = colors[this.type] + '44';
    ctx.beginPath(); ctx.arc(this.x + 14, this.y + 14 + by, 18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = colors[this.type];
    ctx.beginPath(); ctx.arc(this.x + 14, this.y + 14 + by, 12, 0, Math.PI * 2); ctx.fill();
    ctx.font = '14px Arial'; ctx.textAlign = 'center';
    ctx.fillText(emoji[this.type], this.x + 14, this.y + 19 + by);
    ctx.restore();
  }
  hits(p) { return !this.collected && p.x < this.x + this.w && p.x + p.w > this.x && p.y < this.y + this.h && p.y + p.h > this.y; }
}

// ─── SafeZone ────────────────────────────────────────────────────────────────
class SafeZone {
  constructor(x, y, w, h) { this.x = x; this.y = y; this.w = w; this.h = h; this.p = 0; }
  update() { this.p += 0.05; }
  draw(ctx) {
    const pulse = Math.sin(this.p) * 0.2 + 0.8;
    ctx.fillStyle = `rgba(76,175,80,${0.25 * pulse})`; ctx.fillRect(this.x - 10, this.y - 10, this.w + 20, this.h + 20);
    ctx.fillStyle = `rgba(76,175,80,${0.55 * pulse})`; ctx.fillRect(this.x, this.y, this.w, this.h);
    ctx.strokeStyle = '#2E7D32'; ctx.lineWidth = 3; ctx.strokeRect(this.x, this.y, this.w, this.h);
    ctx.fillStyle = '#8B4513'; ctx.fillRect(this.x + this.w / 2 - 3, this.y - 55, 6, 55);
    ctx.fillStyle = '#4CAF50';
    ctx.beginPath();
    ctx.moveTo(this.x + this.w / 2 + 3, this.y - 55);
    ctx.lineTo(this.x + this.w / 2 + 36 + Math.sin(this.p * 2) * 4, this.y - 42);
    ctx.lineTo(this.x + this.w / 2 + 3, this.y - 28);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 13px Arial'; ctx.textAlign = 'center';
    ctx.fillText('SAFE', this.x + this.w / 2, this.y + this.h / 2 + 3);
    ctx.fillText('ZONE', this.x + this.w / 2, this.y + this.h / 2 + 17);
  }
  hits(p) { return p.x < this.x + this.w && p.x + p.w > this.x && p.y < this.y + this.h && p.y + p.h > this.y; }
}

// ─── Water ───────────────────────────────────────────────────────────────────
class Water {
  constructor(rate) { this.level = 50; this.rate = rate; this.wo = 0; this.surge = 0; }
  update() {
    if (this.level < 460) this.level += this.rate + (this.surge > 0 ? 0.3 : 0);
    this.wo += 0.05;
    if (this.surge > 0) this.surge--;
  }
  addSurge() { this.surge = 180; }
  getY() { return H - this.level; }
  inWater(p) { return p.y + p.h > this.getY(); }
  draw(ctx) {
    const wy = this.getY();
    ctx.fillStyle = 'rgba(30,100,220,0.72)';
    ctx.beginPath(); ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 10) {
      const wh = Math.sin(x * 0.02 + this.wo) * 8 + Math.sin(x * 0.01 + this.wo * 0.5) * 5;
      ctx.lineTo(x, wy + wh);
    }
    ctx.lineTo(W, H); ctx.closePath(); ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 10) {
      const wh = Math.sin(x * 0.02 + this.wo) * 8 + Math.sin(x * 0.01 + this.wo * 0.5) * 5;
      x === 0 ? ctx.moveTo(x, wy + wh) : ctx.lineTo(x, wy + wh);
    }
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    for (let i = 0; i < 18; i++) {
      const bx = (i * 47 + this.wo * 20) % W;
      const by = wy + 20 + Math.sin(i + this.wo) * 30 + 50;
      if (by < H) { ctx.beginPath(); ctx.arc(bx, by, 2 + Math.sin(i * 0.5), 0, Math.PI * 2); ctx.fill(); }
    }
  }
}

// ─── Game ────────────────────────────────────────────────────────────────────
class Game {
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.keys = { left: false, right: false, up: false, space: false };
    this.setupInput();
    this.setupTouchControls();
    this.state = 'start';
    this.particles = [];
  }

  setupInput() {
    document.addEventListener('keydown', (e) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.keys.left = true;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') this.keys.right = true;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') this.keys.up = true;
      if (e.code === 'Space') { this.keys.space = true; e.preventDefault(); }
      if (e.code === 'KeyP') {
        if (this.state === 'playing') this.pause();
        else if (this.state === 'paused') this.resume();
      }
    });
    document.addEventListener('keyup', (e) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.keys.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') this.keys.right = false;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') this.keys.up = false;
      if (e.code === 'Space') this.keys.space = false;
    });
  }

  setupTouchControls() {
    const setKey = (key, val) => { this.keys[key] = val; };
    const btnLeft = document.getElementById('btnLeft');
    const btnRight = document.getElementById('btnRight');
    const btnUp = document.getElementById('btnUp');
    const jumpBtn = document.getElementById('jumpBtn');

    const addTouch = (el, key) => {
      el.addEventListener('touchstart', (e) => { e.preventDefault(); setKey(key, true); el.classList.add('active'); }, { passive: false });
      el.addEventListener('touchend', (e) => { e.preventDefault(); setKey(key, false); el.classList.remove('active'); }, { passive: false });
      el.addEventListener('touchcancel', (e) => { e.preventDefault(); setKey(key, false); el.classList.remove('active'); }, { passive: false });
      el.addEventListener('mousedown', (e) => { e.preventDefault(); setKey(key, true); el.classList.add('active'); });
      el.addEventListener('mouseup', (e) => { e.preventDefault(); setKey(key, false); el.classList.remove('active'); });
      el.addEventListener('mouseleave', (e) => { setKey(key, false); el.classList.remove('active'); });
    };

    addTouch(btnLeft, 'left');
    addTouch(btnRight, 'right');
    addTouch(btnUp, 'up');

    jumpBtn.addEventListener('touchstart', (e) => { e.preventDefault(); setKey('space', true); jumpBtn.classList.add('active'); }, { passive: false });
    jumpBtn.addEventListener('touchend', (e) => { e.preventDefault(); setKey('space', false); jumpBtn.classList.remove('active'); }, { passive: false });
  }

  showTouchControls(show) {
    document.getElementById('touchControls').style.display = show ? 'flex' : 'flex';
  }

  init(diff) {
    const d = DIFF[diff] || DIFF.normal;
    this.diff = diff;
    this.player = new Player(50, H - 100);
    this.water = new Water(d.water);
    this.platforms = this.makePlatforms();
    this.survivors = this.makeSurvivors();
    this.powerups = this.makePowerups();
    this.safeZone = new SafeZone(W - 100, 75, 80, 60);
    this.score = 0; this.comboBonus = 0;
    this.health = d.health; this.maxHealth = d.health;
    this.timeRemaining = d.time; this.lastDiffTime = d.time;
    this.damageFlash = 0; this.shakeX = 0; this.shakeY = 0;
    this.lastRescueTime = 0; this.combo = 0; this.comboTimer = 0;
    this.particles = [];

    clearInterval(this._timer);
    this._timer = setInterval(() => {
      if (this.state !== 'playing') return;
      this.timeRemaining--;
      if (this.lastDiffTime - this.timeRemaining >= 20) {
        this.water.rate += DIFF[diff].wInc;
        this.water.addSurge();
        this.lastDiffTime = this.timeRemaining;
        document.getElementById('diffBadge').textContent = 'Surge!';
        setTimeout(() => { document.getElementById('diffBadge').textContent = d.label; }, 2000);
      }
      if (this.timeRemaining <= 0) this.gameOver('Time ran out!');
    }, 1000);
  }

  makePlatforms() {
    return [
      new Platform(0, H - 30, 200, 30, 'normal'), new Platform(250, H - 30, 150, 30, 'debris'), new Platform(450, H - 30, 200, 30, 'normal'), new Platform(700, H - 30, 200, 30, 'debris'),
      new Platform(80, H - 115, 120, 22, 'normal'), new Platform(290, H - 145, 100, 22, 'debris', true, 290, 60), new Platform(460, H - 125, 130, 22, 'normal'), new Platform(660, H - 155, 100, 22, 'normal', true, 660, 50),
      new Platform(30, H - 215, 100, 22, 'normal'), new Platform(185, H - 245, 120, 22, 'debris'), new Platform(385, H - 235, 100, 22, 'normal', true, 385, 70), new Platform(560, H - 265, 130, 22, 'normal'), new Platform(755, H - 245, 100, 22, 'debris'),
      new Platform(105, H - 330, 110, 22, 'normal', true, 105, 55), new Platform(285, H - 355, 100, 22, 'normal'), new Platform(455, H - 345, 120, 22, 'debris'), new Platform(635, H - 375, 100, 22, 'normal', true, 635, 45),
      new Platform(55, H - 425, 100, 22, 'normal'), new Platform(205, H - 455, 120, 22, 'debris'), new Platform(385, H - 435, 100, 22, 'normal'), new Platform(535, H - 465, 130, 22, 'normal', true, 535, 60), new Platform(725, H - 445, 100, 22, 'normal'),
      new Platform(W - 180, H - 515, 180, 22, 'normal'),
    ];
  }

  makeSurvivors() {
    return [
      new Survivor(130, H - 165), new Survivor(320, H - 195), new Survivor(500, H - 175, 'vip'),
      new Survivor(70, H - 265), new Survivor(425, H - 285), new Survivor(605, H - 315),
      new Survivor(155, H - 385), new Survivor(505, H - 395, 'vip'), new Survivor(765, H - 495, 'child'),
    ];
  }

  makePowerups() {
    return [
      new PowerUp(220, H - 165, 'speed'), new PowerUp(600, H - 260, 'vest'), new PowerUp(330, H - 390, 'speed'),
      new PowerUp(700, H - 350, 'tank'), new PowerUp(120, H - 450, 'vest'), new PowerUp(450, H - 490, 'speed'),
    ];
  }

  start(diff) {
    this.state = 'playing';
    ['startScreen', 'gameOverScreen', 'winScreen', 'pauseScreen'].forEach(id => document.getElementById(id).classList.add('hidden'));
    audio.start();
    this.init(diff);
    document.getElementById('diffBadge').textContent = DIFF[diff].label;
    this.updatePowerupBar();
    this.showTouchControls(true);
    this.gameLoop();
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    document.getElementById('pauseScreen').classList.remove('hidden');
    document.getElementById('pauseBtn').textContent = '▶';
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    document.getElementById('pauseScreen').classList.add('hidden');
    document.getElementById('pauseBtn').textContent = '⏸';
    this.gameLoop();
  }

  exitToMenu() {
    this.state = 'start';
    clearInterval(this._timer);
    document.getElementById('startScreen').classList.remove('hidden');
    ['gameOverScreen', 'winScreen', 'pauseScreen'].forEach(id => document.getElementById(id).classList.add('hidden'));
    document.getElementById('pauseBtn').textContent = '⏸';
  }

  spawnParticles(x, y, color, n = 10) {
    for (let i = 0; i < n; i++)
      this.particles.push(new Particle(x, y, (Math.random() - 0.5) * 6, -Math.random() * 5 - 1, color, 30 + Math.random() * 20));
  }

  updateCombo() {
    const now = Date.now();
    if (now - this.lastRescueTime < 2500) {
      this.combo++;
      if (this.combo >= 2) {
        audio.combo();
        this.comboBonus += this.combo;
        const el = document.getElementById('comboDisplay');
        el.textContent = 'x' + this.combo + ' Combo!';
        el.style.opacity = '1';
        clearTimeout(this._comboHide);
        this._comboHide = setTimeout(() => { el.style.opacity = '0'; }, 1200);
      }
    } else { this.combo = 1; }
    this.lastRescueTime = now;
  }

  updatePowerupBar() {
    const bar = document.getElementById('powerupBar');
    const p = this.player;
    if (!p) return;
    const pups = [
      { k: 'speedBoost', max: 180, icon: '👟', col: '#FFD700' },
      { k: 'vest', max: 300, icon: '🦺', col: '#4FC3F7' },
      { k: 'tank', max: 240, icon: '🪖', col: '#90A4AE' },
    ];
    bar.innerHTML = pups
      .filter(pu => p[pu.k] > 0)
      .map(pu => `<div class="pup-icon">${pu.icon}<div class="pup-timer" style="width:${Math.round(p[pu.k] / pu.max * 100)}%;background:${pu.col}"></div></div>`)
      .join('');
  }

  update() {
    if (this.state !== 'playing') return;
    this.platforms.forEach(p => p.update());
    this.player.update(this.keys, this.platforms);
    this.water.update();
    this.safeZone.update();

    this.survivors.forEach(s => {
      s.update();
      if (s.hits(this.player)) {
        s.collected = true;
        const pts = s.type === 'vip' ? 3 : s.type === 'child' ? 2 : 1;
        this.score += pts;
        this.updateCombo();
        audio.rescue();
        this.spawnParticles(s.x + 12, s.y, '#FFE135', 12);
      }
    });

    this.powerups.forEach(pu => {
      if (!pu.collected && pu.hits(this.player)) {
        pu.collected = true; audio.powerup();
        this.spawnParticles(pu.x + 14, pu.y, pu.type === 'speed' ? '#FFD700' : pu.type === 'vest' ? '#4FC3F7' : '#90A4AE', 14);
        if (pu.type === 'speed') this.player.speedBoost = 180;
        else if (pu.type === 'vest') this.player.vest = 300;
        else if (pu.type === 'tank') this.player.tank = 240;
      }
    });

    if (this.water.inWater(this.player)) {
      const dmg = DIFF[this.diff].damage;
      if (this.player.vest > 0 || this.player.tank > 0) {
        this.health -= dmg * 0.1;
      } else {
        this.health -= dmg; this.damageFlash = 12;
        this.shakeX = (Math.random() - 0.5) * 6;
        this.shakeY = (Math.random() - 0.5) * 6;
        if (Math.random() < 0.04) audio.damage();
      }
      if (this.health <= 0) this.gameOver('The flood got you!');
    } else { this.shakeX *= 0.7; this.shakeY *= 0.7; }

    if (this.damageFlash > 0) this.damageFlash--;
    this.particles = this.particles.filter(p => { p.update(); return p.life > 0; });
    if (this.safeZone.hits(this.player)) this.win();
    this.updateHUD();
    this.updatePowerupBar();
  }

  updateHUD() {
    document.getElementById('scoreDisplay').textContent = this.score;
    const pct = Math.max(0, this.health) / this.maxHealth * 100;
    const hb = document.getElementById('healthBar');
    hb.style.width = pct + '%';
    hb.style.background = pct > 50
      ? 'linear-gradient(90deg,#66BB6A,#43A047)'
      : pct > 25
        ? 'linear-gradient(90deg,#FFA726,#FB8C00)'
        : 'linear-gradient(90deg,#EF5350,#E53935)';
    document.getElementById('healthText').textContent = Math.ceil(Math.max(0, this.health));
    document.getElementById('timerDisplay').textContent = this.timeRemaining;
  }

  draw() {
    const ctx = this.ctx;
    ctx.save();
    if (this.shakeX || this.shakeY) ctx.translate(this.shakeX, this.shakeY);
    ctx.clearRect(-10, -10, W + 20, H + 20);

    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#1a1a2e'); sky.addColorStop(0.3, '#4a4a6a');
    sky.addColorStop(0.7, '#6a8caf'); sky.addColorStop(1, '#87CEEB');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

    this.drawRain(); this.drawBuildings();
    this.platforms.forEach(p => p.draw(ctx));
    this.powerups.forEach(pu => pu.draw(ctx));
    this.safeZone.draw(ctx);
    this.survivors.forEach(s => s.draw(ctx));
    this.player.draw(ctx);
    this.water.draw(ctx);
    this.particles.forEach(p => p.draw(ctx));

    if (this.damageFlash > 0) {
      ctx.fillStyle = `rgba(255,0,0,${this.damageFlash * 0.025})`;
      ctx.fillRect(0, 0, W, H);
    }
    this.drawVignette();
    ctx.restore();
  }

  drawRain() {
    this.ctx.strokeStyle = 'rgba(200,220,255,0.28)'; this.ctx.lineWidth = 1;
    for (let i = 0; i < 90; i++) {
      const x = (i * 13 + Date.now() * 0.1) % W;
      const y = (i * 17 + Date.now() * 0.5) % H;
      this.ctx.beginPath(); this.ctx.moveTo(x, y); this.ctx.lineTo(x - 5, y + 20); this.ctx.stroke();
    }
  }

  drawBuildings() {
    const blds = [
      { x: 50, w: 60, h: 200 }, { x: 130, w: 80, h: 280 }, { x: 240, w: 50, h: 180 },
      { x: 310, w: 70, h: 250 }, { x: 410, w: 90, h: 300 }, { x: 530, w: 60, h: 220 },
      { x: 610, w: 80, h: 270 }, { x: 710, w: 70, h: 240 }, { x: 810, w: 60, h: 200 },
    ];
    blds.forEach(b => {
      this.ctx.fillStyle = 'rgba(30,30,50,0.48)'; this.ctx.fillRect(b.x, H - b.h, b.w, b.h);
      this.ctx.fillStyle = 'rgba(255,255,150,0.18)';
      for (let r = 0; r < b.h / 30; r++)
        for (let c = 0; c < b.w / 20; c++)
          if (Math.random() > 0.35) this.ctx.fillRect(b.x + c * 20 + 5, H - b.h + r * 30 + 5, 10, 14);
    });
  }

  drawVignette() {
    const g = this.ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.38)');
    this.ctx.fillStyle = g; this.ctx.fillRect(0, 0, W, H);
  }

  gameLoop() { this.update(); this.draw(); if (this.state === 'playing') requestAnimationFrame(() => this.gameLoop()); }

  gameOver(reason) {
    this.state = 'gameover'; clearInterval(this._timer);
    document.getElementById('finalScore').textContent = this.score;
    document.getElementById('deathReason').textContent = reason;
    document.getElementById('gameOverScreen').classList.remove('hidden');
    audio.over();
  }

  win() {
    this.state = 'win'; clearInterval(this._timer);
    const final = this.score * 10 + this.comboBonus * 5 + this.timeRemaining * 2 + Math.round(this.health);
    document.getElementById('winScore').textContent = this.score;
    document.getElementById('winCombo').textContent = this.comboBonus;
    document.getElementById('winTime').textContent = this.timeRemaining;
    document.getElementById('winFinal').textContent = final;
    document.getElementById('winScreen').classList.remove('hidden');
    audio.win();
  }
}

// ─── Bootstrap ───────────────────────────────────────────────────────────────
let game = new Game();
function startGame(diff) { lastDiff = diff || 'normal'; game = new Game(); game.start(lastDiff); }
function toggleSound() { const on = audio.toggle(); document.getElementById('soundToggle').textContent = on ? '🔊' : '🔇'; }
function togglePause() { if (game.state === 'playing') game.pause(); else if (game.state === 'paused') game.resume(); }
function resumeGame() { game.resume(); }
function exitToMenu() { game.exitToMenu(); }
