window.ENFOS = window.ENFOS || {};

(function () {
  const { CLASS_MAP, MAX_TALENT_POINTS, saveTalentState } = window.ENFOS;

  class NetClient {
    constructor(game) {
      this.game = game;
      this.ws = null;
      this.connected = false;
      this.playerId = null;
      this.room = null;
      this.inMatch = false;
      this.onRoomUpdate = null;
      this.onMatchStart = null;
      this.onBackToLobby = null;
      this.onError = null;
      this.onStatus = null;
      this.onRtcSignal = null;
      this.onVoiceState = null;
      this.onTalentReward = null;
      // Persistent interpolation state for silky-smooth 60 FPS rendering on 20 Hz snapshots
      this._heroInterp = new Map();
      this._enemyInterp = new Map();
      this._summonInterp = new Map();
      this._projInterp = new Map();
      this._enemyFallback = { name: "Monstro", kind: "crawler", boss: false, r: 14, color: "#998877", accent: "#ff6655" };
    }

    resetInterpolation() {
      this._heroInterp.clear();
      this._enemyInterp.clear();
      this._summonInterp.clear();
      this._projInterp.clear();
    }

    defaultWsUrl() {
      if (location.protocol === "http:" || location.protocol === "https:") {
        const proto = location.protocol === "https:" ? "wss:" : "ws:";
        return `${proto}//${location.host}`;
      }
      return "ws://localhost:3000";
    }

    connect(url, cb) {
      const target = (url || this.defaultWsUrl()).trim();
      if (this.ws && this.connected && this.ws.url === target) {
        if (cb) cb(true);
        return;
      }
      this.disconnect();
      if (this.onStatus) this.onStatus(`Conectando em ${target}...`);
      try {
        const ws = new WebSocket(target);
        this.ws = ws;
        let done = false;
        ws.onopen = () => {
          this.connected = true;
          if (this.onStatus) this.onStatus("Conectado ao servidor!");
          if (!done) { done = true; if (cb) cb(true); }
        };
        ws.onerror = () => {
          if (this.onError) this.onError(`Não foi possível conectar em ${target}. Execute "jogar-online.bat" (ou "node server/server.js") e tente novamente.`);
          if (!done) { done = true; if (cb) cb(false); }
        };
        ws.onclose = () => {
          this.connected = false;
          this.inMatch = false;
          this.room = null;
          if (this.onStatus) this.onStatus("Desconectado.");
          if (!done) { done = true; if (cb) cb(false); }
        };
        ws.onmessage = (ev) => {
          try {
            const msg = JSON.parse(ev.data);
            this.handleMessage(msg);
          } catch (_) {}
        };
      } catch (err) {
        if (this.onError) this.onError(`URL inválida ou WebSocket indisponível: ${err.message}`);
        if (cb) cb(false);
      }
    }

    disconnect() {
      if (this.ws) {
        try { this.ws.close(); } catch (_) {}
        this.ws = null;
      }
      this.connected = false;
      this.inMatch = false;
      this.room = null;
    }

    send(obj) {
      if (!this.ws || this.ws.readyState !== 1) return false;
      this.ws.send(JSON.stringify(obj));
      return true;
    }

    createRoom(serverUrl, { name, classId, mode, difficulty }) {
      const talentAlloc = (this.game.talents && this.game.talents.alloc) || {};
      const authToken = this.authToken || null;
      this.connect(serverUrl, (ok) => {
        if (ok) this.send({ type: "create_room", name, classId, mode, difficulty, talentAlloc, authToken });
      });
    }

    joinRoom(serverUrl, { code, name, classId }) {
      const talentAlloc = (this.game.talents && this.game.talents.alloc) || {};
      const authToken = this.authToken || null;
      this.connect(serverUrl, (ok) => {
        if (ok) this.send({ type: "join_room", code, name, classId, talentAlloc, authToken });
      });
    }

    updateLobby(data) {
      this.send({ type: "lobby_update", ...data });
    }

    startGame() {
      this.send({ type: "start_game" });
    }

    returnToLobby() {
      this.send({ type: "return_lobby" });
    }

    leaveRoom() {
      this.send({ type: "leave_room" });
      this.room = null;
      this.inMatch = false;
    }

    sendCmd(cmd) {
      if (!this.inMatch) return;
      this.send({ type: "cmd", cmd });
    }

    handleMessage(msg) {
      if (msg.type === "welcome") {
        this.playerId = msg.playerId;
      } else if (msg.type === "room_state") {
        this.room = msg;
        if (this.onRoomUpdate) this.onRoomUpdate(msg);
      } else if (msg.type === "match_started") {
        this.inMatch = true;
        this.resetInterpolation();
        this.game.isMultiplayer = true;
        this.game.gameMode = msg.mode;
        this.game.difficulty = msg.difficulty;
        if (this.onMatchStart) this.onMatchStart(msg);
      } else if (msg.type === "back_to_lobby") {
        this.inMatch = false;
        this.resetInterpolation();
        if (this.onBackToLobby) this.onBackToLobby();
      } else if (msg.type === "error") {
        if (this.onError) this.onError(msg.message);
      } else if (msg.type === "rtc_signal") {
        if (this.onRtcSignal) this.onRtcSignal(msg.from, msg.data);
      } else if (msg.type === "voice_state") {
        if (this.onVoiceState) this.onVoiceState(msg);
      } else if (msg.type === "match_end_talents") {
        const g = this.game;
        if (g && g.talents && !g.talentAwardedThisRun) {
          g.talentAwardedThisRun = true;
          const prev = g.talents.earned || 0;
          const cap = MAX_TALENT_POINTS || 100;
          if (typeof msg.earnedTotal === "number") {
            g.talents.earned = Math.min(cap, msg.earnedTotal);
            g.lastTalentReward = Math.max(0, msg.gain || (g.talents.earned - prev));
          } else {
            g.talents.earned = Math.min(cap, prev + Math.max(0, msg.gain || 0));
            g.lastTalentReward = g.talents.earned - prev;
          }
          g.talents.runs = (g.talents.runs || 0) + 1;
          if (saveTalentState) saveTalentState(g.talents);
          if (this.onTalentReward) this.onTalentReward(g.lastTalentReward, g.talents.earned);
        }
      } else if (msg.type === "snapshot") {
        this.applySnapshot(msg.snap);
      }
    }

    applySnapshot(s) {
      const g = this.game;
      const isCompact = s.c === 1;
      const ENEMIES = window.ENFOS.ENEMIES || {};
      const lerpAngSnap = (cur, target) => {
        const d = Math.atan2(Math.sin(target - cur), Math.cos(target - cur));
        return Math.abs(d) > 2.2 ? target : cur;
      };

      g.state = s.state;
      g.gameMode = s.gameMode;
      g.difficulty = s.difficulty;
      g.infiniteMode = s.infiniteMode;
      if (Math.abs((g.time || 0) - s.time) > 0.35 || !g.time) g.time = s.time;
      if (Math.abs((g.survivalTime || 0) - s.survivalTime) > 0.45) g.survivalTime = s.survivalTime;
      g.shake = Math.max(g.shake || 0, s.shake || 0);
      g.round = s.round;
      g.wavePhase = s.wavePhase;
      g.prepTimer = s.prepTimer;
      g.pulseIndex = s.pulseIndex;
      g.pulseTotal = s.pulseTotal;
      g._netQueued = s.spawnQueued || 0;
      g.lives = s.lives;
      g.maxLives = s.maxLives;
      g.kills = s.kills;
      g.pvpScore = s.pvpScore || [0, 0];
      g.pvpTargetWins = s.pvpTargetWins || 3;
      g.pvpPhase = s.pvpPhase || "prep";
      g.pvpTimer = s.pvpTimer || 0;
      g.pvpWinner = typeof s.pvpWinner === "number" ? s.pvpWinner : -1;
      g.banner = s.banner;
      if (s.currentWave) {
        g.currentWave = (!s.currentWave.groups && g.currentWave && g.currentWave.name === s.currentWave.name)
          ? g.currentWave
          : s.currentWave;
      } else {
        g.currentWave = null;
      }

      // Heroes with continuous visual interpolation
      const liveH = new Set();
      g.heroes = (s.heroes || []).map((h) => {
        liveH.add(h.id);
        let st = this._heroInterp.get(h.id);
        const snapNow = !st || !h.alive || Math.hypot(h.x - st.x, h.y - st.y) > 170;
        if (!st) {
          st = { x: h.x, y: h.y, facing: h.facing, tx: h.x, ty: h.y, tf: h.facing };
          this._heroInterp.set(h.id, st);
        } else {
          st.tx = h.x; st.ty = h.y; st.tf = h.facing;
          if (snapNow) { st.x = h.x; st.y = h.y; st.facing = h.facing; }
          else st.facing = lerpAngSnap(st.facing, h.facing);
        }
        return {
          ...h,
          x: st.x, y: st.y, facing: st.facing,
          cls: CLASS_MAP[h.classId] || CLASS_MAP.paladin,
          isLocal: h.playerId === this.playerId,
        };
      });
      for (const id of this._heroInterp.keys()) { if (!liveH.has(id)) this._heroInterp.delete(id); }
      g.hero = g.heroes.find((h) => h.playerId === this.playerId) || g.heroes[0] || null;
      g.ally = null;

      // Enemies (decodes compact tuple OR full legacy object!) with continuous interpolation
      const liveE = new Set();
      g.enemies = (s.enemies || []).map((raw) => {
        let e;
        if (isCompact && Array.isArray(raw)) {
          const def = ENEMIES[raw[1]] || this._enemyFallback;
          const fl = raw[7] || 0;
          e = {
            id: raw[0], defId: raw[1],
            name: def.name, kind: def.kind, boss: !!def.boss, r: def.r, color: def.color, accent: def.accent,
            x: raw[2], y: raw[3], hp: raw[4], maxHp: raw[5], facing: raw[6],
            hitFlash: (fl & 1) ? 0.14 : 0,
            stunTimer: (fl & 2) ? 0.2 : 0,
            rootTimer: (fl & 4) ? 0.2 : 0,
            slowTimer: (fl & 8) ? 0.2 : 0,
            armorShred: (fl & 16) ? 1 : 0,
            spawnGlow: raw[8] || 0,
          };
        } else {
          e = { ...raw };
        }
        liveE.add(e.id);
        let st = this._enemyInterp.get(e.id);
        if (!st || Math.hypot(e.x - st.x, e.y - st.y) > 170) {
          st = { x: e.x, y: e.y, facing: e.facing, tx: e.x, ty: e.y, tf: e.facing };
          this._enemyInterp.set(e.id, st);
        } else {
          st.tx = e.x; st.ty = e.y; st.tf = e.facing;
          st.facing = lerpAngSnap(st.facing, e.facing);
        }
        e.x = st.x; e.y = st.y; e.facing = st.facing;
        return e;
      });
      for (const id of this._enemyInterp.keys()) { if (!liveE.has(id)) this._enemyInterp.delete(id); }

      // Summons
      const liveS = new Set();
      g.summons = (s.summons || []).map((raw) => {
        const sm = (isCompact && Array.isArray(raw))
          ? { id: raw[0], kind: raw[1], x: raw[2], y: raw[3], r: raw[4], hp: raw[5], maxHp: raw[6], color: raw[7], facing: raw[8], walkAnim: raw[9], hitFlash: raw[10] ? 0.12 : 0 }
          : { ...raw };
        liveS.add(sm.id);
        let st = this._summonInterp.get(sm.id);
        if (!st || Math.hypot(sm.x - st.x, sm.y - st.y) > 170) {
          st = { x: sm.x, y: sm.y, facing: sm.facing, tx: sm.x, ty: sm.y, tf: sm.facing };
          this._summonInterp.set(sm.id, st);
        } else {
          st.tx = sm.x; st.ty = sm.y; st.tf = sm.facing;
        }
        sm.x = st.x; sm.y = st.y; sm.facing = st.facing;
        return sm;
      });
      for (const id of this._summonInterp.keys()) { if (!liveS.has(id)) this._summonInterp.delete(id); }

      // Projectiles with velocity dead-reckoning
      const liveP = new Set();
      g.projectiles = (s.projectiles || []).map((raw) => {
        const p = (isCompact && Array.isArray(raw))
          ? { _pid: raw[0], x: raw[1], y: raw[2], vx: raw[3], vy: raw[4], r: raw[5], color: raw[6], kind: raw[7] }
          : { ...raw };
        const pid = p._pid;
        liveP.add(pid);
        let st = this._projInterp.get(pid);
        if (!st || Math.hypot(p.x - st.x, p.y - st.y) > 160) {
          st = { x: p.x, y: p.y, tx: p.x, ty: p.y };
          this._projInterp.set(pid, st);
        } else {
          st.tx = p.x; st.ty = p.y;
        }
        p.x = st.x; p.y = st.y;
        return p;
      });
      for (const pid of this._projInterp.keys()) { if (!liveP.has(pid)) this._projInterp.delete(pid); }

      g.zones = (s.zones || []).map((raw) => (isCompact && Array.isArray(raw))
        ? { _zid: raw[0], x: raw[1], y: raw[2], r: raw[3], kind: raw[4], color: raw[5], dur: raw[6], maxDur: raw[7], delay: raw[8] }
        : raw);
      g.beams = (s.beams || []).map((raw) => {
        if (isCompact && Array.isArray(raw)) {
          const fl = raw[8] || 0;
          return { x1: raw[0], y1: raw[1], x2: raw[2], y2: raw[3], color: raw[4], w: raw[5], t: raw[6], maxT: raw[7], bolt: !!(fl & 1), dashBolt: !!(fl & 2), skyBolt: !!(fl & 4), meteorTrail: !!(fl & 8), seed: raw[9] || 1 };
        }
        return { ...raw };
      });
      g.rings = (s.rings || []).map((raw) => (isCompact && Array.isArray(raw))
        ? { x: raw[0], y: raw[1], r: raw[2], color: raw[3], t: raw[4], maxT: raw[5] }
        : { ...raw });
      g.particles = (s.particles || []).map((raw) => (isCompact && Array.isArray(raw))
        ? { x: raw[0], y: raw[1], vx: raw[2], vy: raw[3], r: raw[4], color: raw[5], t: raw[6], maxT: raw[7] }
        : { ...raw });
      g.texts = (s.texts || []).map((raw) => (isCompact && Array.isArray(raw))
        ? { x: raw[0], y: raw[1], text: raw[2], color: raw[3], size: raw[4], t: raw[5], maxT: raw[6] }
        : { ...raw });
      g.runes = (s.runes || []).map((raw) => (isCompact && Array.isArray(raw))
        ? { _rid: raw[0], x: raw[1], y: raw[2], color: raw[3], type: raw[4], t: raw[5] }
        : raw);
      g.mines = (s.mines || []).map((raw) => (isCompact && Array.isArray(raw))
        ? { _mid: raw[0], x: raw[1], y: raw[2] }
        : raw);
      g.spawnQueue = [];
      g.pulseQueue = [];
    }

    // Called every requestAnimationFrame (60 FPS) to smoothly interpolate positions & VFX between 20 Hz server ticks!
    stepVisuals(dt) {
      const g = this.game;
      if (!g || g.state === "menu") return;
      const step = Math.min(0.05, Math.max(0.001, dt));
      g.time = (g.time || 0) + step;
      if (g.state === "playing" && (g.gameMode === "survival" || g.gameMode === "boss_rush")) {
        g.survivalTime = (g.survivalTime || 0) + step;
      }
      if (g.shake > 0) g.shake = Math.max(0, g.shake - 20 * step);

      const kH = 1 - Math.exp(-16 * step);
      const kE = 1 - Math.exp(-13.5 * step);
      const kP = 1 - Math.exp(-16 * step);
      const smoothAng = (cur, target, k) => cur + Math.atan2(Math.sin(target - cur), Math.cos(target - cur)) * k;

      for (const h of g.heroes) {
        const st = this._heroInterp.get(h.id);
        if (st && h.alive) {
          st.x += (st.tx - st.x) * kH;
          st.y += (st.ty - st.y) * kH;
          st.facing = smoothAng(st.facing, st.tf, kH);
          h.x = st.x; h.y = st.y; h.facing = st.facing;
        }
        if (h.attackAnim > 0) h.attackAnim = Math.max(0, h.attackAnim - step * 3.8);
        if (h.castAnim > 0) h.castAnim = Math.max(0, h.castAnim - step * 2.6);
        if (h.hitFlash > 0) h.hitFlash = Math.max(0, h.hitFlash - step);
      }
      for (const e of g.enemies) {
        const st = this._enemyInterp.get(e.id);
        if (st) {
          st.x += (st.tx - st.x) * kE;
          st.y += (st.ty - st.y) * kE;
          st.facing = smoothAng(st.facing, st.tf, kE);
          e.x = st.x; e.y = st.y; e.facing = st.facing;
        }
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - step);
        if (e.spawnGlow > 0) e.spawnGlow = Math.max(0, e.spawnGlow - step);
      }
      for (const sm of g.summons) {
        const st = this._summonInterp.get(sm.id);
        if (st) {
          st.x += (st.tx - st.x) * kE;
          st.y += (st.ty - st.y) * kE;
          st.facing = smoothAng(st.facing, st.tf, kE);
          sm.x = st.x; sm.y = st.y; sm.facing = st.facing;
        }
      }
      for (const p of g.projectiles) {
        const st = this._projInterp.get(p._pid);
        if (st) {
          st.tx += (p.vx || 0) * step;
          st.ty += (p.vy || 0) * step;
          st.x += (p.vx || 0) * step;
          st.y += (p.vy || 0) * step;
          st.x += (st.tx - st.x) * kP;
          st.y += (st.ty - st.y) * kP;
          p.x = st.x; p.y = st.y;
        }
      }
      for (let i = g.beams.length - 1; i >= 0; i--) {
        g.beams[i].t -= step;
        if (g.beams[i].t <= 0) g.beams.splice(i, 1);
      }
      for (let i = g.rings.length - 1; i >= 0; i--) {
        const rg = g.rings[i];
        rg.t -= step;
        if (rg.t <= 0) g.rings.splice(i, 1);
      }
      for (let i = g.particles.length - 1; i >= 0; i--) {
        const pt = g.particles[i];
        pt.t -= step;
        pt.x += (pt.vx || 0) * step;
        pt.y += (pt.vy || 0) * step;
        pt.vx = (pt.vx || 0) * Math.pow(0.94, step * 60);
        pt.vy = (pt.vy || 0) * Math.pow(0.94, step * 60);
        if (pt.t <= 0) g.particles.splice(i, 1);
      }
      for (let i = g.texts.length - 1; i >= 0; i--) {
        const tx = g.texts[i];
        tx.t -= step;
        tx.y -= 34 * step;
        if (tx.t <= 0) g.texts.splice(i, 1);
      }
      for (const r of g.runes) r.t = (r.t || 0) + step;
      for (const z of g.zones) { if (z.dur > 0) z.dur = Math.max(0, z.dur - step); }
    }
  }

  window.ENFOS.NetClient = NetClient;
})();
