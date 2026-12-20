window.ENFOS = window.ENFOS || {};

(function () {
  // Categories: consumables, basic, damage, magic, defense
  // Recipes auto-combine components from inventory and deduct their prices!
  const ITEMS = [
    // ==================== CONSUMÍVEIS & TOMOS (Clássicos de Enfo's!) ====================
    {
      id: "hp_pot", name: "Poção de Vida", cat: "consumables", tier: 1, icon: "hp_pot",
      price: 55, consumable: true, stackable: true, cd: 3,
      statsText: "Ativa: Cura 260 HP instantaneamente",
      passiveText: "Pode acumular cargas no mesmo espaço da mochila.",
      active: { type: "heal_hp", amount: 260 },
    },
    {
      id: "mp_pot", name: "Poção de Mana", cat: "consumables", tier: 1, icon: "mp_pot",
      price: 50, consumable: true, stackable: true, cd: 3,
      statsText: "Ativa: Restaura 190 MP instantaneamente",
      passiveText: "Essencial para magos nos rounds iniciais.",
      active: { type: "heal_mp", amount: 190 },
    },
    {
      id: "elixir", name: "Elixir de Fúria", cat: "consumables", tier: 2, icon: "elixir",
      price: 165, consumable: true, stackable: true, cd: 12,
      statsText: "Ativa (10s): +45% Vel.Atq · +28% Vel.Mov · +20 Dano",
      passiveText: "Ótimo para segurar chefes e enxames.",
      active: { type: "elixir_buff", dur: 10 },
    },
    {
      id: "tome_str", name: "Tomo de Força", cat: "consumables", tier: 2, icon: "tome_str",
      price: 250, instant: true,
      statsText: "Uso imediato: +4 FORÇA permanente",
      passiveText: "Não ocupa espaço na mochila! (+HP, +Regen HP e +Dano para heróis STR).",
      instantEffect: { str: 4 },
    },
    {
      id: "tome_agi", name: "Tomo de Agilidade", cat: "consumables", tier: 2, icon: "tome_agi",
      price: 250, instant: true,
      statsText: "Uso imediato: +4 AGILIDADE permanente",
      passiveText: "Não ocupa espaço na mochila! (+Armadura, +Vel.Atq e +Dano para heróis AGI).",
      instantEffect: { agi: 4 },
    },
    {
      id: "tome_int", name: "Tomo de Inteligência", cat: "consumables", tier: 2, icon: "tome_int",
      price: 250, instant: true,
      statsText: "Uso imediato: +4 INTELIGÊNCIA permanente",
      passiveText: "Não ocupa espaço na mochila! (+Mana, +Amp.Mágico e +Dano para heróis INT).",
      instantEffect: { int: 4 },
    },
    {
      id: "tome_xp", name: "Tomo de Experiência", cat: "consumables", tier: 2, icon: "tome_xp",
      price: 300, instant: true,
      statsText: "Uso imediato: +300 XP",
      passiveText: "Acelera o desbloqueio da Ultimate (Lv 6)!",
      instantEffect: { xp: 300 },
    },
    {
      id: "greater_hp_pot", name: "Poção Maior de Vida", cat: "consumables", tier: 2, icon: "greater_hp_pot",
      price: 160, consumable: true, stackable: true, cd: 4,
      statsText: "Ativa: Cura 750 HP instantaneamente",
      passiveText: "Excelente sustentação no meio da partida e em chefes.",
      active: { type: "heal_hp", amount: 750 },
    },
    {
      id: "ultra_hp_pot", name: "Elixir Divino de Vida", cat: "consumables", tier: 3, icon: "ultra_hp_pot",
      price: 360, consumable: true, stackable: true, cd: 6,
      statsText: "Ativa: Cura 2200 HP e 600 MP",
      passiveText: "Inspirado na Ultra Healing do Enfo's v3.8!",
      active: { type: "heal_both", hp: 2200, mp: 600 },
    },
    {
      id: "arcane_flask", name: "Elixir de Mana Arcano", cat: "consumables", tier: 2, icon: "arcane_flask",
      price: 140, consumable: true, stackable: true, cd: 4,
      statsText: "Ativa: Restaura 600 MP instantaneamente",
      passiveText: "Permite encadear Ultimates e skills em ondas pesadas.",
      active: { type: "heal_mp", amount: 600 },
    },
    {
      id: "tome_dmg", name: "Manual de Combate", cat: "consumables", tier: 3, icon: "tome_dmg",
      price: 420, instant: true,
      statsText: "Uso imediato: +8 Dano de Ataque permanente",
      passiveText: "Inspirado no Manual of Combat do Enfo's v3.8 — zero slots!",
      instantEffect: { dmg: 8 },
    },
    {
      id: "tome_all", name: "Tomo dos Deuses", cat: "consumables", tier: 3, icon: "tome_all",
      price: 650, instant: true,
      statsText: "Uso imediato: +5 FOR, AGI e INT permanentes",
      passiveText: "Não ocupa espaço na mochila! Ótimo para escalar no Survival e Boss Rush.",
      instantEffect: { str: 5, agi: 5, int: 5 },
    },
    {
      id: "tome_xp_big", name: "Tomo do Saber Ancestral", cat: "consumables", tier: 3, icon: "tome_xp_big",
      price: 720, instant: true,
      statsText: "Uso imediato: +900 XP",
      passiveText: "Salto enorme de nível para upar habilidades até o Nv 10!",
      instantEffect: { xp: 900 },
    },

    // ==================== ITENS BÁSICOS ====================
    {
      id: "boots", name: "Botas de Velocidade", cat: "defense", tier: 1, icon: "boots",
      price: 200,
      stats: { speed: 48 },
      statsText: "+48 Velocidade de Movimento",
      passiveText: "Base para criar Botas de Poder, Fase ou Arcanas.",
    },
    {
      id: "bracer", name: "Braçadeira", cat: "basic", tier: 1, icon: "bracer",
      price: 210,
      stats: { str: 6, agi: 3, int: 3, hp: 60, dmg: 4 },
      statsText: "+6 STR · +3 AGI/INT · +60 HP · +4 Dano",
      passiveText: "Componente de BKB e Kaya & Sange.",
    },
    {
      id: "wraith_band", name: "Faixa Espectral", cat: "basic", tier: 1, icon: "wraith_band",
      price: 210,
      stats: { agi: 6, str: 3, int: 3, asPct: 10, armor: 2 },
      statsText: "+6 AGI · +3 STR/INT · +10% Vel.Atq · +2 Arm",
      passiveText: "Excelente início para heróis de agilidade e Lâmina Etérea.",
    },
    {
      id: "null_talisman", name: "Talismã Nulo", cat: "basic", tier: 1, icon: "null_talisman",
      price: 210,
      stats: { int: 6, str: 3, agi: 3, spellAmp: 0.07, mpRegen: 2 },
      statsText: "+6 INT · +3 STR/AGI · +7% Amp.Mág · +2 MP/s",
      passiveText: "Componente de Dagon e Véu da Discórdia.",
    },
    {
      id: "sword", name: "Espada Curta", cat: "basic", tier: 1, icon: "sword",
      price: 220,
      stats: { dmg: 16 },
      statsText: "+16 Dano de Ataque",
      passiveText: "Componente de armas físicas e épicas.",
    },
    {
      id: "gloves", name: "Luvas de Rapidez", cat: "basic", tier: 1, icon: "gloves",
      price: 240,
      stats: { asPct: 22 },
      statsText: "+22% Velocidade de Ataque",
      passiveText: "Excelente para acionar efeitos e críticos.",
    },
    {
      id: "staff", name: "Cajado do Aprendiz", cat: "basic", tier: 1, icon: "staff",
      price: 250,
      stats: { int: 9, spellAmp: 0.10 },
      statsText: "+9 INT · +10% Amplificação Mágica",
      passiveText: "Componente de Kaya, Mjollnir, Dagon e Aghanim.",
    },
    {
      id: "armor", name: "Cota de Malha", cat: "basic", tier: 1, icon: "armor",
      price: 250,
      stats: { armor: 6 },
      statsText: "+6 Armadura Física",
      passiveText: "Reduz dano físico recebido significativamente.",
    },
    {
      id: "cloak", name: "Manto da Resistência", cat: "basic", tier: 1, icon: "cloak",
      price: 260,
      stats: { mr: 0.18, hpRegen: 5 },
      statsText: "+18% Resistência Mágica · +5 HP/s",
      passiveText: "Protege contra magos e chefes arcanos.",
    },
    {
      id: "ring", name: "Anel da Regeneração", cat: "basic", tier: 1, icon: "ring",
      price: 280,
      stats: { hpRegen: 8, mpRegen: 3.5 },
      statsText: "+8 HP/s · +3.5 MP/s",
      passiveText: "Sustentação contínua entre as ondas.",
    },
    {
      id: "buckler", name: "Escudo Redondo", cat: "basic", tier: 1, icon: "buckler",
      price: 290,
      stats: { armor: 7, hp: 90 },
      statsText: "+7 Armadura · +90 HP",
      passiveText: "Base para Vanguarda e Mekansm (Small Round Shield).",
    },
    {
      id: "javelin", name: "Lança Afiada", cat: "basic", tier: 2, icon: "javelin",
      price: 340,
      stats: { dmg: 24, asPct: 10 },
      statsText: "+24 Dano · +10% Vel.Atq",
      passiveText: "Componente de Maelstrom.",
    },
    {
      id: "mask", name: "Máscara Mórbida", cat: "basic", tier: 1, icon: "mask",
      price: 350,
      stats: { lifesteal: 0.15 },
      statsText: "+15% Roubo de Vida",
      passiveText: "Seus ataques físicos curam parte do dano causado.",
    },
    {
      id: "crit_gem", name: "Gema de Precisão", cat: "basic", tier: 2, icon: "crit_gem",
      price: 400,
      stats: { dmg: 12, critChance: 0.12, critMult: 1.8 },
      statsText: "+12 Dano · +12% Crítico (180%)",
      passiveText: "Componente de Crystalys, Dédalo e Borboleta.",
    },
    {
      id: "frost_orb", name: "Orbe de Gelo", cat: "basic", tier: 2, icon: "frost_orb",
      price: 420,
      stats: { str: 8, agi: 8, int: 8, onHitSlow: 0.28 },
      statsText: "+8 Todos Atributos · Slow 28% no ataque",
      passiveText: "Ataques básicos desaceleram inimigos por 2.5s.",
    },
    {
      id: "point_booster", name: "Cristal de Energia", cat: "basic", tier: 2, icon: "point_booster",
      price: 460,
      stats: { hp: 220, mp: 200 },
      statsText: "+220 HP · +200 MP",
      passiveText: "Componente de Olho de Skadi e Pedra de Sangue.",
    },

    // ==================== BOTAS & DEFESA ====================
    {
      id: "treads", name: "Botas de Poder", cat: "defense", tier: 2, icon: "treads",
      price: 550, recipe: ["boots", "gloves"],
      stats: { speed: 68, asPct: 34, primaryBonus: 12 },
      statsText: "+68 Vel.Mov · +34% Vel.Atq · +12 Atributo Primário",
      passiveText: "Adapta o bônus automaticamente para STR/AGI/INT do seu herói!",
    },
    {
      id: "vanguard", name: "Vanguarda", cat: "defense", tier: 2, icon: "vanguard",
      price: 680, recipe: ["buckler", "ring"],
      stats: { armor: 10, hp: 260, hpRegen: 14, str: 10 },
      statsText: "+10 Arm · +260 HP · +14 HP/s · +10 STR",
      passiveText: "Ótima barreira inicial para segurar chefes e cerco no Survival.",
    },
    {
      id: "blademail", name: "Lâmina de Espinhos", cat: "defense", tier: 3, icon: "blademail",
      price: 720, recipe: ["armor", "sword"], cd: 18,
      stats: { dmg: 28, armor: 10, thorns: 18 },
      statsText: "+28 Dano · +10 Arm · Ativa: Reflete 100% (5s)",
      passiveText: "Passiva devolve 18 de dano por golpe. Ativa devolve 100% como dano puro!",
      active: { type: "blademail", dur: 5 },
    },
    {
      id: "mekansm", name: "Mekansm", cat: "defense", tier: 3, icon: "mekansm",
      price: 740, recipe: ["buckler", "ring"], cd: 18,
      stats: { armor: 9, str: 10, agi: 10, int: 10, hpRegen: 10 },
      statsText: "+9 Arm · +10 Todos Atrib. · Ativa: Cura 520 HP + Arm",
      passiveText: "Ativa: Cura você, aliado IA e invocações em 520 HP + +12 Armadura (5s)!",
      active: { type: "mekansm", heal: 520, arm: 12, dur: 5 },
    },
    {
      id: "pipe", name: "Cachimbo da Introspecção", cat: "defense", tier: 3, icon: "pipe",
      price: 1120, recipe: ["cloak", "ring"], cd: 20,
      stats: { mr: 0.32, hpRegen: 18, mpRegen: 7 },
      statsText: "+32% RM · +18 HP/s · +7 MP/s · Ativa: Escudo 650",
      passiveText: "Ativa (7s): Gera escudo de 650 e +25% Resistência Mágica!",
      active: { type: "pipe_barrier", shield: 650, mr: 0.25, dur: 7 },
    },
    {
      id: "crimson", name: "Guarda Carmesim", cat: "defense", tier: 3, icon: "crimson",
      price: 1180, recipe: ["vanguard", "armor"], cd: 18,
      stats: { armor: 16, hp: 420, hpRegen: 22, str: 18 },
      statsText: "+16 Arm · +420 HP · +22 HP/s · Ativa: Escudo 550",
      passiveText: "Ativa (6s): Escudo de 550 e +14 Armadura!",
      active: { type: "crimson_guard", shield: 550, arm: 14, dur: 6 },
    },
    {
      id: "radiance", name: "Manto Radiante", cat: "defense", tier: 4, icon: "radiance",
      price: 1320, recipe: ["armor", "cloak"],
      stats: { dmg: 44, armor: 10, mr: 0.24, burnAura: 58 },
      statsText: "+44 Dano · +10 Arm · +24% RM · Aura 58/s",
      passiveText: "Queima continuamente todos os monstros próximos em dano mágico!",
    },
    {
      id: "heart", name: "Coração de Tarrasque", cat: "defense", tier: 4, icon: "heart",
      price: 1620, recipe: ["armor", "ring"],
      stats: { str: 42, hp: 620, hpRegenPct: 0.036 },
      statsText: "+42 STR · +620 HP · +3.6% HP Máx/s",
      passiveText: "Torna você praticamente imortal frente a grandes hordas.",
    },
    {
      id: "bkb", name: "Bastão do Rei Negro", cat: "defense", tier: 4, icon: "bkb",
      price: 1680, recipe: ["bracer", "sword"], cd: 22,
      stats: { str: 24, dmg: 38, armor: 12, mr: 0.28 },
      statsText: "+24 STR · +38 Dano · +12 Arm · +28% RM",
      passiveText: "Ativa (5.5s): Imunidade Arcana! Escudo de 450, +45% RM e remove lentidões.",
      active: { type: "bkb_shield", shield: 450, dur: 5.5 },
    },
    {
      id: "dragon_scale", name: "Escudo Escama de Dragão", cat: "defense", tier: 4, icon: "dragon_scale",
      price: 1980, recipe: ["crimson", "cloak"],
      stats: { armor: 24, mr: 0.36, hp: 560, hpRegen: 28, thorns: 48 },
      statsText: "+24 Arm · +36% RM · +560 HP · +28 HP/s · Espinhos 48",
      passiveText: "Relíquia defensiva inspirada no Enfo's v3.8!",
    },

    // ==================== ARMAS & DANO ====================
    {
      id: "phase_boots", name: "Botas de Fase", cat: "damage", tier: 2, icon: "phase_boots",
      price: 520, recipe: ["boots", "sword"], cd: 12,
      stats: { speed: 62, dmg: 26, armor: 5 },
      statsText: "+62 Vel.Mov · +26 Dano · +5 Arm · Ativa: Ímpeto",
      passiveText: "Ativa (8s): +38% Vel.Mov e +20 Dano extra!",
      active: { type: "phase_boots", dur: 8 },
    },
    {
      id: "crystalys", name: "Crystalys", cat: "damage", tier: 2, icon: "crystalys",
      price: 680, recipe: ["sword", "crit_gem"],
      stats: { dmg: 38, critChance: 0.16, critMult: 1.95 },
      statsText: "+38 Dano · 16% Chance de Crítico (195%)",
      passiveText: "Excelente arma de transição rumo ao Dédalo.",
    },
    {
      id: "maelstrom", name: "Maelstrom", cat: "damage", tier: 2, icon: "maelstrom",
      price: 760, recipe: ["javelin", "gloves"],
      stats: { dmg: 28, asPct: 30, chainChance: 0.22, chainDmg: 125 },
      statsText: "+28 Dano · +30% Vel.Atq · 22% Raio em Cadeia",
      passiveText: "Dispara relâmpagos de 125 de dano mágico em enxames!",
    },
    {
      id: "madness", name: "Máscara da Loucura", cat: "damage", tier: 3, icon: "madness",
      price: 780, recipe: ["mask", "gloves"], cd: 15,
      stats: { dmg: 22, asPct: 25, lifesteal: 0.22 },
      statsText: "+22 Dano · +25% Vel.Atq · +22% Roubo Vida",
      passiveText: "Ativa (7s): Frenesi! +85% Vel.Atq e +25% Vel.Mov!",
      active: { type: "madness", dur: 7 },
    },
    {
      id: "armlet", name: "Braçadeira de Mordiggian", cat: "damage", tier: 3, icon: "armlet",
      price: 860, recipe: ["mask", "sword"], cd: 16,
      stats: { dmg: 36, armor: 8, str: 16 },
      statsText: "+36 Dano · +8 Arm · +16 STR · Ativa: Poder Profano",
      passiveText: "Ativa (8s): Custa 60 HP para ganhar +38 Dano, +22 STR e +30% Vel.Atq!",
      active: { type: "armlet", dur: 8 },
    },
    {
      id: "battlefury", name: "Fúria da Batalha", cat: "damage", tier: 3, icon: "battlefury",
      price: 1020, recipe: ["sword", "ring"],
      stats: { dmg: 48, hpRegen: 14, mpRegen: 5.5, cleaveBonus: 0.45, splashBonus: 0.3 },
      statsText: "+48 Dano · +14 HP/s · +5.5 MP/s · Cleave 45%",
      passiveText: "Ataques melee varrem 45% em área; ataques ranged causam 30% de respingo!",
    },
    {
      id: "desolator", name: "Desoladora", cat: "damage", tier: 3, icon: "desolator",
      price: 1120, recipe: ["sword", "sword"],
      stats: { dmg: 56, armorShred: 7 },
      statsText: "+56 Dano · Ataques reduzem -7 Armadura (6s)",
      passiveText: "Destrói chefes e inimigos blindados com altíssima eficiência!",
    },
    {
      id: "mjollnir", name: "Mjollnir", cat: "damage", tier: 4, icon: "mjollnir",
      price: 1190, recipe: ["gloves", "staff"],
      stats: { dmg: 38, asPct: 58, chainChance: 0.28, chainDmg: 175 },
      statsText: "+38 Dano · +58% Vel.Atq · 28% Raio em Cadeia",
      passiveText: "Cada ataque tem chance de soltar um relâmpago de 175 de dano mágico em 5 alvos!",
    },
    {
      id: "satanic", name: "Satanic", cat: "damage", tier: 4, icon: "satanic",
      price: 1280, recipe: ["mask", "armor"], cd: 22,
      stats: { str: 24, dmg: 36, armor: 7, lifesteal: 0.28 },
      statsText: "+24 STR · +36 Dano · +28% Roubo Vida",
      passiveText: "Ativa (4.5s): +110% Roubo de Vida! Recupera toda a barra em segundos.",
      active: { type: "satanic", dur: 4.5 },
    },
    {
      id: "daedalus", name: "Dédalo", cat: "damage", tier: 4, icon: "daedalus",
      price: 1420, recipe: ["crit_gem", "sword"],
      stats: { dmg: 76, critChance: 0.25, critMult: 2.4 },
      statsText: "+76 Dano · 25% Chance de Crítico (240%)",
      passiveText: "Ápice do Dano Fino! Críticos gigantescos multiplicam seu DPS.",
    },
    {
      id: "butterfly", name: "Borboleta", cat: "damage", tier: 4, icon: "butterfly",
      price: 1480, recipe: ["gloves", "crit_gem"],
      stats: { agi: 32, dmg: 42, asPct: 52, evasion: 0.28 },
      statsText: "+32 AGI · +42 Dano · +52% Vel.Atq · +28% Esquiva",
      passiveText: "Item supremo para Arqueira, Assassino e Atirador.",
    },
    {
      id: "skadi", name: "Olho de Skadi", cat: "damage", tier: 4, icon: "skadi",
      price: 1750, recipe: ["frost_orb", "point_booster"],
      stats: { str: 28, agi: 28, int: 28, hp: 320, mp: 280, onHitSlow: 0.42 },
      statsText: "+28 Todos Atrib. · +320 HP · +280 MP · Slow 42%",
      passiveText: "Ótimo para kiting contra chefes no Survival e Boss Rush!",
    },
    {
      id: "tkashi", name: "Lâmina Espelho T'kashi", cat: "damage", tier: 4, icon: "tkashi",
      price: 2200, recipe: ["desolator", "sword"],
      stats: { dmg: 115, str: 18, agi: 18, int: 18, armorShred: 9 },
      statsText: "+115 Dano · +18 Todos Atrib. · -9 Armadura",
      passiveText: "Lâmina mítica inspirada no Mongers' Bazaar do Enfo's v3.8!",
    },
    {
      id: "uthmor", name: "Crânio de Uthmor", cat: "damage", tier: 4, icon: "uthmor",
      price: 2350, recipe: ["daedalus", "battlefury"],
      stats: { dmg: 96, str: 22, agi: 22, int: 22, cleaveBonus: 0.65, splashBonus: 0.45, critChance: 0.32, critMult: 2.6 },
      statsText: "+96 Dano · +22 Atrib. · Cleave 65% · 32% Crit (260%)",
      passiveText: "Uthmor's Skullcleaver: devastação absoluta em área (Enfo's v3.8)!",
    },
    {
      id: "divine_rapier", name: "Florete Divino", cat: "damage", tier: 4, icon: "divine_rapier",
      price: 2950, recipe: ["daedalus", "desolator"],
      stats: { dmg: 220, critChance: 0.28, critMult: 2.6, armorShred: 10 },
      statsText: "+220 Dano · 28% Crit (260%) · -10 Armadura",
      passiveText: "A arma mais brutal da loja — oblitera hordas e chefes inteiros!",
    },

    // ==================== MAGIA & ARCANO ====================
    {
      id: "arcane_boots", name: "Botas Arcanas", cat: "magic", tier: 2, icon: "arcane_boots",
      price: 540, recipe: ["boots", "ring"], cd: 20,
      stats: { speed: 58, mp: 200, mpRegen: 4.5 },
      statsText: "+58 Vel.Mov · +200 MP · Ativa: +35% MP",
      passiveText: "Ativa: Restaura 35% da Mana máxima e dá +20% Vel.Mov (4s)!",
      active: { type: "arcane_boots", mpPct: 0.35, dur: 4 },
    },
    {
      id: "midas", name: "Mão de Midas", cat: "magic", tier: 2, icon: "midas",
      price: 820, recipe: ["gloves", "ring"], cd: 40,
      stats: { asPct: 32, int: 10, mpRegen: 4 },
      statsText: "+32% Vel.Atq · +10 INT · Ativa: +220g e +260 XP",
      passiveText: "Ativa: Transmuta energia arcana em ouro e experiência instantâneos!",
      active: { type: "midas", gold: 220, xp: 260 },
    },
    {
      id: "veil", name: "Véu da Discórdia", cat: "magic", tier: 3, icon: "veil",
      price: 880, recipe: ["null_talisman", "cloak"], cd: 14,
      stats: { int: 16, mr: 0.12, spellAmp: 0.18, mpRegen: 6 },
      statsText: "+16 INT · +18% Amp.Mág · Ativa: +30% Vuln. Mág.",
      passiveText: "Ativa: Enfraquece inimigos próximos (+30% dano mágico por 7s)!",
      active: { type: "veil_debuff", radius: 310, vuln: 0.30, dur: 7 },
    },
    {
      id: "kaya", name: "Cetro de Kaya", cat: "magic", tier: 3, icon: "kaya",
      price: 940, recipe: ["staff", "ring"],
      stats: { int: 22, spellAmp: 0.24, cdr: 0.16, mpRegen: 7.5 },
      statsText: "+22 INT · +24% Amp.Mágico · -16% Recarga · +7.5 MP/s",
      passiveText: "Poderoso aumento de dano e fluidez para qualquer conjurador.",
    },
    {
      id: "dagon", name: "Dagon", cat: "magic", tier: 3, icon: "dagon",
      price: 1180, recipe: ["staff", "null_talisman"], cd: 12,
      stats: { int: 24, spellAmp: 0.18 },
      statsText: "+24 INT · +18% Amp.Mág · Ativa: Raio (450 + 5×INT)",
      passiveText: "Ativa: Fulmina o inimigo mais próximo com raio arcano (escala com Nv do item!)!",
      active: { type: "dagon", baseDmg: 450, intMult: 5.0, range: 540 },
    },
    {
      id: "ethereal", name: "Lâmina Etérea", cat: "magic", tier: 4, icon: "ethereal",
      price: 1480, recipe: ["staff", "wraith_band"], cd: 15,
      stats: { int: 28, agi: 22, spellAmp: 0.22 },
      statsText: "+28 INT · +22 AGI · +22% Amp.Mág · Ativa: Rajada",
      passiveText: "Ativa: Explosão espectral (220 + 4.2×INT) + +35% vuln. mágica (5s)!",
      active: { type: "ethereal", baseDmg: 220, intMult: 4.2, range: 520, vuln: 0.35, dur: 5 },
    },
    {
      id: "shiva", name: "Guarda de Shiva", cat: "magic", tier: 4, icon: "shiva",
      price: 1580, recipe: ["armor", "staff"], cd: 16,
      stats: { armor: 18, int: 28, spellAmp: 0.14 },
      statsText: "+18 Arm · +28 INT · Ativa: Nova Glacial (AoE)",
      passiveText: "Ativa: Onda de gelo em área (280 + 3×INT) + Slow 55% (4s)!",
      active: { type: "shiva", baseDmg: 280, intMult: 3.0, radius: 290 },
    },
    {
      id: "kaya_sange", name: "Kaya & Sange", cat: "magic", tier: 4, icon: "kaya_sange",
      price: 1620, recipe: ["kaya", "bracer"],
      stats: { str: 24, int: 28, hp: 260, spellAmp: 0.28, cdr: 0.18, mpRegen: 10 },
      statsText: "+24 STR · +28 INT · +260 HP · +28% Amp · -18% CD",
      passiveText: "Sinergia perfeita entre resistência e explosão mágica.",
    },
    {
      id: "octarine", name: "Núcleo Octarino", cat: "magic", tier: 4, icon: "octarine",
      price: 1680, recipe: ["kaya", "cloak"],
      stats: { int: 32, hp: 300, mp: 260, mr: 0.22, cdr: 0.28, spellLifesteal: 0.22 },
      statsText: "+32 INT · +300 HP · +260 MP · -28% Recarga",
      passiveText: "Habilidades curam 22% do dano causado (Roubo de Vida Mágico)!",
    },
    {
      id: "bloodstone", name: "Pedra de Sangue", cat: "magic", tier: 4, icon: "bloodstone",
      price: 1720, recipe: ["kaya", "point_booster"], cd: 24,
      stats: { int: 34, hp: 420, mp: 420, mpRegen: 12, spellAmp: 0.20, spellLifesteal: 0.28 },
      statsText: "+34 INT · +420 HP/MP · +28% Spell Lifesteal",
      passiveText: "Ativa (6s): Pacto Sanguíneo! +60% Roubo de Vida Mágico!",
      active: { type: "bloodstone", dur: 6 },
    },
    {
      id: "aghanim", name: "Cetro de Aghanim", cat: "magic", tier: 4, icon: "aghanim",
      price: 1850, recipe: ["staff", "frost_orb"],
      stats: { str: 18, agi: 18, int: 18, hp: 260, mp: 260, ultAmp: 0.35, ultCdr: 0.25 },
      statsText: "+18 Todos Atrib. · +260 HP/MP · +35% Dano Ultimate",
      passiveText: "Reduz a recarga da Ultimate (R) em 25% e aumenta o dano em 35%!",
    },
    {
      id: "refresher", name: "Orbe Restaurador", cat: "magic", tier: 4, icon: "refresher",
      price: 2050, recipe: ["kaya", "ring"], cd: 70,
      stats: { int: 26, hpRegen: 16, mpRegen: 14, spellAmp: 0.18 },
      statsText: "+26 INT · +16 HP/s · +14 MP/s · Ativa: Zera Recargas",
      passiveText: "Ativa: REINICIA o tempo de recarga de TODAS as habilidades instantaneamente!",
      active: { type: "refresher" },
    },

    // ==================== FUSÃO MÍTICA (Núcleo 10.000g + 2× Itens Nv 5 → Evolui Nv 1→5!) ====================
    {
      id: "fusion_core", name: "Núcleo de Fusão", cat: "fusion", tier: 5, icon: "fusion_core",
      price: 10000, fusionCatalyst: true,
      statsText: "Item especial: +1 Carga de Fusão (zero slots!)",
      passiveText: "Permite fundir 2 itens Nv 5 da sua mochila em 1 Item Mítico (Nv 1→5). Os 2 itens usados na fusão são consumidos!",
    },
    {
      id: "fus_hyperion", name: "Lâmina do Caos Eterno", cat: "fusion", tier: 5, icon: "fus_hyperion",
      price: 10000, isFusion: true, fusionArch: ["damage", "damage"],
      stats: { dmg: 260, asPct: 95, critChance: 0.38, critMult: 3.2, armorShred: 14, cleaveBonus: 0.75, splashBonus: 0.55 },
      statsText: "+260 Dano · +95% Vel.Atq · 38% Crit (320%) · -14 Arm · Cleave/Splash",
      passiveText: "Fusão Dano+Dano: obliteração física/fina máxima para hordas infinitas!",
    },
    {
      id: "fus_tempest", name: "Tempestade Espectral", cat: "fusion", tier: 5, icon: "fus_tempest",
      price: 10000, isFusion: true, fusionArch: ["damage", "damage"],
      stats: { agi: 75, dmg: 150, asPct: 120, evasion: 0.32, chainChance: 0.45, chainDmg: 480, speed: 60 },
      statsText: "+75 AGI · +150 Dano · +120% Vel.Atq · +32% Esquiva · 45% Raio (480)",
      passiveText: "Fusão Dano+Dano: rajada absurda de velocidade, raios em cadeia e esquiva!",
    },
    {
      id: "fus_executioner", name: "Ceifadora Sanguinária", cat: "fusion", tier: 5, icon: "fus_executioner",
      price: 10000, isFusion: true, fusionArch: ["damage", "damage"],
      stats: { dmg: 210, str: 45, lifesteal: 0.38, critChance: 0.32, critMult: 2.9, onHitSlow: 0.45 },
      statsText: "+210 Dano · +45 STR · +38% Roubo Vida · 32% Crit (290%) · Slow 45%",
      passiveText: "Fusão Dano+Dano: sustentação brutal e críticos que congelam o avanço!",
    },
    {
      id: "fus_aegis_blade", name: "Égide do Conquistador", cat: "fusion", tier: 5, icon: "fus_aegis_blade",
      price: 10000, isFusion: true, fusionArch: ["damage", "defense"],
      stats: { dmg: 185, hp: 650, armor: 34, mr: 0.24, evasion: 0.30, thorns: 95 },
      statsText: "+185 Dano · +650 HP · +34 Arm · +24% RM · +30% Esquiva · +95 Espinhos",
      passiveText: "Fusão Dano+Defesa: tanque letal com esquiva, armadura e dano pesado!",
    },
    {
      id: "fus_valkyrie", name: "Graça da Valquíria", cat: "fusion", tier: 5, icon: "fus_valkyrie",
      price: 10000, isFusion: true, fusionArch: ["damage", "defense"],
      stats: { agi: 60, str: 45, asPct: 105, evasion: 0.36, lifesteal: 0.28, hpRegenPct: 0.035, speed: 85 },
      statsText: "+60 AGI · +45 STR · +105% Vel.Atq · +36% Esquiva · +28% LS · +3.5% HP/s",
      passiveText: "Fusão Dano+Defesa: mobilidade, esquiva extrema e regeneração imortal!",
    },
    {
      id: "fus_spellblade", name: "Arcana do Deus da Guerra", cat: "fusion", tier: 5, icon: "fus_spellblade",
      price: 10000, isFusion: true, fusionArch: ["magic", "damage"],
      stats: { dmg: 175, int: 65, spellAmp: 0.45, cdr: 0.24, spellLifesteal: 0.28, chainChance: 0.35, chainDmg: 420 },
      statsText: "+175 Dano · +65 INT · +45% Amp · -24% CDR · +28% Spell LS · 35% Raio",
      passiveText: "Fusão Magia+Dano: híbrido supremo para ataques básicos e magias!",
    },
    {
      id: "fus_chronos", name: "Ampulheta de Chronos", cat: "fusion", tier: 5, icon: "fus_chronos",
      price: 10000, isFusion: true, fusionArch: ["magic", "damage"],
      stats: { int: 70, agi: 55, asPct: 85, critChance: 0.28, cdr: 0.30, ultAmp: 0.45, ultCdr: 0.22 },
      statsText: "+70 INT · +55 AGI · +85% Vel.Atq · +28% Crit · -30% CDR · +45% Ult",
      passiveText: "Fusão Magia+Dano: acelera ataques, críticos e Ultimates sem parar!",
    },
    {
      id: "fus_archmage", name: "Coroa do Arquimago", cat: "fusion", tier: 5, icon: "fus_archmage",
      price: 10000, isFusion: true, fusionArch: ["magic", "magic"],
      stats: { int: 115, mp: 900, mpRegen: 32, spellAmp: 0.68, cdr: 0.34, spellLifesteal: 0.34, ultAmp: 0.55 },
      statsText: "+115 INT · +68% Amp · -34% CDR · +34% Spell LS · +55% Ult · +900 MP",
      passiveText: "Fusão Magia+Magia: apocalipse arcano para magos e suportes!",
    },
    {
      id: "fus_titan_bastion", name: "Coração do Colosso", cat: "fusion", tier: 5, icon: "fus_titan_bastion",
      price: 10000, isFusion: true, fusionArch: ["defense", "defense"],
      stats: { str: 95, hp: 1800, armor: 42, mr: 0.34, evasion: 0.32, hpRegenPct: 0.05, thorns: 140, burnAura: 190 },
      statsText: "+95 STR · +1800 HP · +42 Arm · +34% RM · +32% Esq · +5% HP/s · Aura 190",
      passiveText: "Fusão Defesa+Defesa: fortaleza viva com espinhos e aura solar!",
    },
    {
      id: "fus_celestial", name: "Relíquia Astral", cat: "fusion", tier: 5, icon: "fus_celestial",
      price: 10000, isFusion: true, fusionArch: ["magic", "defense"],
      stats: { str: 65, int: 65, hp: 1100, mp: 1100, armor: 32, mr: 0.32, evasion: 0.28, spellAmp: 0.42, cdr: 0.25, burnAura: 240 },
      statsText: "+65 STR/INT · +1100 HP/MP · +32 Arm/RM · +28% Esq · +42% Amp · -25% CDR",
      passiveText: "Fusão Magia+Defesa: equilíbrio divino para sobreviver às hordas 40+!",
    },
  ];

  const ITEM_MAP = {};
  ITEMS.forEach((it) => (ITEM_MAP[it.id] = it));

  const TIER_COLORS = {
    1: "#9ea9bc",
    2: "#62d484",
    3: "#60a8ff",
    4: "#f0b94a",
    5: "#d86bff",
  };

  const TIER_NAMES = {
    1: "Básico",
    2: "Comum",
    3: "Raro",
    4: "Épico",
    5: "Mítico",
  };

  const MAX_ITEM_LVL = 5;

  function getItemStatMult(lvl = 1, isFusion = false) {
    return 1 + (Math.max(1, lvl) - 1) * (isFusion ? 0.5 : 0.45);
  }

  function getItemUpgradeCost(item, curLvl = 1) {
    if (!item || item.consumable || item.instant || item.fusionCatalyst || curLvl >= MAX_ITEM_LVL) return 0;
    if (item.isFusion) return Math.round(3200 * (1 + (curLvl - 1) * 0.55));
    return Math.round(item.price * (0.65 + (curLvl - 1) * 0.45));
  }

  function getItemTotalInvested(item, lvl = 1) {
    let total = item.price;
    for (let l = 1; l < lvl; l++) total += getItemUpgradeCost(item, l);
    return total;
  }

  function getItemArchetype(item) {
    if (!item || item.consumable || item.instant || item.fusionCatalyst) return null;
    if (item.isFusion) return "mythic";
    if (item.cat === "damage" || ["sword", "gloves", "mask", "crit_gem", "javelin", "bracer", "wraith_band"].includes(item.id)) return "damage";
    if (item.cat === "magic" || ["staff", "ring", "null_talisman", "point_booster"].includes(item.id)) return "magic";
    return "defense";
  }

  // Real milestone passive skills unlocked at Nv 2, 3, 4, 5!
  const ARCHETYPE_MILESTONES = {
    damage: [
      { lvl: 2, name: "Afiamento", desc: "+12% Dano de Ataque extra." },
      { lvl: 3, name: "Impacto Sísmico", desc: "A cada 4 ataques, explode em área causando 55% do ATQ em dano físico!" },
      { lvl: 4, name: "Frenesi Letal", desc: "+10% Chance de Crítico e +10% Roubo de Vida." },
      { lvl: 5, name: "Execução Brutal", desc: "Golpes em inimigos com menos de 30% HP causam +50% de dano bônus!" },
    ],
    magic: [
      { lvl: 2, name: "Canalização", desc: "+12% Amplificação Mágica e +4 MP/s." },
      { lvl: 3, name: "Eco Arcano", desc: "Conjurar habilidades dispara uma onda arcana ao redor e restaura 5% MP!" },
      { lvl: 4, name: "Maestria Rúnica", desc: "-10% Tempo de Recarga e +14% Amplificação Mágica." },
      { lvl: 5, name: "Sobrecarga Arcana", desc: "Habilidades têm 25% de chance de causar CRÍTICO MÁGICO (+65% dano)!" },
    ],
    defense: [
      { lvl: 2, name: "Fortificação", desc: "+6 Armadura e +12 HP/s." },
      { lvl: 3, name: "Égide Reativa", desc: "Ao sofrer dano, desacelera atacantes próximos e devolve dano mágico." },
      { lvl: 4, name: "Resiliência", desc: "+12% Esquiva e +12% Resistência Mágica." },
      { lvl: 5, name: "Bastião Imortal", desc: "Aura contínua: 110 dano mágico/s ao redor, +2.5% HP/s e +14% redução de dano!" },
    ],
    mythic: [
      { lvl: 2, name: "Sobrecarga Mítica", desc: "+18% Dano Total, +18% Vel. de Ataque e +18% Amp. Mágico!" },
      { lvl: 3, name: "Ressonância Suprema", desc: "+14% Esquiva, +14 Armadura/RM e +20% Roubo de Vida Fís/Mág!" },
      { lvl: 4, name: "Tempestade de Impacto", desc: "A cada 4 golpes causa explosão sísmica; magias ecoam e restauram MP!" },
      { lvl: 5, name: "Ascensão Divina", desc: "+65% Execução (<30% HP), +30% Crítico Mágico, +3% HP/s e +18% Redução de Dano!" },
    ],
  };

  function getItemMilestones(item) {
    const arch = getItemArchetype(item);
    return arch ? ARCHETYPE_MILESTONES[arch] : [];
  }

  // Dedicated Aghanim Slot (3 Evolutions -> 3 Class-Specific Passive Abilities!)
  const AGHANIM_COSTS = [1450, 2400, 3600];
  const AGHANIM_PASSIVES = {
    paladin: [
      { lvl: 1, name: "Aura de Devoção", desc: "+10 Armadura e +25 HP/s permanentes para você." },
      { lvl: 2, name: "Retaliação Solar", desc: "Ao sofrer dano, explode em luz causando dano PURO (80 + 2×STR) ao redor!" },
      { lvl: 3, name: "Égide Celestial", desc: "A cada 8s gera escudo automático de 22% do HP máximo e cura o herói." },
    ],
    barbarian: [
      { lvl: 1, name: "Sede de Batalha", desc: "+35% Cleave em área e +15% Roubo de Vida permanente." },
      { lvl: 2, name: "Fúria Imparável", desc: "Ganha +2% de dano para cada 5% de HP perdido (até +40%)." },
      { lvl: 3, name: "Terremoto Sangrento", desc: "A cada 4 golpes solta onda de choque (120% ATQ) + stun de 0.4s!" },
    ],
    assassin: [
      { lvl: 1, name: "Veneno Corrosivo", desc: "Ataques reduzem -4 Armadura e aplicam veneno PURO contínuo." },
      { lvl: 2, name: "Esquiva Sombria", desc: "+20% Esquiva e +15% Chance de Crítico permanente." },
      { lvl: 3, name: "Golpe de Misericórdia", desc: "Abates explodem em lâminas (110% ATQ) e reduzem 1.2s das recargas!" },
    ],
    archer: [
      { lvl: 1, name: "Aljava Infinita", desc: "Ataques básicos disparam +2 flechas extras em leque (55% dano)." },
      { lvl: 2, name: "Olho de Águia", desc: "+95 Alcance, +12% Chance de Crítico e +25% Vel. de Ataque." },
      { lvl: 3, name: "Flecha Celestial", desc: "A cada 5 ataques dispara uma flecha gigante perfurante de dano PURO!" },
    ],
    sniper: [
      { lvl: 1, name: "Munição Perfurante", desc: "+110 Alcance e ataques reduzem -5 Armadura do alvo." },
      { lvl: 2, name: "Tiro na Cabeça", desc: "28% de chance nos ataques de mini-stun (0.4s) e +75% de dano!" },
      { lvl: 3, name: "Artilharia Arcana", desc: "Abates geram estilhaço explosivo mágico ao redor (140 + 2×AGI)!" },
    ],
    pyromancer: [
      { lvl: 1, name: "Alma Ígnea", desc: "+22% Amp. Mágico e habilidades aplicam queimadura contínua." },
      { lvl: 2, name: "Combustão", desc: "Alvos queimando sofrem +20% mais dano mágico de todas as fontes!" },
      { lvl: 3, name: "Supernova", desc: "Inimigos abatidos explodem em fogo mágico (160 + 2.2×INT)!" },
    ],
    cryomancer: [
      { lvl: 1, name: "Presença Glacial", desc: "Aura contínua que desacelera inimigos próximos em 35%." },
      { lvl: 2, name: "Estilhaço Ártico", desc: "Inimigos lentos ou congelados recebem +25% de dano total!" },
      { lvl: 3, name: "Inverno Absoluto", desc: "A cada 7s congela automaticamente inimigos próximos por 1.6s!" },
    ],
    stormlord: [
      { lvl: 1, name: "Carga Estática", desc: "25% de chance de Raio em Cadeia nos ataques (190 dano, 5 saltos)." },
      { lvl: 2, name: "Sobrecarga Elétrica", desc: "-18% Recarga e +20% Amplificação Mágica." },
      { lvl: 3, name: "Campo de Tempestade", desc: "Conjurar qualquer skill invoca um raio no inimigo mais próximo (220 + 3×INT)!" },
    ],
    necromancer: [
      { lvl: 1, name: "Toque Vampírico", desc: "+22% Roubo de Vida Mágico e +15% Amplificação Mágica." },
      { lvl: 2, name: "Legião dos Mortos", desc: "25% de chance de erguer um Esqueleto aliado ao abater um inimigo!" },
      { lvl: 3, name: "Aura da Peste", desc: "Aura profana causando dano PURO (85 + 1.8×INT/s) e -50% cura inimiga!" },
    ],
    druid: [
      { lvl: 1, name: "Bênção da Floresta", desc: "Aura natural contínua que regenera +35 HP/s para você e aliados." },
      { lvl: 2, name: "Garras de Espinho", desc: "Ataques têm 25% de chance de enraizar (0.5s) e aplicar veneno!" },
      { lvl: 3, name: "Despertar Ancestral", desc: "A cada 10s invoca automaticamente um Guardião Ente para a linha de frente!" },
    ],
    cleric: [
      { lvl: 1, name: "Aura Serena", desc: "+30 HP/s e +8 MP/s permanentes para você e aliados próximos." },
      { lvl: 2, name: "Graça Divina", desc: "Conjurar qualquer habilidade cura TODO o time em 35 + 0.9×INT!" },
      { lvl: 3, name: "Intervenção Celestial", desc: "A cada 9s concede escudo (20% HP máx) e cura todos os aliados vivos!" },
    ],
    bard: [
      { lvl: 1, name: "Eco Melódico", desc: "-16% Recarga e +14% Vel. Movimento permanentes." },
      { lvl: 2, name: "Ritmo Inspirador", desc: "Conjurar qualquer habilidade reduz 0.8s das recargas de todo o time!" },
      { lvl: 3, name: "Concerto Imortal", desc: "A cada 10s inspira todo o time com +28% Vel.Atq e +20% Dano por 4s!" },
    ],
    templar: [
      { lvl: 1, name: "Couraça Rúnica", desc: "+14 Armadura e +28 de Espinhos permanentes." },
      { lvl: 2, name: "Julgamento Reativo", desc: "Ao sofrer dano, pulsa dano sagrado ao redor e cura 4% HP!" },
      { lvl: 3, name: "Aegis do Amanhecer", desc: "A cada 9s ergue escudo sagrado (22% HP máx) em você e aliados próximos!" },
    ],
    viking: [
      { lvl: 1, name: "Lâmina Nórdica", desc: "+30% Cleave e ataques aplicam 32% de lentidão!" },
      { lvl: 2, name: "Caçador do Frio", desc: "+16% Dano de ataque e +12% Roubo de Vida permanente." },
      { lvl: 3, name: "Impacto de Mjolnir", desc: "A cada 4 ataques libera explosão glacial em área (115% ATQ) + mini-stun!" },
    ],
    monk: [
      { lvl: 1, name: "Reflexo Solar", desc: "+16% Esquiva e +20% Vel. de Ataque permanentes." },
      { lvl: 2, name: "Palma Espiritual", desc: "A cada 4 ataques dispara onda solar em área (85% ATQ)!" },
      { lvl: 3, name: "Iluminação", desc: "Abates restauram 4% HP/MP e reduzem 0.9s das recargas!" },
    ],
    ranger: [
      { lvl: 1, name: "Instinto Predador", desc: "+75 Alcance e +15% Chance de Crítico permanentes." },
      { lvl: 2, name: "Flecha Sanguinária", desc: "Ataques aplicam veneno/sangramento contínuo em inimigos." },
      { lvl: 3, name: "Uivo da Alcateia", desc: "A cada 11s invoca automaticamente um Lobo Espiritual aliado!" },
    ],
    artillerist: [
      { lvl: 1, name: "Cano Reforçado", desc: "+85 Alcance e +28% Splash explosivo nos ataques." },
      { lvl: 2, name: "Pólvora Volátil", desc: "25% de chance nos ataques de detonar estilhaço mágico em área!" },
      { lvl: 3, name: "Reação em Cadeia", desc: "Abates explodem em pólvora causando dano mágico (140 + 2×AGI)!" },
    ],
    warlock_h: [
      { lvl: 1, name: "Alma Corrupta", desc: "+20% Roubo de Vida Mágico e +18% Amp. Mágico." },
      { lvl: 2, name: "Chama Faminta", desc: "Abates restauram 4% MP e explodem em fogo caótico (135 + 1.8×INT)!" },
      { lvl: 3, name: "Aura do Caos", desc: "Aura infernal causando dano PURO (75 + 1.6×INT/s) ao redor!" },
    ],
    geomancer: [
      { lvl: 1, name: "Muralha Viva", desc: "+12 Armadura, +32 Espinhos e +18 HP/s permanentes." },
      { lvl: 2, name: "Punho Sísmico", desc: "Ataques básicos têm 24% chance de atordoar por 0.45s!" },
      { lvl: 3, name: "Tremor Reativo", desc: "Ao sofrer dano dispara tremor ao redor causando dano mágico (110 + 1.8×INT)!" },
    ],
    shaman_h: [
      { lvl: 1, name: "Foco dos Espíritos", desc: "+18% Amp. Mágico e +18% Vel. de Ataque." },
      { lvl: 2, name: "Condutor Ancestral", desc: "25% de chance de Raio em Cadeia nos ataques (180 dano, 5 saltos)." },
      { lvl: 3, name: "Bálsamo da Tempestade", desc: "Conjurar qualquer habilidade cura o time aliado em 45 + 0.9×INT!" },
    ],
  };

  window.ENFOS.ITEMS = ITEMS;
  window.ENFOS.ITEM_MAP = ITEM_MAP;
  window.ENFOS.TIER_COLORS = TIER_COLORS;
  window.ENFOS.TIER_NAMES = TIER_NAMES;
  window.ENFOS.MAX_ITEM_LVL = MAX_ITEM_LVL;
  window.ENFOS.getItemStatMult = getItemStatMult;
  window.ENFOS.getItemUpgradeCost = getItemUpgradeCost;
  window.ENFOS.getItemTotalInvested = getItemTotalInvested;
  window.ENFOS.getItemArchetype = getItemArchetype;
  window.ENFOS.getItemMilestones = getItemMilestones;
  window.ENFOS.AGHANIM_COSTS = AGHANIM_COSTS;
  window.ENFOS.AGHANIM_PASSIVES = AGHANIM_PASSIVES;
})();
