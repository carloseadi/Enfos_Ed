window.ENFOS = window.ENFOS || {};

(function () {
  // Diverse monster archetypes inspired by Enfo's Team Survival v3.8 & Warcraft III
  const ENEMIES = {
    crawler: {
      id: "crawler", name: "Caranguejo Rastejante", kind: "crawler",
      hp: 112, armor: 0, mr: 0, speed: 68, dmg: 9, range: 44, as: 0.85,
      gold: 13, xp: 24, r: 13, lives: 1, color: "#6c9e52", accent: "#a8e079",
    },
    goblin: {
      id: "goblin", name: "Gnoll Saqueador", kind: "goblin",
      hp: 122, armor: 1, mr: 0.05, speed: 82, dmg: 11, range: 44, as: 1.02,
      gold: 15, xp: 28, r: 13, lives: 1, color: "#72a83c", accent: "#d4e85c",
    },
    orc: {
      id: "orc", name: "Troll Guerreiro", kind: "orc",
      hp: 210, armor: 4, mr: 0.08, speed: 68, dmg: 18, range: 48, as: 0.9,
      gold: 21, xp: 38, r: 16, lives: 1, color: "#4d7d4a", accent: "#d97a4a",
    },
    archer_e: {
      id: "archer_e", name: "Arqueiro Esqueleto", kind: "ranged",
      hp: 138, armor: 1, mr: 0.1, speed: 68, dmg: 16, range: 235, as: 0.78,
      gold: 22, xp: 36, r: 14, lives: 1, color: "#c2c7be", accent: "#ff7a6b",
      ranged: true, projColor: "#ff9e7d",
    },
    armored: {
      id: "armored", name: "Guardião Blindado", kind: "armored",
      hp: 325, armor: 14, mr: 0.12, speed: 58, dmg: 25, range: 50, as: 0.8,
      gold: 29, xp: 50, r: 18, lives: 1, color: "#6e7b8f", accent: "#c7d4e6",
      trait: "Blindado",
    },
    wolf: {
      id: "wolf", name: "Lobo Sangrento", kind: "wolf",
      hp: 160, armor: 2, mr: 0.05, speed: 120, dmg: 19, range: 46, as: 1.22,
      gold: 18, xp: 34, r: 14, lives: 1, color: "#5e4c47", accent: "#ff774a",
      trait: "Veloz",
    },
    wraith: {
      id: "wraith", name: "Espírito da Morte", kind: "wraith",
      hp: 250, armor: 2, mr: 0.56, speed: 78, dmg: 26, range: 50, as: 0.95,
      gold: 27, xp: 48, r: 16, lives: 1, color: "#6d52a8", accent: "#cfa8ff",
      trait: "Res. Mágica",
    },
    shaman: {
      id: "shaman", name: "Xamã do Pântano", kind: "shaman",
      hp: 225, armor: 3, mr: 0.25, speed: 64, dmg: 18, range: 215, as: 0.72,
      gold: 31, xp: 54, r: 16, lives: 1, color: "#3d855c", accent: "#7dffb3",
      ranged: true, healer: true, projColor: "#6bf29c", trait: "Curandeiro",
    },
    warlock: {
      id: "warlock", name: "Mago Sombrio", kind: "warlock",
      hp: 275, armor: 4, mr: 0.42, speed: 66, dmg: 31, range: 250, as: 0.85,
      gold: 34, xp: 58, r: 16, lives: 1, color: "#8f3269", accent: "#ff7ad9",
      ranged: true, projColor: "#ff66d9", trait: "Mago",
    },
    bomber: {
      id: "bomber", name: "Corredor Explosivo", kind: "bomber",
      hp: 190, armor: 1, mr: 0.1, speed: 126, dmg: 50, range: 42, as: 1,
      gold: 25, xp: 42, r: 15, lives: 2, color: "#c94224", accent: "#ffdd6b",
      explosive: true, trait: "Explosivo",
    },
    golem: {
      id: "golem", name: "Guardião de Pedra", kind: "golem",
      hp: 720, armor: 18, mr: 0.3, speed: 50, dmg: 55, range: 58, as: 0.72,
      gold: 52, xp: 88, r: 24, lives: 2, color: "#424654", accent: "#ff8c3b",
      trait: "Elite",
    },
    berserker: {
      id: "berserker", name: "Warklin Furioso", kind: "demon",
      hp: 465, armor: 9, mr: 0.25, speed: 94, dmg: 44, range: 52, as: 1.2,
      gold: 42, xp: 74, r: 19, lives: 2, color: "#9e232c", accent: "#ff755c",
      trait: "Elite",
    },

    // ==================== 4 BOSSES ====================
    boss_gorgon: {
      id: "boss_gorgon", name: "Gorgon, Brutamontes de Pedra", kind: "boss",
      hp: 2150, armor: 11, mr: 0.18, speed: 52, dmg: 68, range: 66, as: 0.75,
      gold: 300, xp: 340, r: 34, lives: 5, color: "#6b6659", accent: "#ffad42",
      boss: true, bossAbility: "slam", trait: "CHEFE",
    },
    boss_lich: {
      id: "boss_lich", name: "Malakor, Lich da Praga", kind: "boss",
      hp: 4900, armor: 13, mr: 0.35, speed: 56, dmg: 90, range: 260, as: 0.85,
      gold: 520, xp: 560, r: 34, lives: 5, color: "#2d6b66", accent: "#66ffdd",
      boss: true, ranged: true, projColor: "#4effd2", bossAbility: "nova", trait: "CHEFE",
    },
    boss_ignaroth: {
      id: "boss_ignaroth", name: "Ignaroth, Colosso Ígneo", kind: "boss",
      hp: 7600, armor: 15, mr: 0.3, speed: 50, dmg: 120, range: 70, as: 0.85,
      gold: 800, xp: 820, r: 38, lives: 6, color: "#8f2514", accent: "#ffd04d",
      boss: true, bossAbility: "meteor", trait: "CHEFE",
    },
    boss_azazel: {
      id: "boss_azazel", name: "Azazel, S'lai Screamer", kind: "boss",
      hp: 11800, armor: 18, mr: 0.34, speed: 54, dmg: 155, range: 220, as: 0.96,
      gold: 1600, xp: 1500, r: 42, lives: 10, color: "#421647", accent: "#ff5c93",
      boss: true, ranged: true, projColor: "#ff5ca8", bossAbility: "abyss", trait: "CHEFE FINAL",
    },
    boss_voltara: {
      id: "boss_voltara", name: "Voltara, Rainha Tempestuosa", kind: "boss",
      hp: 3800, armor: 10, mr: 0.32, speed: 66, dmg: 76, range: 270, as: 0.95,
      gold: 460, xp: 480, r: 33, lives: 5, color: "#1c4a80", accent: "#66e2ff",
      boss: true, ranged: true, projColor: "#78e8ff", bossAbility: "storm", trait: "TEMPESTADE",
    },
    boss_vorath: {
      id: "boss_vorath", name: "Vorath, Caçador Sombrio", kind: "boss",
      hp: 4600, armor: 14, mr: 0.24, speed: 88, dmg: 92, range: 68, as: 1.15,
      gold: 540, xp: 560, r: 33, lives: 5, color: "#2b163d", accent: "#cf78ff",
      boss: true, bossAbility: "blink", trait: "EMBOSCADA",
    },
  };

  // 40 Enfo's Team Survival v3.8-inspired rounds with pulsed timed spawns!
  // Each wave spawns in `pulses` batches separated by `pulseInterval` seconds (default 4.6s)
  // and transitions into a 10s break before the next round starts automatically (stacking!).
  const WAVES = [
    { name: "Caranguejos Gigantes", groups: [{ type: "crawler", count: 10 }], bonus: 80, pulses: 4, pulseInterval: 4.8 },
    { name: "Saqueadores Gnoll", groups: [{ type: "goblin", count: 12 }], bonus: 95, pulses: 4, pulseInterval: 4.8 },
    { name: "Loucos Enraivecidos", groups: [{ type: "goblin", count: 10 }, { type: "crawler", count: 6 }], bonus: 110, pulses: 4, pulseInterval: 4.8 },
    { name: "Javalis Selvagens", groups: [{ type: "wolf", count: 12 }, { type: "goblin", count: 6 }], bonus: 125, pulses: 4, pulseInterval: 4.8 },
    { name: "Trolls da Floresta", groups: [{ type: "orc", count: 12 }], bonus: 145, pulses: 5, pulseInterval: 4.6 },
    { name: "Saqueadores Faenrae", groups: [{ type: "orc", count: 10 }, { type: "archer_e", count: 6 }], bonus: 165, pulses: 5, pulseInterval: 4.6 },
    { name: "Matilha Sangrenta", groups: [{ type: "wolf", count: 18 }], bonus: 185, pulses: 5, pulseInterval: 4.5 },
    { name: "Aranhas-Lobo", groups: [{ type: "wolf", count: 12 }, { type: "crawler", count: 10 }], bonus: 205, pulses: 5, pulseInterval: 4.5 },
    { name: "Trolls de Rocha", groups: [{ type: "armored", count: 8 }, { type: "orc", count: 8 }], bonus: 225, pulses: 5, pulseInterval: 4.6 },
    { name: "CHEFE: Gorgon (Urso Negro)", boss: true, groups: [{ type: "boss_gorgon", count: 1 }, { type: "orc", count: 8 }, { type: "archer_e", count: 6 }], bonus: 320, pulses: 5, pulseInterval: 4.8 },

    { name: "Demônios Sombrios", groups: [{ type: "wraith", count: 12 }, { type: "archer_e", count: 8 }], bonus: 255, pulses: 5, pulseInterval: 4.6 },
    { name: "Feras da Neve", groups: [{ type: "armored", count: 10 }, { type: "wolf", count: 10 }], bonus: 275, pulses: 5, pulseInterval: 4.6 },
    { name: "Sluagh Menores", groups: [{ type: "wraith", count: 14 }, { type: "shaman", count: 6 }], bonus: 295, pulses: 5, pulseInterval: 4.6 },
    { name: "Arbelogs da Névoa", groups: [{ type: "goblin", count: 12 }, { type: "wraith", count: 10 }, { type: "archer_e", count: 6 }], bonus: 315, pulses: 5, pulseInterval: 4.5 },
    { name: "Espíritos do Musgo", groups: [{ type: "orc", count: 14 }, { type: "shaman", count: 8 }], bonus: 340, pulses: 5, pulseInterval: 4.5 },
    { name: "Trolls do Pântano", groups: [{ type: "orc", count: 12 }, { type: "armored", count: 8 }, { type: "shaman", count: 6 }], bonus: 365, pulses: 5, pulseInterval: 4.5 },
    { name: "Ogros Jovens", groups: [{ type: "armored", count: 12 }, { type: "golem", count: 4 }], bonus: 390, pulses: 5, pulseInterval: 4.6 },
    { name: "Westanuryn Rajados", groups: [{ type: "wolf", count: 16 }, { type: "warlock", count: 8 }], bonus: 415, pulses: 5, pulseInterval: 4.4 },
    { name: "Estouro de Peccaries", groups: [{ type: "bomber", count: 14 }, { type: "wolf", count: 12 }], bonus: 445, pulses: 5, pulseInterval: 4.4 },
    { name: "CHEFE: Malakor, o Lich", boss: true, groups: [{ type: "boss_lich", count: 1 }, { type: "wraith", count: 12 }, { type: "shaman", count: 6 }], bonus: 620, pulses: 5, pulseInterval: 4.8 },

    { name: "Yvhh la'tami", groups: [{ type: "warlock", count: 14 }, { type: "wraith", count: 10 }], bonus: 490, pulses: 5, pulseInterval: 4.5 },
    { name: "Leucros Negros", groups: [{ type: "berserker", count: 12 }, { type: "wolf", count: 10 }], bonus: 520, pulses: 5, pulseInterval: 4.4 },
    { name: "Fendryads", groups: [{ type: "shaman", count: 10 }, { type: "archer_e", count: 12 }, { type: "armored", count: 6 }], bonus: 550, pulses: 5, pulseInterval: 4.4 },
    { name: "Espíritos da Morte", groups: [{ type: "wraith", count: 18 }, { type: "warlock", count: 8 }], bonus: 580, pulses: 5, pulseInterval: 4.4 },
    { name: "Guardiões de Pedra", groups: [{ type: "golem", count: 8 }, { type: "armored", count: 10 }], bonus: 615, pulses: 5, pulseInterval: 4.6 },
    { name: "Corsários Amaldiçoados", groups: [{ type: "berserker", count: 12 }, { type: "archer_e", count: 12 }], bonus: 650, pulses: 5, pulseInterval: 4.4 },
    { name: "Marinheiros Esqueleto", groups: [{ type: "archer_e", count: 16 }, { type: "wraith", count: 12 }], bonus: 685, pulses: 5, pulseInterval: 4.3 },
    { name: "Angiswaerd Marmorizados", groups: [{ type: "golem", count: 8 }, { type: "bomber", count: 12 }, { type: "shaman", count: 6 }], bonus: 720, pulses: 5, pulseInterval: 4.4 },
    { name: "Guerreiros de Sangue Adan'f", groups: [{ type: "berserker", count: 16 }, { type: "armored", count: 10 }], bonus: 760, pulses: 6, pulseInterval: 4.2 },
    { name: "CHEFE: Ignaroth, Colosso Ígneo", boss: true, groups: [{ type: "boss_ignaroth", count: 1 }, { type: "golem", count: 6 }, { type: "berserker", count: 10 }], bonus: 960, pulses: 6, pulseInterval: 4.6 },

    { name: "Magos Sombrios Adan'f", groups: [{ type: "warlock", count: 16 }, { type: "wraith", count: 12 }, { type: "shaman", count: 6 }], bonus: 830, pulses: 6, pulseInterval: 4.2 },
    { name: "Caçadores Lun'Shele", groups: [{ type: "wolf", count: 18 }, { type: "archer_e", count: 14 }, { type: "berserker", count: 8 }], bonus: 880, pulses: 6, pulseInterval: 4.1 },
    { name: "Horda Kra'hei", groups: [{ type: "berserker", count: 16 }, { type: "bomber", count: 14 }], bonus: 930, pulses: 6, pulseInterval: 4.1 },
    { name: "Invocação Poloh'izh", groups: [{ type: "wraith", count: 18 }, { type: "warlock", count: 14 }, { type: "golem", count: 6 }], bonus: 980, pulses: 6, pulseInterval: 4.2 },
    { name: "Germish'din Deformados", groups: [{ type: "golem", count: 10 }, { type: "bomber", count: 14 }, { type: "shaman", count: 8 }], bonus: 1040, pulses: 6, pulseInterval: 4.1 },
    { name: "Warklins Blindados", groups: [{ type: "armored", count: 18 }, { type: "golem", count: 8 }, { type: "warlock", count: 10 }], bonus: 1100, pulses: 6, pulseInterval: 4.2 },
    { name: "Warklins Esmagadores", groups: [{ type: "berserker", count: 20 }, { type: "golem", count: 10 }], bonus: 1160, pulses: 6, pulseInterval: 4.0 },
    { name: "S'sugi Malchata", groups: [{ type: "warlock", count: 18 }, { type: "wraith", count: 16 }, { type: "shaman", count: 8 }], bonus: 1240, pulses: 6, pulseInterval: 4.0 },
    { name: "Snaer Hafwa", groups: [{ type: "berserker", count: 22 }, { type: "golem", count: 10 }, { type: "bomber", count: 14 }], bonus: 1340, pulses: 6, pulseInterval: 3.9 },
    { name: "ROUND FINAL: Azazel (S'lai)", boss: true, groups: [{ type: "boss_azazel", count: 1 }, { type: "golem", count: 8 }, { type: "berserker", count: 14 }, { type: "warlock", count: 10 }, { type: "shaman", count: 6 }], bonus: 2200, pulses: 6, pulseInterval: 4.2 },
  ];

  function getWave(round) {
    if (round <= WAVES.length) {
      // Exponential late-round ramp from R10+ so advanced waves truly demand strong builds & talents!
      const late = Math.max(0, round - 10);
      const lateHpMult = late > 0 ? Math.pow(1.085, late) : 1;
      const lateDmgMult = late > 0 ? Math.pow(1.05, late) : 1;
      return {
        round,
        hpScale: (1 + (round - 1) * 0.085 + Math.pow(round - 1, 1.52) * 0.011) * lateHpMult,
        dmgScale: (1 + (round - 1) * 0.068 + Math.pow(round - 1, 1.25) * 0.012) * lateDmgMult,
        interval: 0.38,
        ...WAVES[round - 1],
      };
    }
    // Infinite mode scaling (Round 41+): steep compounding endgame wall!
    const extra = round - WAVES.length;
    const isBoss = round % 5 === 0;
    const groups = [
      { type: "berserker", count: 20 + extra * 3 },
      { type: "golem", count: 8 + Math.floor(extra * 1.3) },
      { type: "wraith", count: 14 + extra * 2 },
      { type: "warlock", count: 12 + extra * 2 },
    ];
    if (isBoss) groups.unshift({ type: "boss_azazel", count: 1 + Math.floor(extra / 10) });
    return {
      round,
      name: isBoss ? `INFINITO: S'lai Screamer (${round})` : `Horda Infinita ${round}`,
      boss: isBoss,
      groups,
      bonus: 1400 + extra * 180,
      pulses: 6,
      pulseInterval: Math.max(3.1, 3.8 - extra * 0.06),
      interval: 0.3,
      hpScale: 85 * Math.pow(1.26, extra),
      dmgScale: 20 * Math.pow(1.16, extra),
    };
  }

  // Infinite escalating Survival mode wave generator (hordes attack from all 4 sides!)
  function getSurvivalWave(round) {
    const r = Math.max(1, round);
    const isBoss = r % 3 === 0;
    const bossCycle = ["boss_gorgon", "boss_lich", "boss_ignaroth", "boss_azazel"];
    const bossId = bossCycle[Math.min(bossCycle.length - 1, Math.floor((r / 3 - 1) % bossCycle.length))];
    const groups = [];
    if (r === 1) {
      groups.push({ type: "crawler", count: 14 }, { type: "goblin", count: 8 });
    } else if (r === 2) {
      groups.push({ type: "goblin", count: 14 }, { type: "wolf", count: 10 }, { type: "orc", count: 6 });
    } else {
      const base = 10 + Math.round(r * 2.2);
      groups.push({ type: r < 6 ? "goblin" : "berserker", count: Math.round(base * 0.55) });
      groups.push({ type: r < 4 ? "orc" : r < 8 ? "armored" : "golem", count: Math.max(3, Math.round(r * (r < 8 ? 0.9 : 0.72))) });
      groups.push({ type: r < 5 ? "wolf" : "wraith", count: Math.round(base * 0.45) });
      if (r >= 4) groups.push({ type: r % 2 === 0 ? "archer_e" : "warlock", count: Math.round(4 + r * 0.85) });
      if (r >= 5) groups.push({ type: r % 2 === 0 ? "bomber" : "shaman", count: Math.round(3 + r * 0.55) });
      if (isBoss) groups.unshift({ type: bossId, count: 1 + Math.floor(r / 12) });
    }
    const bossLabel = isBoss ? ` · CHEFE: ${ENEMIES[bossId].name.split(",")[0]}` : "";
    return {
      round: r,
      name: `Horda Infinita ${r}${bossLabel}`,
      boss: isBoss,
      groups,
      bonus: Math.round(70 + r * 32 + Math.pow(r, 1.15) * 14),
      pulses: r <= 2 ? 3 : 4,
      pulseInterval: Math.max(2.8, 4.4 - r * 0.08),
      interval: 0.25,
      hpScale: (0.86 + (r - 1) * 0.14 + Math.pow(r - 1, 1.48) * 0.022) * (r > 5 ? Math.pow(1.135, r - 5) : 1),
      dmgScale: (0.82 + (r - 1) * 0.1 + Math.pow(r - 1, 1.25) * 0.018) * (r > 5 ? Math.pow(1.075, r - 5) : 1),
    };
  }

  // Boss Rush Survival wave generator: NO normal creeps — ONLY bosses, each with unique mechanics!
  const BOSS_RUSH_ORDER = [
    { type: "boss_gorgon", mech: "Golpe Sísmico em Cruz" },
    { type: "boss_lich", mech: "Nova Glacial & Rajada Sombria" },
    { type: "boss_voltara", mech: "Raios do Céu & Orbes Elétricos" },
    { type: "boss_vorath", mech: "Teleporte de Emboscada & Corte" },
    { type: "boss_ignaroth", mech: "Chuva de Meteoros em Área" },
    { type: "boss_azazel", mech: "Barragem Abissal & Vórtices" },
  ];

  function getBossRushWave(round) {
    const r = Math.max(1, round);
    const groups = [];
    if (r <= BOSS_RUSH_ORDER.length) {
      const pick = BOSS_RUSH_ORDER[r - 1];
      groups.push({ type: pick.type, count: 1 });
      const bDef = ENEMIES[pick.type];
      return {
        round: r,
        name: `${bDef.name} — ${pick.mech}`,
        boss: true,
        groups,
        bonus: 260 + r * 95,
        pulses: 1,
        pulseInterval: 2,
        interval: 0.4,
        // Gentle opener so R1 Boss is fair at Lv 2 with starting items, then climbs sharply!
        hpScale: (0.72 + (r - 1) * 0.32) * (r > 2 ? Math.pow(1.13, r - 2) : 1),
        dmgScale: (0.65 + (r - 1) * 0.18) * (r > 2 ? Math.pow(1.07, r - 2) : 1),
      };
    }
    const extra = r - BOSS_RUSH_ORDER.length;
    const bossCount = Math.min(4, 2 + Math.floor((extra - 1) / 3));
    const names = [];
    for (let i = 0; i < bossCount; i++) {
      const entry = BOSS_RUSH_ORDER[(r + i * 2) % BOSS_RUSH_ORDER.length];
      const existing = groups.find((g) => g.type === entry.type);
      if (existing) existing.count += 1;
      else groups.push({ type: entry.type, count: 1 });
      names.push(ENEMIES[entry.type].name.split(",")[0]);
    }
    return {
      round: r,
      name: `Duelo Supremo ${r}: ${names.join(" + ")}`,
      boss: true,
      groups,
      bonus: 850 + extra * 185,
      pulses: 1,
      pulseInterval: 2,
      interval: 0.6,
      hpScale: (2.8 + extra * 0.45) * Math.pow(1.26, extra),
      dmgScale: (1.8 + extra * 0.22) * Math.pow(1.17, extra),
    };
  }

  window.ENFOS.ENEMIES = ENEMIES;
  window.ENFOS.WAVES = WAVES;
  window.ENFOS.TOTAL_ROUNDS = WAVES.length;
  window.ENFOS.getWave = getWave;
  window.ENFOS.getSurvivalWave = getSurvivalWave;
  window.ENFOS.getBossRushWave = getBossRushWave;
})();
