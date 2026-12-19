window.ENFOS = window.ENFOS || {};

(function () {
  // Persistent Ancestral Talent Tree (0..100 spendable points across 5 deep branching paths!)
  // Total capacity = 189 points -> 100 points CANNOT buy everything, forcing real build specialization!
  const MAX_TALENT_POINTS = 100;
  const STORAGE_KEY = "enfos_talents_v1";

  const TALENT_BRANCHES = [
    { id: "martial",  name: "Fúria Marcial",      icon: "⚔", color: "#ff6b57", desc: "Dano físico, velocidade, crítico e execução letal." },
    { id: "arcane",   name: "Arcano Supremo",     icon: "✦", color: "#60b4ff", desc: "Amplificação mágica, mana, recarga e crítico arcano." },
    { id: "bastion",  name: "Bastião Inabalável", icon: "🛡", color: "#52e09c", desc: "Vida máxima, armadura, resistência, espinhos e regeneração." },
    { id: "fortune",  name: "Soberania Dourada",  icon: "♛", color: "#ffd166", desc: "Ouro inicial, ouro por abate, XP e descontos na loja." },
    { id: "alliance", name: "Aura do Santuário",  icon: "◈", color: "#d985ff", desc: "Mobilidade, alcance, cura, invocações e atributos globais." },
  ];

  // 25 tiered nodes with strict prerequisite chains (requires: [{ id, min }])
  // Total max ranks across all nodes = 38 + 38 + 38 + 38 + 37 = 189!
  const TALENT_NODES = [
    // ---- BRANCH 1: FÚRIA MARCIAL (38 pts) ----
    {
      id: "m_might", branch: "martial", tier: 1, max: 10, icon: "⚔",
      name: "Força Bruta", requires: [],
      desc: "+5 Dano de Ataque e +2.5% Dano Total por nível.",
      bonus: (r) => ({ dmg: r * 5, dmgPct: r * 0.025 }),
    },
    {
      id: "m_haste", branch: "martial", tier: 2, max: 8, icon: "»",
      name: "Ritmo de Guerra", requires: [{ id: "m_might", min: 3 }],
      desc: "+5% Vel. de Ataque e +2% Vel. de Movimento por nível.",
      bonus: (r) => ({ asPct: r * 5, msPct: r * 0.02 }),
    },
    {
      id: "m_crit", branch: "martial", tier: 3, max: 8, icon: "✶",
      name: "Golpe Preciso", requires: [{ id: "m_haste", min: 3 }],
      desc: "+2.5% Chance de Crítico e +12% Dano Crítico por nível.",
      bonus: (r) => ({ critChance: r * 0.025, critMult: r * 0.12 }),
    },
    {
      id: "m_shred", branch: "martial", tier: 4, max: 7, icon: "⚡",
      name: "Quebra-Escudo", requires: [{ id: "m_crit", min: 3 }],
      desc: "+1.8 Penetração (Arm. Shred) e +5% Cleave/Splash por nível.",
      bonus: (r) => ({ armorShred: r * 1.8, cleave: r * 0.05, splash: r * 0.05 }),
    },
    {
      id: "m_titan", branch: "martial", tier: 5, max: 5, icon: "👑", ultimate: true,
      name: "Lâmina do Titã", requires: [{ id: "m_shred", min: 3 }],
      desc: "ULTIMATE: +8% Dano Total e +6% Execução (<30% HP) por nível.",
      bonus: (r) => ({ dmgPct: r * 0.08, executeBonus: r * 0.06 }),
    },

    // ---- BRANCH 2: ARCANO SUPREMO (38 pts) ----
    {
      id: "a_power", branch: "arcane", tier: 1, max: 10, icon: "✦",
      name: "Mente Elevada", requires: [],
      desc: "+4.5% Amplificação Mágica e +3 INT por nível.",
      bonus: (r) => ({ spellAmp: r * 0.045, int: r * 3 }),
    },
    {
      id: "a_flow", branch: "arcane", tier: 2, max: 8, icon: "💧",
      name: "Fonte Etérea", requires: [{ id: "a_power", min: 3 }],
      desc: "+45 Mana Máx. e +2.5 Regen MP/s por nível.",
      bonus: (r) => ({ mp: r * 45, mpRegen: r * 2.5 }),
    },
    {
      id: "a_cdr", branch: "arcane", tier: 3, max: 8, icon: "⏱",
      name: "Mente Veloz", requires: [{ id: "a_flow", min: 3 }],
      desc: "-2.5% Tempo de Recarga (CDR) por nível.",
      bonus: (r) => ({ cdr: r * 0.025 }),
    },
    {
      id: "a_leech", branch: "arcane", tier: 4, max: 7, icon: "🌀",
      name: "Sifão Arcano", requires: [{ id: "a_cdr", min: 3 }],
      desc: "+3% Roubo de Vida Mágico e +6% Dano de Ultimate por nível.",
      bonus: (r) => ({ spellLifesteal: r * 0.03, ultAmp: r * 0.06 }),
    },
    {
      id: "a_archmage", branch: "arcane", tier: 5, max: 5, icon: "👑", ultimate: true,
      name: "Arquimago Eterno", requires: [{ id: "a_leech", min: 3 }],
      desc: "ULTIMATE: +4% Chance de Crítico Mágico (+65%) e +6% Amp. Mág. por nível.",
      bonus: (r) => ({ spellCritChance: r * 0.04, spellAmp: r * 0.06 }),
    },

    // ---- BRANCH 3: BASTIÃO INABALÁVEL (38 pts) ----
    {
      id: "b_vit", branch: "bastion", tier: 1, max: 10, icon: "♥",
      name: "Vigor Titânico", requires: [],
      desc: "+65 HP Máx. e +3 STR por nível.",
      bonus: (r) => ({ hp: r * 65, str: r * 3 }),
    },
    {
      id: "b_arm", branch: "bastion", tier: 2, max: 8, icon: "🛡",
      name: "Couro de Ferro", requires: [{ id: "b_vit", min: 3 }],
      desc: "+2.2 Armadura e +4 HP/s por nível.",
      bonus: (r) => ({ armor: r * 2.2, hpRegen: r * 4 }),
    },
    {
      id: "b_ward", branch: "bastion", tier: 3, max: 8, icon: "◈",
      name: "Égide Rúnica", requires: [{ id: "b_arm", min: 3 }],
      desc: "+2.8% Resistência Mágica e +2% Esquiva por nível.",
      bonus: (r) => ({ mr: r * 0.028, evasion: r * 0.02 }),
    },
    {
      id: "b_thorns", branch: "bastion", tier: 4, max: 7, icon: "✸",
      name: "Espinhos do Guardião", requires: [{ id: "b_ward", min: 3 }],
      desc: "+14 Dano de Espinhos e +55 Escudo por Round por nível.",
      bonus: (r) => ({ thorns: r * 14, waveShield: r * 55 }),
    },
    {
      id: "b_immortal", branch: "bastion", tier: 5, max: 5, icon: "👑", ultimate: true,
      name: "Coração Imortal", requires: [{ id: "b_thorns", min: 3 }],
      desc: "ULTIMATE: +3.5% Redução de Dano Final e +0.6% Regen HP Máx/s por nível.",
      bonus: (r) => ({ flatDr: r * 0.035, hpRegenPct: r * 0.006 }),
    },

    // ---- BRANCH 4: SOBERANIA DOURADA (38 pts) ----
    {
      id: "f_greed", branch: "fortune", tier: 1, max: 10, icon: "●",
      name: "Bolso Profundo", requires: [],
      desc: "+6% Ouro ganho por abates e bônus de round por nível.",
      bonus: (r) => ({ goldMult: r * 0.06 }),
    },
    {
      id: "f_start", branch: "fortune", tier: 2, max: 8, icon: "💰",
      name: "Herança Real", requires: [{ id: "f_greed", min: 3 }],
      desc: "+60 Ouro Inicial em toda partida por nível.",
      bonus: (r) => ({ startGold: r * 60 }),
    },
    {
      id: "f_wisdom", branch: "fortune", tier: 3, max: 8, icon: "📖",
      name: "Erudição", requires: [{ id: "f_start", min: 3 }],
      desc: "+8% Experiência (XP) ganha por nível.",
      bonus: (r) => ({ xpMult: r * 0.08 }),
    },
    {
      id: "f_bounty", branch: "fortune", tier: 4, max: 7, icon: "🏆",
      name: "Caçador de Chefes", requires: [{ id: "f_wisdom", min: 3 }],
      desc: "+10% Ouro extra em Chefes e +1 Ouro/s passivo por nível.",
      bonus: (r) => ({ bossGoldMult: r * 0.1, passiveGold: r * 1 }),
    },
    {
      id: "f_enfo", branch: "fortune", tier: 5, max: 5, icon: "👑", ultimate: true,
      name: "Tesouro de Enfo", requires: [{ id: "f_bounty", min: 3 }],
      desc: "ULTIMATE: +12% Ouro Total, +10% XP e -3% Preço na Loja por nível.",
      bonus: (r) => ({ goldMult: r * 0.12, xpMult: r * 0.1, shopDiscount: r * 0.03 }),
    },

    // ---- BRANCH 5: AURA DO SANTUÁRIO (37 pts) ----
    {
      id: "s_swift", branch: "alliance", tier: 1, max: 10, icon: "➤",
      name: "Passo Leve", requires: [],
      desc: "+6 Vel. de Movimento e +2 AGI por nível.",
      bonus: (r) => ({ speed: r * 6, agi: r * 2 }),
    },
    {
      id: "s_reach", branch: "alliance", tier: 2, max: 8, icon: "◎",
      name: "Olho do Horizonte", requires: [{ id: "s_swift", min: 3 }],
      desc: "+12 Alcance (heróis Ranged) e +5% Cura/Escudo por nível.",
      bonus: (r) => ({ rangeBonus: r * 12, healMult: r * 0.05 }),
    },
    {
      id: "s_summon", branch: "alliance", tier: 3, max: 8, icon: "🐺",
      name: "Chamado Ancestral", requires: [{ id: "s_reach", min: 3 }],
      desc: "+12% HP e Dano de todas as Invocações por nível.",
      bonus: (r) => ({ summonMult: r * 0.12 }),
    },
    {
      id: "s_aura", branch: "alliance", tier: 4, max: 6, icon: "❖",
      name: "Harmonia do Time", requires: [{ id: "s_summon", min: 3 }],
      desc: "+2.5 STR/AGI/INT e -1.8% Recarga por nível.",
      bonus: (r) => ({ str: r * 2.5, agi: r * 2.5, int: r * 2.5, cdr: r * 0.018 }),
    },
    {
      id: "s_avatar", branch: "alliance", tier: 5, max: 5, icon: "👑", ultimate: true,
      name: "Avatar da Aliança", requires: [{ id: "s_aura", min: 3 }],
      desc: "ULTIMATE: +5 STR/AGI/INT, +4% Dano Total e +6% Cura/Escudo por nível.",
      bonus: (r) => ({ str: r * 5, agi: r * 5, int: r * 5, dmgPct: r * 0.04, healMult: r * 0.06 }),
    },
  ];

  const TALENT_MAP = {};
  TALENT_NODES.forEach((n) => (TALENT_MAP[n.id] = n));
  const MAX_CAPACITY = TALENT_NODES.reduce((s, n) => s + n.max, 0);

  function emptyState() {
    return { earned: 0, alloc: {}, runs: 0 };
  }

  function sanitizeAlloc(alloc, earnedCap) {
    const out = {};
    let spent = 0;
    // Copy valid ranks first
    for (const node of TALENT_NODES) {
      const val = Math.max(0, Math.min(node.max, Math.floor((alloc && alloc[node.id]) || 0)));
      if (val > 0) out[node.id] = val;
    }
    // Enforce prerequisite order by tier & cap total spent <= earnedCap
    const clean = {};
    for (let tier = 1; tier <= 5; tier++) {
      for (const node of TALENT_NODES) {
        if (node.tier !== tier) continue;
        const reqOk = node.requires.every((rq) => (clean[rq.id] || 0) >= rq.min);
        if (!reqOk) continue;
        const want = out[node.id] || 0;
        const allow = Math.min(want, Math.max(0, earnedCap - spent));
        if (allow > 0) { clean[node.id] = allow; spent += allow; }
      }
    }
    return clean;
  }

  function loadTalentState() {
    try {
      if (typeof localStorage === "undefined") return emptyState();
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (!raw || typeof raw !== "object") return emptyState();
      const earned = Math.max(0, Math.min(MAX_TALENT_POINTS, Math.floor(raw.earned || 0)));
      const runs = Math.max(0, Math.floor(raw.runs || 0));
      return { earned, runs, alloc: sanitizeAlloc(raw.alloc, earned) };
    } catch (_) {
      return emptyState();
    }
  }

  function saveTalentState(st) {
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
          earned: Math.max(0, Math.min(MAX_TALENT_POINTS, Math.floor(st.earned || 0))),
          runs: Math.max(0, Math.floor(st.runs || 0)),
          alloc: st.alloc || {},
        }));
      }
    } catch (_) {}
  }

  function getSpentPoints(st) {
    let s = 0;
    for (const k of Object.keys((st && st.alloc) || {})) s += st.alloc[k] || 0;
    return s;
  }

  function canUpgradeTalent(st, nodeId) {
    const node = TALENT_MAP[nodeId];
    if (!node) return { ok: false, reason: "Talento inválido" };
    const cur = (st.alloc && st.alloc[nodeId]) || 0;
    if (cur >= node.max) return { ok: false, reason: "Nível máximo" };
    const avail = Math.max(0, (st.earned || 0) - getSpentPoints(st));
    if (avail <= 0) return { ok: false, reason: "Sem pontos disponíveis" };
    for (const rq of node.requires) {
      const has = (st.alloc && st.alloc[rq.id]) || 0;
      if (has < rq.min) {
        const reqNode = TALENT_MAP[rq.id];
        return { ok: false, reason: `Requer ${reqNode ? reqNode.name : rq.id} Nv ${rq.min}` };
      }
    }
    return { ok: true };
  }

  function aggregateTalentBonuses(alloc) {
    const totals = {
      str: 0, agi: 0, int: 0,
      hp: 0, mp: 0, hpRegen: 0, hpRegenPct: 0, mpRegen: 0,
      dmg: 0, dmgPct: 0, asPct: 0, msPct: 0, speed: 0,
      armor: 0, mr: 0, evasion: 0, thorns: 0, waveShield: 0, flatDr: 0,
      critChance: 0, critMult: 0, armorShred: 0, cleave: 0, splash: 0, executeBonus: 0,
      spellAmp: 0, cdr: 0, spellLifesteal: 0, ultAmp: 0, spellCritChance: 0,
      goldMult: 0, startGold: 0, xpMult: 0, bossGoldMult: 0, passiveGold: 0, shopDiscount: 0,
      rangeBonus: 0, healMult: 0, summonMult: 0,
    };
    if (!alloc) return totals;
    for (const node of TALENT_NODES) {
      const r = Math.max(0, Math.min(node.max, Math.floor(alloc[node.id] || 0)));
      if (r <= 0) continue;
      const b = node.bonus(r);
      for (const k of Object.keys(b)) {
        if (k in totals) totals[k] += b[k];
      }
    }
    return totals;
  }

  function computeEndgameTalentReward({ mode, round, kills, victory, difficulty }) {
    const diffMultMap = { easy: 0.75, normal: 1.0, hard: 1.25, insane: 1.55, impossible: 1.95 };
    const dm = diffMultMap[difficulty] || 1.0;
    let base = 0;
    if (mode === "survival") {
      base = 1 + Math.floor(round * 0.65) + Math.floor(kills / 85);
    } else if (mode === "boss_rush") {
      base = 1 + Math.floor(round * 1.45) + Math.floor(kills * 0.6);
    } else if (mode === "pvp") {
      base = 1 + Math.floor(round * 0.5) + Math.floor(kills * 0.6) + (victory ? 4 : 0);
    } else {
      base = 1 + Math.floor(round * 0.35) + Math.floor(kills / 90) + (victory ? 6 : 0);
    }
    if (kills <= 0 && round <= 1 && !victory) return 1;
    return Math.max(1, Math.min(40, Math.round(base * dm)));
  }

  window.ENFOS.MAX_TALENT_POINTS = MAX_TALENT_POINTS;
  window.ENFOS.MAX_TALENT_CAPACITY = MAX_CAPACITY;
  window.ENFOS.TALENT_BRANCHES = TALENT_BRANCHES;
  window.ENFOS.TALENT_NODES = TALENT_NODES;
  window.ENFOS.TALENT_MAP = TALENT_MAP;
  window.ENFOS.loadTalentState = loadTalentState;
  window.ENFOS.saveTalentState = saveTalentState;
  window.ENFOS.sanitizeAlloc = sanitizeAlloc;
  window.ENFOS.getSpentPoints = getSpentPoints;
  window.ENFOS.canUpgradeTalent = canUpgradeTalent;
  window.ENFOS.aggregateTalentBonuses = aggregateTalentBonuses;
  window.ENFOS.computeEndgameTalentReward = computeEndgameTalentReward;
})();
