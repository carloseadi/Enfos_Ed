window.ENFOS = window.ENFOS || {};

(function () {
  const {
    U, CLASS_MAP, CLASSES, ITEM_MAP, ENEMIES, getWave, getSurvivalWave, getBossRushWave, TOTAL_ROUNDS,
    MAX_ITEM_LVL, getItemStatMult, getItemUpgradeCost, getItemTotalInvested, getItemArchetype,
    AGHANIM_COSTS, AGHANIM_PASSIVES,
    MAX_TALENT_POINTS, loadTalentState, saveTalentState, getSpentPoints, canUpgradeTalent,
    aggregateTalentBonuses, computeEndgameTalentReward,
  } = window.ENFOS;
  const W = U.WORLD;
  const SURVIVAL_MAX_ALIVE = 105;
  const SURVIVAL_BREAK_DURATION = 7;

  const MAX_LEVEL = 45;
  const RUNE_TYPES = [
    { id: "dd", name: "Dano Duplo", color: "#54b8ff", icon: "×2" },
    { id: "haste", name: "Ímpeto", color: "#ff6652", icon: "»" },
    { id: "regen", name: "Regeneração", color: "#5ef08d", icon: "+" },
    { id: "arcane", name: "Arcana", color: "#cf8eff", icon: "✦" },
    { id: "bounty", name: "Fortuna", color: "#ffd859", icon: "G" },
  ];

  // Classic Enfo's v3.8 Anti-Clog thresholds (scaled for smooth browser 3D FPS)
  const CLOG_WARN = 65;
  const CLOG_LIMIT = 90;
  const CLOG_TELEPORT_COUNT = 5;
  const BREAK_DURATION = 10; // v3.8: 10s between rounds, waves stack continuously!

  // 5 Difficulty Tiers: Easy -> Impossible (net wave gold & XP strictly drop on higher difficulties!)
  const DIFF_MULT = {
    easy: {
      label: "Fácil", color: "#6be090",
      count: 0.78, hp: 0.75, dmg: 0.72, spd: 0.94, as: 0.94, armorAdd: 0, mrAdd: 0,
      gold: 1.4, xp: 1.4, bossCdMult: 1.15, pulseDiv: 0.95, waveHeal: 0.22, lives: 120,
      desc: "Hordas menores, mais ouro e mais XP para testar builds.",
    },
    normal: {
      label: "Normal", color: "#6bb8ff",
      count: 1.0, hp: 1.0, dmg: 1.0, spd: 1.0, as: 1.0, armorAdd: 0, mrAdd: 0,
      gold: 1.0, xp: 1.0, bossCdMult: 1.0, pulseDiv: 1.0, waveHeal: 0.16, lives: 100,
      desc: "Clássico Enfo's v3.8: 100 vidas e ondas acumulativas.",
    },
    hard: {
      label: "Difícil", color: "#ffd166",
      count: 1.35, hp: 1.55, dmg: 1.42, spd: 1.08, as: 1.06, armorAdd: 3, mrAdd: 0.06,
      gold: 0.68, xp: 0.68, bossCdMult: 0.92, pulseDiv: 1.06, waveHeal: 0.12, lives: 80,
      desc: "Inimigos mais rápidos, armados e menos ouro líquido.",
    },
    insane: {
      label: "Insano", color: "#ff8552",
      count: 1.78, hp: 2.65, dmg: 2.15, spd: 1.16, as: 1.12, armorAdd: 7, mrAdd: 0.12,
      gold: 0.42, xp: 0.48, bossCdMult: 0.84, pulseDiv: 1.14, waveHeal: 0.09, lives: 55,
      desc: "Enxames brutais com chefes extras e economia apertada!",
    },
    impossible: {
      label: "Impossível", color: "#ff4d6d",
      count: 2.45, hp: 4.8, dmg: 3.25, spd: 1.28, as: 1.18, armorAdd: 14, mrAdd: 0.2,
      gold: 0.26, xp: 0.3, bossCdMult: 0.72, pulseDiv: 1.22, waveHeal: 0.06, lives: 25,
      desc: "INFERNO: 4.8× HP, 3.25× Dano, +Arm/+RM, chefes extras e ouro/XP escassos!",
    },
  };

  function xpForLevel(lvl) {
    return Math.round(85 + (lvl - 1) * 62 + Math.pow(lvl - 1, 1.38) * 18);
  }

  class GameEngine {
    constructor(audio) {
      this.audio = audio;
      this.state = "menu"; // menu | playing | paused | victory | defeat
      this.gameMode = "enfos"; // enfos | survival
      this.difficulty = "normal";
      this.useAlly = false;
      this.speedMult = 1;
      this.shopOpen = false;
      this.infiniteMode = false;
      this.survivalTime = 0;
      this.bestSurvival = this.loadBestSurvival();

      this.time = 0;
      this.shake = 0;
      this.hitStop = 0;

      // Input state
      this.keys = {};
      this.mouseWorld = { x: W.GATE_X, y: 460 };
      this.mouseScreen = { x: 0, y: 0 };
      this.pendingSkill = null; // index 0..3 when awaiting point cast
      this.attackMovePending = false;
      this.rmbHeld = false;

      // Entities & FX
      this.isMultiplayer = false;
      this.hero = null;
      this.ally = null;
      this.heroes = [];
      this.enemies = [];
      this.summons = [];
      this.projectiles = [];
      this.zones = [];
      this.beams = [];
      this.rings = [];
      this.particles = [];
      this.texts = [];
      this.decals = [];
      this.runes = [];
      this.mines = [];
      this.moveMarker = null;

      this.nextId = 1;
      this.banner = null;

      // Wave state (Enfo's v3.8 continuous timed stacking waves!)
      this.round = 1;
      this.maxLives = 100;
      this.lives = 100;
      this._gold = 180;
      this.kills = 0;
      this.passiveGoldTimer = 0;
      this.runeTimer = 18;

      this.wavePhase = "prep"; // prep | spawning | break | final_clear
      this.prepTimer = 12;
      this.spawnQueue = [];
      this.spawnTimer = 0;
      this.pulseQueue = [];
      this.pulseTimer = 0;
      this.pulseIndex = 0;
      this.pulseTotal = 0;
      this.clogWarnCd = 0;
      this.clogTpCd = 0;
      this.clogTotalTeleported = 0;
      this.roundClearedBonusGiven = false;
      this.currentWave = null;
      this.victoryTriggered = false;

      // Persistent Ancestral Talent Tree (0..100 pts)
      this.talents = loadTalentState ? loadTalentState() : { earned: 0, alloc: {}, runs: 0 };
      this.talentBonus = aggregateTalentBonuses ? aggregateTalentBonuses(this.talents.alloc) : {};
      this.lastTalentReward = 0;
      this.talentAwardedThisRun = false;
    }

    get gold() {
      return this.hero && typeof this.hero.gold === "number" ? this.hero.gold : this._gold;
    }

    set gold(v) {
      if (this.hero) this.hero.gold = v;
      else this._gold = v;
    }

    getAllHeroes() {
      if (this.heroes && this.heroes.length) return this.heroes;
      const out = [];
      if (this.hero) out.push(this.hero);
      if (this.ally) out.push(this.ally);
      return out;
    }

    getHumanHeroes() {
      return this.getAllHeroes().filter((h) => !h.isAlly);
    }

    addGoldAll(amt) {
      const humans = this.getHumanHeroes();
      if (!humans.length) { this._gold += amt; return; }
      for (const h of humans) h.gold = (h.gold || 0) + amt;
    }

    isOpenArena() {
      return this.gameMode === "survival" || this.gameMode === "boss_rush" || this.gameMode === "pvp";
    }

    isPvp() {
      return this.gameMode === "pvp";
    }

    targetsFor(actor) {
      if (!this.isPvp()) return this.enemies;
      const team = actor && typeof actor.team === "number" ? actor.team : (this.hero ? this.hero.team : 0);
      return this.heroes.filter((hh) => hh.alive && hh.team !== team);
    }

    sameTeam(a, b) {
      if (!this.isPvp()) return true;
      return !a || !b || a.team === b.team;
    }

    getWorld() {
      return this.isOpenArena() ? U.SURVIVAL_WORLD : U.WORLD;
    }

    getWaveDef(round) {
      if (this.gameMode === "boss_rush") return getBossRushWave(round);
      return this.gameMode === "survival" ? getSurvivalWave(round) : getWave(round);
    }

    loadBestSurvival() {
      try {
        const raw = localStorage.getItem("enfos_best_survival");
        return raw ? JSON.parse(raw) : null;
      } catch (_) {
        return null;
      }
    }

    saveBestSurvival() {
      try {
        const cur = { time: Math.floor(this.survivalTime), round: this.round, kills: this.kills };
        if (!this.bestSurvival || cur.time > this.bestSurvival.time || (cur.time === this.bestSurvival.time && cur.round > this.bestSurvival.round)) {
          this.bestSurvival = cur;
          localStorage.setItem("enfos_best_survival", JSON.stringify(cur));
        }
      } catch (_) {}
    }

    startNewGame(classId, difficulty = "normal", useAlly = false, mode = this.gameMode) {
      this.gameMode = mode === "pvp" ? "pvp" : mode === "survival" ? "survival" : mode === "boss_rush" ? "boss_rush" : "enfos";
      const isOpen = this.isOpenArena();
      const isPvp = this.gameMode === "pvp";
      const isBossRush = this.gameMode === "boss_rush";
      this.difficulty = difficulty;
      this.useAlly = useAlly;
      this.speedMult = 1;
      this.shopOpen = false;
      this.infiniteMode = isOpen;
      this.victoryTriggered = false;
      this.time = 0;
      this.survivalTime = 0;
      this.shake = 0;
      this.pendingSkill = null;
      this.attackMovePending = false;

      const dm = DIFF_MULT[difficulty] || DIFF_MULT.normal;
      this.talentBonus = aggregateTalentBonuses ? aggregateTalentBonuses(this.talents.alloc) : {};
      this.lastTalentReward = 0;
      this.talentAwardedThisRun = false;
      this.maxLives = isOpen ? 1 : dm.lives;
      this.lives = this.maxLives;
      this._gold = (isPvp ? 1200 : isBossRush ? 520 : isOpen ? 240 : 185) + Math.round(this.talentBonus.startGold || 0);
      this.pvpScore = [0, 0];
      this.pvpTargetWins = 3;
      this.pvpPhase = "prep";
      this.pvpTimer = 4;
      this.pvpWinner = -1;
      this.kills = 0;
      this.round = 1;
      this.passiveGoldTimer = 0;
      this.runeTimer = isOpen ? 12 : 14;
      this.clogWarnCd = 0;
      this.clogTpCd = 0;
      this.clogTotalTeleported = 0;
      this.roundClearedBonusGiven = false;

      this.enemies = [];
      this.summons = [];
      this.projectiles = [];
      this.zones = [];
      this.beams = [];
      this.rings = [];
      this.particles = [];
      this.texts = [];
      this.decals = [];
      this.runes = [];
      this.mines = [];
      this.moveMarker = null;

      this.isMultiplayer = false;
      this.hero = this.createHero(classId, false, isPvp ? 420 : 700, isOpen ? 420 : 625);
      this.hero.team = 0;
      this.hero.gold = this._gold;
      this.hero.playerId = "local";
      this.hero.name = CLASSES.find((c) => c.id === classId).name;
      if (isPvp || isBossRush) {
        this.hero.level = isPvp ? 6 : 3;
        this.hero.skillPoints = isPvp ? 5 : 2;
        this.hero.xpNext = xpForLevel(this.hero.level);
        this.recalcStats(this.hero);
        this.hero.hp = this.hero.stats.maxHp;
        this.hero.mp = this.hero.stats.maxMp;
      }
      this.ally = null;
      this.heroes = [this.hero];
      if (isPvp) {
        const botChoices = CLASSES.filter((c) => c.id !== classId);
        const botCls = botChoices[Math.floor(Math.random() * botChoices.length)] || CLASSES[0];
        const bot = this.createHero(botCls.id, true, 980, 420);
        bot.team = 1; bot.isPvpBot = true;
        bot.name = `Bot ${botCls.name}`;
        bot.level = 6; bot.skillPoints = 5; bot.xpNext = xpForLevel(6);
        bot.gold = 1200;
        this.recalcStats(bot);
        bot.hp = bot.stats.maxHp; bot.mp = bot.stats.maxMp;
        this.heroes.push(bot);
        this.showBanner("⚔ DUELO PVP — ROUND 1", "Melhor de 5 (primeiro a 3 vitórias) · Compre itens [B]!", true, 3.6);
      } else if (useAlly) {
        const allyClass = classId === "paladin" ? "archer" : classId === "archer" ? "paladin" : (CLASS_MAP[classId].rangeType === "ranged" ? "paladin" : "pyromancer");
        this.ally = this.createHero(allyClass, true, isOpen ? 625 : 610, isOpen ? 420 : 615);
        this.ally.gold = 0;
        this.ally.name = "Aliado IA";
        if (isBossRush) {
          this.ally.level = 3;
          this.ally.skillPoints = 2;
          this.recalcStats(this.ally);
          this.ally.hp = this.ally.stats.maxHp;
          this.ally.mp = this.ally.stats.maxMp;
        }
        this.heroes.push(this.ally);
      }

      this.wavePhase = "prep";
      this.prepTimer = isBossRush ? 8 : isOpen ? 7 : 12;
      this.currentWave = this.getWaveDef(1);
      this.spawnQueue = [];
      this.pulseQueue = [];
      this.pulseIndex = 0;
      this.pulseTotal = 0;
      this.pulseTimer = 0;
      this.state = "playing";
      if (isBossRush) {
        this.spawnRune(U.SURVIVAL_WORLD.RUNE_SPOTS[0].x, U.SURVIVAL_WORLD.RUNE_SPOTS[0].y, 0);
        this.spawnRune(U.SURVIVAL_WORLD.RUNE_SPOTS[3].x, U.SURVIVAL_WORLD.RUNE_SPOTS[3].y, 3);
        this.showBanner("BOSS RUSH — APENAS CHEFES!", "Desvie das mecânicas · Use os 4 Altares · Morreu, acabou!", true, 4.0);
      } else if (isOpen) {
        this.spawnRune(U.SURVIVAL_WORLD.RUNE_SPOTS[0].x, U.SURVIVAL_WORLD.RUNE_SPOTS[0].y, 0);
        this.spawnRune(U.SURVIVAL_WORLD.RUNE_SPOTS[3].x, U.SURVIVAL_WORLD.RUNE_SPOTS[3].y, 3);
        this.showBanner("ARENA SURVIVAL — SOBREVIVA!", "Hordas infinitas de todos os lados · Runas nos Altares · Morreu, acabou!", true, 3.8);
      } else {
        this.showBanner("ROUND 1 — PREPARE-SE", `${this.currentWave.name} em breve · 40 rounds contínuos (estilo v3.8)!`, false, 3.6);
      }
      this.audio.play("wave");
    }

    startMultiplayerGame(players, difficulty = "normal", mode = "enfos") {
      // players: [{ id, name, classId }]
      const first = players[0] || { id: "p1", name: "Host", classId: "paladin" };
      this.startNewGame(first.classId, difficulty, false, mode);
      this.isMultiplayer = true;
      const isOpen = this.isOpenArena();
      const isPvp = this.gameMode === "pvp";
      const isBossRush = this.gameMode === "boss_rush";
      const startGold = isPvp ? 1200 : isBossRush ? 520 : isOpen ? 240 : 185;
      this.heroes = [];
      players.forEach((p, idx) => {
        const team = isPvp ? (idx % 2) : 0;
        const slotInTeam = Math.floor(idx / 2);
        const sx = isPvp ? (team === 0 ? 410 : 990) : (700 + Math.cos((idx / Math.max(1, players.length)) * Math.PI * 2) * (players.length > 1 ? 58 : 0));
        const sy = isPvp ? (340 + (slotInTeam % 4) * 58) : ((isOpen ? 420 : 625) + Math.sin((idx / Math.max(1, players.length)) * Math.PI * 2) * (players.length > 1 ? 32 : 0));
        const h = this.createHero(p.classId, false, sx, sy);
        h.playerId = p.id;
        h.name = p.name || CLASS_MAP[p.classId].name;
        h.slotIndex = idx;
        h.team = team;
        if (p.talentAlloc && aggregateTalentBonuses) {
          h.talentBonus = aggregateTalentBonuses(p.talentAlloc);
        } else {
          h.talentBonus = {};
        }
        h.gold = startGold + Math.round(h.talentBonus.startGold || 0);
        if (isPvp || isBossRush) {
          h.level = isPvp ? 6 : 3;
          h.skillPoints = isPvp ? 5 : 2;
          h.xpNext = xpForLevel(h.level);
        }
        this.recalcStats(h);
        h.hp = h.stats.maxHp;
        h.mp = h.stats.maxMp;
        this.heroes.push(h);
      });
      this.hero = this.heroes[0];
      this.ally = null;
      this.showBanner(
        isPvp ? `⚔ DUELO PVP (${players.length}P)` : `${players.length} JOGADORES — ${isBossRush ? "BOSS RUSH" : isOpen ? "SURVIVAL" : "ENFO'S"}`,
        isPvp ? "Time Azul vs Time Vermelho · Primeiro a 3 rounds!" : `Hordas escalonadas para ${players.length} heróis!`,
        isOpen,
        3.6
      );
    }

    applyPlayerCommand(playerId, cmd) {
      const targetHero = this.heroes.find((h) => h.playerId === playerId);
      if (!targetHero || !cmd) return;
      const prevHero = this.hero;
      this.hero = targetHero;
      try {
        if (cmd.type === "rmb") this.handleRightClick(cmd.x, cmd.y);
        else if (cmd.type === "attackMove") {
          targetHero.attackMove = true;
          targetHero.holding = false;
          targetHero.moveTarget = this.clampToArena(cmd.x, cmd.y);
          targetHero.attackTarget = this.findEnemyAt(cmd.x, cmd.y, 26);
        } else if (cmd.type === "stop") {
          targetHero.moveTarget = null;
          targetHero.attackTarget = null;
          targetHero.attackMove = false;
          targetHero.holding = true;
        } else if (cmd.type === "cast") {
          if (targetHero.alive) this.castAbility(targetHero, cmd.idx, cmd.x, cmd.y);
        } else if (cmd.type === "upgradeSkill") this.upgradeSkill(cmd.idx);
        else if (cmd.type === "buyItem") this.buyItem(cmd.itemId);
        else if (cmd.type === "fuseItems") this.fuseItems(cmd.fusionId, cmd.slotA, cmd.slotB);
        else if (cmd.type === "upgradeItem") this.upgradeItemSlot(cmd.slotIdx);
        else if (cmd.type === "sellItem") this.sellItemSlot(cmd.slotIdx);
        else if (cmd.type === "useItem") this.useItemSlot(cmd.slotIdx);
        else if (cmd.type === "upgradeAgh") this.upgradeAghanim();
        else if (cmd.type === "skipWave") this.startNextWaveEarly();
        else if (cmd.type === "pause") {
          if (this.state === "playing") this.state = "paused";
          else if (this.state === "paused") this.state = "playing";
        }
      } finally {
        this.hero = prevHero;
      }
    }

    getSnapshot(compact = false) {
      const roundStats = (st) => {
        if (!compact || !st) return st;
        const out = {};
        for (const k of Object.keys(st)) {
          const v = st[k];
          out[k] = typeof v === "number" ? Math.round(v * 100) / 100 : v;
        }
        return out;
      };
      const base = {
        state: this.state,
        gameMode: this.gameMode,
        difficulty: this.difficulty,
        infiniteMode: this.infiniteMode,
        time: Math.round(this.time * 100) / 100,
        survivalTime: Math.round(this.survivalTime * 10) / 10,
        shake: Math.round(this.shake * 10) / 10,
        round: this.round,
        wavePhase: this.wavePhase,
        prepTimer: Math.round(this.prepTimer * 10) / 10,
        pulseIndex: this.pulseIndex,
        pulseTotal: this.pulseTotal,
        spawnQueued: this.spawnQueue.length + this.pulseQueue.reduce((a, b) => a + b.length, 0),
        lives: this.lives,
        maxLives: this.maxLives,
        kills: this.kills,
        pvpScore: this.pvpScore || [0, 0],
        pvpTargetWins: this.pvpTargetWins || 3,
        pvpPhase: this.pvpPhase || "prep",
        pvpTimer: Math.round((this.pvpTimer || 0) * 10) / 10,
        pvpWinner: typeof this.pvpWinner === "number" ? this.pvpWinner : -1,
        banner: this.banner ? { title: this.banner.title, sub: this.banner.sub, boss: !!this.banner.boss } : null,
        currentWave: this.currentWave
          ? (compact && this.wavePhase !== "prep"
            ? { name: this.currentWave.name, boss: !!this.currentWave.boss }
            : { name: this.currentWave.name, boss: !!this.currentWave.boss, groups: this.currentWave.groups })
          : null,
        heroes: this.heroes.map((h) => ({
          id: h.id,
          playerId: h.playerId,
          name: h.name,
          classId: h.classId,
          isAlly: !!h.isAlly,
          team: h.team || 0,
          pvpKills: h.pvpKills || 0,
          pvpDeaths: h.pvpDeaths || 0,
          slotIndex: h.slotIndex || 0,
          x: Math.round(h.x),
          y: Math.round(h.y),
          r: h.r,
          facing: Math.round(h.facing * 100) / 100,
          walkAnim: Math.round(h.walkAnim * 10) / 10,
          attackAnim: Math.round(h.attackAnim * 100) / 100,
          castAnim: Math.round(h.castAnim * 100) / 100,
          hitFlash: Math.round(h.hitFlash * 100) / 100,
          spinTimer: Math.round((h.spinTimer || 0) * 100) / 100,
          alive: h.alive,
          respawnTimer: Math.round((h.respawnTimer || 0) * 10) / 10,
          deaths: h.deaths || 0,
          deathX: Math.round(h.deathX || 0),
          deathY: Math.round(h.deathY || 0),
          reviveProgress: Math.round((h.reviveProgress || 0) * 10) / 10,
          fusionTokens: h.fusionTokens || 0,
          hp: Math.round(h.hp),
          mp: Math.round(h.mp),
          shield: Math.round(h.shield || 0),
          level: h.level,
          xp: Math.round(h.xp),
          xpNext: h.xpNext,
          gold: Math.round(h.gold || 0),
          skillPoints: h.skillPoints,
          skillLevels: h.skillLevels,
          skillCds: h.skillCds.map((c) => Math.round(c * 10) / 10),
          aghLevel: h.aghLevel || 0,
          passiveCd: Math.round((h.passiveCd || 0) * 10) / 10,
          passiveStacks: h.passiveStacks || 0,
          inventory: h.inventory.map((s) => (s ? { id: s.id, lvl: s.lvl || 1, charges: s.charges || 0, cd: Math.round((s.cd || 0) * 10) / 10 } : null)),
          tomes: h.tomes,
          buffs: Object.fromEntries(Object.entries(h.buffs).filter(([, v]) => v && v.dur > 0).map(([k, v]) => [k, { dur: Math.round(v.dur * 10) / 10, label: v.label }])),
          stats: roundStats(h.stats),
        })),
      };
      if (compact) {
        base.c = 1;
        base.enemies = this.enemies.map((e) => {
          const fl = (e.hitFlash > 0 ? 1 : 0) | (e.stunTimer > 0 ? 2 : 0) | (e.rootTimer > 0 ? 4 : 0) | (e.slowTimer > 0 ? 8 : 0) | (e.armorShred > 0 ? 16 : 0);
          const defId = e.def ? e.def.id : (e.defId || "");
          const sg = e.spawnGlow > 0 ? Math.round(e.spawnGlow * 100) / 100 : 0;
          return sg > 0
            ? [e.id, defId, Math.round(e.x), Math.round(e.y), Math.round(e.hp), e.maxHp, Math.round(e.facing * 100) / 100, fl, sg]
            : [e.id, defId, Math.round(e.x), Math.round(e.y), Math.round(e.hp), e.maxHp, Math.round(e.facing * 100) / 100, fl];
        });
        base.summons = this.summons.map((s) => [
          s.id, s.kind, Math.round(s.x), Math.round(s.y), s.r, Math.round(s.hp), s.maxHp,
          s.color, Math.round(s.facing * 100) / 100, Math.round((s.walkAnim || 0) * 10) / 10, s.hitFlash > 0 ? 1 : 0,
        ]);
        base.projectiles = this.projectiles.slice(0, 80).map((p) => [
          p._pid || (p._pid = `p${this.nextId++}`),
          Math.round(p.x), Math.round(p.y), Math.round(p.vx), Math.round(p.vy),
          p.r, p.color, p.kind,
        ]);
        base.zones = this.zones.map((z) => [
          z._zid || (z._zid = `z${this.nextId++}`),
          Math.round(z.x), Math.round(z.y), z.r, z.kind, z.color,
          Math.round(z.dur * 100) / 100, z.maxDur, z.delay || 0,
        ]);
        base.beams = this.beams.slice(0, 36).map((b) => [
          Math.round(b.x1), Math.round(b.y1), Math.round(b.x2), Math.round(b.y2),
          b.color, b.w, Math.round(b.t * 100) / 100, b.maxT,
          (b.bolt ? 1 : 0) | (b.dashBolt ? 2 : 0) | (b.skyBolt ? 4 : 0) | (b.meteorTrail ? 8 : 0),
          b.seed || 1,
        ]);
        base.rings = this.rings.slice(0, 36).map((rg) => [
          Math.round(rg.x), Math.round(rg.y), Math.round(rg.r), rg.color,
          Math.round(rg.t * 100) / 100, rg.maxT,
        ]);
        base.particles = this.particles.slice(0, 55).map((pt) => [
          Math.round(pt.x), Math.round(pt.y), Math.round(pt.vx || 0), Math.round(pt.vy || 0),
          Math.round(pt.r * 10) / 10, pt.color, Math.round(pt.t * 100) / 100, pt.maxT,
        ]);
        base.texts = this.texts.slice(-32).map((tx) => [
          Math.round(tx.x), Math.round(tx.y), tx.text, tx.color, tx.size,
          Math.round(tx.t * 100) / 100, tx.maxT,
        ]);
        base.runes = this.runes.map((r) => [
          r._rid || (r._rid = `r${this.nextId++}`),
          Math.round(r.x), Math.round(r.y), r.color, r.type, Math.round(r.t * 10) / 10,
        ]);
        base.mines = this.mines.map((m) => [
          m._mid || (m._mid = `m${this.nextId++}`),
          Math.round(m.x), Math.round(m.y),
        ]);
        return base;
      }
      base.enemies = this.enemies.map((e) => ({
        id: e.id, defId: e.def ? e.def.id : (e.defId || ""), name: e.name, kind: e.kind, boss: e.boss,
        x: Math.round(e.x), y: Math.round(e.y), r: e.r,
        hp: Math.round(e.hp), maxHp: e.maxHp,
        color: e.color, accent: e.accent,
        facing: Math.round(e.facing * 100) / 100,
        hitFlash: Math.round((e.hitFlash || 0) * 100) / 100,
        stunTimer: Math.round((e.stunTimer || 0) * 100) / 100,
        rootTimer: Math.round((e.rootTimer || 0) * 100) / 100,
        slowTimer: Math.round((e.slowTimer || 0) * 100) / 100,
        armorShred: e.armorShred || 0,
        spawnGlow: Math.round((e.spawnGlow || 0) * 100) / 100,
      }));
      base.summons = this.summons.map((s) => ({
        id: s.id, kind: s.kind, x: Math.round(s.x), y: Math.round(s.y), r: s.r,
        hp: Math.round(s.hp), maxHp: s.maxHp, color: s.color,
        facing: Math.round(s.facing * 100) / 100,
        walkAnim: Math.round((s.walkAnim || 0) * 10) / 10,
        hitFlash: Math.round((s.hitFlash || 0) * 100) / 100,
      }));
      base.projectiles = this.projectiles.slice(0, 95).map((p) => ({
        _pid: p._pid || (p._pid = `p${this.nextId++}`),
        x: Math.round(p.x), y: Math.round(p.y), vx: Math.round(p.vx), vy: Math.round(p.vy),
        r: p.r, color: p.color, kind: p.kind,
      }));
      base.zones = this.zones.map((z) => ({
        _zid: z._zid || (z._zid = `z${this.nextId++}`),
        x: Math.round(z.x), y: Math.round(z.y), r: z.r, kind: z.kind, color: z.color,
        dur: Math.round(z.dur * 100) / 100, maxDur: z.maxDur, delay: z.delay || 0,
      }));
      base.beams = this.beams.slice(0, 40).map((b) => ({
        x1: Math.round(b.x1), y1: Math.round(b.y1), x2: Math.round(b.x2), y2: Math.round(b.y2),
        color: b.color, w: b.w, t: Math.round(b.t * 100) / 100, maxT: b.maxT,
        bolt: !!b.bolt, dashBolt: !!b.dashBolt, skyBolt: !!b.skyBolt, meteorTrail: !!b.meteorTrail, seed: b.seed || 1,
      }));
      base.rings = this.rings.slice(0, 45).map((rg) => ({
        x: Math.round(rg.x), y: Math.round(rg.y), r: Math.round(rg.r), color: rg.color,
        t: Math.round(rg.t * 100) / 100, maxT: rg.maxT,
      }));
      base.particles = this.particles.slice(0, 95).map((pt) => ({
        x: Math.round(pt.x), y: Math.round(pt.y), r: pt.r, color: pt.color,
        t: Math.round(pt.t * 100) / 100, maxT: pt.maxT,
      }));
      base.texts = this.texts.slice(-45).map((tx) => ({
        x: Math.round(tx.x), y: Math.round(tx.y), text: tx.text, color: tx.color,
        size: tx.size, t: Math.round(tx.t * 100) / 100, maxT: tx.maxT,
      }));
      base.runes = this.runes.map((r) => ({
        _rid: r._rid || (r._rid = `r${this.nextId++}`),
        x: Math.round(r.x), y: Math.round(r.y), color: r.color, type: r.type, t: Math.round(r.t * 10) / 10,
      }));
      base.mines = this.mines.map((m) => ({
        _mid: m._mid || (m._mid = `m${this.nextId++}`),
        x: Math.round(m.x), y: Math.round(m.y),
      }));
      return base;
    }

    createHero(classId, isAlly, x, y) {
      const cls = CLASS_MAP[classId];
      const h = {
        id: this.nextId++,
        classId,
        cls,
        isAlly,
        x, y,
        vx: 0, vy: 0,
        r: 20,
        facing: -Math.PI / 2,
        walkAnim: 0,
        attackAnim: 0,
        castAnim: 0,
        hitFlash: 0,

        level: 1,
        xp: 0,
        xpNext: xpForLevel(1),
        skillPoints: 0,
        skillLevels: [1, 0, 0, 0], // Start with Q Lv 1 ready to play!
        skillCds: [0, 0, 0, 0],

        tomes: { str: 0, agi: 0, int: 0, dmg: 0 },
        inventory: [
          { id: "hp_pot", charges: 2, cd: 0 },
          null, null, null, null, null,
        ],

        stats: {},
        hp: 300,
        mp: 150,
        alive: true,
        respawnTimer: 0,
        deaths: 0,
        deathX: 0,
        deathY: 0,
        reviveProgress: 0,
        fusionTokens: 0,
        shield: 0,
        shieldTimer: 0,
        invulnTimer: 0,
        attackCd: 0,

        // Movement / Orders
        moveTarget: null,
        attackTarget: null,
        attackMove: false,
        holding: false,

        // Active buffs
        buffs: {}, // key -> { dur, data }
        team: 0,
        dots: [],
        stunTimer: 0,
        rootTimer: 0,
        slowTimer: 0,
        slowPct: 0,
        armorShred: 0,
        armorShredTimer: 0,
        healCutTimer: 0,
        magicVuln: 0,
        magicVulnTimer: 0,
        allVuln: 0,
        allVulnTimer: 0,
        pvpKills: 0,
        pvpDeaths: 0,
        guaranteedCrits: 0,
        dash: null,
        bladeDance: null,
        spinTimer: 0,
        spinTick: 0,
        auraTick: 0,
        attackCounter: 0,
        aghLevel: 0,
        aghTimer: 6,
        aghAtkCounter: 0,
        passiveCd: 0,
        passiveTimer: 5,
        passiveStacks: 0,
        passiveCastCount: 0,
        passiveAtkCount: 0,
        stillTime: 0,
        lastPx: x,
        lastPy: y,
        aiBuyTimer: 8,
      };
      this.recalcStats(h);
      h.hp = h.stats.maxHp;
      h.mp = h.stats.maxMp;
      if (isAlly) {
        h.inventory = [null, null, null, null, null, null];
      }
      return h;
    }

    recalcStats(h) {
      const b = h.cls.base;
      const lvl = h.level - 1;
      const slots = h.inventory.filter(Boolean);

      let str = b.str + lvl * b.strGain + h.tomes.str;
      let agi = b.agi + lvl * b.agiGain + h.tomes.agi;
      let intel = b.int + lvl * b.intGain + h.tomes.int;
      let bonusHp = 0, bonusMp = 0, bonusArmor = 0, bonusMr = 0;
      let bonusDmg = h.tomes.dmg || 0, bonusAsPct = 0, bonusSpeed = 0;
      let hpRegen = 0, mpRegen = 0, hpRegenPct = 0;
      let lifesteal = 0, spellLifesteal = 0, spellAmp = 0, cdr = 0;
      let critChance = b.critChance || 0;
      let critMult = b.critMult || 1.75;
      let evasion = b.evasion || 0;
      let cleave = b.cleave || 0;
      let splash = b.splash || 0, armorShred = 0, onHitSlow = 0;
      let chainChance = 0, chainDmg = 0, burnAura = 0, thorns = 0;
      let ultAmp = 0, ultCdr = 0;
      let dmgMult = 1;
      // Item Upgrade Milestone passive counters!
      let seismicStacks = 0, executeBonus = 0;
      let arcaneEchoStacks = 0, spellCritChance = 0;
      let reactiveAegisStacks = 0, bastionStacks = 0, flatDr = 0;

      for (const slot of slots) {
        const it = ITEM_MAP[slot.id];
        if (!it) continue;
        const iLvl = slot.lvl || 1;
        const m = it.consumable ? 1 : getItemStatMult(iLvl, !!it.isFusion);
        const st = it.stats;
        if (st) {
          if (st.str) str += st.str * m;
          if (st.agi) agi += st.agi * m;
          if (st.int) intel += st.int * m;
          if (st.primaryBonus) {
            if (h.cls.primaryAttr === "STR") str += st.primaryBonus * m;
            else if (h.cls.primaryAttr === "AGI") agi += st.primaryBonus * m;
            else intel += st.primaryBonus * m;
          }
          if (st.hp) bonusHp += st.hp * m;
          if (st.mp) bonusMp += st.mp * m;
          if (st.armor) bonusArmor += st.armor * m;
          if (st.mr) bonusMr += st.mr * (1 + (iLvl - 1) * 0.25);
          if (st.dmg) bonusDmg += st.dmg * m;
          if (st.asPct) bonusAsPct += st.asPct * m;
          if (st.speed) bonusSpeed += st.speed * (1 + (iLvl - 1) * 0.16);
          if (st.hpRegen) hpRegen += st.hpRegen * m;
          if (st.mpRegen) mpRegen += st.mpRegen * m;
          if (st.hpRegenPct) hpRegenPct += st.hpRegenPct * (1 + (iLvl - 1) * 0.25);
          if (st.lifesteal) lifesteal += st.lifesteal * (1 + (iLvl - 1) * 0.2);
          if (st.spellLifesteal) spellLifesteal += st.spellLifesteal * (1 + (iLvl - 1) * 0.2);
          if (st.spellAmp) spellAmp += st.spellAmp * m;
          if (st.cdr) cdr += st.cdr * (1 + (iLvl - 1) * 0.14);
          if (st.critChance) {
            const cc = Math.min(0.65, st.critChance * (1 + (iLvl - 1) * 0.2));
            critChance = 1 - (1 - critChance) * (1 - cc);
          }
          if (st.critMult) critMult = Math.max(critMult, st.critMult + (iLvl - 1) * 0.22);
          if (st.evasion) {
            const ev = Math.min(0.55, st.evasion * (1 + (iLvl - 1) * 0.18));
            evasion = 1 - (1 - evasion) * (1 - ev);
          }
          if (st.cleaveBonus) cleave = Math.max(cleave, Math.min(0.95, st.cleaveBonus + (iLvl - 1) * 0.1));
          if (st.splashBonus) splash = Math.max(splash, Math.min(0.75, st.splashBonus + (iLvl - 1) * 0.08));
          if (st.armorShred) armorShred += st.armorShred * (1 + (iLvl - 1) * 0.35);
          if (st.onHitSlow) onHitSlow = Math.max(onHitSlow, Math.min(0.65, st.onHitSlow + (iLvl - 1) * 0.07));
          if (st.chainChance) {
            chainChance = Math.max(chainChance, Math.min(0.65, st.chainChance + (iLvl - 1) * 0.06));
            chainDmg = Math.max(chainDmg, (st.chainDmg || 140) * m);
          }
          if (st.burnAura) burnAura += st.burnAura * m;
          if (st.thorns) thorns += st.thorns * m;
          if (st.ultAmp) ultAmp += st.ultAmp * m;
          if (st.ultCdr) ultCdr += st.ultCdr * (1 + (iLvl - 1) * 0.14);
        }

        // Apply unlocked Upgrade Milestone Passives (Nv 2, 3, 4, 5)!
        const arch = getItemArchetype(it);
        if (arch === "damage") {
          if (iLvl >= 2) dmgMult *= 1.12;
          if (iLvl >= 3) seismicStacks += 1;
          if (iLvl >= 4) { critChance = 1 - (1 - critChance) * 0.9; lifesteal += 0.10; }
          if (iLvl >= 5) executeBonus += 0.50;
        } else if (arch === "magic") {
          if (iLvl >= 2) { spellAmp += 0.12; mpRegen += 4; }
          if (iLvl >= 3) arcaneEchoStacks += 1;
          if (iLvl >= 4) { cdr += 0.10; spellAmp += 0.14; }
          if (iLvl >= 5) spellCritChance = Math.min(0.65, spellCritChance + 0.25);
        } else if (arch === "defense") {
          if (iLvl >= 2) { bonusArmor += 6; hpRegen += 12; }
          if (iLvl >= 3) reactiveAegisStacks += 1;
          if (iLvl >= 4) { evasion = 1 - (1 - evasion) * 0.88; bonusMr += 0.12; }
          if (iLvl >= 5) { bastionStacks += 1; hpRegenPct += 0.025; flatDr = Math.min(0.45, flatDr + 0.14); }
        } else if (arch === "mythic") {
          if (iLvl >= 2) { dmgMult *= 1.18; bonusAsPct += 18; spellAmp += 0.18; }
          if (iLvl >= 3) { evasion = 1 - (1 - evasion) * 0.86; bonusArmor += 14; bonusMr += 0.14; lifesteal += 0.2; spellLifesteal += 0.2; }
          if (iLvl >= 4) { seismicStacks += 1; arcaneEchoStacks += 1; }
          if (iLvl >= 5) { executeBonus += 0.65; spellCritChance = Math.min(0.85, spellCritChance + 0.30); hpRegenPct += 0.03; flatDr = Math.min(0.62, flatDr + 0.18); }
        }
      }

      // Assassin E passive crit
      if (h.classId === "assassin" && h.skillLevels[2] > 0) {
        const el = h.skillLevels[2];
        const cc = (6 + el * 4) / 100;
        critChance = 1 - (1 - critChance) * (1 - cc);
        critMult = Math.max(critMult, (250 + el * 45) / 100);
      }

      // Dedicated Aghanim Slot Stats & Class-Specific Passive Bonuses (0..3)!
      let rangeBonus = 0;
      let speedMult = 1;

      // Innate Class Passive Static & Stack Bonuses (always active from Lv 1!)
      if (h.classId === "paladin") { bonusArmor += 5; bonusMr += 0.08; }
      else if (h.classId === "barbarian") { lifesteal += 0.10; }
      else if (h.classId === "assassin") { evasion = 1 - (1 - evasion) * 0.90; critChance = 1 - (1 - critChance) * 0.92; }
      else if (h.classId === "archer") { rangeBonus += 35; }
      else if (h.classId === "pyromancer") { spellAmp += 0.10; }
      else if (h.classId === "stormlord") { speedMult *= 1.10; }
      else if (h.classId === "necromancer" && h.passiveStacks > 0) { intel += h.passiveStacks; spellAmp += h.passiveStacks * 0.015; }
      else if (h.classId === "druid") { hpRegenPct += 0.012; mpRegen += 4; }
      else if (h.classId === "bard") { speedMult *= 1.10; bonusAsPct += 10; cdr += 0.05; }
      else if (h.classId === "templar") { flatDr = Math.min(0.65, flatDr + 0.08); thorns += 18; }
      else if (h.classId === "viking") {
        cleave = Math.max(cleave, 0.15); lifesteal += 0.06;
        const maxRef = (h.stats && h.stats.maxHp) || (b.hp + str * 20);
        const missPct = Math.max(0, 1 - h.hp / Math.max(1, maxRef));
        const steps = Math.min(10, Math.floor(missPct / 0.10));
        if (steps > 0) { dmgMult *= (1 + steps * 0.012); bonusArmor += steps * 0.8; }
      }
      else if (h.classId === "monk") { evasion = 1 - (1 - evasion) * 0.90; }
      else if (h.classId === "artillerist") { splash = Math.min(0.75, splash + 0.15); }
      else if (h.classId === "warlock_h") { spellLifesteal += 0.12; }
      else if (h.classId === "geomancer") {
        bonusArmor += 6; bonusMr += 0.10;
        if ((h.stillTime || 0) >= 0.6) { dmgMult *= 1.12; hpRegen += 15; }
      }
      else if (h.classId === "shaman_h") { spellAmp += 0.08; }
      // Persistent Ancestral Talent Tree Bonuses (per-hero in multiplayer, global in solo!)
      const tb = !h.isAlly ? (h.talentBonus || (!this.isMultiplayer ? this.talentBonus : null)) : null;
      if (tb) {
        str += tb.str || 0; agi += tb.agi || 0; intel += tb.int || 0;
        bonusHp += tb.hp || 0; bonusMp += tb.mp || 0;
        hpRegen += tb.hpRegen || 0; hpRegenPct += tb.hpRegenPct || 0; mpRegen += tb.mpRegen || 0;
        bonusDmg += tb.dmg || 0; dmgMult *= (1 + (tb.dmgPct || 0));
        bonusAsPct += tb.asPct || 0; speedMult *= (1 + (tb.msPct || 0)); bonusSpeed += tb.speed || 0;
        bonusArmor += tb.armor || 0; bonusMr += tb.mr || 0;
        if (tb.evasion > 0) evasion = 1 - (1 - evasion) * (1 - tb.evasion);
        thorns += tb.thorns || 0;
        flatDr = Math.min(0.65, flatDr + (tb.flatDr || 0));
        if (tb.critChance > 0) critChance = 1 - (1 - critChance) * (1 - tb.critChance);
        critMult += tb.critMult || 0;
        armorShred += tb.armorShred || 0;
        if (tb.cleave > 0) cleave += tb.cleave;
        if (tb.splash > 0) splash += tb.splash;
        executeBonus += tb.executeBonus || 0;
        spellAmp += tb.spellAmp || 0; cdr += tb.cdr || 0;
        spellLifesteal += tb.spellLifesteal || 0; ultAmp += tb.ultAmp || 0;
        spellCritChance = Math.min(0.75, spellCritChance + (tb.spellCritChance || 0));
        if (h.cls.rangeType === "ranged") rangeBonus += tb.rangeBonus || 0;
      }
      const agh = h.aghLevel || 0;
      if (agh > 0) {
        const attrAdd = agh === 1 ? 10 : agh === 2 ? 18 : 28;
        str += attrAdd; agi += attrAdd; intel += attrAdd;
        bonusHp += agh === 1 ? 150 : agh === 2 ? 280 : 450;
        bonusMp += agh === 1 ? 150 : agh === 2 ? 280 : 450;
        if (agh >= 2) ultCdr = Math.max(ultCdr, 0.15);
        if (agh >= 3) { ultCdr = Math.max(ultCdr, 0.25); ultAmp += 0.35; }

        if (h.classId === "paladin" && agh >= 1) { bonusArmor += 10; hpRegen += 25; }
        if (h.classId === "barbarian") {
          if (agh >= 1) { cleave = Math.max(cleave, 0.72); lifesteal += 0.15; }
          if (agh >= 2) {
            const missPct = Math.max(0, 1 - h.hp / Math.max(1, h.stats.maxHp || 500));
            dmgMult *= (1 + Math.min(0.4, Math.floor(missPct / 0.05) * 0.02));
          }
        }
        if (h.classId === "assassin") {
          if (agh >= 1) armorShred += 4;
          if (agh >= 2) { evasion = 1 - (1 - evasion) * 0.8; critChance = 1 - (1 - critChance) * 0.85; }
        }
        if (h.classId === "archer" && agh >= 2) {
          rangeBonus += 95; critChance = 1 - (1 - critChance) * 0.88; bonusAsPct += 25;
        }
        if (h.classId === "sniper" && agh >= 1) { rangeBonus += 110; armorShred += 5; }
        if (h.classId === "pyromancer" && agh >= 1) spellAmp += 0.22;
        if (h.classId === "stormlord") {
          if (agh >= 1) { chainChance = Math.max(chainChance, 0.25); chainDmg = Math.max(chainDmg, 190); }
          if (agh >= 2) { cdr += 0.18; spellAmp += 0.20; }
        }
        if (h.classId === "necromancer" && agh >= 1) { spellLifesteal += 0.22; spellAmp += 0.15; }
        if (h.classId === "druid" && agh >= 1) hpRegen += 35;
        if (h.classId === "cleric" && agh >= 1) { hpRegen += 30; mpRegen += 8; }
        if (h.classId === "bard" && agh >= 1) { cdr += 0.16; speedMult *= 1.14; }
        if (h.classId === "templar" && agh >= 1) { bonusArmor += 14; thorns += 28; }
        if (h.classId === "viking") {
          if (agh >= 1) cleave = Math.max(cleave, 0.64);
          if (agh >= 2) { dmgMult *= 1.16; lifesteal += 0.12; }
        }
        if (h.classId === "monk" && agh >= 1) { evasion = 1 - (1 - evasion) * 0.84; bonusAsPct += 20; }
        if (h.classId === "ranger" && agh >= 1) { rangeBonus += 75; critChance = 1 - (1 - critChance) * 0.85; }
        if (h.classId === "artillerist" && agh >= 1) { rangeBonus += 85; splash = Math.max(splash, 0.53); }
        if (h.classId === "warlock_h" && agh >= 1) { spellLifesteal += 0.20; spellAmp += 0.18; }
        if (h.classId === "geomancer" && agh >= 1) { bonusArmor += 12; thorns += 32; hpRegen += 18; }
        if (h.classId === "shaman_h" && agh >= 1) { spellAmp += 0.18; bonusAsPct += 18; }
      }

      // Active buffs
      for (const [k, bf] of Object.entries(h.buffs)) {
        if (!bf || bf.dur <= 0) continue;
        if (bf.hpBonus) bonusHp += bf.hpBonus;
        if (bf.strBonus) str += bf.strBonus;
        if (bf.armBonus) bonusArmor += bf.armBonus;
        if (bf.mrBonus) bonusMr += bf.mrBonus;
        if (bf.asPct) bonusAsPct += bf.asPct;
        if (bf.dmgBonus) bonusDmg += bf.dmgBonus;
        if (bf.dmgMult) dmgMult *= bf.dmgMult;
        if (bf.lsBonus) lifesteal += bf.lsBonus;
        if (bf.spellLsBonus) spellLifesteal += bf.spellLsBonus;
        if (bf.evaBonus) evasion = 1 - (1 - evasion) * (1 - bf.evaBonus);
        if (bf.msBonus) speedMult *= bf.msBonus;
        if (bf.mpRegen) mpRegen += bf.mpRegen;
        if (bf.hpRegen) hpRegen += bf.hpRegen;
        if (bf.rangeBonus) rangeBonus += bf.rangeBonus;
        if (bf.ccBonus) critChance = 1 - (1 - critChance) * (1 - bf.ccBonus);
        if (bf.cleave) cleave = Math.max(cleave, bf.cleave);
        if (bf.cdr) cdr += bf.cdr;
        if (k === "rune_dd") dmgMult *= 1.85;
        if (k === "rune_haste") { speedMult *= 1.38; bonusAsPct += 35; }
        if (k === "rune_arcane") { cdr += 0.35; mpRegen += 18; }
      }

      const primVal = h.cls.primaryAttr === "STR" ? str : h.cls.primaryAttr === "AGI" ? agi : intel;
      const totalDmg = (b.dmg + primVal * 1.15 + lvl * 2.1 + bonusDmg) * dmgMult;
      const maxHp = Math.round(b.hp + str * 20 + bonusHp);
      const maxMp = Math.round(b.mp + intel * 13 + bonusMp);
      const armor = b.armor + agi * 0.16 + bonusArmor;
      const mr = Math.min(0.75, b.mr + bonusMr);
      const attackSpeed = U.clamp(b.as * (1 + (agi * 1.05 + bonusAsPct) / 100), 0.45, 5.2);
      const speed = (b.speed + bonusSpeed) * speedMult;
      const effSpellAmp = intel * 0.0055 + spellAmp;

      h.stats = {
        str: Math.round(str),
        agi: Math.round(agi),
        int: Math.round(intel),
        maxHp, maxMp,
        hpRegen: 1.5 + str * 0.14 + hpRegen + maxHp * hpRegenPct,
        mpRegen: (1.2 + intel * 0.08 + mpRegen) * (h.classId === "shaman_h" ? 1.10 : 1),
        armor, mr,
        totalDmg: Math.round(totalDmg),
        as: attackSpeed,
        range: b.range + rangeBonus,
        speed: U.clamp(speed, 140, 480),
        spellAmp: effSpellAmp,
        cdr: Math.min(0.58, cdr),
        ultAmp,
        ultCdr: Math.min(0.4, ultCdr),
        critChance: Math.min(0.92, critChance),
        critMult,
        evasion: Math.min(0.78, evasion),
        lifesteal,
        spellLifesteal,
        cleave,
        splash,
        armorShred,
        onHitSlow,
        chainChance,
        chainDmg,
        burnAura,
        thorns,
        seismicStacks,
        executeBonus,
        arcaneEchoStacks,
        spellCritChance,
        reactiveAegisStacks,
        bastionStacks,
        flatDr,
      };
      h.hp = Math.min(h.hp, maxHp);
      h.mp = Math.min(h.mp, maxMp);
    }

    // ==================== CONTROLS ====================
    handleRightClick(wx, wy) {
      if (this.state !== "playing" || !this.hero.alive) return;
      if (this.pendingSkill !== null || this.attackMovePending) {
        this.pendingSkill = null;
        this.attackMovePending = false;
        return;
      }
      const enemy = this.findEnemyAt(wx, wy, 22);
      this.hero.holding = false;
      this.hero.attackMove = false;
      if (enemy) {
        this.hero.attackTarget = enemy;
        this.hero.moveTarget = null;
        this.moveMarker = { x: enemy.x, y: enemy.y, t: 0.45, color: "#ff5c5c" };
      } else {
        this.hero.attackTarget = null;
        this.hero.moveTarget = this.clampToArena(wx, wy);
        this.moveMarker = { x: this.hero.moveTarget.x, y: this.hero.moveTarget.y, t: 0.45, color: "#68f092" };
      }
    }

    handleLeftClick(wx, wy) {
      if (this.state !== "playing" || !this.hero.alive) return;
      if (this.pendingSkill !== null) {
        const idx = this.pendingSkill;
        this.pendingSkill = null;
        this.castAbility(this.hero, idx, wx, wy);
        return;
      }
      if (this.attackMovePending) {
        this.attackMovePending = false;
        this.hero.attackMove = true;
        this.hero.holding = false;
        this.hero.moveTarget = this.clampToArena(wx, wy);
        this.hero.attackTarget = this.findEnemyAt(wx, wy, 26);
        this.moveMarker = { x: wx, y: wy, t: 0.45, color: "#ff9b52" };
        return;
      }
      const enemy = this.findEnemyAt(wx, wy, 26);
      if (enemy) {
        this.hero.attackTarget = enemy;
        this.hero.moveTarget = null;
        this.hero.holding = false;
        this.moveMarker = { x: enemy.x, y: enemy.y, t: 0.35, color: "#ff6652" };
      } else {
        // Also allow friendly left-click ground attack-move for browser comfort?
        // Actually check rune pickup click
        const rune = this.runes.find((r) => U.dist(r.x, r.y, wx, wy) < 32);
        if (rune) {
          this.hero.moveTarget = { x: rune.x, y: rune.y };
          this.hero.attackTarget = null;
          this.moveMarker = { x: rune.x, y: rune.y, t: 0.45, color: rune.color };
        }
      }
    }

    handleKeyDown(key) {
      const k = key.toLowerCase();
      this.keys[k] = true;

      if (this.state === "menu") return;
      if (k === "b") {
        if (this.state === "playing" || this.state === "paused") {
          this.shopOpen = !this.shopOpen;
        }
        return;
      }
      if (k === "escape") {
        if (this.shopOpen) { this.shopOpen = false; return; }
        if (this.pendingSkill !== null || this.attackMovePending) {
          this.pendingSkill = null;
          this.attackMovePending = false;
          return;
        }
        if (this.state === "playing") this.state = "paused";
        else if (this.state === "paused") this.state = "playing";
        return;
      }
      if (k === "p") {
        if (this.state === "playing") this.state = "paused";
        else if (this.state === "paused") this.state = "playing";
        return;
      }
      if (this.state !== "playing" || this.shopOpen) return;

      const skillIdx = { q: 0, w: 1, e: 2, r: 3 }[k];
      if (skillIdx !== undefined) {
        this.triggerSkillKey(skillIdx);
        return;
      }
      if (k >= "1" && k <= "6") {
        this.useItemSlot(parseInt(k, 10) - 1);
        return;
      }
      if (k === "g") {
        this.upgradeAghanim();
        return;
      }
      if (k === "s") {
        this.hero.moveTarget = null;
        this.hero.attackTarget = null;
        this.hero.holding = true;
        return;
      }
      if (k === "a") {
        this.attackMovePending = true;
        this.pendingSkill = null;
        return;
      }
      if (k === " ") {
        if (this.wavePhase === "prep" || this.wavePhase === "break") this.startNextWaveEarly();
      }
    }

    handleKeyUp(key) {
      this.keys[key.toLowerCase()] = false;
    }

    triggerSkillKey(idx) {
      const h = this.hero;
      if (!h || !h.alive) return;
      const ab = h.cls.abilities[idx];
      const lvl = h.skillLevels[idx];
      if (lvl <= 0) {
        this.addText(h.x, h.y - 26, "Bloqueada", "#aab5c5", 13);
        this.audio.play("error");
        return;
      }
      if (h.skillCds[idx] > 0) {
        this.addText(h.x, h.y - 26, "Em recarga", "#ff9e85", 12);
        return;
      }
      const manaCost = ab.mana[lvl - 1];
      if (h.mp < manaCost) {
        this.addText(h.x, h.y - 26, "Sem Mana!", "#6bb8ff", 13);
        this.audio.play("error");
        return;
      }
      // Smart cast: cast immediately at mouse cursor if point-targeted, or self!
      if (ab.target === "self") {
        this.castAbility(h, idx, h.x, h.y);
      } else {
        this.castAbility(h, idx, this.mouseWorld.x, this.mouseWorld.y);
      }
    }

    selectSkillFromHud(idx) {
      const h = this.hero;
      if (!h || !h.alive) return;
      const ab = h.cls.abilities[idx];
      const lvl = h.skillLevels[idx];
      if (lvl <= 0 || h.skillCds[idx] > 0 || h.mp < ab.mana[lvl - 1]) {
        this.triggerSkillKey(idx);
        return;
      }
      if (ab.target === "self") {
        this.pendingSkill = null;
        this.castAbility(h, idx, h.x, h.y);
      } else {
        this.pendingSkill = this.pendingSkill === idx ? null : idx;
      }
    }

    upgradeSkill(idx) {
      const h = this.hero;
      if (!h || h.skillPoints <= 0) return false;
      const ab = h.cls.abilities[idx];
      const cur = h.skillLevels[idx];
      if (cur >= ab.maxLvl) return false;
      if (ab.ultimate) {
        const neededLvl = 6 + cur * 3; // Lv 6, 9, 12, 15, 18, 21, 24, 27, 30, 33
        if (h.level < neededLvl) {
          this.addText(h.x, h.y - 34, `Requer Lv ${neededLvl}`, "#ffd17a", 13);
          this.audio.play("error");
          return false;
        }
      }
      h.skillLevels[idx] += 1;
      h.skillPoints -= 1;
      this.recalcStats(h);
      this.spawnBurst(h.x, h.y, "#ffe47a", 12, 95);
      this.audio.play("buy");
      return true;
    }

    // ==================== SHOP & INVENTORY ====================
    getItemCost(itemId) {
      const it = ITEM_MAP[itemId];
      if (!it) return { cost: 99999, ownedComponents: [] };
      const tb = this.hero ? (this.hero.talentBonus || (!this.isMultiplayer ? this.talentBonus : null)) : this.talentBonus;
      const disc = 1 - Math.min(0.35, (tb && tb.shopDiscount) || 0);
      const effPrice = Math.max(10, Math.round(it.price * disc));
      if (!it.recipe || !it.recipe.length) return { cost: effPrice, ownedComponents: [] };

      const avail = this.hero.inventory.map((s, idx) => (s ? { id: s.id, lvl: s.lvl || 1, idx } : null)).filter(Boolean);
      const usedIdx = [];
      let discount = 0;

      for (const compId of it.recipe) {
        const found = avail.find((a) => a.id === compId && !usedIdx.includes(a.idx));
        if (found) {
          usedIdx.push(found.idx);
          discount += getItemTotalInvested(ITEM_MAP[compId], found.lvl);
        }
      }
      return {
        cost: Math.max(40, effPrice - discount),
        ownedComponents: usedIdx,
        discount,
      };
    }

    // ==================== PERSISTENT TALENT TREE API ====================
    upgradeTalent(nodeId) {
      if (!canUpgradeTalent) return { ok: false, reason: "Sistema indisponível" };
      const check = canUpgradeTalent(this.talents, nodeId);
      if (!check.ok) return check;
      this.talents.alloc[nodeId] = (this.talents.alloc[nodeId] || 0) + 1;
      saveTalentState(this.talents);
      this.talentBonus = aggregateTalentBonuses(this.talents.alloc);
      if (this.hero) this.recalcStats(this.hero);
      return { ok: true };
    }

    resetTalents() {
      if (this.state === "playing" || this.state === "paused") {
        return { ok: false, reason: "Saia da partida para resetar os talentos!" };
      }
      this.talents.alloc = {};
      saveTalentState(this.talents);
      this.talentBonus = aggregateTalentBonuses(this.talents.alloc);
      return { ok: true };
    }

    awardTalentPoints(victory = false) {
      if (this.talentAwardedThisRun || !computeEndgameTalentReward) return 0;
      this.talentAwardedThisRun = true;
      const gain = computeEndgameTalentReward({
        mode: this.gameMode, round: this.round, kills: this.kills,
        victory, difficulty: this.difficulty,
      });
      const prev = this.talents.earned || 0;
      const cap = MAX_TALENT_POINTS || 100;
      this.talents.earned = Math.min(cap, prev + gain);
      this.talents.runs = (this.talents.runs || 0) + 1;
      this.lastTalentReward = this.talents.earned - prev;
      saveTalentState(this.talents);
      return this.lastTalentReward;
    }

    buyItem(itemId) {
      const h = this.hero;
      const it = ITEM_MAP[itemId];
      if (!h || !it) return { ok: false, reason: "Item inválido" };

      // Redirect Cetro de Aghanim directly into the dedicated Aghanim Slot!
      if (itemId === "aghanim") return this.upgradeAghanim();

      const { cost, ownedComponents } = this.getItemCost(itemId);
      if (it.isFusion) {
        this.audio.play("error");
        return { ok: false, reason: "Use o botão FUNDIR com 2 itens Nv 5 + 1 Núcleo de Fusão!" };
      }
      if (this.gold < cost) {
        this.audio.play("error");
        return { ok: false, reason: "Ouro insuficiente" };
      }

      // Special Catalyst: Núcleo de Fusão (zero backpack slots!)
      if (it.fusionCatalyst) {
        this.gold -= cost;
        h.fusionTokens = (h.fusionTokens || 0) + 1;
        this.spawnRing(h.x, h.y, 130, "#d86bff", 0.65);
        this.spawnBurst(h.x, h.y, "#e6a8ff", 28, 175);
        this.addText(h.x, h.y - 42, `+1 Núcleo de Fusão! (${h.fusionTokens})`, "#e6a8ff", 17);
        this.audio.play("levelup");
        return { ok: true, tokens: h.fusionTokens };
      }

      // Instant tome
      if (it.instant) {
        this.gold -= cost;
        if (it.instantEffect.str) h.tomes.str += it.instantEffect.str;
        if (it.instantEffect.agi) h.tomes.agi += it.instantEffect.agi;
        if (it.instantEffect.int) h.tomes.int += it.instantEffect.int;
        if (it.instantEffect.dmg) h.tomes.dmg = (h.tomes.dmg || 0) + it.instantEffect.dmg;
        if (it.instantEffect.xp) this.gainXp(h, it.instantEffect.xp);
        this.recalcStats(h);
        this.spawnBurst(h.x, h.y, "#ffe066", 18, 120);
        this.addText(h.x, h.y - 36, `+${it.name}`, "#ffe585", 15);
        this.audio.play("combine");
        return { ok: true };
      }

      // Stackable consumable already in inventory
      if (it.stackable) {
        const existing = h.inventory.find((s) => s && s.id === itemId);
        if (existing) {
          this.gold -= cost;
          existing.charges += 1;
          this.audio.play("buy");
          return { ok: true };
        }
      }

      // Check slot space (after removing consumed recipe components!)
      const hasEmpty = h.inventory.some((s) => s === null) || ownedComponents.length > 0;
      if (!hasEmpty) {
        this.audio.play("error");
        return { ok: false, reason: "Mochila cheia (6/6)" };
      }

      this.gold -= cost;
      const combined = ownedComponents.length > 0;
      for (const idx of ownedComponents) h.inventory[idx] = null;
      const slotIdx = h.inventory.findIndex((s) => s === null);
      h.inventory[slotIdx] = { id: itemId, lvl: 1, charges: it.consumable ? 1 : 0, cd: 0 };

      this.recalcStats(h);
      if (combined) {
        this.spawnRing(h.x, h.y, 90, "#ffd859", 0.55);
        this.spawnBurst(h.x, h.y, "#ffe066", 22, 140);
        this.addText(h.x, h.y - 38, `FORJADO: ${it.name}!`, "#ffe47a", 16);
        this.audio.play("combine");
      } else {
        this.addText(h.x, h.y - 30, it.name, "#e8f0ff", 13);
        this.audio.play("buy");
      }
      return { ok: true };
    }

    upgradeAghanim() {
      const h = this.hero;
      if (!h) return { ok: false, reason: "Sem herói" };
      const cur = h.aghLevel || 0;
      if (cur >= 3) {
        this.audio.play("error");
        return { ok: false, reason: "Aghanim já está no Nível Máximo (3/3)" };
      }
      const cost = AGHANIM_COSTS[cur];
      if (this.gold < cost) {
        this.audio.play("error");
        return { ok: false, reason: "Ouro insuficiente" };
      }
      this.gold -= cost;
      h.aghLevel = cur + 1;
      this.recalcStats(h);
      h.hp = Math.min(h.stats.maxHp, h.hp + 180);
      h.mp = Math.min(h.stats.maxMp, h.mp + 180);
      const pList = AGHANIM_PASSIVES[h.classId] || [];
      const unlocked = pList[h.aghLevel - 1];
      this.spawnRing(h.x, h.y, 165, "#42c8ff", 0.72);
      this.spawnBurst(h.x, h.y, "#85e3ff", 32, 190);
      this.addText(h.x, h.y - 44, `AGHANIM ${h.aghLevel}/3: ${unlocked ? unlocked.name : "Evoluído"}!`, "#72dbff", 17);
      this.audio.play("levelup");
      return { ok: true, lvl: h.aghLevel };
    }

    fuseItems(fusionId, slotA, slotB) {
      const h = this.hero;
      const it = ITEM_MAP[fusionId];
      if (!h || !it || !it.isFusion) return { ok: false, reason: "Fusão inválida" };
      if ((h.fusionTokens || 0) < 1) {
        this.audio.play("error");
        return { ok: false, reason: "Compre um Núcleo de Fusão (10.000g) primeiro!" };
      }
      const a = parseInt(slotA, 10);
      const b = parseInt(slotB, 10);
      if (isNaN(a) || isNaN(b) || a === b || a < 0 || a > 5 || b < 0 || b > 5) {
        return { ok: false, reason: "Selecione 2 itens diferentes!" };
      }
      const sA = h.inventory[a];
      const sB = h.inventory[b];
      if (!sA || !sB) return { ok: false, reason: "Os 2 espaços precisam ter itens Nv 5!" };
      const iA = ITEM_MAP[sA.id];
      const iB = ITEM_MAP[sB.id];
      if (!iA || !iB || iA.consumable || iA.instant || iB.consumable || iB.instant || iA.isFusion || iB.isFusion) {
        return { ok: false, reason: "Use apenas equipamentos normais Nv 5 na fusão!" };
      }
      if ((sA.lvl || 1) < MAX_ITEM_LVL || (sB.lvl || 1) < MAX_ITEM_LVL) {
        return { ok: false, reason: "Ambos os itens precisam estar no Nível 5!" };
      }
      const archA = getItemArchetype(iA);
      const archB = getItemArchetype(iB);
      const [reqA, reqB] = it.fusionArch || ["damage", "damage"];
      const matches = (archA === reqA && archB === reqB) || (archA === reqB && archB === reqA);
      if (!matches) {
        return { ok: false, reason: `Requer 1 item ${reqA} + 1 item ${reqB} no Nv 5!` };
      }

      h.fusionTokens -= 1;
      h.inventory[a] = { id: fusionId, lvl: 1, charges: 0, cd: 0 };
      h.inventory[b] = null; // Both consumed; frees 1 backpack slot!
      this.recalcStats(h);
      this.spawnRing(h.x, h.y, 185, "#d86bff", 0.85);
      this.spawnRing(h.x, h.y, 120, "#ffe47a", 0.65);
      this.spawnBurst(h.x, h.y, "#e6a8ff", 40, 210);
      this.addText(h.x, h.y - 46, `★ FUSÃO MÍTICA: ${it.name}!`, "#e6a8ff", 18);
      this.audio.play("levelup");
      return { ok: true, slotIdx: a };
    }

    upgradeItemSlot(slotIdx) {
      const h = this.hero;
      const slot = h.inventory[slotIdx];
      if (!slot) return { ok: false, reason: "Slot vazio" };
      const it = ITEM_MAP[slot.id];
      if (!it || it.consumable || it.instant || it.fusionCatalyst) return { ok: false, reason: "Não aprimorável" };
      const curLvl = slot.lvl || 1;
      if (curLvl >= MAX_ITEM_LVL) return { ok: false, reason: "Nível máximo" };
      const cost = getItemUpgradeCost(it, curLvl);
      if (this.gold < cost) {
        this.audio.play("error");
        return { ok: false, reason: "Ouro insuficiente" };
      }

      this.gold -= cost;
      slot.lvl = curLvl + 1;
      this.recalcStats(h);
      this.spawnRing(h.x, h.y, slot.lvl === MAX_ITEM_LVL ? 140 : 95, slot.lvl === MAX_ITEM_LVL ? "#ffe466" : "#70e8ff", 0.55);
      this.spawnBurst(h.x, h.y, slot.lvl === MAX_ITEM_LVL ? "#ffe066" : "#8ce8ff", 22, 150);
      const badge = slot.lvl === MAX_ITEM_LVL ? `★ ${it.name} Nv 5 LENDÁRIO!` : `APRIMORADO: ${it.name} Nv ${slot.lvl}!`;
      this.addText(h.x, h.y - 40, badge, slot.lvl === MAX_ITEM_LVL ? "#ffe466" : "#8ce8ff", 16);
      this.audio.play(slot.lvl === MAX_ITEM_LVL ? "levelup" : "combine");
      return { ok: true, lvl: slot.lvl };
    }

    sellItemSlot(slotIdx) {
      const h = this.hero;
      const slot = h.inventory[slotIdx];
      if (!slot) return;
      const it = ITEM_MAP[slot.id];
      const invested = it.consumable ? it.price * Math.max(1, slot.charges) : getItemTotalInvested(it, slot.lvl || 1);
      const refund = Math.round(invested * 0.65);
      this.gold += refund;
      h.inventory[slotIdx] = null;
      this.recalcStats(h);
      this.addText(h.x, h.y - 28, `+${refund}g`, "#f5cb5c", 14);
      this.audio.play("coin");
    }

    useItemSlot(slotIdx) {
      const h = this.hero;
      if (!h || !h.alive) return;
      const slot = h.inventory[slotIdx];
      if (!slot) return;
      const it = ITEM_MAP[slot.id];
      if (!it.active) return;
      if (slot.cd > 0) return;

      const act = it.active;
      const itemMult = it.consumable ? 1 : getItemStatMult(slot.lvl || 1);
      if (act.type === "heal_hp") {
        this.healHero(h, act.amount);
        this.spawnBurst(h.x, h.y, "#ff667e", 14, 90);
        this.audio.play("heal");
      } else if (act.type === "heal_both") {
        this.healHero(h, act.hp);
        h.mp = Math.min(h.stats.maxMp, h.mp + act.mp);
        this.addText(h.x, h.y - 44, `+${act.mp} MP`, "#5cb8ff", 14);
        this.spawnRing(h.x, h.y, 92, "#ffe07d", 0.45);
        this.spawnBurst(h.x, h.y, "#ff8c66", 18, 120);
        this.audio.play("holy");
      } else if (act.type === "heal_mp") {
        h.mp = Math.min(h.stats.maxMp, h.mp + act.amount);
        this.addText(h.x, h.y - 30, `+${act.amount} MP`, "#5cb8ff", 14);
        this.spawnBurst(h.x, h.y, "#4aa3ff", 14, 90);
        this.audio.play("heal");
      } else if (act.type === "elixir_buff") {
        h.buffs.elixir = { dur: act.dur, asPct: 45, msBonus: 1.28, dmgBonus: 20, label: "Elixir" };
        this.spawnRing(h.x, h.y, 75, "#ffae42", 0.45);
        this.addText(h.x, h.y - 30, "Elixir Ativo!", "#ffca66", 14);
        this.audio.play("holy");
      } else if (act.type === "blademail") {
        h.buffs.blademail = { dur: act.dur, label: "Espinhos" };
        this.spawnRing(h.x, h.y, 70, "#ff6e6e", 0.45);
        this.addText(h.x, h.y - 30, "Lâmina de Espinhos!", "#ff9c9c", 14);
        this.audio.play("swing");
      } else if (act.type === "satanic") {
        h.buffs.satanic = { dur: act.dur, lsBonus: 1.1, label: "Satanic" };
        this.spawnRing(h.x, h.y, 78, "#ff3b5c", 0.5);
        this.addText(h.x, h.y - 30, "Satanic!", "#ff667e", 15);
        this.audio.play("shadow");
      } else if (act.type === "refresher") {
        h.skillCds = [0, 0, 0, 0];
        this.spawnRing(h.x, h.y, 120, "#5ef5a8", 0.6);
        this.spawnBurst(h.x, h.y, "#7cffba", 24, 150);
        this.addText(h.x, h.y - 34, "RECARGAS ZERADAS!", "#7cffba", 16);
        this.audio.play("combine");
      } else if (act.type === "phase_boots") {
        h.buffs.phase = { dur: act.dur, msBonus: 1.38, dmgBonus: Math.round(20 * itemMult), label: "Fase" };
        this.spawnRing(h.x, h.y, 72, "#c084ff", 0.4);
        this.addText(h.x, h.y - 30, "Botas de Fase!", "#d8b0ff", 14);
        this.audio.play("shadow");
      } else if (act.type === "madness") {
        h.buffs.madness = { dur: act.dur, asPct: 85, msBonus: 1.25, label: "Loucura" };
        this.spawnRing(h.x, h.y, 82, "#ff5c5c", 0.45);
        this.addText(h.x, h.y - 30, "Frenesi!", "#ff8a8a", 15);
        this.audio.play("swing");
      } else if (act.type === "armlet") {
        h.hp = Math.max(1, h.hp - 60);
        h.buffs.armlet = { dur: act.dur, dmgBonus: Math.round(38 * itemMult), strBonus: Math.round(22 * itemMult), asPct: 30, label: "Armlet" };
        this.spawnRing(h.x, h.y, 80, "#ff4d6a", 0.45);
        this.addText(h.x, h.y - 30, "Poder Profano!", "#ff8296", 15);
        this.audio.play("shadow");
      } else if (act.type === "arcane_boots") {
        const gain = Math.round(h.stats.maxMp * act.mpPct);
        h.mp = Math.min(h.stats.maxMp, h.mp + gain);
        h.buffs.arcane_ms = { dur: act.dur, msBonus: 1.2, label: "Arcana" };
        this.spawnRing(h.x, h.y, 92, "#5cb8ff", 0.45);
        this.addText(h.x, h.y - 30, `+${gain} MP`, "#78ccff", 15);
        this.audio.play("heal");
      } else if (act.type === "midas") {
        const dm = DIFF_MULT[this.difficulty] || DIFF_MULT.normal;
        const gGain = Math.round(act.gold * itemMult * dm.gold);
        const xpGain = Math.round(act.xp * itemMult);
        if (this.isMultiplayer && !this.isPvp()) {
          this.addGoldAll(gGain);
          for (const hh of this.getHumanHeroes()) this.gainXp(hh, xpGain);
        } else {
          h.gold = (h.gold || 0) + gGain;
          this.gainXp(h, xpGain);
        }
        this.spawnRing(h.x, h.y, 95, "#ffe066", 0.5);
        this.spawnBurst(h.x, h.y, "#ffe880", 20, 130);
        this.addText(h.x, h.y - 34, `MIDAS +${gGain}g!`, "#ffe066", 16);
        this.audio.play("coin");
      } else if (act.type === "veil_debuff") {
        this.spawnRing(h.x, h.y, act.radius, "#b86bff", 0.55);
        for (const e of this.enemies) {
          if (U.dist(h.x, h.y, e.x, e.y) <= act.radius + e.r) {
            e.magicVuln = Math.max(e.magicVuln, act.vuln);
            e.magicVulnTimer = Math.max(e.magicVulnTimer, act.dur);
          }
        }
        this.addText(h.x, h.y - 30, "Véu da Discórdia!", "#d4a8ff", 14);
        this.audio.play("shadow");
      } else if (act.type === "dagon") {
        const target = this.findNearestEnemy(h.x, h.y, act.range);
        if (!target) {
          this.audio.play("error");
          return;
        }
        const dmg = Math.round((act.baseDmg + h.stats.int * act.intMult) * itemMult);
        this.beams.push({ x1: h.x, y1: h.y, x2: target.x, y2: target.y, color: "#ff4d94", w: 10, t: 0.34, maxT: 0.34, bolt: true, seed: Math.random() * 999 });
        this.spawnRing(target.x, target.y, 70, "#ff4d94", 0.35);
        this.spawnBurst(target.x, target.y, "#ff99c2", 16, 150);
        this.damageEnemy(target, dmg, "magic", h);
        this.audio.play("lightning");
      } else if (act.type === "ethereal") {
        const target = this.findNearestEnemy(h.x, h.y, act.range);
        if (!target) {
          this.audio.play("error");
          return;
        }
        const dmg = Math.round((act.baseDmg + h.stats.int * act.intMult) * itemMult);
        this.beams.push({ x1: h.x, y1: h.y, x2: target.x, y2: target.y, color: "#75ffe0", w: 8, t: 0.32, maxT: 0.32, seed: Math.random() * 999 });
        this.spawnRing(target.x, target.y, 85, "#75ffe0", 0.4);
        this.damageEnemy(target, dmg, "magic", h);
        target.magicVuln = Math.max(target.magicVuln, act.vuln);
        target.magicVulnTimer = Math.max(target.magicVulnTimer, act.dur);
        this.audio.play("shadow");
      } else if (act.type === "shiva") {
        const dmg = Math.round((act.baseDmg + h.stats.int * act.intMult) * itemMult);
        this.spawnRing(h.x, h.y, act.radius, "#8ce8ff", 0.65);
        this.spawnBurst(h.x, h.y, "#d6f8ff", 28, 185);
        for (const e of this.enemies) {
          if (U.dist(h.x, h.y, e.x, e.y) <= act.radius + e.r) {
            this.damageEnemy(e, dmg, "magic", h);
            this.applySlow(e, 0.55, 4.0);
          }
        }
        this.addText(h.x, h.y - 34, "Nova de Shiva!", "#9eeeff", 15);
        this.audio.play("ice");
      } else if (act.type === "bloodstone") {
        h.buffs.bloodstone = { dur: act.dur, spellLsBonus: 0.6, label: "Pacto" };
        this.spawnRing(h.x, h.y, 92, "#ff4778", 0.5);
        this.addText(h.x, h.y - 32, "Pacto Sanguíneo!", "#ff7599", 15);
        this.audio.play("shadow");
      } else if (act.type === "mekansm") {
        const healAmt = Math.round(act.heal * itemMult);
        this.healHero(h, healAmt);
        h.buffs.mek = { dur: act.dur, armBonus: Math.round(act.arm * itemMult), label: "Mekansm" };
        if (this.ally && this.ally.alive) this.healHero(this.ally, healAmt);
        for (const s of this.summons) s.hp = Math.min(s.maxHp, s.hp + healAmt);
        this.spawnRing(h.x, h.y, 130, "#66ffd9", 0.55);
        this.audio.play("holy");
      } else if (act.type === "pipe_barrier") {
        const shAmt = Math.round(act.shield * itemMult);
        h.shield = Math.max(h.shield, shAmt);
        h.shieldTimer = Math.max(h.shieldTimer, act.dur);
        h.buffs.pipe = { dur: act.dur, mrBonus: act.mr, label: "Barreira" };
        this.spawnRing(h.x, h.y, 110, "#6bf29c", 0.5);
        this.addText(h.x, h.y - 32, `Escudo +${shAmt}`, "#7affb5", 15);
        this.audio.play("holy");
      } else if (act.type === "crimson_guard") {
        const shAmt = Math.round(act.shield * itemMult);
        h.shield = Math.max(h.shield, shAmt);
        h.shieldTimer = Math.max(h.shieldTimer, act.dur);
        h.buffs.crimson = { dur: act.dur, armBonus: Math.round(act.arm * itemMult), label: "Guarda" };
        this.spawnRing(h.x, h.y, 110, "#ff5c66", 0.5);
        this.addText(h.x, h.y - 32, `Guarda +${shAmt}`, "#ff8a92", 15);
        this.audio.play("holy");
      } else if (act.type === "bkb_shield") {
        const shAmt = Math.round(act.shield * itemMult);
        h.shield = Math.max(h.shield, shAmt);
        h.shieldTimer = Math.max(h.shieldTimer, act.dur);
        h.buffs.bkb = { dur: act.dur, mrBonus: 0.45, label: "BKB" };
        this.spawnRing(h.x, h.y, 120, "#ffe066", 0.55);
        this.addText(h.x, h.y - 34, "IMUNIDADE ARCANA!", "#ffe87a", 16);
        this.audio.play("holy");
      }

      slot.cd = it.cd || 1;
      if (it.consumable) {
        slot.charges -= 1;
        if (slot.charges <= 0) h.inventory[slotIdx] = null;
      }
      this.recalcStats(h);
    }

    // ==================== WAVES (Enfo's v3.8 Timed Stacking + Anti-Clog) ====================
    startNextWaveEarly() {
      if (this.state !== "playing" || (this.wavePhase !== "prep" && this.wavePhase !== "break")) return;
      const bonus = Math.max(0, Math.round(this.prepTimer * 4));
      if (bonus > 0) {
        if (this.isMultiplayer && !this.isPvp()) {
          this.addGoldAll(bonus);
          for (const hh of this.getHumanHeroes()) {
            if (hh.alive) this.addText(hh.x, hh.y - 42, `+${bonus}g Bônus!`, "#ffe066", 15);
          }
        } else {
          this.gold += bonus;
          this.addText(this.hero.x, this.hero.y - 42, `+${bonus}g Bônus!`, "#ffe066", 15);
        }
        this.audio.play("coin");
      }
      if (this.wavePhase === "break") this.round += 1;
      this.beginWave(this.round);
    }

    beginWave(round) {
      this.round = round;
      const isSurv = this.isOpenArena();
      const isBossRush = this.gameMode === "boss_rush";
      const world = this.getWorld();
      const dm = DIFF_MULT[this.difficulty] || DIFF_MULT.normal;
      const baseWave = this.getWaveDef(round);
      const pulses = baseWave.pulses || 5;
      const pulseInterval = Math.max(2.1, (baseWave.pulseInterval || 4.6) / (dm.pulseDiv || 1));

      // Scale monster count & HP cleanly by difficulty AND player count (for 2-8 player co-op!)
      const pCount = Math.max(1, this.getHumanHeroes().length);
      const mpHpScale = 1 + (pCount - 1) * 0.42;
      const mpCntScale = 1 + (pCount - 1) * 0.25;
      let extraBoss = 0;
      if (this.difficulty === "impossible") {
        extraBoss = isBossRush ? (round >= 4 ? 2 : 1) : isSurv ? (round >= 9 ? 2 : 1) : (round >= 30 ? 2 : round >= 10 ? 1 : 0);
      } else if (this.difficulty === "insane") {
        extraBoss = isBossRush ? (round >= 5 ? 1 : 0) : isSurv ? (round >= 9 ? 1 : 0) : (round >= 20 ? 1 : 0);
      }
      const scaledGroups = baseWave.groups.map((g) => {
        const isBoss = g.type.startsWith("boss");
        const count = isBoss
          ? g.count + extraBoss
          : Math.max(1, Math.round(g.count * (dm.count || 1) * mpCntScale));
        return { ...g, count };
      });
      this.currentWave = {
        ...baseWave,
        groups: scaledGroups,
        pulses,
        pulseInterval,
      };
      this.wavePhase = "spawning";
      this.roundClearedBonusGiven = false;

      // Build ordered pulse batches (all 8 sides in Survival/Boss Rush, 2 north portals in Enfo's!)
      const flat = [];
      let portalIdx = Math.floor(Math.random() * world.PORTALS.length);
      const maxLen = Math.max(...scaledGroups.map((g) => g.count));
      for (let i = 0; i < maxLen; i++) {
        for (const g of scaledGroups) {
          if (i < g.count) {
            flat.push({
              type: g.type,
              portal: g.type.startsWith("boss")
                ? (isSurv ? Math.floor(Math.random() * world.PORTALS.length) : (round % 2))
                : (portalIdx++ % world.PORTALS.length),
              flank: isSurv ? 0 : (Math.random() < 0.3 ? 1 : 0),
              hpScale: baseWave.hpScale * mpHpScale,
              dmgScale: baseWave.dmgScale,
            });
          }
        }
      }

      // Bosses arrive in Pulse 1 so they lead the wave!
      const bosses = flat.filter((e) => e.type.startsWith("boss"));
      const regulars = flat.filter((e) => !e.type.startsWith("boss"));
      this.pulseQueue = Array.from({ length: pulses }, () => []);
      bosses.forEach((b) => this.pulseQueue[0].push(b));
      regulars.forEach((r, idx) => {
        this.pulseQueue[idx % pulses].push(r);
      });

      this.pulseTotal = pulses;
      this.pulseIndex = 0;
      this.pulseTimer = 0.25;
      this.spawnQueue = [];
      this.spawnTimer = 0;
      for (const hh of this.getHumanHeroes()) {
        const tb = hh.talentBonus || (!this.isMultiplayer ? this.talentBonus : null);
        const wShield = (tb && tb.waveShield) || 0;
        if (wShield > 0 && hh.alive) {
          hh.shield = Math.max(hh.shield, Math.round(wShield));
          hh.shieldTimer = Math.max(hh.shieldTimer || 0, 8);
        }
      }

      const isBoss = !!this.currentWave.boss;
      if (isBossRush) {
        this.showBanner(
          `⚔ CHEFE ${round}: ${this.currentWave.name.split(" — ")[0]}`,
          this.currentWave.name.includes(" — ") ? `Mecânica: ${this.currentWave.name.split(" — ")[1]}` : `${flat.length} Chefes simultâneos na arena!`,
          true,
          3.8
        );
      } else if (isSurv) {
        this.showBanner(
          isBoss ? `⚠ HORDA ${round} — CHEFE EM CAMPO!` : `HORDA ${round}`,
          isBoss ? `${this.currentWave.name} · Cerco de todos os lados!` : `${flat.length} monstros avançando de todos os lados!`,
          isBoss,
          3.2
        );
      } else {
        this.showBanner(
          isBoss ? `⚠ ROUND ${round} — ${this.currentWave.name}` : `ROUND ${round} — ${this.currentWave.name}`,
          isBoss
            ? `Chefe + ${regulars.length} monstros em ${pulses} levas!`
            : `${flat.length} inimigos em ${pulses} levas · Hordas acumulam!`,
          isBoss,
          3.4
        );
      }
      this.audio.play(isBoss ? "boss" : "wave");
      if (isBoss) this.shake = Math.max(this.shake, 8);
    }

    spawnEnemy(entry) {
      const def = ENEMIES[entry.type];
      const dm = DIFF_MULT[this.difficulty] || DIFF_MULT.normal;
      const world = this.getWorld();
      const isSurv = this.isOpenArena();
      const hpScale = entry.hpScale != null ? entry.hpScale : (this.currentWave ? this.currentWave.hpScale : 1);
      const dmgScale = entry.dmgScale != null ? entry.dmgScale : (this.currentWave ? this.currentWave.dmgScale : 1);
      const portal = world.PORTALS[entry.portal % world.PORTALS.length];
      const path = isSurv ? [] : W.PATHS[(entry.portal % 2) * 2 + (def.boss ? 0 : entry.flank)];
      const hp = Math.round(def.hp * hpScale * dm.hp);
      const dmg = Math.round(def.dmg * dmgScale * dm.dmg);
      const offX = isSurv ? (portal.x < 100 ? 22 : portal.x > 1300 ? -22 : U.rand(-26, 26)) : U.rand(-26, 26);
      const offY = isSurv ? (portal.y < 0 ? 22 : portal.y > 800 ? -22 : U.rand(-22, 22)) : 18 + U.rand(-8, 12);

      const e = {
        id: this.nextId++,
        def,
        name: def.name,
        kind: def.kind,
        boss: !!def.boss,
        x: portal.x + offX,
        y: portal.y + offY,
        r: def.r,
        hp, maxHp: hp,
        armor: def.armor + (dm.armorAdd || 0) + (def.boss ? Math.round((dm.armorAdd || 0) * 0.6) : 0),
        armorShred: 0, armorShredTimer: 0,
        mr: Math.min(0.72, def.mr + (dm.mrAdd || 0)),
        magicVuln: 0, magicVulnTimer: 0,
        allVuln: 0, allVulnTimer: 0,
        healCutTimer: 0,
        baseSpeed: Math.round(def.speed * (dm.spd || 1)),
        dmg,
        range: def.range,
        as: def.as * (dm.as || 1),
        attackCd: U.rand(0.1, 0.5),
        gold: Math.max(1, Math.round(def.gold * dm.gold)),
        xp: Math.max(1, Math.round(def.xp * (dm.xp || 1))),
        lives: def.lives,
        color: def.color,
        accent: def.accent,
        path,
        wp: 1,
        facing: isSurv ? U.angle(portal.x, portal.y, world.CENTER_X, world.CENTER_Y) : Math.PI / 2,
        walkAnim: U.rand(0, 6),
        hitFlash: 0,
        stunTimer: 0,
        rootTimer: 0,
        slowPct: 0, slowTimer: 0,
        dots: [], // { dps, timer, type, owner }
        healCd: U.rand(3, 5.5),
        bossCd: U.rand(3.8, 5.2),
        spawnGlow: 0.45,
      };
      this.enemies.push(e);
      this.spawnRing(portal.x, portal.y, def.boss ? 68 : 34, def.boss ? "#ff4f6a" : "#b86bff", 0.35);
    }

    onWaveSpawningFinished() {
      const wave = this.currentWave;
      if (this.gameMode === "boss_rush") {
        this.wavePhase = "boss_fight";
        return;
      }
      const isSurv = this.gameMode === "survival";
      const dm = DIFF_MULT[this.difficulty] || DIFF_MULT.normal;
      const baseBonus = Math.round(wave.bonus * dm.gold);
      for (const hh of this.getHumanHeroes()) {
        const tb = hh.talentBonus || (!this.isMultiplayer ? this.talentBonus : null);
        const pBonus = Math.round(baseBonus * (1 + ((tb && tb.goldMult) || 0)));
        hh.gold = (hh.gold || 0) + pBonus;
        if (!hh.alive) continue;
        this.addText(hh.x, hh.y - 44, `${isSurv ? "Horda" : "Round"} ${this.round} Completo! +${pBonus}g`, "#ffe066", 16);
        this.healHero(hh, hh.stats.maxHp * (dm.waveHeal || 0.16));
        hh.mp = Math.min(hh.stats.maxMp, hh.mp + hh.stats.maxMp * ((dm.waveHeal || 0.16) * 1.4));
      }
      const bonusGold = baseBonus;
      this.audio.play("levelup");
      this.spawnRune();

      if (!isSurv && this.round >= TOTAL_ROUNDS && !this.infiniteMode) {
        this.wavePhase = "final_clear";
        this.showBanner("ROUND FINAL EM CAMPO!", "Elimine todos os monstros restantes para vencer!", true, 4.0);
        return;
      }

      this.wavePhase = "break";
      this.prepTimer = isSurv ? SURVIVAL_BREAK_DURATION : BREAK_DURATION;
      this.roundClearedBonusGiven = false;
      const next = this.getWaveDef(this.round + 1);
      this.showBanner(
        `${isSurv ? "HORDA" : "ROUND"} ${this.round} ENCERRADA (+${bonusGold}g)`,
        `Próx: ${isSurv ? "Horda" : "R"}${this.round + 1} (${next.name}) em ${this.prepTimer}s!`,
        false,
        3.0
      );
    }

    continueInfinite() {
      this.infiniteMode = true;
      this.round += 1;
      this.currentWave = getWave(this.round);
      this.wavePhase = "prep";
      this.prepTimer = 10;
      this.state = "playing";
      this.showBanner("MODO INFINITO ATIVADO!", `Sobreviva até onde aguentar! Round ${this.round}`, true, 3.4);
    }

    // ==================== UPDATE LOOP ====================
    update(rawDt) {
      if (this.state !== "playing") return;
      const dt = Math.min(0.05, rawDt) * this.speedMult;
      if (this.hitStop > 0) {
        this.hitStop -= dt;
        return;
      }
      this.time += dt;
      if (this.isOpenArena() && this.wavePhase !== "prep") {
        this.survivalTime += dt;
      }
      this.shake = Math.max(0, this.shake - dt * 28);

      if (this.banner) {
        this.banner.t -= dt;
        if (this.banner.t <= 0) this.banner = null;
      }
      if (this.moveMarker) {
        this.moveMarker.t -= dt;
        if (this.moveMarker.t <= 0) this.moveMarker = null;
      }

      // Passive gold trickle (scales DOWN with difficulty!)
      this.passiveGoldTimer += dt;
      if (this.passiveGoldTimer >= 1.5) {
        this.passiveGoldTimer -= 1.5;
        const dm = DIFF_MULT[this.difficulty] || DIFF_MULT.normal;
        const baseTick = Math.max(1, Math.round((3 + Math.floor(this.round * 0.6)) * dm.gold));
        for (const hh of this.getHumanHeroes()) {
          const tb = hh.talentBonus || (!this.isMultiplayer ? this.talentBonus : null);
          const pBonus = Math.round(((tb && tb.passiveGold) || 0) * 1.5);
          hh.gold = (hh.gold || 0) + baseTick + pBonus;
        }
      }

      // Periodic runes (Survival & Boss Rush keep up to 4 fixed Altar runes spawning faster!)
      const maxRunes = this.isOpenArena() ? 4 : 2;
      this.runeTimer -= dt;
      if (this.runeTimer <= 0 && this.runes.length < maxRunes) {
        this.runeTimer = this.isOpenArena() ? U.rand(11, 15) : U.rand(24, 34);
        this.spawnRune();
      }

      // Wave spawner & Enfo's v3.8 Anti-Clog check (or PvP Duel round manager!)
      if (this.isPvp()) {
        this.updatePvp(dt);
      } else {
        this.updateWaves(dt);
        this.updateAntiClog(dt);
      }

      // Update all heroes (supports 1..8 players + optional AI ally!)
      for (const hh of this.getAllHeroes()) this.updateHero(hh, dt);

      // Update summons
      this.updateSummons(dt);

      // Update enemies
      this.updateEnemies(dt);

      // Update mines, projectiles, zones, VFX
      this.updateMines(dt);
      this.updateProjectiles(dt);
      this.updateZones(dt);
      this.updateFX(dt);

      // Check rune pickup
      this.updateRunes(dt);
    }

    updateWaves(dt) {
      if (this.wavePhase === "prep") {
        this.prepTimer -= dt;
        if (this.prepTimer <= 0) {
          this.beginWave(this.round);
        }
      } else if (this.wavePhase === "spawning") {
        // Release pulsed portal batches every pulseInterval (just like v3.8's 5s spawn loop)
        if (this.pulseQueue.length > 0) {
          this.pulseTimer -= dt;
          if (this.pulseTimer <= 0) {
            const batch = this.pulseQueue.shift();
            this.pulseIndex += 1;
            batch.forEach((entry) => this.spawnQueue.push(entry));
            this.pulseTimer = this.currentWave.pulseInterval || 4.6;
          }
        }
        // Stagger creeps slightly inside each pulse for readable combat (cap active Survival hordes smoothly!)
        if (this.spawnQueue.length > 0) {
          this.spawnTimer -= dt;
          const cap = this.gameMode === "survival" ? SURVIVAL_MAX_ALIVE : 999;
          if (this.spawnTimer <= 0 && this.enemies.length < cap) {
            const entry = this.spawnQueue.shift();
            this.spawnEnemy(entry);
            this.spawnTimer = this.gameMode === "survival" ? 0.12 : 0.14;
          }
        }
        // Once all pulses finished spawning, immediately move to 10s break (stacking!)
        if (this.pulseQueue.length === 0 && this.spawnQueue.length === 0) {
          this.onWaveSpawningFinished();
        }
      } else if (this.wavePhase === "break") {
        // Reward fast clear if player wiped the arena during the break & stop stale attack-move wandering!
        if (!this.roundClearedBonusGiven && this.enemies.length === 0 && this.currentWave) {
          this.roundClearedBonusGiven = true;
          for (const hh of this.getHumanHeroes()) {
            hh.attackTarget = null;
            if (hh.attackMove) { hh.moveTarget = null; hh.attackMove = false; }
          }
          const dm = DIFF_MULT[this.difficulty] || DIFF_MULT.normal;
          const clearBonus = Math.round(this.currentWave.bonus * 0.5 * dm.gold);
          this.addGoldAll(clearBonus);
          this.addText(this.hero.x, this.hero.y - 62, `Arena Limpa! +${clearBonus}g`, "#6be090", 16);
          this.audio.play("coin");
        }
        this.prepTimer -= dt;
        if (this.prepTimer <= 0) {
          this.round += 1;
          this.beginWave(this.round);
        }
      } else if (this.wavePhase === "boss_fight") {
        if (this.enemies.length === 0 && this.spawnQueue.length === 0) {
          const dm = DIFF_MULT[this.difficulty] || DIFF_MULT.normal;
          const bonusGold = Math.round(this.currentWave.bonus * dm.gold);
          this.addGoldAll(bonusGold);
          for (const hh of this.getHumanHeroes()) {
            if (!hh.alive) continue;
            this.healHero(hh, hh.stats.maxHp * ((dm.waveHeal || 0.16) * 2.1));
            hh.mp = Math.min(hh.stats.maxMp, hh.mp + hh.stats.maxMp * ((dm.waveHeal || 0.16) * 2.6));
          }
          this.spawnRune();
          this.audio.play("levelup");
          this.wavePhase = "break";
          this.prepTimer = 8;
          this.roundClearedBonusGiven = true;
          const nxt = getBossRushWave(this.round + 1);
          this.showBanner(`CHEFE ${this.round} ABATIDO! (+${bonusGold}g)`, `Próximo: ${nxt.name} em 8s — compre itens [B]!`, false, 3.6);
        }
      } else if (this.wavePhase === "final_clear") {
        if (this.enemies.length === 0 && this.spawnQueue.length === 0 && !this.victoryTriggered) {
          this.victoryTriggered = true;
          this.awardTalentPoints(true);
          this.state = "victory";
          this.audio.play("victory");
        }
      }
    }

    updateAntiClog(dt) {
      if (this.isOpenArena()) return; // No life gate in Survival / Boss Rush mode!
      if (this.clogWarnCd > 0) this.clogWarnCd -= dt;
      if (this.clogTpCd > 0) this.clogTpCd -= dt;
      const count = this.enemies.length;
      if (count >= CLOG_WARN && this.clogWarnCd <= 0) {
        this.clogWarnCd = 16;
        this.showBanner(
          `⚠ ACÚMULO NA ARENA (${count}/${CLOG_LIMIT})`,
          "Elimine rápido! No limite, 5 monstros serão teleportados ao Portal!",
          true,
          3.4
        );
        this.audio.play("boss");
      }
      if (count >= CLOG_LIMIT && this.clogTpCd <= 0) {
        this.clogTpCd = 5.0;
        const pool = this.enemies.filter((e) => !e.boss && e.y < W.GATE_Y - 170);
        let moved = 0;
        for (let k = 0; k < CLOG_TELEPORT_COUNT && pool.length > 0; k++) {
          const idx = Math.floor(Math.random() * pool.length);
          const e = pool.splice(idx, 1)[0];
          this.spawnRing(e.x, e.y, 38, "#ff4fd8", 0.45);
          e.x = W.GATE_X + U.rand(-52, 52);
          e.y = W.GATE_Y - 130 + U.rand(-18, 18);
          e.wp = e.path.length - 1;
          e.stunTimer = 0;
          e.rootTimer = 0;
          this.spawnRing(e.x, e.y, 44, "#ff3b52", 0.55);
          this.spawnBurst(e.x, e.y, "#ff78e0", 8, 95);
          moved += 1;
        }
        if (moved > 0) {
          this.clogTotalTeleported += moved;
          this.shake = Math.max(this.shake, 7);
          this.showBanner(
            `⚠ ANTI-CLOG: ${moved} MONSTROS TELEPORTADOS!`,
            `Arena passou de ${CLOG_LIMIT} inimigos ativos!`,
            true,
            3.0
          );
          this.audio.play("life_lost");
        }
      }
    }

    updateHero(h, dt) {
      // Respawn handling (cumulative +1s penalty & 5s teammate corpse revive!)
      if (!h.alive) {
        if (this.isPvp()) return;
        const dx = h.deathX || h.x;
        const dy = h.deathY || h.y;
        const allyReviving = this.isMultiplayer && !h.isAlly && this.getHumanHeroes().some(
          (hh) => hh !== h && hh.alive && this.sameTeam(h, hh) && U.dist(hh.x, hh.y, dx, dy) <= 78
        );
        if (allyReviving) {
          h.reviveProgress = Math.min(5, (h.reviveProgress || 0) + dt);
          if (h.reviveProgress >= 5) {
            h.alive = true;
            h.reviveProgress = 0;
            h.x = dx; h.y = dy;
            h.hp = Math.round(h.stats.maxHp * 0.75);
            h.mp = Math.round(h.stats.maxMp * 0.75);
            h.invulnTimer = 2.2;
            h.moveTarget = null; h.attackTarget = null; h.attackMove = false;
            this.spawnRing(h.x, h.y, 115, "#7affc8", 0.6);
            this.spawnBurst(h.x, h.y, "#ffe47a", 24, 150);
            this.addText(h.x, h.y - 36, "Revivido pelo aliado!", "#7affc8", 16);
            this.audio.play("holy");
            return;
          }
        } else if (h.reviveProgress > 0) {
          h.reviveProgress = Math.max(0, h.reviveProgress - dt * 0.4);
        }
        h.respawnTimer -= dt;
        if (h.respawnTimer <= 0) {
          h.alive = true;
          h.reviveProgress = 0;
          const rx = this.isOpenArena() ? 700 : W.FOUNTAIN.x;
          const ry = this.isOpenArena() ? 420 : W.FOUNTAIN.y;
          h.x = rx + (h.isAlly ? -55 : 0);
          h.y = ry;
          h.hp = h.stats.maxHp;
          h.mp = h.stats.maxMp;
          h.invulnTimer = 2.0;
          h.moveTarget = null; h.attackTarget = null; h.attackMove = false;
          this.spawnRing(h.x, h.y, 95, "#7affb5", 0.5);
          this.addText(h.x, h.y - 34, "Renasceu!", "#7affb5", 16);
          this.audio.play("holy");
        }
        return;
      }

      // Tick cooldowns & buffs
      for (let i = 0; i < 4; i++) h.skillCds[i] = Math.max(0, h.skillCds[i] - dt);
      for (const s of h.inventory) if (s && s.cd > 0) s.cd = Math.max(0, s.cd - dt);
      if (h.passiveCd > 0) h.passiveCd = Math.max(0, h.passiveCd - dt);
      if (h.classId === "geomancer") {
        const moved = Math.hypot(h.x - (h.lastPx !== undefined ? h.lastPx : h.x), h.y - (h.lastPy !== undefined ? h.lastPy : h.y));
        const prevFort = (h.stillTime || 0) >= 0.6;
        h.stillTime = moved < 1.5 ? Math.min(5, (h.stillTime || 0) + dt) : 0;
        h.lastPx = h.x; h.lastPy = h.y;
        const nowFort = h.stillTime >= 0.6;
        if (nowFort !== prevFort) this.recalcStats(h);
      }
      h.attackCd = Math.max(0, h.attackCd - dt);
      h.attackAnim = Math.max(0, h.attackAnim - dt * 5);
      h.castAnim = Math.max(0, h.castAnim - dt * 4);
      h.hitFlash = Math.max(0, h.hitFlash - dt * 5);
      h.invulnTimer = Math.max(0, h.invulnTimer - dt);
      if (h.armorShredTimer > 0) { h.armorShredTimer -= dt; if (h.armorShredTimer <= 0) h.armorShred = 0; }
      if (h.magicVulnTimer > 0) { h.magicVulnTimer -= dt; if (h.magicVulnTimer <= 0) h.magicVuln = 0; }
      if (h.allVulnTimer > 0) { h.allVulnTimer -= dt; if (h.allVulnTimer <= 0) h.allVuln = 0; }
      if (h.slowTimer > 0) { h.slowTimer -= dt; if (h.slowTimer <= 0) h.slowPct = 0; }
      if (h.dots && h.dots.length) {
        for (let di = h.dots.length - 1; di >= 0; di--) {
          const dot = h.dots[di];
          dot.timer -= dt;
          dot.acc = (dot.acc || 0) + dt;
          if (dot.acc >= 0.4) {
            dot.acc -= 0.4;
            this.damageEnemy(h, dot.dps * 0.4, dot.type === "poison" ? "pure" : "magic", dot.owner, false, true);
          }
          if (dot.timer <= 0) h.dots.splice(di, 1);
        }
        if (!h.alive) return;
      }
      if (h.stunTimer > 0) { h.stunTimer -= dt; return; }
      if (h.rootTimer > 0) { h.rootTimer -= dt; h.moveTarget = null; }

      if (h.shieldTimer > 0) {
        h.shieldTimer -= dt;
        if (h.shieldTimer <= 0) h.shield = 0;
      }

      let buffsChanged = false;
      for (const [k, bf] of Object.entries(h.buffs)) {
        bf.dur -= dt;
        if (bf.dur <= 0) {
          delete h.buffs[k];
          if (k === "bloodBoil" || k === "elfFocus") h.passiveStacks = 0;
          buffsChanged = true;
        }
      }
      if (buffsChanged) this.recalcStats(h);

      // Fountain healing (only in Enfo's mode — Survival / Boss Rush use Rune Altars & regen/items!)
      const inFountain = !this.isOpenArena() && U.dist(h.x, h.y, W.FOUNTAIN.x, W.FOUNTAIN.y) <= W.FOUNTAIN.r;
      const hpR = h.stats.hpRegen + (inFountain ? h.stats.maxHp * 0.14 : 0);
      const mpR = h.stats.mpRegen + (inFountain ? h.stats.maxMp * 0.18 : 0);
      h.hp = Math.min(h.stats.maxHp, h.hp + hpR * dt);
      h.mp = Math.min(h.stats.maxMp, h.mp + mpR * dt);

      // Radiance / Frost Armor / Paladin Shield aura ticks
      h.auraTick -= dt;
      if (h.auraTick <= 0) {
        h.auraTick = 0.5;
        if (h.stats.burnAura > 0) {
          for (const e of this.enemies) {
            if (U.dist(h.x, h.y, e.x, e.y) <= 215 + e.r) {
              this.damageEnemy(e, h.stats.burnAura * 0.5, "magic", h, false, true);
            }
          }
        }
        // Defense Nv 5 Milestone Passive: Bastião Imortal!
        if (h.stats.bastionStacks > 0) {
          this.spawnRing(h.x, h.y, 175, "#ffe47a", 0.35);
          for (const e of this.enemies) {
            if (U.dist(h.x, h.y, e.x, e.y) <= 175 + e.r) {
              this.damageEnemy(e, 55 * h.stats.bastionStacks, "magic", h, false, true);
            }
          }
        }
        if (h.buffs.aegis) {
          const v = h.buffs.aegis.vals;
          this.healHero(h, v.heal * 0.5, false);
          this.spawnRing(h.x, h.y, 145, "#ffe485", 0.35);
          for (const e of this.enemies) {
            if (U.dist(h.x, h.y, e.x, e.y) <= 145 + e.r) {
              this.damageEnemy(e, v.dps * 0.5, "magic", h);
            }
          }
        }
        if (h.buffs.frostArmor) {
          for (const e of this.enemies) {
            if (U.dist(h.x, h.y, e.x, e.y) <= 130 + e.r) {
              this.applySlow(e, 0.35, 1.5);
              this.damageEnemy(e, 14 + h.stats.int * 0.4, "magic", h, false, true);
            }
          }
        }
        // Dedicated Aghanim Continuous Auras!
        const agh = h.aghLevel || 0;
        if (agh >= 1 && h.classId === "cryomancer") {
          for (const e of this.enemies) {
            if (U.dist(h.x, h.y, e.x, e.y) <= 220 + e.r) this.applySlow(e, 0.35, 1.2);
          }
        }
        if (agh >= 3 && h.classId === "necromancer") {
          this.spawnRing(h.x, h.y, 200, "#7aff52", 0.32);
          for (const e of this.enemies) {
            if (U.dist(h.x, h.y, e.x, e.y) <= 200 + e.r) {
              e.healCutTimer = 1.5;
              this.damageEnemy(e, (85 + h.stats.int * 1.8) * 0.5, "pure", h, false, true);
            }
          }
        }
        if (agh >= 1 && h.classId === "cleric") {
          for (const hh of this.getAllHeroes()) {
            if (hh.id !== h.id && hh.alive && U.dist(h.x, h.y, hh.x, hh.y) <= 440) {
              this.healHero(hh, 15, false);
              hh.mp = Math.min(hh.stats.maxMp, hh.mp + 4);
            }
          }
        }
        if (agh >= 3 && h.classId === "warlock_h") {
          this.spawnRing(h.x, h.y, 195, "#ff4da6", 0.32);
          for (const e of this.enemies) {
            if (U.dist(h.x, h.y, e.x, e.y) <= 195 + e.r) {
              this.damageEnemy(e, (75 + h.stats.int * 1.6) * 0.5, "pure", h, false, true);
            }
          }
        }
        if (h.buffs.valhalla) {
          const dps = h.buffs.valhalla.dps || 60;
          this.spawnRing(h.x, h.y, 165, "#7ddbff", 0.3);
          for (const e of this.enemies) {
            if (U.dist(h.x, h.y, e.x, e.y) <= 165 + e.r) {
              this.applySlow(e, 0.45, 1.3);
              this.damageEnemy(e, dps * 0.5, "magic", h, false, true);
            }
          }
        }
        if (h.buffs.stormShield) {
          const sdps = h.buffs.stormShield.dmg || 45;
          this.spawnRing(h.x, h.y, 155, "#66f5e8", 0.28);
          for (const e of this.enemies) {
            if (U.dist(h.x, h.y, e.x, e.y) <= 155 + e.r) {
              this.damageEnemy(e, sdps * 0.5, "magic", h, false, true);
            }
          }
        }
        // Innate Class Passive Ally Auras (Bard 360px, Templar 320px — respects teams in PvP!)
        if (h.classId === "bard") {
          for (const hh of this.getAllHeroes()) {
            if (hh === h || !hh.alive || !this.sameTeam(h, hh)) continue;
            if (U.dist(h.x, h.y, hh.x, hh.y) <= 360) {
              const had = !!hh.buffs.bardAura;
              hh.buffs.bardAura = { dur: 1.1, msBonus: 1.10, asPct: 10, cdr: 0.05 };
              if (!had) this.recalcStats(hh);
            }
          }
        } else if (h.classId === "templar") {
          for (const hh of this.getAllHeroes()) {
            if (hh === h || !hh.alive || !this.sameTeam(h, hh)) continue;
            if (U.dist(h.x, h.y, hh.x, hh.y) <= 320) {
              const had = !!hh.buffs.templarAura;
              hh.buffs.templarAura = { dur: 1.1, armBonus: 5 };
              if (!had) this.recalcStats(hh);
            }
          }
        }
      }

      // Innate Cleric Passive: Aura da Compaixão (every 5s!)
      if (h.classId === "cleric") {
        h.passiveTimer = (h.passiveTimer !== undefined ? h.passiveTimer : 5) - dt;
        if (h.passiveTimer <= 0) {
          h.passiveTimer = 5;
          this.healTeam(h, 30 + h.stats.int * 0.8, false, 440);
          this.restoreTeamManaCd(h, 12, 0, false, 440);
          this.spawnRing(h.x, h.y, 180, "#ffe999", 0.48);
        }
      }

      // Dedicated Aghanim Periodic Triggers (Paladin 3, Cryomancer 3, Druid 3, Cleric 3, Bard 3, Templar 3, Ranger 3)
      if ((h.aghLevel || 0) >= 3) {
        h.aghTimer = (h.aghTimer || 8) - dt;
        if (h.aghTimer <= 0) {
          if (h.classId === "paladin") {
            h.aghTimer = 8;
            h.shield = Math.max(h.shield, Math.round(h.stats.maxHp * 0.22));
            h.shieldTimer = 6;
            this.healHero(h, h.stats.maxHp * 0.12);
            this.spawnRing(h.x, h.y, 130, "#ffe478", 0.5);
          } else if (h.classId === "cryomancer") {
            h.aghTimer = 7;
            this.spawnRing(h.x, h.y, 210, "#85e3ff", 0.55);
            for (const e of this.enemies) {
              if (U.dist(h.x, h.y, e.x, e.y) <= 210 + e.r) {
                e.stunTimer = Math.max(e.stunTimer, 1.6);
                this.damageEnemy(e, 140 + h.stats.int * 2.5, "magic", h, false, true);
              }
            }
          } else if (h.classId === "druid") {
            h.aghTimer = 10;
            this.spawnSummon("treant", h, h.x + U.rand(-35, 35), h.y - 40, Math.round(380 + h.stats.int * 10), Math.round(32 + h.stats.int * 1.3), 18);
            this.spawnRing(h.x, h.y, 145, "#69f07a", 0.5);
          } else if (h.classId === "cleric") {
            h.aghTimer = 9;
            this.shieldTeam(h, Math.round(h.stats.maxHp * 0.2), 6);
            this.healTeam(h, Math.round(h.stats.maxHp * 0.14), true);
            this.spawnRing(h.x, h.y, 190, "#fff09e", 0.55);
          } else if (h.classId === "bard") {
            h.aghTimer = 10;
            this.buffTeam(h, "bardConcert", { dur: 4, asPct: 28, dmgMult: 1.2, label: "Concerto" });
            this.spawnRing(h.x, h.y, 210, "#ff8ce0", 0.55);
          } else if (h.classId === "templar") {
            h.aghTimer = 9;
            this.shieldTeam(h, Math.round(h.stats.maxHp * 0.22), 5.5, 420);
            this.spawnRing(h.x, h.y, 180, "#85c2ff", 0.5);
          } else if (h.classId === "ranger") {
            h.aghTimer = 11;
            this.spawnSummon("spirit_wolf", h, h.x + U.rand(-35, 35), h.y - 35, Math.round(300 + h.stats.agi * 7), Math.round(30 + h.stats.agi * 1.15), 18);
            this.spawnRing(h.x, h.y, 130, "#75ff9c", 0.45);
          } else {
            h.aghTimer = 8;
          }
        }
      }

      // Barbarian spin (Q)
      if (h.spinTimer > 0) {
        h.spinTimer -= dt;
        h.facing += dt * 18;
        h.spinTick -= dt;
        if (h.spinTick <= 0) {
          h.spinTick = 0.25;
          const dps = h.spinDps || 60;
          for (const e of this.enemies) {
            if (U.dist(h.x, h.y, e.x, e.y) <= 130 + e.r) {
              this.damageEnemy(e, dps * 0.25, "phys", h, false, true);
            }
          }
          this.spawnRing(h.x, h.y, 128, "#ff8b5c", 0.22);
        }
      }

      // Active Dash (Paladin E / Barbarian E / Archer E)
      if (h.dash) {
        h.dash.t += dt;
        const p = U.clamp(h.dash.t / h.dash.dur, 0, 1);
        h.x = U.lerp(h.dash.sx, h.dash.tx, p);
        h.y = U.lerp(h.dash.sy, h.dash.ty, p);
        if (p >= 1) {
          this.resolveArenaCollisions(h);
          const cb = h.dash.onArrive;
          h.dash = null;
          if (cb) cb();
        }
        return;
      }

      // Assassin Blade Dance (R)
      if (h.bladeDance) {
        const bd = h.bladeDance;
        bd.tick -= dt;
        h.invulnTimer = 0.2;
        if (bd.tick <= 0 && bd.left > 0) {
          bd.tick = 0.14;
          const candidates = this.targetsFor(h).filter((e) => U.dist(bd.cx, bd.cy, e.x, e.y) <= bd.radius + e.r);
          if (candidates.length === 0) {
            h.bladeDance = null;
          } else {
            const target = U.pick(candidates);
            h.x = target.x + U.rand(-28, 28);
            h.y = target.y + U.rand(-28, 28);
            h.facing = U.angle(h.x, h.y, target.x, target.y);
            this.damageEnemy(target, bd.perHit, "fine", h, true);
            this.spawnBurst(target.x, target.y, "#df9eff", 8, 120);
            this.beams.push({
              x1: target.x - Math.cos(h.facing) * 35, y1: target.y - Math.sin(h.facing) * 35,
              x2: target.x + Math.cos(h.facing) * 35, y2: target.y + Math.sin(h.facing) * 35,
              color: "#f0c8ff", w: 5, t: 0.18, maxT: 0.18,
            });
            this.audio.play("swing");
            bd.left -= 1;
            if (bd.left <= 0) h.bladeDance = null;
          }
        }
        return;
      }

      // AI Ally brain
      if (h.isAlly) {
        this.updateAllyAI(h, dt);
        return;
      }

      // Pure Dota 2 Mouse Movement (never wanders when shop is open or right-click released!)
      if (this.rmbHeld && !this.shopOpen && this.pendingSkill === null && !this.attackMovePending) {
        const dest = this.clampToArena(this.mouseWorld.x, this.mouseWorld.y);
        if (!h.attackTarget) {
          h.moveTarget = dest;
          h.holding = false;
          h.attackMove = false;
        }
      }
      // Stop stale attack-move when arena is empty!
      if (!this.isPvp() && h.attackMove && this.enemies.length === 0) {
        h.moveTarget = null;
        h.attackMove = false;
      }

      // Check dead attack target
      if (h.attackTarget && h.attackTarget.hp <= 0) {
        h.attackTarget = null;
      }

      if (h.attackTarget) {
        const e = h.attackTarget;
        const d = U.dist(h.x, h.y, e.x, e.y);
        if (d <= h.stats.range + e.r) {
          h.facing = U.angle(h.x, h.y, e.x, e.y);
          if (h.attackCd <= 0 && h.spinTimer <= 0) this.performBasicAttack(h, e);
        } else {
          const ang = U.angle(h.x, h.y, e.x, e.y);
          h.x += Math.cos(ang) * h.stats.speed * dt;
          h.y += Math.sin(ang) * h.stats.speed * dt;
          h.facing = ang;
          h.walkAnim += dt * 11;
        }
      } else if (h.moveTarget) {
        if (h.attackMove) {
          const near = this.findNearestEnemy(h.x, h.y, h.stats.range + 110);
          if (near) {
            const d = U.dist(h.x, h.y, near.x, near.y);
            if (d <= h.stats.range + near.r) {
              h.facing = U.angle(h.x, h.y, near.x, near.y);
              if (h.attackCd <= 0 && h.spinTimer <= 0) this.performBasicAttack(h, near);
              this.resolveArenaCollisions(h);
              return;
            }
          }
        }
        const d = U.dist(h.x, h.y, h.moveTarget.x, h.moveTarget.y);
        if (d > 8) {
          const ang = U.angle(h.x, h.y, h.moveTarget.x, h.moveTarget.y);
          const step = Math.min(d, h.stats.speed * dt);
          h.x += Math.cos(ang) * step;
          h.y += Math.sin(ang) * step;
          h.facing = ang;
          h.walkAnim += dt * 11;
        } else {
          h.moveTarget = null;
          h.attackMove = false;
        }
      } else {
        // Auto-acquire enemy inside attack range when idle (super smooth feel!)
        const near = this.findNearestEnemy(h.x, h.y, h.stats.range + 30);
        if (near) {
          h.facing = U.angle(h.x, h.y, near.x, near.y);
          if (h.attackCd <= 0 && h.spinTimer <= 0) this.performBasicAttack(h, near);
        }
      }

      // Gently turn toward active target whenever not dashing/spinning
      if (h.attackTarget && h.attackTarget.hp > 0 && h.spinTimer <= 0) {
        h.facing = U.angle(h.x, h.y, h.attackTarget.x, h.attackTarget.y);
      }

      this.resolveArenaCollisions(h);
    }

    updateAllyAI(h, dt) {
      // Auto buy simple upgrades & spend skill points (faster for PvP Bot!)
      h.aiBuyTimer -= dt;
      if (h.aiBuyTimer <= 0 || (h.isPvpBot && h.skillPoints > 0)) {
        h.aiBuyTimer = h.isPvpBot ? 1.8 : 14;
        while (h.skillPoints > 0) {
          const rReq = 6 + h.skillLevels[3] * 3;
          const pick = h.level >= rReq && h.skillLevels[3] < 10 ? 3
            : [0, 1, 2].sort((a, b) => h.skillLevels[a] - h.skillLevels[b]).find((idx) => h.skillLevels[idx] < 10);
          if (pick === undefined || h.skillLevels[pick] >= 10) break;
          h.skillLevels[pick] += 1;
          h.skillPoints -= 1;
          this.recalcStats(h);
          if (!h.isPvpBot) break;
        }
        if (h.isPvpBot && h.gold >= 300) {
          const prev = this.hero;
          this.hero = h;
          try {
            const pref = h.cls.primaryAttr === "INT"
              ? ["boots", "arcane_ring", "void_staff", "mystic_crown", "sage_robe", "mana_stone"]
              : h.cls.primaryAttr === "STR"
                ? ["boots", "vanguard", "broadsword", "vital_orb", "bracer", "chainmail"]
                : ["boots", "blade_alacrity", "crit_blade", "mask_death", "gloves_haste", "wraith_band"];
            for (const id of pref) {
              if (!ITEM_MAP[id]) continue;
              const empty = h.inventory.some((sl) => !sl);
              if (!empty) break;
              const r = this.buyItem(id);
              if (r && r.ok) break;
            }
          } finally {
            this.hero = prev;
          }
        }
      }

      if (this.isPvp() && h.isPvpBot && this.pvpPhase !== "fight") {
        const goalX = 980, goalY = 420;
        const d0 = U.dist(h.x, h.y, goalX, goalY);
        if (d0 > 20) {
          const ang = U.angle(h.x, h.y, goalX, goalY);
          h.x += Math.cos(ang) * h.stats.speed * 0.9 * dt;
          h.y += Math.sin(ang) * h.stats.speed * 0.9 * dt;
          h.facing = ang;
          h.walkAnim += dt * 9;
        } else {
          h.facing = Math.PI;
        }
        this.resolveArenaCollisions(h);
        return;
      }

      const target = this.isPvp() ? this.targetsFor(h).sort((a, b) => U.dist(h.x, h.y, a.x, a.y) - U.dist(h.x, h.y, b.x, b.y))[0] : this.findMostAdvancedEnemy();
      if (!target) {
        // Retreat to stand near center plaza or hero
        const goalX = this.hero.alive ? this.hero.x - 75 : 700;
        const goalY = this.hero.alive ? Math.min(620, this.hero.y + 10) : 580;
        const d = U.dist(h.x, h.y, goalX, goalY);
        if (d > 45) {
          const ang = U.angle(h.x, h.y, goalX, goalY);
          h.x += Math.cos(ang) * h.stats.speed * 0.85 * dt;
          h.y += Math.sin(ang) * h.stats.speed * 0.85 * dt;
          h.facing = ang;
          h.walkAnim += dt * 9;
        }
        this.resolveArenaCollisions(h);
        return;
      }

      // Retreat to fountain (Enfo's) or kite away from nearest enemy (Survival / Boss Rush) if low HP
      if (h.hp < h.stats.maxHp * 0.25) {
        const ang = this.isOpenArena()
          ? U.angle(target.x, target.y, h.x, h.y)
          : U.angle(h.x, h.y, W.FOUNTAIN.x, W.FOUNTAIN.y);
        h.x += Math.cos(ang) * h.stats.speed * dt;
        h.y += Math.sin(ang) * h.stats.speed * dt;
        h.facing = ang;
        h.walkAnim += dt * 10;
        this.resolveArenaCollisions(h);
        return;
      }

      const d = U.dist(h.x, h.y, target.x, target.y);
      const desired = h.cls.rangeType === "ranged" ? h.stats.range * 0.78 : h.stats.range * 0.82;

      if (d <= h.stats.range + target.r) {
        h.facing = U.angle(h.x, h.y, target.x, target.y);
        if (h.attackCd <= 0 && h.spinTimer <= 0) this.performBasicAttack(h, target);
        // Cast Q/W/E/R automatically
        for (const idx of [3, 0, 1, 2]) {
          const ab = h.cls.abilities[idx];
          const lvl = h.skillLevels[idx];
          if (lvl > 0 && h.skillCds[idx] <= 0 && h.mp >= ab.mana[lvl - 1]) {
            if (idx === 3 && !this.isPvp() && this.enemies.length < 5 && !target.boss) continue;
            this.castAbility(h, idx, target.x, target.y);
            break;
          }
        }
      } else {
        const ang = U.angle(h.x, h.y, target.x, target.y);
        h.x += Math.cos(ang) * h.stats.speed * 0.92 * dt;
        h.y += Math.sin(ang) * h.stats.speed * 0.92 * dt;
        h.facing = ang;
        h.walkAnim += dt * 10;
      }
      if (d < desired * 0.45 && h.cls.rangeType === "ranged") {
        const ang = U.angle(target.x, target.y, h.x, h.y);
        h.x += Math.cos(ang) * h.stats.speed * 0.65 * dt;
        h.y += Math.sin(ang) * h.stats.speed * 0.65 * dt;
      }
      // Keep Ally AI separated from the player hero so models never stack (not PvP Bot!)
      if (!h.isPvpBot && this.hero && this.hero.alive) {
        const distP = U.dist(h.x, h.y, this.hero.x, this.hero.y);
        if (distP < 105 && distP > 0.1) {
          const ang = U.angle(this.hero.x, this.hero.y, h.x, h.y);
          h.x += Math.cos(ang) * (105 - distP) * 4 * dt;
          h.y += Math.sin(ang) * (105 - distP) * 4 * dt;
        }
      }
      this.resolveArenaCollisions(h);
    }

    performBasicAttack(h, target) {
      h.attackCd = 1 / h.stats.as;
      h.attackAnim = 1;
      h.facing = U.angle(h.x, h.y, target.x, target.y);

      const dmg = h.stats.totalDmg;
      const isRanged = h.cls.rangeType === "ranged";

      if (isRanged) {
        const pk = h.cls.base.projKind;
        this.audio.play(pk === "arrow" ? "arrow" : pk === "bullet" ? "bullet" : "bolt");
        const frostActive = h.buffs.frostArrows;
        this.projectiles.push({
          x: h.x + Math.cos(h.facing) * 26,
          y: h.y + Math.sin(h.facing) * 26,
          vx: Math.cos(h.facing) * h.cls.base.projSpeed,
          vy: Math.sin(h.facing) * h.cls.base.projSpeed,
          speed: h.cls.base.projSpeed,
          target,
          owner: h,
          dmg: dmg + (frostActive ? frostActive.bonus : 0),
          dmgType: h.cls.primaryAttr === "INT" ? "magic" : (h.cls.damageTags.includes("fine") ? "fine" : "phys"),
          color: frostActive ? "#7be3ff" : h.cls.base.projColor,
          kind: pk || "orb",
          r: pk === "fireball" ? 7 : 5,
          life: 1.5,
          canCrit: true,
          basicAttack: true,
          slow: frostActive ? frostActive.slow : h.stats.onHitSlow,
          headshot: !!h.buffs.takeAim,
        });
      } else {
        this.audio.play("swing");
        const dealt = this.damageEnemy(target, dmg, h.cls.damageTags.includes("fine") ? "fine" : "phys", h, true);
        this.onBasicAttackEffects(h, target, dealt);
        // Barbarian Ultimate shockwave
        if (h.buffs.titanRage) {
          const shock = h.buffs.titanRage.shock;
          this.spawnRing(target.x, target.y, 130, "#ff4d3b", 0.35);
          for (const e of this.enemies) {
            if (e.id !== target.id && U.dist(target.x, target.y, e.x, e.y) <= 130 + e.r) {
              this.damageEnemy(e, shock, "phys", h, false, true);
            }
          }
        }
      }
    }

    onBasicAttackEffects(h, target, dealt) {
      if (dealt <= 0) return;
      // Lifesteal
      if (h.stats.lifesteal > 0) {
        this.healHero(h, dealt * h.stats.lifesteal, false);
      }
      // Armor shred (Desolator)
      if (h.stats.armorShred > 0) {
        target.armorShred = Math.max(target.armorShred, h.stats.armorShred);
        target.armorShredTimer = 6;
      }
      // On-hit slow (Frost Orb)
      if (h.stats.onHitSlow > 0) {
        this.applySlow(target, h.stats.onHitSlow, 2.5);
      }
      // Cleave (Melee) or Splash (Ranged w/ Battle Fury)
      const splashPct = h.cls.rangeType === "melee" ? h.stats.cleave : h.stats.splash;
      if (splashPct > 0) {
        const rad = h.cls.rangeType === "melee" ? 115 : 95;
        for (const e of this.enemies) {
          if (e.id !== target.id && U.dist(target.x, target.y, e.x, e.y) <= rad + e.r) {
            this.damageEnemy(e, dealt * splashPct, "phys", h, false, true);
          }
        }
        if (h.cls.rangeType === "melee") {
          this.rings.push({ x: target.x, y: target.y, r: 10, maxR: 78, color: "#ffab6b", t: 0.18, maxT: 0.18 });
        }
      }
      // Mjollnir Chain Lightning proc
      if (h.stats.chainChance > 0 && Math.random() < h.stats.chainChance) {
        this.castChainLightning(h, target, 5, h.stats.chainDmg, "#9ed8ff");
      }
      // Damage Nv 3 Milestone Passive: Impacto Sísmico (every 4 attacks!)
      if (h.stats.seismicStacks > 0) {
        h.attackCounter = (h.attackCounter || 0) + 1;
        if (h.attackCounter >= 4) {
          h.attackCounter = 0;
          const waveDmg = h.stats.totalDmg * 0.55 * h.stats.seismicStacks;
          this.spawnRing(target.x, target.y, 145, "#ffae5c", 0.38);
          for (const e of this.enemies) {
            if (U.dist(target.x, target.y, e.x, e.y) <= 145 + e.r) {
              this.damageEnemy(e, waveDmg, "phys", h, false, true);
            }
          }
        }
      }
      // Innate Class Passive On-Hit Triggers!
      if (h.classId === "archer") {
        const stacks = Math.min(10, (h.buffs.elfFocus ? (h.passiveStacks || 0) : 0) + 1);
        h.passiveStacks = stacks;
        h.buffs.elfFocus = { dur: 4, asPct: stacks * 4, label: `Foco ×${stacks}` };
        this.recalcStats(h);
      } else if (h.classId === "pyromancer" && !target.cls && target.dots) {
        const bDps = 12 + h.stats.int * 0.4;
        const ex = target.dots.find((d) => d.passiveBurn);
        if (ex) { ex.dps = Math.max(ex.dps, bDps); ex.timer = 3; ex.owner = h; }
        else target.dots.push({ dps: bDps, timer: 3, type: "burn", owner: h, passiveBurn: true });
      } else if (h.classId === "cryomancer" && !target.cls) {
        this.applySlow(target, 0.25, 2.5);
      } else if (h.classId === "ranger" && !target.cls) {
        target.allVuln = Math.max(target.allVuln || 0, 0.10);
        target.allVulnTimer = Math.max(target.allVulnTimer || 0, 4.0);
      } else if (h.classId === "monk") {
        for (let sIdx = 0; sIdx < 4; sIdx++) h.skillCds[sIdx] = Math.max(0, h.skillCds[sIdx] - 0.15);
        h.passiveAtkCount = (h.passiveAtkCount || 0) + 1;
        h.passiveStacks = h.passiveAtkCount % 5;
        if (h.passiveAtkCount % 5 === 0) {
          this.spawnRing(target.x, target.y, 120, "#ffc266", 0.34);
          for (const e of this.targetsFor(h)) {
            if (U.dist(target.x, target.y, e.x, e.y) <= 120 + e.r) {
              this.damageEnemy(e, h.stats.totalDmg * 0.45, "fine", h, true, true);
            }
          }
        }
      } else if (h.classId === "artillerist") {
        h.passiveAtkCount = (h.passiveAtkCount || 0) + 1;
        h.passiveStacks = h.passiveAtkCount % 3;
        if (h.passiveAtkCount % 3 === 0) {
          this.spawnRing(target.x, target.y, 110, "#ffaa44", 0.32);
          this.spawnBurst(target.x, target.y, "#ffd27a", 10, 120);
          for (const e of this.targetsFor(h)) {
            if (U.dist(target.x, target.y, e.x, e.y) <= 110 + e.r) {
              this.damageEnemy(e, dealt * 0.45, "magic", h, false, true);
            }
          }
        }
      }
      // Dedicated Aghanim On-Hit Class Passives!
      const agh = h.aghLevel || 0;
      if (agh >= 1) {
        h.aghAtkCounter = (h.aghAtkCounter || 0) + 1;
        if (h.classId === "assassin") {
          target.dots.push({ dps: 28 + h.stats.agi * 0.8, timer: 4, type: "poison", owner: h });
        } else if (h.classId === "archer") {
          // Agh 1: Multishot (+2 extra arrows in fan!)
          const baseAng = U.angle(h.x, h.y, target.x, target.y);
          for (const off of [-0.22, 0.22]) {
            this.projectiles.push({
              x: h.x, y: h.y, vx: Math.cos(baseAng + off) * 780, vy: Math.sin(baseAng + off) * 780,
              owner: h, dmg: dealt * 0.55, dmgType: "fine", canCrit: true,
              color: "#a8ffc8", kind: "arrow", r: 6, life: 0.72,
            });
          }
          // Agh 3: Every 5th shot -> giant pure piercing Celestial Arrow!
          if (agh >= 3 && h.aghAtkCounter % 5 === 0) {
            this.projectiles.push({
              x: h.x, y: h.y, vx: Math.cos(baseAng) * 900, vy: Math.sin(baseAng) * 900,
              pierce: true, hitIds: new Set(), owner: h, dmg: h.stats.totalDmg * 2.6, dmgType: "pure",
              color: "#ffe87a", kind: "lance", r: 16, life: 0.85,
            });
            this.audio.play("holy");
          }
        } else if (h.classId === "sniper" && agh >= 2 && Math.random() < 0.28) {
          target.stunTimer = Math.max(target.stunTimer, 0.4);
          this.damageEnemy(target, dealt * 0.75, "fine", h, false, true);
          this.addText(target.x, target.y - 28, "HEADSHOT!", "#ffe46b", 12);
        } else if (h.classId === "barbarian" && agh >= 3 && h.aghAtkCounter % 4 === 0) {
          this.spawnRing(target.x, target.y, 165, "#ff4d3b", 0.42);
          for (const e of this.enemies) {
            if (U.dist(target.x, target.y, e.x, e.y) <= 165 + e.r) {
              e.stunTimer = Math.max(e.stunTimer, 0.4);
              this.damageEnemy(e, h.stats.totalDmg * 1.2, "phys", h, false, true);
            }
          }
        } else if (h.classId === "druid" && agh >= 2 && Math.random() < 0.25) {
          target.rootTimer = Math.max(target.rootTimer, 0.55);
          target.dots.push({ dps: 35 + h.stats.int, timer: 3.5, type: "poison", owner: h });
        } else if (h.classId === "viking") {
          this.applySlow(target, 0.32, 2.2);
          if (agh >= 3 && h.aghAtkCounter % 4 === 0) {
            this.spawnRing(target.x, target.y, 160, "#7ddbff", 0.42);
            for (const e of this.enemies) {
              if (U.dist(target.x, target.y, e.x, e.y) <= 160 + e.r) {
                e.stunTimer = Math.max(e.stunTimer, 0.35);
                this.damageEnemy(e, h.stats.totalDmg * 1.15, "magic", h, false, true);
              }
            }
          }
        } else if (h.classId === "monk" && agh >= 2 && h.aghAtkCounter % 4 === 0) {
          this.spawnRing(target.x, target.y, 150, "#ffd166", 0.38);
          for (const e of this.enemies) {
            if (U.dist(target.x, target.y, e.x, e.y) <= 150 + e.r) {
              this.damageEnemy(e, h.stats.totalDmg * 0.85, "fine", h, true, true);
            }
          }
        } else if (h.classId === "ranger" && agh >= 2) {
          target.dots.push({ dps: 24 + h.stats.agi * 0.75, timer: 3.5, type: "poison", owner: h });
        } else if (h.classId === "artillerist" && agh >= 2 && Math.random() < 0.25) {
          this.spawnRing(target.x, target.y, 130, "#ff9b4d", 0.32);
          for (const e of this.enemies) {
            if (U.dist(target.x, target.y, e.x, e.y) <= 130 + e.r) {
              this.damageEnemy(e, 65 + h.stats.agi * 1.3, "magic", h, false, true);
            }
          }
        } else if (h.classId === "geomancer" && agh >= 2 && Math.random() < 0.24) {
          target.stunTimer = Math.max(target.stunTimer, 0.45);
        } else if (h.classId === "shaman_h" && agh >= 2 && Math.random() < 0.25) {
          this.castChainLightning(h, target, 5, 180, "#5cf5e8");
        }
      }
    }

    // ==================== ALL 40 ABILITIES ====================
    castAbility(h, idx, tx, ty) {
      const ab = h.cls.abilities[idx];
      const lvl = h.skillLevels[idx];
      if (lvl <= 0 || h.skillCds[idx] > 0) return;
      const manaCost = ab.mana[lvl - 1];
      if (h.mp < manaCost) return;

      h.mp -= manaCost;
      let cd = ab.cd[lvl - 1] * (1 - h.stats.cdr);
      if (ab.ultimate) cd *= (1 - h.stats.ultCdr);
      h.skillCds[idx] = Math.max(0.8, cd);
      h.castAnim = 1;

      const vals = ab.vals(lvl, h.stats);
      const ultBonus = ab.ultimate ? (1 + h.stats.ultAmp) : 1;
      const clamped = this.clampToRange(h.x, h.y, tx, ty, ab.range || 0);
      const cx = clamped.x;
      const cy = clamped.y;
      const ang = U.angle(h.x, h.y, tx, ty);
      h.facing = ang;

      // Magic Nv 3 Milestone Passive: Eco Arcano!
      if (h.stats.arcaneEchoStacks > 0) {
        h.mp = Math.min(h.stats.maxMp, h.mp + h.stats.maxMp * 0.05 * Math.min(3, h.stats.arcaneEchoStacks));
        const echoDmg = (35 + h.stats.int * 1.1) * h.stats.arcaneEchoStacks;
        this.spawnRing(h.x, h.y, 155, "#78d4ff", 0.38);
        for (const e of this.enemies) {
          if (U.dist(h.x, h.y, e.x, e.y) <= 155 + e.r) {
            this.damageEnemy(e, echoDmg, "magic", h, false, true);
          }
        }
      }
      // Aghanim Stormlord 3: Free sky bolt on every cast!
      if (h.classId === "stormlord" && (h.aghLevel || 0) >= 3) {
        const tgt = this.findNearestEnemy(h.x, h.y, 620);
        if (tgt) {
          this.beams.push({ x1: tgt.x, y1: tgt.y - 340, x2: tgt.x, y2: tgt.y, color: "#ffe46b", w: 8, t: 0.28, maxT: 0.28 });
          this.damageEnemy(tgt, 220 + h.stats.int * 3, "magic", h, false, true);
          tgt.stunTimer = Math.max(tgt.stunTimer, 0.35);
        }
      }
      // Support Aghanim On-Cast triggers (Cleric 2, Bard 2, Shaman 3)
      if (h.classId === "cleric" && (h.aghLevel || 0) >= 2) {
        this.healTeam(h, 35 + h.stats.int * 0.9, false);
      } else if (h.classId === "bard" && (h.aghLevel || 0) >= 2) {
        this.restoreTeamManaCd(h, 0, 0.8);
      } else if (h.classId === "shaman_h" && (h.aghLevel || 0) >= 3) {
        this.healTeam(h, 45 + h.stats.int * 0.9, false);
      }

      // Run all 80 abilities cleanly against enemy heroes in PvP or creeps in PvE!
      const _origEnemies = this.enemies;
      if (this.isPvp()) this.enemies = this.targetsFor(h);
      try {
      // Innate Class Passive On-Cast Triggers (Stormlord every 3 casts, Shaman every 4 casts!)
      if (h.classId === "stormlord") {
        h.passiveCastCount = (h.passiveCastCount || 0) + 1;
        h.passiveStacks = h.passiveCastCount % 3;
        if (h.passiveCastCount % 3 === 0) {
          const tgt = this.findNearestEnemy(h.x, h.y, 580);
          if (tgt) this.castChainLightning(h, tgt, 4, 85 + h.stats.int * 1.4, "#8cf0ff");
        }
      } else if (h.classId === "shaman_h") {
        h.passiveCastCount = (h.passiveCastCount || 0) + 1;
        h.passiveStacks = h.passiveCastCount % 4;
        if (h.passiveCastCount % 4 === 0) {
          this.restoreTeamManaCd(h, 0, 1.0, false, 520);
          this.healTeam(h, 40 + h.stats.int * 0.9, false, 520);
          this.spawnRing(h.x, h.y, 190, "#6ef5e8", 0.48);
        }
      }
      const key = `${h.classId}_${ab.slot}`;
      switch (key) {
        // ---- PALADIN ----
        case "paladin_Q":
          this.audio.play("holy");
          this.projectiles.push({
            x: h.x, y: h.y, vx: Math.cos(ang) * 620, vy: Math.sin(ang) * 620,
            pierce: true, hitIds: new Set(), owner: h, dmg: vals.dmg, dmgType: "magic",
            stun: vals.stun, color: "#ffe066", kind: "hammer", r: 18, life: 0.72,
          });
          break;
        case "paladin_W":
          this.audio.play("holy");
          h.shield = vals.shield;
          h.shieldTimer = 5;
          h.buffs.aegis = { dur: 5, vals, label: "Égide" };
          this.spawnRing(h.x, h.y, 145, "#ffe485", 0.5);
          this.addText(h.x, h.y - 36, `Escudo +${vals.shield}`, "#ffe585", 14);
          break;
        case "paladin_E": {
          this.audio.play("swing");
          h.buffs.holyArmor = { dur: 4, armBonus: vals.arm, label: `+${vals.arm} Arm` };
          this.recalcStats(h);
          h.dash = {
            sx: h.x, sy: h.y, tx: cx, ty: cy, t: 0, dur: 0.22,
            onArrive: () => {
              this.spawnRing(h.x, h.y, 140, "#ffd966", 0.4);
              this.shake = Math.max(this.shake, 5);
              for (const e of this.enemies) {
                if (U.dist(h.x, h.y, e.x, e.y) <= 140 + e.r) {
                  this.damageEnemy(e, vals.dmg, "phys", h);
                  this.applySlow(e, 0.35, 3);
                  this.knockback(e, h.x, h.y, 45);
                }
              }
            },
          };
          break;
        }
        case "paladin_R":
          this.audio.play("ult");
          this.shake = Math.max(this.shake, 11);
          this.zones.push({
            x: cx, y: cy, r: 195, dur: 0.9, maxDur: 0.9, kind: "holy_pillar", owner: h,
            color: "#fff0a8", triggered: false,
          });
          this.spawnRing(cx, cy, 200, "#ffe47a", 0.7);
          this.spawnBurst(cx, cy, "#fff6c2", 34, 210);
          for (const e of this.enemies) {
            if (U.dist(cx, cy, e.x, e.y) <= 195 + e.r) {
              this.damageEnemy(e, vals.dmg * ultBonus, "pure", h);
              e.stunTimer = Math.max(e.stunTimer, vals.stun);
            }
          }
          this.healHero(h, h.stats.maxHp * 0.35);
          break;

        // ---- BARBARIAN ----
        case "barbarian_Q":
          this.audio.play("swing");
          h.spinTimer = 3.2;
          h.spinDps = vals.dps;
          h.spinTick = 0.05;
          h.buffs.spin = { dur: 3.2, label: "Giro" };
          break;
        case "barbarian_W":
          this.audio.play("fire");
          h.hp = Math.max(10, h.hp * 0.9);
          h.buffs.bloodlust = { dur: 6, asPct: vals.as, dmgMult: 1 + vals.dmgPct / 100, lsBonus: vals.ls / 100, label: "Fúria" };
          this.recalcStats(h);
          this.spawnRing(h.x, h.y, 90, "#ff4d4d", 0.45);
          break;
        case "barbarian_E":
          this.audio.play("swing");
          h.dash = {
            sx: h.x, sy: h.y, tx: cx, ty: cy, t: 0, dur: 0.25,
            onArrive: () => {
              this.shake = Math.max(this.shake, 7);
              this.spawnRing(h.x, h.y, 155, "#ff7b47", 0.45);
              this.decals.push({ x: h.x, y: h.y, r: 78, kind: "crack", t: 6 });
              for (const e of this.enemies) {
                if (U.dist(h.x, h.y, e.x, e.y) <= 155 + e.r) {
                  this.damageEnemy(e, vals.dmg, "phys", h);
                  this.applySlow(e, 0.4, 3.2);
                  e.armorShred = Math.max(e.armorShred, vals.shred);
                  e.armorShredTimer = 5;
                }
              }
            },
          };
          break;
        case "barbarian_R":
          this.audio.play("ult");
          this.shake = Math.max(this.shake, 10);
          h.buffs.titanRage = {
            dur: 10, hpBonus: vals.hp, dmgMult: 1 + vals.dmgPct / 100, cleave: 0.8,
            shock: vals.shock * ultBonus, label: "TITÃ",
          };
          this.recalcStats(h);
          h.hp = Math.min(h.stats.maxHp, h.hp + vals.hp);
          this.spawnRing(h.x, h.y, 180, "#ff4f33", 0.65);
          this.spawnBurst(h.x, h.y, "#ff7847", 28, 175);
          break;

        // ---- ASSASSIN ----
        case "assassin_Q":
          this.audio.play("shadow");
          this.projectiles.push({
            x: h.x, y: h.y, vx: Math.cos(ang) * 860, vy: Math.sin(ang) * 860,
            owner: h, dmg: vals.dmg, dmgType: "fine", canCrit: true,
            dot: { dps: vals.dot, timer: 4, type: "poison" },
            shred: vals.shred, slow: 0.45, color: "#68ff8c", kind: "dagger", r: 9, life: 0.65,
          });
          break;
        case "assassin_W":
          this.audio.play("shadow");
          this.spawnBurst(h.x, h.y, "#b878ff", 14, 90);
          h.x = cx; h.y = cy;
          this.resolveArenaCollisions(h);
          this.spawnBurst(h.x, h.y, "#e3b8ff", 16, 110);
          h.buffs.phantomStep = { dur: 3.5, asPct: vals.as, evaBonus: vals.eva / 100, label: "Fantasma" };
          this.recalcStats(h);
          break;
        case "assassin_E":
          this.audio.play("crit");
          h.guaranteedCrits = 2;
          h.buffs.coup = { dur: 7, label: "2× Crítico" };
          this.spawnRing(h.x, h.y, 68, "#ff5c77", 0.35);
          this.addText(h.x, h.y - 34, "Crítico Garantido!", "#ff7a8f", 14);
          break;
        case "assassin_R":
          this.audio.play("ult");
          this.shake = Math.max(this.shake, 9);
          h.bladeDance = {
            cx, cy, radius: 215, left: vals.slashes, perHit: vals.perHit * ultBonus, tick: 0.02,
          };
          this.spawnRing(cx, cy, 215, "#cf8eff", 0.6);
          break;

        // ---- ARCHER ----
        case "archer_Q": {
          this.audio.play("arrow");
          const spread = 0.72;
          for (let i = 0; i < vals.count; i++) {
            const a = ang - spread / 2 + (spread * i) / Math.max(1, vals.count - 1);
            this.projectiles.push({
              x: h.x, y: h.y, vx: Math.cos(a) * 820, vy: Math.sin(a) * 820,
              pierce: true, hitIds: new Set(), owner: h, dmg: vals.dmg, dmgType: "fine",
              canCrit: true, color: "#9dffba", kind: "arrow", r: 8, life: 0.62,
            });
          }
          break;
        }
        case "archer_W":
          this.audio.play("ice");
          h.buffs.frostArrows = { dur: 7, bonus: vals.bonus, slow: vals.slow / 100, label: "Gélida" };
          this.spawnRing(h.x, h.y, 82, "#78e0ff", 0.4);
          break;
        case "archer_E": {
          this.audio.play("arrow");
          const backAng = ang + Math.PI;
          const dest = this.clampToArena(h.x + Math.cos(backAng) * 190, h.y + Math.sin(backAng) * 190);
          h.buffs.agile = { dur: 4, asPct: vals.as, msBonus: 1 + vals.ms / 100, label: "Ágil" };
          this.recalcStats(h);
          h.dash = { sx: h.x, sy: h.y, tx: dest.x, ty: dest.y, t: 0, dur: 0.2 };
          // Fire 3 covering arrows toward cursor
          for (let i = -1; i <= 1; i++) {
            const a = ang + i * 0.14;
            this.projectiles.push({
              x: h.x, y: h.y, vx: Math.cos(a) * 860, vy: Math.sin(a) * 860,
              owner: h, dmg: h.stats.totalDmg * 0.9, dmgType: "fine", canCrit: true,
              color: "#d4ffe2", kind: "arrow", r: 7, life: 0.6,
            });
          }
          break;
        }
        case "archer_R":
          this.audio.play("ult");
          this.zones.push({
            x: cx, y: cy, r: 205, dur: 5.0, maxDur: 5.0, kind: "starfall", owner: h,
            color: "#a8d8ff", tick: 0.08, tickRate: 0.28, dmg: vals.waveDmg * ultBonus,
          });
          break;

        // ---- SNIPER ----
        case "sniper_Q":
          this.audio.play("bullet");
          this.projectiles.push({
            x: h.x, y: h.y, vx: Math.cos(ang) * 960, vy: Math.sin(ang) * 960,
            owner: h, dmg: vals.dmg, dmgType: "phys", explodeR: 135, shred: vals.shred,
            color: "#ffba52", kind: "bullet", r: 8, life: 0.72,
          });
          break;
        case "sniper_W":
          this.audio.play("buy");
          if (this.mines.length >= 4) this.mines.shift();
          this.mines.push({
            x: cx, y: cy, r: 135, triggerR: 48, arm: 0.45, owner: h, dmg: vals.dmg, stun: vals.stun,
          });
          this.spawnRing(cx, cy, 55, "#ffa852", 0.35);
          break;
        case "sniper_E":
          this.audio.play("holy");
          h.buffs.takeAim = { dur: 6.5, rangeBonus: 120, ccBonus: vals.cc / 100, dmgBonus: vals.bonus, label: "Mira" };
          this.recalcStats(h);
          this.spawnRing(h.x, h.y, 76, "#ffe47a", 0.4);
          break;
        case "sniper_R": {
          this.audio.play("ult");
          this.shake = Math.max(this.shake, 11);
          const x2 = h.x + Math.cos(ang) * 1450;
          const y2 = h.y + Math.sin(ang) * 1450;
          this.beams.push({ x1: h.x, y1: h.y, x2, y2, color: "#ffe99e", w: 18, t: 0.45, maxT: 0.45 });
          this.beams.push({ x1: h.x, y1: h.y, x2, y2, color: "#ffffff", w: 6, t: 0.45, maxT: 0.45 });
          for (const e of this.enemies) {
            if (U.pointToSegmentDist(e.x, e.y, h.x, h.y, x2, y2) <= 32 + e.r) {
              const exec = e.hp / e.maxHp <= 0.4 ? 2.0 : 1.0;
              this.damageEnemy(e, vals.dmg * ultBonus * exec, "pure", h, false);
              if (exec > 1) this.addText(e.x, e.y - 34, "EXECUÇÃO!", "#ffe066", 15);
              this.spawnBurst(e.x, e.y, "#ffd870", 10, 120);
            }
          }
          break;
        }

        // ---- PYROMANCER ----
        case "pyromancer_Q":
          this.audio.play("fire");
          this.projectiles.push({
            x: h.x, y: h.y, vx: Math.cos(ang) * 620, vy: Math.sin(ang) * 620,
            owner: h, dmg: vals.dmg, dmgType: "magic", explodeR: 120,
            dot: { dps: vals.dot, timer: 4, type: "burn" },
            color: "#ff6e24", kind: "fireball", r: 13, life: 0.85,
          });
          break;
        case "pyromancer_W":
          this.audio.play("fire");
          this.zones.push({
            x: cx, y: cy, r: 155, dur: 4.5, maxDur: 4.5, delay: 0.42, kind: "flame_pillar",
            owner: h, color: "#ff7a24", burst: vals.burst, dps: vals.dps, tick: 0, tickRate: 0.5,
          });
          break;
        case "pyromancer_E":
          this.audio.play("fire");
          this.spawnRing(h.x, h.y, 195, "#ff7833", 0.45);
          this.spawnBurst(h.x, h.y, "#ffbe4d", 22, 160);
          for (const e of this.enemies) {
            if (U.dist(h.x, h.y, e.x, e.y) <= 195 + e.r) {
              this.damageEnemy(e, vals.dmg, "magic", h);
              e.magicVuln = 0.25;
              e.magicVulnTimer = 6;
              this.knockback(e, h.x, h.y, 75);
            }
          }
          break;
        case "pyromancer_R":
          this.audio.play("ult");
          this.zones.push({
            x: cx, y: cy, r: 220, dur: vals.count * 0.42 + 0.5, maxDur: vals.count * 0.42 + 0.5,
            kind: "meteor_shower", owner: h, color: "#ff5522",
            left: vals.count, tick: 0.05, tickRate: 0.42, dmg: vals.dmg * ultBonus,
          });
          break;

        // ---- CRYOMANCER ----
        case "cryomancer_Q":
          this.audio.play("ice");
          this.projectiles.push({
            x: h.x, y: h.y, vx: Math.cos(ang) * 760, vy: Math.sin(ang) * 760,
            pierce: true, hitIds: new Set(), owner: h, dmg: vals.dmg, dmgType: "magic",
            slow: 0.45, color: "#8ce8ff", kind: "lance", r: 16, life: 0.72,
          });
          break;
        case "cryomancer_W":
          this.audio.play("ice");
          this.shake = Math.max(this.shake, 5);
          this.spawnRing(cx, cy, 175, "#9ceeff", 0.55);
          this.spawnBurst(cx, cy, "#d6f8ff", 24, 150);
          for (const e of this.enemies) {
            if (U.dist(cx, cy, e.x, e.y) <= 175 + e.r) {
              this.damageEnemy(e, vals.dmg, "magic", h);
              e.stunTimer = Math.max(e.stunTimer, vals.freeze);
              e.allVuln = 0.30;
              e.allVulnTimer = vals.freeze + 1;
            }
          }
          break;
        case "cryomancer_E":
          this.audio.play("ice");
          h.buffs.frostArmor = { dur: 7, armBonus: vals.arm, mpRegen: vals.mpRegen, label: "Geada" };
          this.recalcStats(h);
          this.spawnRing(h.x, h.y, 110, "#85e3ff", 0.45);
          break;
        case "cryomancer_R":
          this.audio.play("ult");
          this.zones.push({
            x: cx, y: cy, r: 230, dur: 6.0, maxDur: 6.0, kind: "blizzard", owner: h,
            color: "#7ddbff", tick: 0.1, tickRate: 0.35, dps: vals.dps * ultBonus,
          });
          break;

        // ---- STORMLORD ----
        case "stormlord_Q": {
          this.audio.play("lightning");
          const first = this.findNearestEnemy(cx, cy, 170) || this.findNearestEnemy(h.x, h.y, 490);
          if (first) this.castChainLightning(h, first, vals.bounces, vals.dmg, "#6ad6ff");
          else this.beams.push({ x1: h.x, y1: h.y, x2: cx, y2: cy, color: "#6ad6ff", w: 7, t: 0.28, maxT: 0.28, bolt: true, seed: Math.random() * 999 });
          this.spawnBurst(h.x, h.y, "#9be8ff", 8, 110);
          break;
        }
        case "stormlord_W":
          this.audio.play("lightning");
          this.zones.push({
            x: cx, y: cy, r: 175, dur: 5.0, maxDur: 5.0, kind: "vortex", owner: h,
            color: "#75c8ff", tick: 0.05, tickRate: 0.35, dps: vals.dps,
          });
          break;
        case "stormlord_E": {
          this.audio.play("lightning");
          const ox = h.x, oy = h.y;
          h.x = cx; h.y = cy;
          this.resolveArenaCollisions(h);
          this.beams.push({ x1: ox, y1: oy, x2: h.x, y2: h.y, color: "#66d9ff", w: 11, t: 0.36, maxT: 0.36, bolt: true, dashBolt: true, seed: Math.random() * 999 });
          this.spawnRing(ox, oy, 75, "#70dcff", 0.36);
          this.spawnRing(h.x, h.y, 92, "#fff19e", 0.4);
          this.spawnBurst(ox, oy, "#8ce8ff", 14, 150);
          this.spawnBurst(h.x, h.y, "#ffe87a", 18, 175);
          this.shake = Math.max(this.shake, 5);
          for (const e of this.enemies) {
            if (U.pointToSegmentDist(e.x, e.y, ox, oy, h.x, h.y) <= 46 + e.r) {
              this.damageEnemy(e, vals.dmg, "magic", h);
              e.stunTimer = Math.max(e.stunTimer, 0.55);
            }
          }
          break;
        }
        case "stormlord_R":
          this.audio.play("ult");
          this.shake = Math.max(this.shake, 11);
          this.zones.push({
            x: W.GATE_X, y: 420, r: 50, dur: vals.waves * 0.65 + 0.3, maxDur: vals.waves * 0.65 + 0.3,
            kind: "thunder_storm", owner: h, left: vals.waves, tick: 0.05, tickRate: 0.62,
            dmg: vals.dmg * ultBonus,
          });
          break;

        // ---- NECROMANCER ----
        case "necromancer_Q":
          this.audio.play("shadow");
          this.projectiles.push({
            x: h.x, y: h.y, vx: Math.cos(ang) * 680, vy: Math.sin(ang) * 680,
            pierce: true, hitIds: new Set(), owner: h, dmg: vals.dmg, dmgType: "magic",
            healOnHit: vals.heal * 0.45, explodeOnKill: true, color: "#52ffa8", kind: "orb", r: 13, life: 0.72,
          });
          break;
        case "necromancer_W":
          this.audio.play("shadow");
          this.spawnBurst(cx, cy, "#56ffa8", 18, 110);
          for (let i = 0; i < vals.count; i++) {
            this.spawnSummon("skeleton", h, cx + U.rand(-36, 36), cy + U.rand(-36, 36), vals.hp, vals.dmg, 20);
          }
          break;
        case "necromancer_E":
          this.audio.play("shadow");
          this.zones.push({
            x: cx, y: cy, r: 175, dur: 6.0, maxDur: 6.0, kind: "plague", owner: h,
            color: "#9ef048", tick: 0.1, tickRate: 0.5, dps: vals.dps, shred: vals.shred,
          });
          break;
        case "necromancer_R":
          this.audio.play("ult");
          this.shake = Math.max(this.shake, 11);
          this.spawnRing(cx, cy, 175, "#ff7833", 0.65);
          this.spawnBurst(cx, cy, "#ff9944", 30, 185);
          for (const e of this.enemies) {
            if (U.dist(cx, cy, e.x, e.y) <= 175 + e.r) {
              this.damageEnemy(e, vals.impact * ultBonus, "magic", h);
              e.stunTimer = Math.max(e.stunTimer, 1.8);
            }
          }
          this.spawnSummon("infernal", h, cx, cy, vals.hp * ultBonus, vals.dmg * ultBonus, 24);
          this.spawnSummon("skeleton", h, cx - 40, cy + 20, Math.round(vals.hp * 0.35), Math.round(vals.dmg * 0.45), 22);
          this.spawnSummon("skeleton", h, cx + 40, cy + 20, Math.round(vals.hp * 0.35), Math.round(vals.dmg * 0.45), 22);
          break;

        // ---- DRUID ----
        case "druid_Q":
          this.audio.play("nature");
          this.zones.push({
            x: cx, y: cy, r: 155, dur: vals.dur, maxDur: vals.dur, kind: "roots", owner: h,
            color: "#69e069", tick: 0.05, tickRate: 0.4, dps: vals.dps,
          });
          this.spawnRing(cx, cy, 155, "#69e069", 0.45);
          break;
        case "druid_W":
          this.audio.play("nature");
          this.spawnBurst(cx, cy, "#75ed82", 18, 110);
          this.spawnSummon("treant", h, cx - 32, cy, vals.hp, vals.dmg, 19);
          this.spawnSummon("treant", h, cx + 32, cy, vals.hp, vals.dmg, 19);
          break;
        case "druid_E":
          this.audio.play("heal");
          this.healHero(h, vals.heal);
          delete h.buffs.slow;
          h.buffs.vitality = { dur: 6, asPct: vals.as, hpRegen: 12, label: "Vitalidade" };
          this.recalcStats(h);
          for (const s of this.summons) s.hp = Math.min(s.maxHp, s.hp + vals.heal * 0.8);
          if (this.ally && this.ally.alive) this.healHero(this.ally, vals.heal * 0.8);
          this.spawnRing(h.x, h.y, 150, "#66f5a3", 0.55);
          break;
        case "druid_R":
          this.audio.play("ult");
          this.zones.push({
            x: cx, y: cy, r: 225, dur: 6.0, maxDur: 6.0, kind: "nature_storm", owner: h,
            color: "#6bf07d", tick: 0.08, tickRate: 0.35, dps: vals.dps * ultBonus, heal: vals.heal,
          });
          break;

        // ---- CLERIC (Suporte) ----
        case "cleric_Q":
          this.audio.play("heal");
          this.healTeam(h, vals.heal, true);
          this.spawnRing(cx, cy, 150, "#fff09e", 0.5);
          this.spawnBurst(cx, cy, "#fff6c2", 18, 130);
          for (const e of this.enemies) {
            if (U.dist(cx, cy, e.x, e.y) <= 150 + e.r) {
              this.damageEnemy(e, vals.dmg, "magic", h);
            }
          }
          break;
        case "cleric_W":
          this.audio.play("holy");
          this.shieldTeam(h, vals.shield, 6);
          this.buffTeam(h, "clericAegis", { dur: 6, armBonus: vals.arm, label: `+${vals.arm} Arm` });
          this.spawnRing(h.x, h.y, 195, "#ffe87a", 0.55);
          break;
        case "cleric_E":
          this.audio.play("heal");
          this.restoreTeamManaCd(h, vals.mp, vals.cdCut, true);
          this.spawnRing(h.x, h.y, 210, "#85ffd9", 0.55);
          this.addText(h.x, h.y - 44, "PURIFICAÇÃO!", "#85ffd9", 13);
          break;
        case "cleric_R":
          this.audio.play("ult");
          this.shake = Math.max(this.shake, 7);
          this.zones.push({
            x: cx, y: cy, r: 225, dur: 6.5, maxDur: 6.5, kind: "sanctuary", owner: h,
            color: "#ffe478", tick: 0.08, tickRate: 0.4, dps: vals.dps * ultBonus,
            heal: vals.heal, teamHeal: true, teamShield: Math.round(vals.heal * 0.65), dmgType: "pure",
          });
          this.spawnRing(cx, cy, 225, "#fff3b8", 0.65);
          break;

        // ---- BARD (Suporte) ----
        case "bard_Q":
          this.audio.play("bolt");
          this.spawnRing(cx, cy, 145, "#ff8ce0", 0.45);
          this.spawnBurst(cx, cy, "#ffd1f0", 16, 130);
          for (const e of this.enemies) {
            if (U.dist(cx, cy, e.x, e.y) <= 145 + e.r) {
              this.damageEnemy(e, vals.dmg, "magic", h);
              this.applySlow(e, vals.slow / 100, 4.5);
              e.magicVuln = Math.max(e.magicVuln || 0, 0.2);
              e.magicVulnTimer = Math.max(e.magicVulnTimer || 0, 5);
            }
          }
          break;
        case "bard_W":
          this.audio.play("holy");
          this.buffTeam(h, "bardHymn", { dur: 7, asPct: vals.as, dmgMult: 1 + vals.dmgPct / 100, msBonus: 1 + vals.ms / 100, label: "Hino" });
          this.spawnRing(h.x, h.y, 200, "#ffe07a", 0.55);
          break;
        case "bard_E":
          this.audio.play("heal");
          this.restoreTeamManaCd(h, vals.mp, vals.cdCut, false);
          this.buffTeam(h, "bardCadence", { dur: 5, cdr: vals.cdr / 100, mpRegen: 10, label: "Cadência" });
          this.spawnRing(h.x, h.y, 195, "#7acbff", 0.52);
          break;
        case "bard_R":
          this.audio.play("ult");
          this.shake = Math.max(this.shake, 7);
          this.buffTeam(h, "bardSymphony", { dur: 6.5, asPct: 35, dmgMult: 1 + vals.dmgPct / 100, msBonus: 1.22, label: "Sinfonia" });
          for (const e of this.enemies) {
            if (U.dist(cx, cy, e.x, e.y) <= 235 + e.r) e.stunTimer = Math.max(e.stunTimer, 1.3);
          }
          this.zones.push({
            x: cx, y: cy, r: 235, dur: 6.5, maxDur: 6.5, kind: "symphony", owner: h,
            color: "#ff78dc", tick: 0.08, tickRate: 0.4, dps: vals.dps * ultBonus,
            heal: vals.heal, teamHeal: true, dmgType: "magic",
          });
          break;

        // ---- TEMPLAR ----
        case "templar_Q":
          this.audio.play("holy");
          this.projectiles.push({
            x: h.x, y: h.y, vx: Math.cos(ang) * 640, vy: Math.sin(ang) * 640,
            pierce: true, hitIds: new Set(), owner: h, dmg: vals.dmg, dmgType: "magic",
            stun: vals.stun, color: "#9ec8ff", kind: "holy_shield", r: 19, life: 0.72,
          });
          break;
        case "templar_W":
          this.audio.play("holy");
          this.zones.push({
            x: cx, y: cy, r: 175, dur: 5.0, maxDur: 5.0, kind: "consecration", owner: h,
            color: "#ffe47a", tick: 0.08, tickRate: 0.45, dps: vals.dps, heal: vals.heal, teamHeal: true, dmgType: "magic",
          });
          break;
        case "templar_E":
          this.audio.play("holy");
          h.shield = Math.max(h.shield, vals.shield);
          h.shieldTimer = 5;
          h.buffs.bastion = { dur: 5, armBonus: vals.arm, mrBonus: 0.18, label: "Bastião" };
          this.recalcStats(h);
          this.shieldTeam(h, Math.round(vals.shield * 0.55), 5, 380);
          this.spawnRing(h.x, h.y, 165, "#8cc4ff", 0.48);
          break;
        case "templar_R":
          this.audio.play("ult");
          this.shake = Math.max(this.shake, 11);
          this.zones.push({ x: h.x, y: h.y, r: 225, dur: 0.9, maxDur: 0.9, kind: "holy_pillar", owner: h, color: "#a8d4ff" });
          this.spawnRing(h.x, h.y, 225, "#a8d4ff", 0.7);
          this.spawnBurst(h.x, h.y, "#fff6c2", 32, 210);
          for (const e of this.enemies) {
            if (U.dist(h.x, h.y, e.x, e.y) <= 225 + e.r) {
              this.damageEnemy(e, vals.dmg * ultBonus, "pure", h);
              e.stunTimer = Math.max(e.stunTimer, 2.2);
            }
          }
          this.buffTeam(h, "crusade", { dur: 7, armBonus: vals.arm, dmgMult: 1.18, label: "Cruzada" });
          break;

        // ---- VIKING ----
        case "viking_Q":
          this.audio.play("swing");
          this.projectiles.push({
            x: h.x, y: h.y, vx: Math.cos(ang) * 660, vy: Math.sin(ang) * 660,
            pierce: true, hitIds: new Set(), owner: h, dmg: vals.dmg, dmgType: "phys",
            slow: 0.5, shred: vals.shred, color: "#85e0ff", kind: "frost_axe", r: 17, life: 0.72,
          });
          break;
        case "viking_W":
          this.audio.play("ice");
          h.buffs.northHowl = { dur: 6, asPct: vals.as, lsBonus: vals.ls / 100, label: "Uivo" };
          this.recalcStats(h);
          this.spawnRing(h.x, h.y, 195, "#7ddbff", 0.5);
          for (const e of this.enemies) {
            if (U.dist(h.x, h.y, e.x, e.y) <= 195 + e.r) {
              this.applySlow(e, 0.45, 4);
              e.armorShred = Math.max(e.armorShred, 4);
              e.armorShredTimer = 4;
            }
          }
          break;
        case "viking_E":
          this.audio.play("swing");
          h.dash = {
            sx: h.x, sy: h.y, tx: cx, ty: cy, t: 0, dur: 0.24,
            onArrive: () => {
              this.shake = Math.max(this.shake, 6);
              this.spawnRing(h.x, h.y, 155, "#85e3ff", 0.45);
              for (const e of this.enemies) {
                if (U.dist(h.x, h.y, e.x, e.y) <= 155 + e.r) {
                  this.damageEnemy(e, vals.dmg, "phys", h);
                  e.stunTimer = Math.max(e.stunTimer, vals.stun);
                }
              }
            },
          };
          break;
        case "viking_R":
          this.audio.play("ult");
          this.shake = Math.max(this.shake, 10);
          h.buffs.valhalla = { dur: 9, hpBonus: vals.hp, dmgMult: 1 + vals.dmgPct / 100, asPct: 30, cleave: 0.75, dps: vals.dps * ultBonus, label: "Valhalla" };
          h.hp += vals.hp;
          this.recalcStats(h);
          this.spawnRing(h.x, h.y, 195, "#85e3ff", 0.65);
          break;

        // ---- MONK ----
        case "monk_Q":
          this.audio.play("swing");
          this.projectiles.push({
            x: h.x, y: h.y, vx: Math.cos(ang) * 760, vy: Math.sin(ang) * 760,
            pierce: true, hitIds: new Set(), owner: h, dmg: vals.dmg, dmgType: "fine", canCrit: true,
            stun: 0.35, shred: vals.shred, color: "#ffd166", kind: "palm_wave", r: 16, life: 0.56,
          });
          break;
        case "monk_W":
          this.audio.play("heal");
          this.healHero(h, vals.heal);
          h.buffs.windStance = { dur: 5, evaBonus: vals.eva / 100, asPct: vals.as, msBonus: 1.24, label: "Vento" };
          this.recalcStats(h);
          this.spawnRing(h.x, h.y, 115, "#ffe085", 0.45);
          break;
        case "monk_E":
          this.audio.play("swing");
          h.guaranteedCrits = Math.max(h.guaranteedCrits || 0, 2);
          h.dash = {
            sx: h.x, sy: h.y, tx: cx, ty: cy, t: 0, dur: 0.18,
            onArrive: () => {
              this.spawnRing(h.x, h.y, 130, "#ffd166", 0.38);
              for (const e of this.enemies) {
                if (U.dist(h.x, h.y, e.x, e.y) <= 130 + e.r) {
                  this.damageEnemy(e, vals.dmg, "fine", h, true);
                }
              }
            },
          };
          break;
        case "monk_R":
          this.audio.play("ult");
          h.bladeDance = { cx, cy, radius: 205, left: vals.slashes, tick: 0.04, perHit: vals.perHit * ultBonus };
          break;

        // ---- RANGER ----
        case "ranger_Q": {
          this.audio.play("arrow");
          const cnt = vals.count;
          const spread = 0.42;
          for (let i = 0; i < cnt; i++) {
            const off = cnt === 1 ? 0 : -spread / 2 + (spread * i) / (cnt - 1);
            this.projectiles.push({
              x: h.x, y: h.y, vx: Math.cos(ang + off) * 800, vy: Math.sin(ang + off) * 800,
              pierce: true, hitIds: new Set(), owner: h, dmg: vals.dmg, dmgType: "fine", canCrit: true,
              dot: { dps: 16 + h.stats.agi * 0.5, timer: 3.5, type: "poison" },
              color: "#9effb5", kind: "arrow", r: 9, life: 0.65,
            });
          }
          break;
        }
        case "ranger_W":
          this.audio.play("buy");
          if (this.mines.length >= 6) this.mines.shift();
          this.mines.push({ x: cx, y: cy, r: 140, triggerR: 50, arm: 0.4, owner: h, dmg: vals.dmg, stun: vals.stun });
          this.spawnRing(cx, cy, 55, "#6ee888", 0.35);
          break;
        case "ranger_E":
          this.audio.play("nature");
          for (let i = 0; i < vals.count; i++) {
            this.spawnSummon("spirit_wolf", h, cx + (i - 0.5) * 32, cy, vals.hp, vals.dmg, 19);
          }
          this.spawnBurst(cx, cy, "#9effb5", 14, 110);
          break;
        case "ranger_R":
          this.audio.play("ult");
          this.zones.push({
            x: cx, y: cy, r: 215, dur: 5.0, maxDur: 5.0, kind: "starfall", owner: h,
            color: "#9effb5", tick: 0.08, tickRate: 0.28, dmg: vals.waveDmg * ultBonus,
          });
          this.spawnSummon("spirit_wolf", h, cx - 35, cy, vals.hp * ultBonus, Math.round(vals.waveDmg * 0.9), 20);
          this.spawnSummon("spirit_wolf", h, cx + 35, cy, vals.hp * ultBonus, Math.round(vals.waveDmg * 0.9), 20);
          break;

        // ---- ARTILLERIST ----
        case "artillerist_Q":
          this.audio.play("fire");
          this.projectiles.push({
            x: h.x, y: h.y, vx: Math.cos(ang) * 700, vy: Math.sin(ang) * 700,
            owner: h, dmg: vals.dmg, dmgType: "magic", explodeR: 135,
            dot: { dps: vals.dot, timer: 4, type: "burn" },
            color: "#ff9b4d", kind: "mortar_shell", r: 12, life: 0.85,
          });
          break;
        case "artillerist_W":
          this.audio.play("buy");
          for (const off of [-28, 28]) {
            if (this.mines.length >= 6) this.mines.shift();
            this.mines.push({ x: cx + off, y: cy + (off > 0 ? -12 : 12), r: 145, triggerR: 50, arm: 0.45, owner: h, dmg: vals.dmg, stun: vals.stun });
          }
          this.spawnRing(cx, cy, 78, "#ff9b4d", 0.35);
          break;
        case "artillerist_E":
          this.audio.play("holy");
          h.buffs.gunpowder = { dur: 6, asPct: vals.as, dmgBonus: vals.dmg, rangeBonus: 85, label: "Pólvora" };
          this.recalcStats(h);
          this.spawnRing(h.x, h.y, 92, "#ffad57", 0.42);
          break;
        case "artillerist_R":
          this.audio.play("ult");
          this.zones.push({
            x: cx, y: cy, r: 235, dur: vals.count * 0.38 + 0.5, maxDur: vals.count * 0.38 + 0.5,
            kind: "meteor_shower", owner: h, color: "#ff7a24",
            left: vals.count, tick: 0.05, tickRate: 0.38, dmg: vals.dmg * ultBonus,
          });
          break;

        // ---- WARLOCK_H ----
        case "warlock_h_Q":
          this.audio.play("fire");
          this.projectiles.push({
            x: h.x, y: h.y, vx: Math.cos(ang) * 630, vy: Math.sin(ang) * 630,
            owner: h, dmg: vals.dmg, dmgType: "magic", explodeR: 125, shred: vals.shred,
            dot: { dps: vals.dot, timer: 4, type: "burn" },
            color: "#ff4da6", kind: "chaos_bolt", r: 13, life: 0.85,
          });
          break;
        case "warlock_h_W":
          this.audio.play("shadow");
          this.zones.push({
            x: cx, y: cy, r: 180, dur: 5.5, maxDur: 5.5, kind: "plague", owner: h,
            color: "#ff4da6", tick: 0.08, tickRate: 0.45, dps: vals.dps, shred: vals.shred, magicVuln: 0.25,
          });
          break;
        case "warlock_h_E": {
          this.audio.play("lightning");
          const first = this.findNearestEnemy(cx, cy, 180) || this.findNearestEnemy(h.x, h.y, 490);
          if (first) this.castChainLightning(h, first, vals.bounces, vals.dmg, "#ff4da6");
          this.healHero(h, vals.heal);
          break;
        }
        case "warlock_h_R":
          this.audio.play("ult");
          this.zones.push({
            x: cx, y: cy, r: 215, dur: vals.count * 0.42 + 0.5, maxDur: vals.count * 0.42 + 0.5,
            kind: "meteor_shower", owner: h, color: "#ff4d94",
            left: vals.count, tick: 0.05, tickRate: 0.42, dmg: vals.dmg * ultBonus,
          });
          this.spawnSummon("infernal", h, cx, cy, vals.hp * ultBonus, vals.gdmg * ultBonus, 22);
          break;

        // ---- GEOMANCER ----
        case "geomancer_Q":
          this.audio.play("swing");
          this.projectiles.push({
            x: h.x, y: h.y, vx: Math.cos(ang) * 660, vy: Math.sin(ang) * 660,
            pierce: true, hitIds: new Set(), owner: h, dmg: vals.dmg, dmgType: "magic",
            stun: vals.stun, color: "#e6c991", kind: "stone_spike", r: 17, life: 0.75,
          });
          break;
        case "geomancer_W":
          this.audio.play("nature");
          this.zones.push({
            x: cx, y: cy, r: 170, dur: vals.dur, maxDur: vals.dur, kind: "roots", owner: h,
            color: "#d4b47c", tick: 0.05, tickRate: 0.4, dps: vals.dps, shred: 4,
          });
          this.spawnRing(cx, cy, 170, "#d4b47c", 0.45);
          break;
        case "geomancer_E":
          this.audio.play("holy");
          h.shield = Math.max(h.shield, vals.shield);
          h.shieldTimer = 6;
          h.buffs.granite = { dur: 6, armBonus: vals.arm, label: "Granito" };
          this.recalcStats(h);
          this.spawnRing(h.x, h.y, 170, "#d4b47c", 0.5);
          for (const e of this.enemies) {
            if (U.dist(h.x, h.y, e.x, e.y) <= 170 + e.r) {
              this.damageEnemy(e, vals.dmg, "phys", h);
              this.knockback(e, h.x, h.y, 55);
            }
          }
          break;
        case "geomancer_R":
          this.audio.play("ult");
          this.shake = Math.max(this.shake, 11);
          this.zones.push({
            x: cx, y: cy, r: 230, dur: 5.5, maxDur: 5.5, kind: "quake", owner: h,
            color: "#d9b87a", tick: 0.08, tickRate: 0.35, dps: vals.dps * ultBonus, heal: 0, dmgType: "pure",
          });
          break;

        // ---- SHAMAN_H ----
        case "shaman_h_Q": {
          this.audio.play("lightning");
          const first = this.findNearestEnemy(cx, cy, 180) || this.findNearestEnemy(h.x, h.y, 490);
          if (first) {
            this.castChainLightning(h, first, vals.bounces, vals.dmg, "#5cf5e8");
            this.applySlow(first, 0.35, 3);
          }
          break;
        }
        case "shaman_h_W":
          this.audio.play("nature");
          this.spawnSummon("treant", h, cx, cy, vals.hp, vals.dmg, 19);
          this.healTeam(h, vals.heal, true);
          this.spawnRing(cx, cy, 140, "#66ffaa", 0.5);
          break;
        case "shaman_h_E":
          this.audio.play("lightning");
          this.shieldTeam(h, vals.shield, 5.5);
          this.buffTeam(h, "stormShield", { dur: 5.5, asPct: vals.as, msBonus: 1.16, dmg: vals.dmg, label: "Tempestade" });
          this.spawnRing(h.x, h.y, 185, "#66f5e8", 0.5);
          break;
        case "shaman_h_R":
          this.audio.play("ult");
          this.healTeam(h, vals.heal * ultBonus, true);
          this.zones.push({
            x: h.x, y: h.y, r: 300, dur: vals.waves * 0.65 + 0.5, maxDur: vals.waves * 0.65 + 0.5,
            kind: "thunder_storm", owner: h, color: "#66f5e8",
            left: vals.waves, tick: 0.08, tickRate: 0.65, dmg: vals.dmg * ultBonus,
          });
          break;
      }
      } finally {
        if (this.isPvp()) this.enemies = _origEnemies;
      }
    }

    castChainLightning(owner, startEnemy, bounces, dmg, color) {
      const hit = new Set();
      let cur = startEnemy;
      let prevX = owner.x;
      let prevY = owner.y;
      let curDmg = dmg;
      for (let i = 0; i < bounces; i++) {
        if (!cur) break;
        hit.add(cur.id);
        this.beams.push({ x1: prevX, y1: prevY, x2: cur.x, y2: cur.y, color, w: 7, t: 0.32, maxT: 0.32, bolt: true, seed: Math.random() * 999 });
        this.spawnRing(cur.x, cur.y, 44, color, 0.26);
        this.spawnBurst(cur.x, cur.y, "#d8f6ff", 7, 115);
        this.damageEnemy(cur, curDmg, "magic", owner);
        prevX = cur.x;
        prevY = cur.y;
        curDmg *= 0.92;
        // Find next nearest unhit
        let best = null;
        let bestD = 250;
        for (const e of this.targetsFor(owner)) {
          if (hit.has(e.id) || e.hp <= 0) continue;
          const d = U.dist(prevX, prevY, e.x, e.y);
          if (d < bestD) { bestD = d; best = e; }
        }
        cur = best;
      }
    }

    // ==================== SUMMONS ====================
    spawnSummon(kind, owner, x, y, hp, dmg, dur) {
      if (this.summons.length >= 12) this.summons.shift();
      const ownerTb = (owner && !owner.isAlly) ? (owner.talentBonus || (!this.isMultiplayer ? this.talentBonus : null)) : null;
      const classHpMult = owner && owner.classId === "druid" ? 1.20 : owner && owner.classId === "ranger" ? 1.25 : 1;
      const classDmgMult = owner && owner.classId === "druid" ? 1.15 : owner && owner.classId === "ranger" ? 1.20 : 1;
      const classSpdMult = owner && owner.classId === "ranger" ? 1.20 : 1;
      const sMult = 1 + ((ownerTb && ownerTb.summonMult) || 0);
      const effHp = Math.round(hp * sMult * classHpMult);
      const effDmg = Math.round(dmg * sMult * classDmgMult);
      const pos = this.clampToArena(x, y);
      this.summons.push({
        id: this.nextId++,
        kind, owner,
        x: pos.x, y: pos.y,
        r: kind === "infernal" ? 28 : kind === "treant" ? 19 : kind === "spirit_wolf" ? 16 : 14,
        hp: effHp, maxHp: effHp, dmg: effDmg,
        as: kind === "infernal" ? 0.95 : kind === "treant" ? 0.8 : kind === "spirit_wolf" ? 1.35 : 1.15,
        speed: Math.round((kind === "infernal" ? 190 : kind === "spirit_wolf" ? 285 : 210) * classSpdMult),
        range: kind === "infernal" ? 72 : 52,
        attackCd: 0.2,
        life: dur, maxLife: dur,
        facing: -Math.PI / 2,
        walkAnim: 0,
        hitFlash: 0,
        auraTick: 0.4,
      });
    }

    updateSummons(dt) {
      for (let i = this.summons.length - 1; i >= 0; i--) {
        const s = this.summons[i];
        s.life -= dt;
        s.attackCd = Math.max(0, s.attackCd - dt);
        s.hitFlash = Math.max(0, s.hitFlash - dt * 5);
        if (s.life <= 0 || s.hp <= 0) {
          this.spawnBurst(s.x, s.y, s.kind === "infernal" ? "#ff7b33" : "#9bd4a8", 10, 80);
          this.summons.splice(i, 1);
          continue;
        }
        if (s.kind === "infernal") {
          s.auraTick -= dt;
          if (s.auraTick <= 0) {
            s.auraTick = 0.5;
            for (const e of this.enemies) {
              if (U.dist(s.x, s.y, e.x, e.y) <= 135 + e.r) {
                this.damageEnemy(e, s.dmg * 0.35, "magic", s.owner, false, true);
              }
            }
          }
        }
        const target = this.findNearestEnemy(s.x, s.y, 440);
        if (target) {
          const d = U.dist(s.x, s.y, target.x, target.y);
          if (d <= s.range + target.r) {
            s.facing = U.angle(s.x, s.y, target.x, target.y);
            if (s.attackCd <= 0) {
              s.attackCd = 1 / s.as;
              this.damageEnemy(target, s.dmg, "phys", s.owner, false, true);
              if (s.kind === "infernal") {
                this.spawnRing(target.x, target.y, 85, "#ff7a33", 0.25);
                for (const e of this.enemies) {
                  if (e.id !== target.id && U.dist(target.x, target.y, e.x, e.y) <= 85 + e.r) {
                    this.damageEnemy(e, s.dmg * 0.55, "phys", s.owner, false, true);
                  }
                }
              }
            }
          } else {
            const ang = U.angle(s.x, s.y, target.x, target.y);
            s.x += Math.cos(ang) * s.speed * dt;
            s.y += Math.sin(ang) * s.speed * dt;
            s.facing = ang;
            s.walkAnim += dt * 9;
          }
        } else {
          const d = U.dist(s.x, s.y, s.owner.x, s.owner.y);
          if (d > 95) {
            const ang = U.angle(s.x, s.y, s.owner.x, s.owner.y);
            s.x += Math.cos(ang) * s.speed * 0.8 * dt;
            s.y += Math.sin(ang) * s.speed * 0.8 * dt;
            s.facing = ang;
            s.walkAnim += dt * 8;
          }
        }
        this.resolveArenaCollisions(s);
      }
    }

    // ==================== ENEMIES ====================
    updateEnemies(dt) {
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (e.hp <= 0) {
          this.enemies.splice(i, 1);
          continue;
        }
        e.hitFlash = Math.max(0, e.hitFlash - dt * 5);
        e.spawnGlow = Math.max(0, e.spawnGlow - dt);
        e.attackCd = Math.max(0, e.attackCd - dt);
        if (e.armorShredTimer > 0) { e.armorShredTimer -= dt; if (e.armorShredTimer <= 0) e.armorShred = 0; }
        if (e.magicVulnTimer > 0) { e.magicVulnTimer -= dt; if (e.magicVulnTimer <= 0) e.magicVuln = 0; }
        if (e.allVulnTimer > 0) { e.allVulnTimer -= dt; if (e.allVulnTimer <= 0) e.allVuln = 0; }
        if (e.healCutTimer > 0) e.healCutTimer -= dt;
        if (e.slowTimer > 0) { e.slowTimer -= dt; if (e.slowTimer <= 0) e.slowPct = 0; }
        if (e.rootTimer > 0) e.rootTimer -= dt;

        // DoTs
        for (let dIdx = e.dots.length - 1; dIdx >= 0; dIdx--) {
          const dot = e.dots[dIdx];
          dot.timer -= dt;
          dot.acc = (dot.acc || 0) + dt;
          if (dot.acc >= 0.4) {
            dot.acc -= 0.4;
            this.damageEnemy(e, dot.dps * 0.4, dot.type === "poison" ? "pure" : "magic", dot.owner, false, true);
          }
          if (dot.timer <= 0) e.dots.splice(dIdx, 1);
        }
        if (e.hp <= 0) { this.enemies.splice(i, 1); continue; }

        if (e.stunTimer > 0) {
          e.stunTimer -= dt;
          continue;
        }

        // Healer Shaman pulse
        if (e.def.healer) {
          e.healCd -= dt;
          if (e.healCd <= 0) {
            e.healCd = 4.6;
            const healAmt = e.maxHp * 0.22 * (e.healCutTimer > 0 ? 0.5 : 1);
            this.spawnRing(e.x, e.y, 130, "#6bffa8", 0.45);
            for (const o of this.enemies) {
              if (U.dist(e.x, e.y, o.x, o.y) <= 130) {
                o.hp = Math.min(o.maxHp, o.hp + healAmt * (o.healCutTimer > 0 ? 0.5 : 1));
              }
            }
          }
        }

        // Boss special telegraphed attacks (targets nearest living player in multiplayer!)
        if (e.boss) {
          const bossTarget = this.getHumanHeroes().filter((hh) => hh.alive).sort((a, b) => U.dist(e.x, e.y, a.x, a.y) - U.dist(e.x, e.y, b.x, b.y))[0];
          if (bossTarget) {
            e.bossCd -= dt;
            const distH = U.dist(e.x, e.y, bossTarget.x, bossTarget.y);
            if (e.bossCd <= 0 && distH <= (this.gameMode === "boss_rush" ? 900 : 420)) {
              const prevH = this.hero;
              this.hero = bossTarget;
              try { this.castBossMechanic(e); } finally { this.hero = prevH; }
            }
          }
        }

        // Find nearby defender target (summon or hero)
        const defTarget = this.findDefenderTarget(e);
        if (defTarget) {
          const distT = U.dist(e.x, e.y, defTarget.x, defTarget.y);
          if (distT <= e.range + defTarget.r) {
            e.facing = U.angle(e.x, e.y, defTarget.x, defTarget.y);
            if (e.attackCd <= 0) {
              e.attackCd = 1 / e.as;
              if (e.def.explosive && !defTarget.isHero) {
                this.enemyExplode(e);
                this.enemies.splice(i, 1);
                continue;
              }
              if (e.def.ranged) {
                this.projectiles.push({
                  x: e.x, y: e.y,
                  vx: Math.cos(e.facing) * 400, vy: Math.sin(e.facing) * 400,
                  fromEnemy: true, owner: e, dmg: e.dmg,
                  color: e.def.projColor || "#ff8066", kind: "e_orb", r: 6, life: 1.6,
                });
              } else {
                this.damageDefender(defTarget, e.dmg, "phys", e);
                if (e.def.explosive) {
                  this.enemyExplode(e);
                  this.enemies.splice(i, 1);
                  continue;
                }
              }
            }
            continue;
          }
        }

        // Move directly toward hero in Survival / Boss Rush, or along lane path in Enfo's!
        if (e.rootTimer <= 0) {
          const spd = e.baseSpeed * (1 - e.slowPct);
          let gx, gy;
          if (this.isOpenArena()) {
            gx = defTarget ? defTarget.x : (this.hero && this.hero.alive ? this.hero.x : 700);
            gy = defTarget ? defTarget.y : (this.hero && this.hero.alive ? this.hero.y : 420);
          } else {
            gx = e.path[e.wp] ? e.path[e.wp].x : W.GATE_X;
            gy = e.path[e.wp] ? e.path[e.wp].y : W.GATE_Y + 20;
            if (defTarget && U.dist(e.x, e.y, defTarget.x, defTarget.y) < (e.def.ranged ? 255 : 155)) {
              gx = defTarget.x;
              gy = defTarget.y;
            } else if (e.path[e.wp] && U.dist(e.x, e.y, gx, gy) < 34) {
              e.wp = Math.min(e.path.length - 1, e.wp + 1);
              gx = e.path[e.wp].x;
              gy = e.path[e.wp].y;
            }
          }

          const ang = U.angle(e.x, e.y, gx, gy);
          let mx = Math.cos(ang) * spd;
          let my = Math.sin(ang) * spd;

          // Soft separation so hordes fan out organically
          let sepX = 0, sepY = 0;
          for (let j = 0; j < this.enemies.length; j++) {
            if (i === j) continue;
            const o = this.enemies[j];
            const minD = e.r + o.r + 3;
            const dx = e.x - o.x;
            const dy = e.y - o.y;
            const dSq = dx * dx + dy * dy;
            if (dSq > 0.1 && dSq < minD * minD) {
              const d = Math.sqrt(dSq);
              const f = (minD - d) * 3.2;
              sepX += (dx / d) * f;
              sepY += (dy / d) * f;
            }
          }
          e.x += (mx + sepX) * dt;
          e.y += (my + sepY) * dt;
          e.facing = ang;
          e.walkAnim += dt * (spd / 14);
        }

        this.resolveArenaCollisions(e, true);

        // Check Sanctuary Life Gate breach (ONLY in Enfo's mode — Survival / Boss Rush have no gate!)
        if (!this.isOpenArena() && e.y >= W.GATE_Y - 12 && Math.abs(e.x - W.GATE_X) <= W.GATE_HALF_W) {
          this.lives = Math.max(0, this.lives - e.lives);
          this.shake = Math.max(this.shake, e.boss ? 14 : 6);
          this.spawnRing(e.x, W.GATE_Y, e.boss ? 130 : 65, "#ff3b52", 0.5);
          this.addText(e.x, W.GATE_Y - 22, `-${e.lives} VIDA`, "#ff5c72", 18);
          this.audio.play("life_lost");
          this.enemies.splice(i, 1);
          if (this.lives <= 0) {
            this.awardTalentPoints(false);
            this.state = "defeat";
            this.audio.play("defeat");
            return;
          }
        }
      }
    }

    enemyExplode(e) {
      this.audio.play("fire");
      this.spawnRing(e.x, e.y, 98, "#ff8c2b", 0.4);
      this.spawnBurst(e.x, e.y, "#ffae42", 18, 130);
      if (this.hero.alive && U.dist(e.x, e.y, this.hero.x, this.hero.y) <= 98 + this.hero.r) {
        this.damageDefender(this.hero, e.dmg * 1.4, "magic", e);
      }
      for (const s of this.summons) {
        if (U.dist(e.x, e.y, s.x, s.y) <= 98 + s.r) s.hp -= e.dmg * 1.4;
      }
    }

    findDefenderTarget(e) {
      const open = this.isOpenArena();
      let best = null;
      let bestD = open ? Infinity : (e.def.ranged ? e.range + 45 : 165);
      for (const s of this.summons) {
        if (s.hp <= 0) continue;
        const d = U.dist(e.x, e.y, s.x, s.y);
        if (d < bestD) { bestD = d; best = s; }
      }
      if (this.hero && this.hero.alive && (open || this.hero.invulnTimer <= 0)) {
        const d = U.dist(e.x, e.y, this.hero.x, this.hero.y);
        if (d < bestD * (best ? 0.85 : 1)) { bestD = d; best = this.hero; }
      }
      for (const hh of this.getAllHeroes()) {
        if (hh === this.hero || !hh.alive || (!open && hh.invulnTimer > 0)) continue;
        const d = U.dist(e.x, e.y, hh.x, hh.y);
        if (d < bestD) { bestD = d; best = hh; }
      }
      return best;
    }

    // ==================== DAMAGE & REWARDS ====================
    damageEnemy(e, rawDmg, type, owner, canCrit = false, quiet = false) {
      if (!e || e.hp <= 0) return 0;
      if (e.cls) {
        if (!this.isPvp() || this.pvpPhase !== "fight") return 0;
        if (owner && owner.cls && e.team === owner.team) return 0;
        let pvpDmg = rawDmg * 0.36;
        if (type === "magic" && owner && owner.stats) pvpDmg *= (1 + owner.stats.spellAmp * 0.65);
        if (canCrit && owner && owner.stats && (owner.guaranteedCrits > 0 || Math.random() < owner.stats.critChance)) {
          if (owner.guaranteedCrits > 0) { owner.guaranteedCrits -= 1; if (owner.guaranteedCrits <= 0) delete owner.buffs.coup; }
          pvpDmg *= owner.stats.critMult;
        }
        const dealt = Math.max(1, Math.round(pvpDmg));
        this.damageDefender(e, dealt, type, owner);
        if ((type === "magic" || type === "pure") && owner && owner.stats && owner.stats.spellLifesteal > 0 && !quiet) {
          this.healHero(owner, dealt * owner.stats.spellLifesteal * 0.5, false);
        }
        return dealt;
      }
      let dmg = rawDmg;
      let isCrit = false;

      if (type === "magic" && owner && owner.stats) {
        dmg *= (1 + owner.stats.spellAmp);
        // Magic Nv 5 Milestone Passive: Sobrecarga Arcana (Spell Crit!)
        if (owner.stats.spellCritChance > 0 && Math.random() < owner.stats.spellCritChance) {
          dmg *= 1.65;
          isCrit = true;
        }
      }
      // Damage Nv 5 Milestone Passive: Execução Brutal (<30% HP!)
      if (owner && owner.stats && owner.stats.executeBonus > 0 && e.hp / e.maxHp < 0.3) {
        dmg *= (1 + Math.min(1.5, owner.stats.executeBonus));
      }

      if (canCrit && owner && owner.stats) {
        if (owner.guaranteedCrits > 0 || Math.random() < owner.stats.critChance) {
          isCrit = true;
          if (owner.guaranteedCrits > 0) {
            owner.guaranteedCrits -= 1;
            if (owner.guaranteedCrits <= 0) delete owner.buffs.coup;
          }
          dmg *= owner.stats.critMult;
        }
      }

      // Apply armor / magic resist / vulnerabilities
      if (type === "phys" || type === "fine") {
        const effArm = e.armor - e.armorShred;
        const dr = (0.055 * effArm) / (1 + 0.055 * Math.abs(effArm));
        dmg *= (1 - dr);
      } else if (type === "magic") {
        dmg *= (1 - e.mr);
        if (e.magicVuln > 0) dmg *= (1 + e.magicVuln);
        if (owner && owner.classId === "pyromancer" && (owner.aghLevel || 0) >= 2 && e.dots.some((d) => d.type === "burn")) dmg *= 1.2;
      }
      if (e.allVuln > 0) dmg *= (1 + e.allVuln);
      if (owner && owner.classId === "cryomancer" && (e.slowTimer > 0 || e.stunTimer > 0 || e.rootTimer > 0)) dmg *= 1.18;
      if (owner && owner.classId === "cryomancer" && (owner.aghLevel || 0) >= 2 && (e.slowTimer > 0 || e.stunTimer > 0)) dmg *= 1.25;
      // Innate Sniper (distance + boss), Assassin (<50% HP execute), Pyromancer burn & Warlock shred!
      if (owner && owner.classId === "sniper" && canCrit && !quiet) {
        const d = U.dist(owner.x, owner.y, e.x, e.y);
        dmg *= (1 + Math.min(0.35, Math.max(0, d / 380) * 0.35) + (e.boss ? 0.20 : 0));
      } else if (owner && owner.classId === "assassin" && canCrit && e.hp / e.maxHp < 0.5) {
        dmg *= 1.20;
      }
      if (!quiet && owner && owner.classId === "pyromancer" && e.dots) {
        const bDps = 12 + owner.stats.int * 0.4;
        const ex = e.dots.find((d) => d.passiveBurn);
        if (ex) { ex.dps = Math.max(ex.dps, bDps); ex.timer = 3; ex.owner = owner; }
        else e.dots.push({ dps: bDps, timer: 3, type: "burn", owner, passiveBurn: true });
      } else if (!quiet && owner && owner.classId === "warlock_h") {
        e.armorShred = Math.max(e.armorShred || 0, 3);
        e.armorShredTimer = Math.max(e.armorShredTimer || 0, 4);
        e.magicVuln = Math.max(e.magicVuln || 0, 0.08);
        e.magicVulnTimer = Math.max(e.magicVulnTimer || 0, 4);
      }

      dmg = Math.max(1, Math.round(dmg));
      e.hp -= dmg;
      e.hitFlash = 1;

      // Spell Lifesteal (Octarine Core!)
      if ((type === "magic" || type === "pure") && owner && owner.stats && owner.stats.spellLifesteal > 0 && !quiet) {
        this.healHero(owner, dmg * owner.stats.spellLifesteal, false);
      }

      // Damage numbers (styled clearly by damage type!)
      if (!quiet || isCrit || dmg >= 65) {
        const col = isCrit ? "#ffdf4d" : type === "magic" ? "#7acaff" : type === "pure" ? "#fff6c2" : type === "fine" ? "#ffad70" : "#f2e9dc";
        const sz = isCrit ? 19 : dmg >= 220 ? 16 : 12;
        this.addText(e.x + U.rand(-12, 12), e.y - e.r - 4, isCrit ? `${dmg}!` : `${dmg}`, col, sz);
        if (isCrit) {
          this.audio.play("crit");
          this.spawnBurst(e.x, e.y, "#ffe066", 7, 110);
        }
      }

      if (e.hp <= 0) {
        this.onEnemyKilled(e, owner);
      }
      return dmg;
    }

    onEnemyKilled(e, killer) {
      this.kills += 1;
      const kHero = killer && killer.cls ? killer : this.hero;
      const bountyMult = (kHero && kHero.buffs.rune_bounty ? 1.65 : 1);
      const kTb = (kHero && !kHero.isAlly) ? (kHero.talentBonus || (!this.isMultiplayer ? this.talentBonus : null)) : null;
      const tGold = 1 + ((kTb && kTb.goldMult) || 0) + (e.boss ? ((kTb && kTb.bossGoldMult) || 0) : 0);
      const gainG = Math.round(e.gold * bountyMult * tGold);
      if (this.isMultiplayer && !this.isPvp()) {
        // Full 100% shared XP & Gold across all human players (including while respawning)
        for (const hh of this.getHumanHeroes()) {
          hh.gold = (hh.gold || 0) + gainG;
          this.gainXp(hh, e.xp);
        }
      } else {
        this.gold += gainG;
        this.gainXp(this.hero, e.xp);
        if (this.ally && this.ally.alive) this.gainXp(this.ally, Math.round(e.xp * 0.75));
      }
      this.addText(e.x, e.y - 12, `+${gainG}g`, "#ffd65c", 12);
      this.spawnBurst(e.x, e.y, e.accent, e.boss ? 36 : 10, e.boss ? 190 : 95);
      this.decals.push({ x: e.x, y: e.y, r: e.boss ? 36 : 14, kind: "ichor", color: e.color, t: 8 });
      if (this.decals.length > 75) this.decals.shift();
      this.audio.play(e.boss ? "ult" : "kill");
      if (e.boss) {
        this.shake = Math.max(this.shake, 14);
        this.spawnRune(e.x, e.y);
      }
      // Innate On-Kill Class Passives (Barbarian Sangue Fervente, Necromancer Colheita de Almas)!
      if (kHero && kHero.classId === "barbarian" && kHero.alive) {
        const stacks = Math.min(12, (kHero.buffs.bloodBoil ? (kHero.passiveStacks || 0) : 0) + 1);
        kHero.passiveStacks = stacks;
        kHero.buffs.bloodBoil = { dur: 6, dmgMult: 1 + stacks * 0.015, asPct: stacks * 2, label: `Sangue ×${stacks}` };
        this.recalcStats(kHero);
      } else if (kHero && kHero.classId === "necromancer" && kHero.alive) {
        this.healHero(kHero, kHero.stats.maxHp * 0.02, false);
        kHero.mp = Math.min(kHero.stats.maxMp, kHero.mp + kHero.stats.maxMp * 0.025);
        const prev = kHero.passiveStacks || 0;
        kHero.passiveStacks = Math.min(15, prev + 1);
        if (kHero.passiveStacks !== prev) this.recalcStats(kHero);
      }
      // Dedicated Aghanim On-Kill Passives!
      const h = killer && killer.cls ? killer : this.hero;
      const agh = h ? (h.aghLevel || 0) : 0;
      if (agh >= 3 && h.classId === "assassin") {
        this.spawnRing(e.x, e.y, 130, "#d59eff", 0.35);
        for (const o of this.enemies) {
          if (o.id !== e.id && U.dist(e.x, e.y, o.x, o.y) <= 130 + o.r) this.damageEnemy(o, h.stats.totalDmg * 1.1, "fine", h, false, true);
        }
        for (let sIdx = 0; sIdx < 4; sIdx++) h.skillCds[sIdx] = Math.max(0, h.skillCds[sIdx] - 1.2);
      } else if (agh >= 3 && h.classId === "sniper") {
        this.spawnRing(e.x, e.y, 125, "#ffae42", 0.35);
        for (const o of this.enemies) {
          if (o.id !== e.id && U.dist(e.x, e.y, o.x, o.y) <= 125 + o.r) this.damageEnemy(o, 140 + h.stats.agi * 2, "magic", h, false, true);
        }
      } else if (agh >= 3 && h.classId === "pyromancer") {
        this.spawnRing(e.x, e.y, 140, "#ff6a1a", 0.38);
        for (const o of this.enemies) {
          if (o.id !== e.id && U.dist(e.x, e.y, o.x, o.y) <= 140 + o.r) this.damageEnemy(o, 160 + h.stats.int * 2.2, "magic", h, false, true);
        }
      } else if (agh >= 2 && h.classId === "necromancer" && Math.random() < 0.25) {
        this.spawnSummon("skeleton", h, e.x, e.y, Math.round(180 + h.stats.int * 5.5), Math.round(22 + h.stats.int * 0.8), 16);
      } else if (agh >= 3 && h.classId === "monk") {
        this.healHero(h, h.stats.maxHp * 0.04, false);
        h.mp = Math.min(h.stats.maxMp, h.mp + h.stats.maxMp * 0.04);
        for (let sIdx = 0; sIdx < 4; sIdx++) h.skillCds[sIdx] = Math.max(0, h.skillCds[sIdx] - 0.9);
      } else if (agh >= 3 && h.classId === "artillerist") {
        this.spawnRing(e.x, e.y, 140, "#ff9b4d", 0.36);
        for (const o of this.enemies) {
          if (o.id !== e.id && U.dist(e.x, e.y, o.x, o.y) <= 140 + o.r) this.damageEnemy(o, 140 + h.stats.agi * 2, "magic", h, false, true);
        }
      } else if (agh >= 2 && h.classId === "warlock_h") {
        h.mp = Math.min(h.stats.maxMp, h.mp + h.stats.maxMp * 0.04);
        this.spawnRing(e.x, e.y, 135, "#ff4da6", 0.35);
        for (const o of this.enemies) {
          if (o.id !== e.id && U.dist(e.x, e.y, o.x, o.y) <= 135 + o.r) this.damageEnemy(o, 135 + h.stats.int * 1.8, "magic", h, false, true);
        }
      }
    }

    damageDefender(target, rawDmg, type, attacker) {
      // Summon
      if (!target.cls) {
        target.hp -= rawDmg;
        target.hitFlash = 1;
        return;
      }
      const h = target;
      if (!h.alive || h.invulnTimer > 0) return;

      // Evasion
      if (Math.random() < h.stats.evasion) {
        this.addText(h.x, h.y - 28, "ESQUIVA", "#9ceeff", 12);
        return;
      }

      let dmg = rawDmg;
      if (type === "phys") {
        const dr = (0.055 * h.stats.armor) / (1 + 0.055 * Math.abs(h.stats.armor));
        dmg *= (1 - dr);
      } else if (type === "magic") {
        dmg *= (1 - h.stats.mr);
      }
      if (h.stats.flatDr > 0) dmg *= (1 - h.stats.flatDr);
      dmg = Math.max(1, Math.round(dmg));

      // Defense Nv 3 Milestone Passive: Égide Reativa!
      if (h.stats.reactiveAegisStacks > 0) {
        const pulseDmg = 28 + h.stats.armor * 1.4;
        for (const e of this.enemies) {
          if (U.dist(h.x, h.y, e.x, e.y) <= 135 + e.r) {
            this.applySlow(e, 0.35, 1.8);
            this.damageEnemy(e, pulseDmg * h.stats.reactiveAegisStacks, "magic", h, false, true);
          }
        }
      }
      // Aghanim Paladin 2: Retaliação Solar!
      if (h.classId === "paladin" && (h.aghLevel || 0) >= 2) {
        this.spawnRing(h.x, h.y, 145, "#ffe87a", 0.38);
        for (const e of this.enemies) {
          if (U.dist(h.x, h.y, e.x, e.y) <= 145 + e.r) this.damageEnemy(e, 80 + h.stats.str * 2, "pure", h, false, true);
        }
      } else if (h.classId === "templar" && (h.aghLevel || 0) >= 2) {
        this.healHero(h, h.stats.maxHp * 0.04, false);
        this.spawnRing(h.x, h.y, 140, "#8cc4ff", 0.35);
        for (const e of this.enemies) {
          if (U.dist(h.x, h.y, e.x, e.y) <= 140 + e.r) this.damageEnemy(e, 70 + h.stats.str * 1.8, "magic", h, false, true);
        }
      } else if (h.classId === "geomancer" && (h.aghLevel || 0) >= 3) {
        this.spawnRing(h.x, h.y, 155, "#d4b47c", 0.38);
        for (const e of this.enemies) {
          if (U.dist(h.x, h.y, e.x, e.y) <= 155 + e.r) this.damageEnemy(e, 110 + h.stats.int * 1.8, "magic", h, false, true);
        }
      }

      // Blade Mail & Thorns reflection
      if (attacker && attacker.hp > 0) {
        if (h.buffs.blademail) {
          this.damageEnemy(attacker, rawDmg, "pure", h, false, true);
        } else if (h.stats.thorns > 0) {
          this.damageEnemy(attacker, h.stats.thorns, "pure", h, false, true);
        }
      }

      if (h.shield > 0) {
        const abs = Math.min(h.shield, dmg);
        h.shield -= abs;
        dmg -= abs;
      }
      h.hp -= dmg;
      h.hitFlash = 1;
      if (dmg > 0) this.addText(h.x + U.rand(-8, 8), h.y - 24, `-${dmg}`, "#ff707a", 13);

      // Innate Paladin Passive: Fé Inabalável (auto shield + heal below 40% HP, 18s CD!)
      if (h.hp > 0 && h.classId === "paladin" && (h.passiveCd || 0) <= 0 && h.hp / h.stats.maxHp <= 0.40) {
        h.passiveCd = 18;
        const shAmt = Math.round(h.stats.maxHp * 0.25);
        h.shield = Math.max(h.shield || 0, shAmt);
        h.shieldTimer = Math.max(h.shieldTimer || 0, 5);
        this.healHero(h, h.stats.maxHp * 0.10, true);
        this.spawnRing(h.x, h.y, 130, "#ffe478", 0.5);
        this.addText(h.x, h.y - 46, "FÉ INABALÁVEL!", "#ffe87a", 15);
        this.audio.play("holy");
      }

      if (h.hp <= 0) {
        h.hp = 0;
        h.alive = false;
        if (h.classId === "necromancer" && h.passiveStacks > 0) {
          h.passiveStacks = Math.floor(h.passiveStacks * 0.5);
          this.recalcStats(h);
        }
        this.spawnBurst(h.x, h.y, "#ff596c", 28, 160);
        this.addText(h.x, h.y - 30, "MORREU!", "#ff596c", 20);
        this.audio.play("life_lost");
        // PvP Duel round defeat check
        if (this.isPvp()) {
          h.pvpDeaths = (h.pvpDeaths || 0) + 1;
          if (attacker && attacker.cls && attacker !== h) {
            attacker.pvpKills = (attacker.pvpKills || 0) + 1;
            attacker.gold = (attacker.gold || 0) + 350;
            this.addText(attacker.x, attacker.y - 44, "ABATE! +350g", "#ffd859", 14);
          }
          this.checkPvpRoundEnd();
          return;
        }
        // Cumulative death penalty (5s + 1s per previous death) + ally corpse revive (5s)!
        h.deaths = (h.deaths || 0) + 1;
        h.deathX = h.x;
        h.deathY = h.y;
        h.reviveProgress = 0;
        h.moveTarget = null;
        h.attackTarget = null;
        h.attackMove = false;
        h.respawnTimer = 5 + (h.deaths - 1);
        // Permadeath in Survival & Boss Rush: ends ONLY when ALL human players fall!
        if (this.isOpenArena() && !h.isAlly) {
          const anyAlive = this.getHumanHeroes().some((hh) => hh.alive);
          if (!anyAlive) {
            this.saveBestSurvival();
            this.awardTalentPoints(false);
            this.state = "defeat";
            this.audio.play("defeat");
            return;
          }
          this.addText(h.x, h.y - 52, `CAIU (${h.respawnTimer}s) · Aliado pode reviver (5s)!`, "#ff9eb0", 13);
          return;
        }
      }
    }

    healHero(h, amt, showText = true, fromClericBoost = false) {
      if (!h || !h.alive) return;
      const tb = !h.isAlly ? (h.talentBonus || (!this.isMultiplayer ? this.talentBonus : null)) : null;
      const hm = (tb ? (1 + (tb.healMult || 0)) : 1) * (!fromClericBoost && h.classId === "cleric" ? 1.20 : 1);
      const before = h.hp;
      h.hp = Math.min(h.stats.maxHp, h.hp + amt * hm);
      const gain = Math.round(h.hp - before);
      if (showText && gain > 8) this.addText(h.x, h.y - 30, `+${gain}`, "#66f59f", 13);
    }

    // Team-wide Support Helpers (Cleric, Bard, Templar, Shaman, multiplayer co-op + AI ally + summons)
    healTeam(owner, amt, showText = true, range = Infinity) {
      const cMult = owner && owner.classId === "cleric" ? 1.20 : 1;
      const effAmt = amt * cMult;
      for (const hh of this.getAllHeroes()) {
        if (!hh.alive || !this.sameTeam(owner, hh)) continue;
        if (range < Infinity && U.dist(owner.x, owner.y, hh.x, hh.y) > range) continue;
        this.healHero(hh, effAmt, showText, cMult > 1);
      }
      for (const s of this.summons) {
        if (!this.sameTeam(owner, s.owner)) continue;
        if (range < Infinity && U.dist(owner.x, owner.y, s.x, s.y) > range) continue;
        s.hp = Math.min(s.maxHp, s.hp + effAmt * 0.75);
      }
    }

    shieldTeam(owner, shieldAmt, dur = 6, range = Infinity) {
      for (const hh of this.getAllHeroes()) {
        if (!hh.alive || !this.sameTeam(owner, hh)) continue;
        if (range < Infinity && U.dist(owner.x, owner.y, hh.x, hh.y) > range) continue;
        hh.shield = Math.max(hh.shield, Math.round(shieldAmt));
        hh.shieldTimer = Math.max(hh.shieldTimer || 0, dur);
        this.addText(hh.x, hh.y - 36, `Escudo +${Math.round(shieldAmt)}`, "#ffe585", 13);
      }
    }

    buffTeam(owner, key, buffObj, range = Infinity) {
      for (const hh of this.getAllHeroes()) {
        if (!hh.alive || !this.sameTeam(owner, hh)) continue;
        if (range < Infinity && U.dist(owner.x, owner.y, hh.x, hh.y) > range) continue;
        hh.buffs[key] = Object.assign({}, buffObj);
        this.recalcStats(hh);
      }
    }

    restoreTeamManaCd(owner, mpAmt = 0, cdCut = 0, cleanse = false, range = Infinity) {
      for (const hh of this.getAllHeroes()) {
        if (!hh.alive || !this.sameTeam(owner, hh)) continue;
        if (range < Infinity && U.dist(owner.x, owner.y, hh.x, hh.y) > range) continue;
        if (cleanse) delete hh.buffs.slow;
        if (mpAmt > 0) hh.mp = Math.min(hh.stats.maxMp, hh.mp + mpAmt);
        if (cdCut > 0) {
          for (let i = 0; i < 4; i++) hh.skillCds[i] = Math.max(0, hh.skillCds[i] - cdCut);
        }
        if (mpAmt > 0 || cdCut > 0) this.recalcStats(hh);
      }
    }

    gainXp(h, amt) {
      if (!h || h.level >= MAX_LEVEL) return;
      const tb = !h.isAlly ? (h.talentBonus || (!this.isMultiplayer ? this.talentBonus : null)) : null;
      const xm = tb ? (1 + (tb.xpMult || 0)) : 1;
      h.xp += amt * xm;
      while (h.xp >= h.xpNext && h.level < MAX_LEVEL) {
        h.xp -= h.xpNext;
        h.level += 1;
        h.xpNext = xpForLevel(h.level);
        h.skillPoints += 1;
        this.recalcStats(h);
        if (h.alive) {
          h.hp = Math.min(h.stats.maxHp, h.hp + 95);
          h.mp = Math.min(h.stats.maxMp, h.mp + 65);
        }
        if (!h.isAlly) {
          this.spawnRing(h.x, h.y, 120, "#ffe47a", 0.65);
          this.spawnBurst(h.x, h.y, "#fff0a6", 20, 140);
          const msg = h.level === 6 ? `NÍVEL 6! ULTIMATE LIBERADA!` : `NÍVEL ${h.level}!`;
          this.addText(h.x, h.y - 44, msg, "#ffe67a", h.level === 6 ? 17 : 15);
          this.audio.play("levelup");
        }
      }
    }

    // ==================== PROJECTILES, MINES, ZONES, RUNES ====================
    updateMines(dt) {
      for (let i = this.mines.length - 1; i >= 0; i--) {
        const m = this.mines[i];
        if (m.arm > 0) { m.arm -= dt; continue; }
        const hit = this.targetsFor(m.owner).some((e) => U.dist(m.x, m.y, e.x, e.y) <= m.triggerR + e.r);
        if (hit) {
          this.audio.play("fire");
          this.shake = Math.max(this.shake, 7);
          this.spawnRing(m.x, m.y, m.r, "#ff8c2e", 0.45);
          this.spawnBurst(m.x, m.y, "#ffd066", 22, 160);
          for (const e of this.targetsFor(m.owner)) {
            if (U.dist(m.x, m.y, e.x, e.y) <= m.r + e.r) {
              this.damageEnemy(e, m.dmg, "magic", m.owner);
              e.stunTimer = Math.max(e.stunTimer, m.stun);
            }
          }
          this.mines.splice(i, 1);
        }
      }
    }

    updateProjectiles(dt) {
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        p.life -= dt;
        if (p.life <= 0) { this.projectiles.splice(i, 1); continue; }

        // Homing for basic ranged attacks
        if (p.target && p.target.hp > 0 && !p.pierce) {
          const ang = U.angle(p.x, p.y, p.target.x, p.target.y);
          p.vx = Math.cos(ang) * p.speed;
          p.vy = Math.sin(ang) * p.speed;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        if (p.fromEnemy) {
          const defTarget = this.findDefenderProjectileHit(p);
          if (defTarget) {
            this.damageDefender(defTarget, p.dmg, "magic", p.owner);
            this.projectiles.splice(i, 1);
          }
          continue;
        }

        // Player/Ally projectile hits enemies (or enemy-team heroes in PvP!)
        const pTargets = this.targetsFor(p.owner);
        let consumed = false;
        for (const e of pTargets) {
          if (e.hp <= 0) continue;
          if (p.pierce && p.hitIds.has(e.id)) continue;
          if (U.dist(p.x, p.y, e.x, e.y) <= p.r + e.r + 4) {
            if (p.explodeR) {
              this.spawnRing(p.x, p.y, p.explodeR, p.color, 0.35);
              this.spawnBurst(p.x, p.y, p.color, 16, 120);
              this.audio.play("fire");
              for (const e2 of pTargets) {
                if (U.dist(p.x, p.y, e2.x, e2.y) <= p.explodeR + e2.r) {
                  this.damageEnemy(e2, p.dmg, p.dmgType, p.owner);
                  if (p.dot) e2.dots.push({ ...p.dot, owner: p.owner });
                  if (p.shred) { e2.armorShred = Math.max(e2.armorShred, p.shred); e2.armorShredTimer = 5; }
                }
              }
              consumed = true;
              break;
            }
            const dealt = this.damageEnemy(e, p.dmg, p.dmgType, p.owner, p.canCrit);
            if (p.basicAttack) this.onBasicAttackEffects(p.owner, e, dealt);
            if (p.stun) e.stunTimer = Math.max(e.stunTimer, p.stun);
            if (p.slow) this.applySlow(e, p.slow, 3.0);
            if (p.shred) { e.armorShred = Math.max(e.armorShred, p.shred); e.armorShredTimer = 5; }
            if (p.dot) e.dots.push({ ...p.dot, owner: p.owner });
            if (p.headshot && Math.random() < 0.35) this.knockback(e, p.x, p.y, 26);
            if (p.healOnHit) this.healHero(p.owner, p.healOnHit, false);
            if (p.explodeOnKill && e.hp <= 0) {
              this.spawnRing(e.x, e.y, 115, "#52ffa8", 0.35);
              for (const e2 of pTargets) {
                if (U.dist(e.x, e.y, e2.x, e2.y) <= 115 + e2.r) {
                  this.damageEnemy(e2, p.dmg * 0.65, "magic", p.owner, false, true);
                }
              }
            }
            if (p.pierce) {
              p.hitIds.add(e.id);
            } else {
              consumed = true;
              break;
            }
          }
        }
        if (consumed) this.projectiles.splice(i, 1);
      }
    }

    findDefenderProjectileHit(p) {
      for (const s of this.summons) {
        if (U.dist(p.x, p.y, s.x, s.y) <= p.r + s.r) return s;
      }
      for (const hh of this.getAllHeroes()) {
        if (hh.alive && U.dist(p.x, p.y, hh.x, hh.y) <= p.r + hh.r) return hh;
      }
      return null;
    }

    updateZones(dt) {
      for (let i = this.zones.length - 1; i >= 0; i--) {
        const z = this.zones[i];
        z.dur -= dt;
        if (z.kind === "boss_telegraph") {
          if (z.dur <= 0 && !z.triggered) {
            z.triggered = true;
            this.shake = Math.max(this.shake, 9);
            this.spawnRing(z.x, z.y, z.r, z.color, 0.42);
            this.spawnBurst(z.x, z.y, z.color, 22, 165);
            if (z.vfx === "lightning") {
              this.beams.push({ x1: z.x, y1: z.y - 360, x2: z.x, y2: z.y, color: z.color, w: 11, t: 0.36, maxT: 0.36, skyBolt: true, bolt: true, seed: Math.random() * 999 });
              this.audio.play("lightning");
            } else if (z.vfx === "meteor") {
              this.beams.push({ x1: z.x - 90, y1: z.y - 260, x2: z.x, y2: z.y, color: z.color, w: 11, t: 0.36, maxT: 0.36, skyBolt: true, meteorTrail: true, seed: Math.random() * 999 });
              this.audio.play("fire");
            } else {
              this.audio.play("fire");
            }
            for (const hh of this.getAllHeroes()) {
              if (hh.alive && U.dist(z.x, z.y, hh.x, hh.y) <= z.r + hh.r) {
                this.damageDefender(hh, z.dmg, "magic", z.owner);
              }
            }
            for (const s of this.summons) {
              if (U.dist(z.x, z.y, s.x, s.y) <= z.r + s.r) s.hp -= z.dmg;
            }
          }
        } else if (z.kind === "flame_pillar") {
          const zTarg = this.targetsFor(z.owner);
          if (z.delay > 0) {
            z.delay -= dt;
            if (z.delay <= 0) {
              this.audio.play("fire");
              this.shake = Math.max(this.shake, 6);
              this.spawnRing(z.x, z.y, z.r, "#ff8c2e", 0.45);
              this.spawnBurst(z.x, z.y, "#ffae3d", 26, 175);
              for (const e of zTarg) {
                if (U.dist(z.x, z.y, e.x, e.y) <= z.r + e.r) this.damageEnemy(e, z.burst, "magic", z.owner);
              }
            }
          } else {
            z.tick -= dt;
            if (z.tick <= 0) {
              z.tick = z.tickRate;
              for (const e of zTarg) {
                if (U.dist(z.x, z.y, e.x, e.y) <= z.r + e.r) this.damageEnemy(e, z.dps * z.tickRate, "magic", z.owner, false, true);
              }
            }
          }
        } else if (z.kind === "meteor_shower") {
          z.tick -= dt;
          if (z.tick <= 0 && z.left > 0) {
            z.tick = z.tickRate;
            z.left -= 1;
            const mx = z.x + U.rand(-z.r * 0.65, z.r * 0.65);
            const my = z.y + U.rand(-z.r * 0.65, z.r * 0.65);
            this.shake = Math.max(this.shake, 9);
            this.spawnRing(mx, my, 155, "#ff6624", 0.5);
            this.spawnBurst(mx, my, "#ffae42", 28, 195);
            this.beams.push({ x1: mx - 90, y1: my - 260, x2: mx, y2: my, color: "#ff7722", w: 11, t: 0.36, maxT: 0.36, skyBolt: true, meteorTrail: true, seed: Math.random() * 999 });
            this.decals.push({ x: mx, y: my, r: 58, kind: "crack", t: 6 });
            this.audio.play("fire");
            for (const e of this.targetsFor(z.owner)) {
              if (U.dist(mx, my, e.x, e.y) <= 155 + e.r) {
                this.damageEnemy(e, z.dmg, "magic", z.owner);
                e.stunTimer = Math.max(e.stunTimer, 0.55);
                e.dots.push({ dps: z.dmg * 0.22, timer: 3, type: "burn", owner: z.owner });
              }
            }
          }
        } else if (z.kind === "starfall") {
          z.tick -= dt;
          if (z.tick <= 0) {
            z.tick = z.tickRate;
            const sx = z.x + U.rand(-z.r * 0.78, z.r * 0.78);
            const sy = z.y + U.rand(-z.r * 0.78, z.r * 0.78);
            this.beams.push({ x1: sx - 55, y1: sy - 220, x2: sx, y2: sy, color: "#a8ecff", w: 6, t: 0.26, maxT: 0.26, skyBolt: true, bolt: false, seed: Math.random() * 999 });
            this.spawnRing(sx, sy, 68, "#9cd0ff", 0.3);
            this.spawnBurst(sx, sy, "#dff6ff", 6, 95);
            for (const e of this.targetsFor(z.owner)) {
              if (U.dist(z.x, z.y, e.x, e.y) <= z.r + e.r) {
                this.damageEnemy(e, z.dmg, "fine", z.owner, true, true);
              }
            }
          }
        } else if (z.kind === "blizzard") {
          z.tick -= dt;
          if (z.tick <= 0) {
            z.tick = z.tickRate;
            for (const e of this.targetsFor(z.owner)) {
              if (U.dist(z.x, z.y, e.x, e.y) <= z.r + e.r) {
                this.damageEnemy(e, z.dps * z.tickRate, "magic", z.owner, false, true);
                this.applySlow(e, 0.6, 1.2);
              }
            }
            this.spawnBurst(z.x + U.rand(-z.r * 0.7, z.r * 0.7), z.y + U.rand(-z.r * 0.7, z.r * 0.7), "#d9f8ff", 5, 70);
          }
        } else if (z.kind === "vortex") {
          z.tick -= dt;
          const vTarg = this.targetsFor(z.owner);
          for (const e of vTarg) {
            const d = U.dist(z.x, z.y, e.x, e.y);
            if (d <= z.r + e.r && d > 18) {
              const ang = U.angle(e.x, e.y, z.x, z.y);
              e.x += Math.cos(ang) * (e.boss ? 28 : 82) * dt;
              e.y += Math.sin(ang) * (e.boss ? 28 : 82) * dt;
            }
          }
          if (z.tick <= 0) {
            z.tick = z.tickRate;
            for (const e of vTarg) {
              if (U.dist(z.x, z.y, e.x, e.y) <= z.r + e.r) {
                this.damageEnemy(e, z.dps * z.tickRate, "magic", z.owner, false, true);
              }
            }
          }
        } else if (z.kind === "thunder_storm") {
          z.tick -= dt;
          if (z.tick <= 0 && z.left > 0) {
            z.tick = z.tickRate;
            z.left -= 1;
            this.audio.play("lightning");
            this.shake = Math.max(this.shake, 8);
            const list = [...this.targetsFor(z.owner)].sort((a, b) => (b.boss ? 1 : 0) - (a.boss ? 1 : 0));
            for (let k = 0; k < list.length; k++) {
              const e = list[k];
              this.beams.push({ x1: e.x + U.rand(-28, 28), y1: e.y - 360, x2: e.x, y2: e.y, color: "#6ad6ff", w: e.boss ? 12 : 8.5, t: 0.34, maxT: 0.34, skyBolt: true, bolt: true, seed: Math.random() * 999 });
              if (k < 18 || e.boss) {
                this.spawnRing(e.x, e.y, e.boss ? 92 : 52, "#78e2ff", 0.32);
                this.spawnBurst(e.x, e.y, "#fff09e", e.boss ? 14 : 6, 140);
              }
              this.damageEnemy(e, z.dmg, "magic", z.owner);
              e.stunTimer = Math.max(e.stunTimer, 0.3);
            }
          }
        } else if (z.kind === "plague") {
          z.tick -= dt;
          if (z.tick <= 0) {
            z.tick = z.tickRate;
            for (const e of this.targetsFor(z.owner)) {
              if (U.dist(z.x, z.y, e.x, e.y) <= z.r + e.r) {
                this.damageEnemy(e, z.dps * z.tickRate, "pure", z.owner, false, true);
                e.armorShred = Math.max(e.armorShred, z.shred);
                e.armorShredTimer = 2.5;
                e.healCutTimer = 2.5;
                if (z.magicVuln) { e.magicVuln = Math.max(e.magicVuln || 0, z.magicVuln); e.magicVulnTimer = 2.5; }
              }
            }
          }
        } else if (z.kind === "roots") {
          z.tick -= dt;
          if (z.tick <= 0) {
            z.tick = z.tickRate;
            for (const e of this.targetsFor(z.owner)) {
              if (U.dist(z.x, z.y, e.x, e.y) <= z.r + e.r) {
                e.rootTimer = Math.max(e.rootTimer, 0.6);
                if (z.shred) { e.armorShred = Math.max(e.armorShred, z.shred); e.armorShredTimer = 2.5; }
                this.damageEnemy(e, z.dps * z.tickRate, "magic", z.owner, false, true);
              }
            }
          }
        } else if (z.kind === "nature_storm" || z.kind === "sanctuary" || z.kind === "symphony" || z.kind === "consecration" || z.kind === "quake") {
          z.tick -= dt;
          if (z.tick <= 0) {
            z.tick = z.tickRate;
            if (z.heal > 0) {
              if (z.teamHeal) this.healTeam(z.owner, z.heal * z.tickRate, false);
              else this.healHero(z.owner, z.heal * z.tickRate, false);
            }
            if (z.teamShield > 0) this.shieldTeam(z.owner, z.teamShield, 1.8);
            for (const e of this.targetsFor(z.owner)) {
              if (U.dist(z.x, z.y, e.x, e.y) <= z.r + e.r) {
                if (!z.teamHeal) e.rootTimer = Math.max(e.rootTimer, 0.55);
                this.damageEnemy(e, z.dps * z.tickRate, z.dmgType || "pure", z.owner, false, true);
              }
            }
          }
        }
        if (z.dur <= 0) this.zones.splice(i, 1);
      }
    }

    castBossMechanic(e) {
      const ab = e.def.bossAbility || "slam";
      const h = this.hero;
      const rush = this.gameMode === "boss_rush";
      const dm = DIFF_MULT[this.difficulty] || DIFF_MULT.normal;
      const cdScale = dm.bossCdMult || 1;
      if (ab === "slam") {
        // Gorgon: Ground slam + 4 cardinal seismic fissure craters!
        e.bossCd = (rush ? 4.2 : 5.4) * cdScale;
        this.zones.push({ x: h.x, y: h.y, r: 118, dur: 1.05, maxDur: 1.05, kind: "boss_telegraph", color: "#ffad42", dmg: e.dmg * 1.4, owner: e, triggered: false });
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI * 2;
          const px = this.clampToArena(e.x + Math.cos(a) * 145, e.y + Math.sin(a) * 145);
          this.zones.push({ x: px.x, y: px.y, r: 92, dur: 1.1, maxDur: 1.1, kind: "boss_telegraph", color: "#ff8c2e", dmg: e.dmg * 1.25, owner: e, triggered: false });
        }
        this.addText(e.x, e.y - 42, "GOLPE SÍSMICO!", "#ffbe5c", 14);
      } else if (ab === "nova") {
        // Malakor: Glacial nova ring + 5-orb cursed volley!
        e.bossCd = (rush ? 4.0 : 5.2) * cdScale;
        this.zones.push({ x: h.x, y: h.y, r: 132, dur: 1.05, maxDur: 1.05, kind: "boss_telegraph", color: "#52ffd6", dmg: e.dmg * 1.35, owner: e, triggered: false });
        const baseA = U.angle(e.x, e.y, h.x, h.y);
        for (let i = -2; i <= 2; i++) {
          const a = baseA + i * 0.22;
          this.projectiles.push({
            x: e.x, y: e.y, vx: Math.cos(a) * 320, vy: Math.sin(a) * 320,
            fromEnemy: true, owner: e, dmg: e.dmg * 0.9, color: "#4effd2", kind: "orb", r: 10, life: 2.8,
          });
        }
        this.addText(e.x, e.y - 42, "NOVA GLACIAL!", "#7affea", 14);
      } else if (ab === "storm") {
        // Voltara: 3 Sky Lightning Strikes + 8-orb radial spark ring!
        e.bossCd = (rush ? 3.9 : 5.0) * cdScale;
        for (let k = 0; k < 3; k++) {
          const ox = k === 0 ? 0 : U.rand(-155, 155);
          const oy = k === 0 ? 0 : U.rand(-135, 135);
          const pos = this.clampToArena(h.x + ox, h.y + oy);
          this.zones.push({ x: pos.x, y: pos.y, r: 98, dur: 0.95 + k * 0.14, maxDur: 0.95 + k * 0.14, kind: "boss_telegraph", color: "#66e2ff", dmg: e.dmg * 1.45, owner: e, vfx: "lightning", triggered: false });
        }
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          this.projectiles.push({
            x: e.x, y: e.y, vx: Math.cos(a) * 290, vy: Math.sin(a) * 290,
            fromEnemy: true, owner: e, dmg: e.dmg * 0.78, color: "#78e8ff", kind: "bolt", r: 9, life: 3.0,
          });
        }
        this.addText(e.x, e.y - 42, "TEMPESTADE!", "#8ce8ff", 14);
      } else if (ab === "blink") {
        // Vorath: Blink ambush near player + purple slash AoE warning!
        e.bossCd = (rush ? 4.4 : 5.5) * cdScale;
        this.spawnRing(e.x, e.y, 70, "#b86bff", 0.4);
        const backA = h.facing + Math.PI;
        const dst = this.clampToArena(h.x + Math.cos(backA) * 105, h.y + Math.sin(backA) * 105);
        e.x = dst.x; e.y = dst.y;
        this.spawnRing(e.x, e.y, 88, "#e2a6ff", 0.45);
        this.zones.push({ x: e.x, y: e.y, r: 128, dur: 0.92, maxDur: 0.92, kind: "boss_telegraph", color: "#cf78ff", dmg: e.dmg * 1.55, owner: e, triggered: false });
        this.addText(e.x, e.y - 44, "EMBOSCADA!", "#e2b0ff", 14);
      } else if (ab === "meteor") {
        // Ignaroth: 4 falling fiery meteors with meteor trail VFX!
        e.bossCd = (rush ? 4.0 : 5.2) * cdScale;
        for (let k = 0; k < 4; k++) {
          const ox = k === 0 ? 0 : U.rand(-190, 190);
          const oy = k === 0 ? 0 : U.rand(-165, 165);
          const pos = this.clampToArena(h.x + ox, h.y + oy);
          this.zones.push({ x: pos.x, y: pos.y, r: 112, dur: 1.0 + k * 0.16, maxDur: 1.0 + k * 0.16, kind: "boss_telegraph", color: "#ff6e26", dmg: e.dmg * 1.5, owner: e, vfx: "meteor", triggered: false });
        }
        this.addText(e.x, e.y - 42, "METEOROS!", "#ff9c4d", 14);
      } else {
        // Azazel: 8-orb abyssal barrage + 3 targeted void explosions!
        e.bossCd = (rush ? 3.6 : 4.4) * cdScale;
        for (let k = 0; k < 3; k++) {
          const pos = this.clampToArena(h.x + (k === 0 ? 0 : U.rand(-150, 150)), h.y + (k === 0 ? 0 : U.rand(-135, 135)));
          this.zones.push({ x: pos.x, y: pos.y, r: 122, dur: 1.0 + k * 0.15, maxDur: 1.0 + k * 0.15, kind: "boss_telegraph", color: "#ff5c93", dmg: e.dmg * 1.55, owner: e, vfx: "lightning", triggered: false });
        }
        const phase = this.time * 0.8;
        for (let i = 0; i < 8; i++) {
          const a = phase + (i / 8) * Math.PI * 2;
          this.projectiles.push({
            x: e.x, y: e.y, vx: Math.cos(a) * 285, vy: Math.sin(a) * 285,
            fromEnemy: true, owner: e, dmg: e.dmg * 0.85, color: "#ff5ca8", kind: "orb", r: 11, life: 3.4,
          });
        }
        this.addText(e.x, e.y - 44, "BARRAGEM ABISSAL!", "#ff7ab0", 14);
      }
      this.audio.play("boss");
    }

    spawnRune(fx, fy, spotIdx) {
      const world = this.getWorld();
      let spot;
      let chosenIdx = -1;
      if (fx !== undefined && fy !== undefined) {
        spot = { x: fx, y: fy };
        chosenIdx = spotIdx !== undefined ? spotIdx : -1;
      } else if (this.isOpenArena()) {
        // Pick an empty Runic Altar so runes spread cleanly across the 4 strategic spots!
        const occupied = new Set(this.runes.map((r) => r.spotIdx));
        const free = world.RUNE_SPOTS.map((_, idx) => idx).filter((idx) => !occupied.has(idx));
        chosenIdx = free.length ? U.pick(free) : Math.floor(Math.random() * world.RUNE_SPOTS.length);
        spot = world.RUNE_SPOTS[chosenIdx];
      } else {
        spot = U.pick(world.RUNE_SPOTS);
      }
      const t = U.pick(RUNE_TYPES);
      this.runes.push({
        x: this.isOpenArena() ? spot.x : spot.x + U.rand(-18, 18),
        y: this.isOpenArena() ? spot.y : spot.y + U.rand(-14, 14),
        type: t.id, name: t.name, color: t.color, icon: t.icon,
        spotIdx: chosenIdx,
        t: 0, life: this.isOpenArena() ? 45 : 28,
      });
      this.spawnRing(spot.x, spot.y, 65, t.color, 0.55);
    }

    updateRunes(dt) {
      for (let i = this.runes.length - 1; i >= 0; i--) {
        const r = this.runes[i];
        r.t += dt;
        r.life -= dt;
        if (r.life <= 0) { this.runes.splice(i, 1); continue; }
        for (const hh of this.getHumanHeroes()) {
          if (hh.alive && U.dist(r.x, r.y, hh.x, hh.y) <= 36) {
            this.applyRune(hh, r);
            this.runes.splice(i, 1);
            break;
          }
        }
      }
    }

    applyRune(h, r) {
      this.audio.play("combine");
      this.spawnRing(h.x, h.y, 100, r.color, 0.55);
      this.addText(h.x, h.y - 40, `RUNA: ${r.name}!`, r.color, 16);
      if (r.type === "dd") h.buffs.rune_dd = { dur: 18, label: "2× Dano" };
      else if (r.type === "haste") h.buffs.rune_haste = { dur: 18, label: "Ímpeto" };
      else if (r.type === "arcane") h.buffs.rune_arcane = { dur: 18, label: "Arcana" };
      else if (r.type === "bounty") h.buffs.rune_bounty = { dur: 20, label: "Fortuna" };
      else if (r.type === "regen") {
        this.healHero(h, h.stats.maxHp * 0.65);
        h.mp = Math.min(h.stats.maxMp, h.mp + h.stats.maxMp * 0.75);
      }
      this.recalcStats(h);
    }

    // ==================== FX & HELPERS ====================
    updateFX(dt) {
      for (let i = this.beams.length - 1; i >= 0; i--) {
        this.beams[i].t -= dt;
        if (this.beams[i].t <= 0) this.beams.splice(i, 1);
      }
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const rg = this.rings[i];
        rg.t -= dt;
        rg.r = U.lerp(rg.maxR, 12, Math.max(0, rg.t / rg.maxT));
        if (rg.t <= 0) this.rings.splice(i, 1);
      }
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.t -= dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.94;
        pt.vy *= 0.94;
        if (pt.t <= 0) this.particles.splice(i, 1);
      }
      for (let i = this.texts.length - 1; i >= 0; i--) {
        const tx = this.texts[i];
        tx.t -= dt;
        tx.y -= 34 * dt;
        if (tx.t <= 0) this.texts.splice(i, 1);
      }
      for (let i = this.decals.length - 1; i >= 0; i--) {
        this.decals[i].t -= dt;
        if (this.decals[i].t <= 0) this.decals.splice(i, 1);
      }
    }

    spawnBurst(x, y, color, count, speed) {
      for (let i = 0; i < count; i++) {
        if (this.particles.length > 260) break;
        const a = U.rand(0, Math.PI * 2);
        const s = U.rand(speed * 0.25, speed);
        this.particles.push({
          x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
          r: U.rand(2.2, 5.2), color, t: U.rand(0.22, 0.52), maxT: 0.52,
        });
      }
    }

    spawnRing(x, y, maxR, color, dur = 0.4) {
      this.rings.push({ x, y, r: 10, maxR, color, t: dur, maxT: dur });
    }

    addText(x, y, text, color, size = 13) {
      if (this.texts.length > 65) this.texts.shift();
      this.texts.push({ x, y, text, color, size, t: 0.85, maxT: 0.85 });
    }

    showBanner(title, sub, boss = false, dur = 3.0) {
      this.banner = { title, sub, boss, t: dur, maxT: dur };
    }

    applySlow(e, pct, dur) {
      if (pct >= e.slowPct || dur > e.slowTimer) {
        e.slowPct = Math.max(e.slowPct, Math.min(0.75, pct));
        e.slowTimer = Math.max(e.slowTimer, dur);
      }
    }

    knockback(e, fx, fy, dist) {
      const ang = U.angle(fx, fy, e.x, e.y);
      const mult = e.boss ? 0.25 : 1;
      e.x += Math.cos(ang) * dist * mult;
      e.y += Math.sin(ang) * dist * mult;
    }

    clampToArena(x, y) {
      const world = this.getWorld();
      return {
        x: U.clamp(x, world.LEFT + 20, world.RIGHT - 20),
        y: U.clamp(y, world.TOP + 35, world.BOTTOM - 32),
      };
    }

    clampToRange(x1, y1, x2, y2, maxR) {
      const p = this.clampToArena(x2, y2);
      if (!maxR) return p;
      const d = U.dist(x1, y1, p.x, p.y);
      if (d <= maxR) return p;
      const ang = U.angle(x1, y1, p.x, p.y);
      return this.clampToArena(x1 + Math.cos(ang) * maxR, y1 + Math.sin(ang) * maxR);
    }

    resolveArenaCollisions(ent, isEnemy = false) {
      const world = this.getWorld();
      const pad = isEnemy && this.isOpenArena() ? -42 : 0;
      ent.x = U.clamp(ent.x, world.LEFT + ent.r + pad, world.RIGHT - ent.r - pad);
      ent.y = U.clamp(ent.y, world.TOP + (this.isOpenArena() ? ent.r + pad : 10), isEnemy ? world.BOTTOM + 42 : world.BOTTOM - 30);
      for (const ob of world.OBSTACLES) {
        const minD = ob.r + ent.r;
        const dx = ent.x - ob.x;
        const dy = ent.y - ob.y;
        const dSq = dx * dx + dy * dy;
        if (dSq < minD * minD) {
          const d = Math.max(0.01, Math.sqrt(dSq));
          ent.x = ob.x + (dx / d) * minD;
          ent.y = ob.y + (dy / d) * minD;
        }
      }
    }

    // ==================== PVP DUEL ROUND ENGINE (Best of 5, 1v1..4v4 + Solo Bot!) ====================
    updatePvp(dt) {
      if (this.pvpPhase === "prep") {
        this.pvpTimer -= dt;
        if (this.pvpTimer <= 0) {
          this.pvpPhase = "fight";
          this.audio.play("wave");
          this.showBanner(`⚔ ROUND ${this.round} — LUTEM!`, `Azul ${this.pvpScore[0]} × ${this.pvpScore[1]} Vermelho`, true, 2.2);
        }
      } else if (this.pvpPhase === "round_end") {
        this.pvpTimer -= dt;
        if (this.pvpTimer <= 0) {
          const wTeam = this.pvpWinner;
          if (this.pvpScore[wTeam] >= this.pvpTargetWins) {
            this.awardTalentPoints(wTeam === 0);
            this.state = wTeam === 0 ? "victory" : "defeat";
            this.audio.play("victory");
            return;
          }
          // Next round reset + gold/level ramp!
          this.round += 1;
          this.pvpPhase = "prep";
          this.pvpTimer = 4;
          this.projectiles = []; this.zones = []; this.mines = []; this.summons = [];
          let t0 = 0, t1 = 0;
          const t0n = this.heroes.filter((hh) => hh.team === 0).length;
          const t1n = this.heroes.filter((hh) => hh.team === 1).length;
          for (const h of this.heroes) {
            const idxIn = h.team === 0 ? t0++ : t1++;
            const tCount = h.team === 0 ? t0n : t1n;
            h.x = h.team === 0 ? 410 : 990;
            h.y = 420 + (idxIn - (tCount - 1) / 2) * 58;
            h.alive = true; h.stunTimer = 0; h.rootTimer = 0; h.slowTimer = 0; h.dots = [];
            h.shield = 0; h.moveTarget = null; h.attackTarget = null; h.dash = null; h.bladeDance = null;
            for (let s = 0; s < 4; s++) h.skillCds[s] = 0;
            h.gold = (h.gold || 0) + 650;
            h.level = Math.min(MAX_LEVEL, h.level + 2);
            h.skillPoints += 2;
            h.xpNext = xpForLevel(h.level);
            this.recalcStats(h);
            h.hp = h.stats.maxHp; h.mp = h.stats.maxMp;
          }
          this.showBanner(`⚔ ROUND ${this.round} — PREPARE-SE`, `+650g & +2 Níveis · Azul ${this.pvpScore[0]} × ${this.pvpScore[1]} Vermelho`, false, 3.0);
        }
      }
    }

    checkPvpRoundEnd() {
      if (!this.isPvp() || this.pvpPhase !== "fight") return;
      const alive0 = this.heroes.some((h) => h.team === 0 && h.alive);
      const alive1 = this.heroes.some((h) => h.team === 1 && h.alive);
      if (alive0 && alive1) return;
      const winTeam = alive0 ? 0 : 1;
      this.pvpWinner = winTeam;
      this.pvpScore[winTeam] += 1;
      this.pvpPhase = "round_end";
      this.pvpTimer = 3.8;
      this.shake = Math.max(this.shake, 10);
      this.audio.play("levelup");
      this.showBanner(
        `🏆 TIME ${winTeam === 0 ? "AZUL" : "VERMELHO"} VENCEU O ROUND ${this.round}!`,
        `Placar: Azul ${this.pvpScore[0]} × ${this.pvpScore[1]} Vermelho (Primeiro a ${this.pvpTargetWins})`,
        true,
        3.4
      );
    }

    findEnemyAt(wx, wy, pad = 16) {
      let best = null;
      let bestD = Infinity;
      for (const e of this.targetsFor(this.hero)) {
        const d = U.dist(wx, wy, e.x, e.y);
        if (d <= e.r + pad && d < bestD) { bestD = d; best = e; }
      }
      return best;
    }

    findNearestEnemy(x, y, maxR) {
      let best = null;
      let bestD = maxR;
      for (const e of this.targetsFor(this.hero)) {
        if (e.hp <= 0) continue;
        const d = U.dist(x, y, e.x, e.y);
        if (d <= bestD + e.r) { bestD = d; best = e; }
      }
      return best;
    }

    findMostAdvancedEnemy() {
      if (this.isPvp()) {
        const ref = this.heroes.find((h) => h.isPvpBot) || this.hero;
        return this.findNearestEnemy(ref.x, ref.y, 9999);
      }
      let best = null;
      let bestY = -1;
      for (const e of this.enemies) {
        if (e.hp > 0 && e.y > bestY) { bestY = e.y; best = e; }
      }
      return best;
    }
  }

  window.ENFOS.GameEngine = GameEngine;
  window.ENFOS.DIFF_MULT = DIFF_MULT;
  window.ENFOS.CLOG_WARN = CLOG_WARN;
  window.ENFOS.CLOG_LIMIT = CLOG_LIMIT;
})();
