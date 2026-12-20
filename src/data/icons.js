window.ENFOS = window.ENFOS || {};

(function () {
  const wrap = (bg1, bg2, body, border = "rgba(255,255,255,0.12)") => {
    const gid = "g" + hash(bg1 + "|" + bg2 + "|" + body);
    return `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="${gid}" cx="35%" cy="28%" r="78%">
          <stop offset="0%" stop-color="${bg1}"/>
          <stop offset="100%" stop-color="${bg2}"/>
        </radialGradient>
      </defs>
      <rect width="64" height="64" fill="url(#${gid})"/>
      ${body}
      <rect x="1" y="1" width="62" height="62" rx="4" fill="none" stroke="${border}" stroke-width="1.5"/>
    </svg>`;
  };

  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36);
  }

  const ICONS = {
    heart: `<svg viewBox="0 0 24 24" fill="#ff667e" xmlns="http://www.w3.org/2000/svg"><path d="M12 21s-7.4-4.7-9.6-9C.6 8.3 2.5 4.5 6.5 4.2c2.1-.1 3.9 1 5.5 2.9 1.6-1.9 3.4-3 5.5-2.9 4 .3 5.9 4.1 4.1 7.8C19.4 16.3 12 21 12 21z"/></svg>`,

    // ==================== 10 CLASS PORTRAITS (Dota 2 Splash Art!) ====================
    paladin: `<img src="assets/portraits/paladin.jpg" alt="Paladino" class="hero-portrait-img" style="width:100%;height:100%;object-fit:cover;object-position:50% 18%;display:block;" />`,
    barbarian: `<img src="assets/portraits/barbarian.jpg" alt="Bárbaro" class="hero-portrait-img" style="width:100%;height:100%;object-fit:cover;object-position:50% 18%;display:block;" />`,
    assassin: `<img src="assets/portraits/assassin.jpg" alt="Assassino" class="hero-portrait-img" style="width:100%;height:100%;object-fit:cover;object-position:50% 22%;display:block;" />`,
    archer: `<img src="assets/portraits/archer.jpg" alt="Arqueira" class="hero-portrait-img" style="width:100%;height:100%;object-fit:cover;object-position:50% 18%;display:block;" />`,
    sniper: `<img src="assets/portraits/sniper.jpg" alt="Atirador" class="hero-portrait-img" style="width:100%;height:100%;object-fit:cover;object-position:50% 20%;display:block;" />`,
    pyromancer: `<img src="assets/portraits/pyromancer.jpg" alt="Piromante" class="hero-portrait-img" style="width:100%;height:100%;object-fit:cover;object-position:50% 18%;display:block;" />`,
    cryomancer: `<img src="assets/portraits/cryomancer.jpg" alt="Criomante" class="hero-portrait-img" style="width:100%;height:100%;object-fit:cover;object-position:50% 18%;display:block;" />`,
    stormlord: `<img src="assets/portraits/stormlord.jpg" alt="Senhor dos Raios" class="hero-portrait-img" style="width:100%;height:100%;object-fit:cover;object-position:50% 18%;display:block;" />`,
    necromancer: `<img src="assets/portraits/necromancer.jpg" alt="Necromante" class="hero-portrait-img" style="width:100%;height:100%;object-fit:cover;object-position:50% 18%;display:block;" />`,
    druid: `<img src="assets/portraits/druid.jpg" alt="Druida Guardião" class="hero-portrait-img" style="width:100%;height:100%;object-fit:cover;object-position:50% 14%;display:block;" />`,

    // ==================== ABILITY ICONS ====================
    // Paladin
    pal_q: wrap("#594418", "#1d1507", `<rect x="29" y="24" width="6" height="30" rx="2" fill="#8f5d2b"/><rect x="14" y="13" width="36" height="17" rx="3" fill="#ffd966" stroke="#fff7d6" stroke-width="1.8"/><path d="M12 21 H52" stroke="#fff" stroke-width="1.2" opacity="0.6"/>`),
    pal_w: wrap("#4a421e", "#141208", `<circle cx="32" cy="32" r="22" fill="none" stroke="#ffe582" stroke-width="4" stroke-dasharray="10 4"/><path d="M32 14 L46 21 V34 C46 43 39 49 32 52 C25 49 18 43 18 34 V21 Z" fill="#f7cf54" stroke="#fff"/><path d="M32 22 V42 M23 31 H41" stroke="#45340d" stroke-width="4"/>`),
    pal_e: wrap("#523f1c", "#191208", `<path d="M10 44 L44 18" stroke="#ffd86e" stroke-width="7" stroke-linecap="round"/><path d="M12 34 L34 18 M20 50 L48 30" stroke="#fff0b0" stroke-width="2" opacity="0.8"/><polygon points="55,11 38,14 48,26" fill="#fff"/>`),
    pal_r: wrap("#7a5c17", "#1f1503", `<rect x="21" y="4" width="22" height="52" fill="#ffe68c" opacity="0.88"/><rect x="26" y="4" width="12" height="52" fill="#ffffff"/><ellipse cx="32" cy="52" rx="24" ry="8" fill="#ffcf4a" stroke="#fff" stroke-width="1.5"/>`, "#ffe07d"),

    // Barbarian
    bar_q: wrap("#5c1d18", "#1c0705", `<circle cx="32" cy="32" r="21" fill="none" stroke="#ff7a5c" stroke-width="5" stroke-dasharray="28 14"/><circle cx="32" cy="32" r="11" fill="none" stroke="#ffd0b5" stroke-width="3" stroke-dasharray="18 10"/><path d="M32 10 L40 20 L32 18 Z" fill="#fff"/><path d="M32 54 L24 44 L32 46 Z" fill="#fff"/>`),
    bar_w: wrap("#6e1414", "#1d0404", `<path d="M32 54 C14 42 12 24 22 15 C27 11 31 16 32 20 C33 16 37 11 42 15 C52 24 50 42 32 54 Z" fill="#e63946" stroke="#ffaaa6" stroke-width="2"/><path d="M24 30 L32 38 L40 26" stroke="#fff" stroke-width="3.2" fill="none"/>`),
    bar_e: wrap("#542c1a", "#170c06", `<path d="M12 46 Q32 8 52 46" fill="none" stroke="#ff9d57" stroke-width="3.5" stroke-dasharray="5 3"/><ellipse cx="32" cy="48" rx="22" ry="7" fill="none" stroke="#ffd1a8" stroke-width="2.5"/><path d="M14 50 L26 44 L36 52 L50 46" stroke="#ff6633" stroke-width="2.2" fill="none"/>`),
    bar_r: wrap("#851a10", "#1f0402", `<circle cx="32" cy="32" r="24" fill="rgba(255,80,40,0.28)"/><path d="M18 48 L32 12 L46 48 Z" fill="#ff5e3a" stroke="#ffe0a3" stroke-width="2.5"/><circle cx="32" cy="36" r="7" fill="#fff2a6"/>`, "#ff8c66"),

    // Assassin
    ass_q: wrap("#233b2e", "#09120d", `<path d="M14 50 L46 18 L52 12 L42 14 L12 44 Z" fill="#b4f0c8" stroke="#fff" stroke-width="1.2"/><circle cx="48" cy="18" r="3" fill="#52ff7d"/><circle cx="40" cy="36" r="3.5" fill="#47e06d"/><circle cx="24" cy="49" r="2.8" fill="#47e06d"/>`),
    ass_w: wrap("#3b1d5e", "#0e0617", `<circle cx="20" cy="38" r="9" fill="#6b3fb0" opacity="0.4"/><circle cx="34" cy="30" r="9" fill="#8f5ce0" opacity="0.6"/><path d="M46 12 Q56 26 44 40 L38 28 Z" fill="#e6ccff" stroke="#fff" stroke-width="1.2"/><line x1="14" y1="42" x2="40" y2="24" stroke="#d5a6ff" stroke-width="3" stroke-dasharray="4 3"/>`),
    ass_e: wrap("#5e1c2b", "#18050a", `<path d="M10 54 L54 10" stroke="#ff526c" stroke-width="6" stroke-linecap="round"/><path d="M12 12 L52 52" stroke="#ffd2d9" stroke-width="2.5"/><circle cx="32" cy="32" r="10" fill="none" stroke="#fff" stroke-width="2"/>`),
    ass_r: wrap("#4a1b66", "#0d0414", `<path d="M8 22 L56 14 M10 42 L54 30 M18 54 L52 44" stroke="#d5a8ff" stroke-width="3.5" stroke-linecap="round"/><path d="M52 10 L14 52" stroke="#ffffff" stroke-width="2.8"/><circle cx="32" cy="32" r="22" fill="none" stroke="#ff7cf0" stroke-width="2" stroke-dasharray="6 4"/>`, "#e29cff"),

    // Archer
    arc_q: wrap("#1d452e", "#07140d", `<line x1="10" y1="32" x2="54" y2="14" stroke="#a6ffbe" stroke-width="2.8"/><line x1="10" y1="32" x2="56" y2="32" stroke="#fff" stroke-width="3"/><line x1="10" y1="32" x2="54" y2="50" stroke="#a6ffbe" stroke-width="2.8"/><polygon points="58,32 48,27 49,32 48,37" fill="#fff"/>`),
    arc_w: wrap("#174259", "#06131c", `<line x1="12" y1="34" x2="50" y2="30" stroke="#9be6ff" stroke-width="3.5"/><polygon points="56,29 44,22 46,30 45,38" fill="#e6fbff"/><path d="M22 14 L26 24 M36 46 L40 54 M16 48 L24 44" stroke="#7dd4ff" stroke-width="2.2"/>`),
    arc_e: wrap("#1c4a39", "#071711", `<path d="M50 18 Q26 16 14 44" fill="none" stroke="#7ff0c1" stroke-width="4" stroke-linecap="round"/><polygon points="11,50 10,36 22,42" fill="#e6fff5"/><path d="M36 40 L52 28" stroke="#c8ffe4" stroke-width="2" stroke-dasharray="3 3"/>`),
    arc_r: wrap("#223a63", "#070e1c", `<g stroke="#d4ecff" stroke-width="2.6" stroke-linecap="round"><line x1="18" y1="8" x2="10" y2="32"/><line x1="30" y1="10" x2="21" y2="44"/><line x1="44" y1="8" x2="34" y2="42"/><line x1="56" y1="16" x2="46" y2="48"/></g><polygon points="21,49 17,40 26,41" fill="#ffe899"/><polygon points="34,47 30,38 39,39" fill="#ffe899"/>`, "#a6d2ff"),

    // Sniper
    sni_q: wrap("#4a331c", "#170e05", `<circle cx="28" cy="32" r="9" fill="#ffad42"/><path d="M34 32 L54 14 M36 32 L56 32 M34 32 L54 50" stroke="#ffd894" stroke-width="3.2" stroke-linecap="round"/><line x1="8" y1="32" x2="20" y2="32" stroke="#fff" stroke-width="2.4"/>`),
    sni_w: wrap("#472b1c", "#140b06", `<ellipse cx="32" cy="40" rx="20" ry="11" fill="#3a404a" stroke="#f0a854" stroke-width="2"/><circle cx="32" cy="36" r="6" fill="#ff4d3b"/><circle cx="32" cy="36" r="2.2" fill="#ffe6b0"/><path d="M22 22 L28 28 M42 22 L36 28 M32 14 V24" stroke="#ff9d54" stroke-width="2"/>`),
    sni_e: wrap("#3d3a1c", "#141308", `<circle cx="32" cy="32" r="19" fill="none" stroke="#ffea85" stroke-width="2.4"/><line x1="32" y1="8" x2="32" y2="56" stroke="#ffea85" stroke-width="1.5"/><line x1="8" y1="32" x2="56" y2="32" stroke="#ffea85" stroke-width="1.5"/><circle cx="32" cy="32" r="4" fill="#ff4f4f"/>`),
    sni_r: wrap("#6b2e16", "#1a0803", `<rect x="4" y="25" width="56" height="14" fill="#ff9e4a" opacity="0.7"/><rect x="4" y="29" width="56" height="6" fill="#ffffff"/><polygon points="58,32 42,16 46,32 42,48" fill="#ffe899"/>`, "#ffcf73"),

    // Pyromancer
    pyr_q: wrap("#6e240c", "#1c0802", `<circle cx="38" cy="26" r="14" fill="#ff731a" stroke="#ffe07a" stroke-width="2"/><circle cx="38" cy="26" r="7" fill="#fff0ad"/><path d="M10 52 L32 32 M18 54 L36 38 M8 42 L26 26" stroke="#ff9838" stroke-width="3.2" stroke-linecap="round"/>`),
    pyr_w: wrap("#691d0e", "#1c0602", `<ellipse cx="32" cy="50" rx="22" ry="7" fill="#ff541a" stroke="#ffdc85" stroke-width="1.5"/><path d="M18 50 L23 14 L32 24 L37 8 L45 50 Z" fill="#ff8424"/><path d="M25 50 L30 24 L39 50 Z" fill="#ffe270"/>`),
    pyr_e: wrap("#7a2a12", "#210903", `<circle cx="32" cy="32" r="24" fill="none" stroke="#ff6624" stroke-width="4"/><circle cx="32" cy="32" r="15" fill="none" stroke="#ffc04d" stroke-width="3" stroke-dasharray="9 5"/><circle cx="32" cy="32" r="6" fill="#fff5cc"/>`),
    pyr_r: wrap("#851a0a", "#1f0401", `<circle cx="24" cy="24" r="12" fill="#ff591a" stroke="#ffd878" stroke-width="2"/><circle cx="44" cy="40" r="9" fill="#ff841a" stroke="#fff" stroke-width="1.5"/><path d="M8 8 L22 22 M30 16 L44 36 M12 36 L26 48" stroke="#ffb86c" stroke-width="3" stroke-linecap="round"/>`, "#ff8d52"),

    // Cryomancer
    cry_q: wrap("#174b6e", "#051421", `<polygon points="56,16 14,48 26,30" fill="#8ce2ff" stroke="#fff" stroke-width="1.8"/><polygon points="56,16 32,44 26,30" fill="#329ce0"/><line x1="10" y1="52" x2="26" y2="38" stroke="#dff8ff" stroke-width="2.5"/>`),
    cry_w: wrap("#1d557a", "#061826", `<circle cx="32" cy="32" r="22" fill="rgba(120,220,255,0.22)" stroke="#b8f0ff" stroke-width="2.5"/><path d="M32 10 L36 28 L54 32 L36 36 L32 54 L28 36 L10 32 L28 28 Z" fill="#e6fbff"/>`),
    cry_e: wrap("#1a4263", "#071421", `<path d="M32 10 L48 18 V33 C48 44 40 50 32 54 C24 50 16 44 16 33 V18 Z" fill="#46b6eb" stroke="#e6f9ff" stroke-width="2"/><path d="M32 16 L41 28 L32 46 L23 28 Z" fill="#c7f2ff"/>`),
    cry_r: wrap("#1e4473", "#061124", `<circle cx="32" cy="32" r="23" fill="none" stroke="#85d8ff" stroke-width="3" stroke-dasharray="10 6"/><g fill="#e6f9ff"><circle cx="19" cy="20" r="3.5"/><circle cx="44" cy="18" r="3"/><circle cx="26" cy="46" r="4"/><circle cx="46" cy="42" r="3.2"/><circle cx="34" cy="30" r="5"/></g>`, "#9ce3ff"),

    // Stormlord
    sto_q: wrap("#243970", "#090f24", `<polyline points="8,44 22,26 30,36 42,16 56,28" fill="none" stroke="#ffe76b" stroke-width="4.5" stroke-linejoin="round"/><polyline points="8,44 22,26 30,36 42,16 56,28" fill="none" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/>`),
    sto_w: wrap("#233b6e", "#070e21", `<circle cx="32" cy="32" r="21" fill="rgba(90,175,255,0.2)" stroke="#75c6ff" stroke-width="2.2" stroke-dasharray="5 4"/><circle cx="32" cy="32" r="9" fill="#9ce0ff" stroke="#fff" stroke-width="2"/><path d="M18 18 L24 26 M46 18 L40 26 M18 46 L24 38 M46 46 L40 38" stroke="#ffe66b" stroke-width="2.2"/>`),
    sto_e: wrap("#274080", "#091026", `<polygon points="10,46 30,28 24,22 54,14 34,34 40,40" fill="#8ce0ff" stroke="#fff" stroke-width="1.5"/>`),
    sto_r: wrap("#2e327a", "#080921", `<polygon points="22,6 10,30 20,30 16,52 34,24 23,24" fill="#ffe45c" stroke="#fff" stroke-width="1.2"/><polygon points="48,10 34,34 44,34 39,58 58,28 46,28" fill="#8ad8ff" stroke="#fff" stroke-width="1.2"/>`, "#ffe06b"),

    // Necromancer
    nec_q: wrap("#1d4536", "#07140f", `<path d="M12 48 L48 16" stroke="#66ffad" stroke-width="4" stroke-linecap="round"/><polygon points="55,10 36,14 48,26" fill="#d9ffea"/><circle cx="24" cy="38" r="5" fill="#32cf80" opacity="0.6"/>`),
    nec_w: wrap("#283630", "#0c1210", `<circle cx="21" cy="24" r="8" fill="#dce5df"/><circle cx="43" cy="26" r="8" fill="#c9d4cd"/><rect x="17" y="34" width="8" height="16" rx="2" fill="#9fb0a6"/><rect x="39" y="36" width="8" height="14" rx="2" fill="#9fb0a6"/><circle cx="19" cy="23" r="1.8" fill="#3cff9e"/><circle cx="24" cy="23" r="1.8" fill="#3cff9e"/><circle cx="41" cy="25" r="1.8" fill="#3cff9e"/><circle cx="46" cy="25" r="1.8" fill="#3cff9e"/>`),
    nec_e: wrap("#344519", "#0e1406", `<circle cx="32" cy="32" r="22" fill="rgba(155,225,70,0.22)" stroke="#a6eb52" stroke-width="2" stroke-dasharray="7 4"/><circle cx="24" cy="28" r="7" fill="#77bf2e" opacity="0.7"/><circle cx="40" cy="34" r="8" fill="#99e043" opacity="0.6"/><circle cx="32" cy="22" r="5" fill="#d7ff99" opacity="0.75"/>`),
    nec_r: wrap("#4a2614", "#120804", `<circle cx="32" cy="32" r="21" fill="#2e1810" stroke="#ff7a2e" stroke-width="2.5"/><path d="M20 44 L24 22 L32 16 L40 22 L44 44 Z" fill="#4f291c" stroke="#ffa852" stroke-width="1.6"/><circle cx="27" cy="28" r="3" fill="#ffe666"/><circle cx="37" cy="28" r="3" fill="#ffe666"/><path d="M24 38 H40" stroke="#ff882e" stroke-width="3"/>`, "#ff984a"),

    // Druid
    dru_q: wrap("#22471f", "#091408", `<path d="M12 52 Q24 24 18 10 M32 54 Q26 28 38 12 M52 52 Q38 30 48 10" stroke="#66cf5c" stroke-width="4.5" fill="none" stroke-linecap="round"/><path d="M14 34 L50 28 M18 20 L48 40" stroke="#b9f5a8" stroke-width="2" stroke-linecap="round"/>`),
    dru_w: wrap("#3d2f1a", "#140e07", `<path d="M24 54 V24 M40 54 V24 M20 34 H44" stroke="#996b38" stroke-width="6" stroke-linecap="round"/><circle cx="32" cy="20" r="14" fill="#3ca64d" stroke="#a6f0a8" stroke-width="1.5"/><circle cx="28" cy="28" r="2.2" fill="#ffeb80"/><circle cx="36" cy="28" r="2.2" fill="#ffeb80"/>`),
    dru_e: wrap("#1d543c", "#06170f", `<path d="M12 36 Q24 16 38 28 Q50 38 54 18" stroke="#75f0a8" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M10 46 Q28 28 42 40 Q52 48 56 32" stroke="#d4ffe4" stroke-width="2.5" fill="none" stroke-linecap="round"/><circle cx="32" cy="18" r="4" fill="#fff"/>`),
    dru_r: wrap("#1c5228", "#07140a", `<circle cx="32" cy="32" r="22" fill="none" stroke="#6bf07d" stroke-width="3.5" stroke-dasharray="14 6"/><path d="M16 32 C22 14 42 14 48 32 C42 50 22 50 16 32 Z" fill="rgba(100,235,120,0.3)" stroke="#e0ffe3" stroke-width="1.8"/><circle cx="32" cy="32" r="7" fill="#ffe878"/>`, "#7af58a"),

    // ==================== ITEM ICONS ====================
    hp_pot: wrap("#591722", "#1a060a", `<rect x="27" y="10" width="10" height="8" rx="2" fill="#d9c39e"/><path d="M26 18 H38 L46 36 C49 45 43 54 32 54 C21 54 15 45 18 36 Z" fill="#e6394f" stroke="#ffb3be" stroke-width="1.8"/><ellipse cx="27" cy="36" rx="4" ry="8" fill="rgba(255,255,255,0.35)"/>`),
    mp_pot: wrap("#153563", "#050f1f", `<rect x="27" y="10" width="10" height="8" rx="2" fill="#d9c39e"/><path d="M26 18 H38 L46 36 C49 45 43 54 32 54 C21 54 15 45 18 36 Z" fill="#2d8cff" stroke="#b5dcff" stroke-width="1.8"/><ellipse cx="27" cy="36" rx="4" ry="8" fill="rgba(255,255,255,0.35)"/>`),
    elixir: wrap("#5e3610", "#1c0e03", `<path d="M25 14 H39 L44 26 L42 52 H22 L20 26 Z" fill="#ff9e2c" stroke="#ffe5a3" stroke-width="1.8"/><path d="M24 34 H40" stroke="#fff3c4" stroke-width="2"/><circle cx="32" cy="42" r="4" fill="#fff"/>`),
    tome_str: wrap("#5c1c1c", "#1a0707", `<rect x="16" y="12" width="32" height="40" rx="3" fill="#9c2929" stroke="#f0c05e" stroke-width="2"/><line x1="22" y1="12" x2="22" y2="52" stroke="#521212" stroke-width="3"/><circle cx="35" cy="31" r="7" fill="#ffaa96"/>`),
    tome_agi: wrap("#1a4a2b", "#07170d", `<rect x="16" y="12" width="32" height="40" rx="3" fill="#237a42" stroke="#f0c05e" stroke-width="2"/><line x1="22" y1="12" x2="22" y2="52" stroke="#114022" stroke-width="3"/><polygon points="35,22 43,32 35,42 27,32" fill="#a8ffc4"/>`),
    tome_int: wrap("#1a3863", "#071221", `<rect x="16" y="12" width="32" height="40" rx="3" fill="#245ca6" stroke="#f0c05e" stroke-width="2"/><line x1="22" y1="12" x2="22" y2="52" stroke="#102b4f" stroke-width="3"/><path d="M35 22 L38 29 L45 31 L38 34 L35 41 L32 34 L25 31 L32 29 Z" fill="#b8e3ff"/>`),
    tome_xp: wrap("#4f3e15", "#171104", `<rect x="16" y="12" width="32" height="40" rx="3" fill="#8f6b1c" stroke="#ffe794" stroke-width="2"/><line x1="22" y1="12" x2="22" y2="52" stroke="#47330a" stroke-width="3"/><path d="M35 20 L39 29 L48 30 L41 36 L43 45 L35 40 L27 45 L29 36 L22 30 L31 29 Z" fill="#fff099"/>`),

    boots: wrap("#3d2f22", "#140e0a", `<path d="M22 14 H36 V36 L50 42 V50 H16 V42 L22 34 Z" fill="#8c5a32" stroke="#e8c399" stroke-width="1.8"/>`),
    treads: wrap("#522f1c", "#1a0c05", `<path d="M22 14 H37 V36 L51 42 V50 H15 V41 L22 34 Z" fill="#c94b34" stroke="#ffd878" stroke-width="2"/><path d="M24 22 H35 M24 29 H35" stroke="#ffe8a6" stroke-width="2"/>`),
    sword: wrap("#303847", "#0f131a", `<path d="M16 48 L48 16" stroke="#d9e2ec" stroke-width="5" stroke-linecap="round"/><line x1="20" y1="36" x2="32" y2="48" stroke="#e0b050" stroke-width="4" stroke-linecap="round"/>`),
    gloves: wrap("#47391e", "#171107", `<path d="M20 46 V24 C20 18 26 18 26 24 V16 C26 11 32 11 32 16 V19 C32 14 38 14 38 19 V24 C38 20 44 20 44 26 V46 Z" fill="#d9a13b" stroke="#fff0b8" stroke-width="1.6"/>`),
    staff: wrap("#223a5c", "#081221", `<line x1="16" y1="52" x2="42" y2="18" stroke="#b07b46" stroke-width="4" stroke-linecap="round"/><circle cx="44" cy="17" r="9" fill="#46a6ff" stroke="#e3f4ff" stroke-width="2"/>`),
    armor: wrap("#333b4a", "#10141c", `<path d="M20 14 L32 20 L44 14 L50 26 L44 30 V50 H20 V30 L14 26 Z" fill="#7c8b9e" stroke="#e6eef7" stroke-width="1.8"/>`),
    cloak: wrap("#264038", "#0a1411", `<path d="M32 10 L50 22 L46 52 H18 L14 22 Z" fill="#2e7d63" stroke="#9be8ce" stroke-width="1.8"/><circle cx="32" cy="16" r="4" fill="#ffe68c"/>`),
    mask: wrap("#451d2e", "#14070d", `<path d="M20 18 C20 10 44 10 44 18 V38 C44 48 32 54 32 54 C32 54 20 48 20 38 Z" fill="#732842" stroke="#f09cb8" stroke-width="1.8"/><ellipse cx="26" cy="30" rx="3.5" ry="2.5" fill="#fff"/><ellipse cx="38" cy="30" rx="3.5" ry="2.5" fill="#fff"/>`),
    ring: wrap("#4a3a19", "#171105", `<circle cx="32" cy="35" r="14" fill="none" stroke="#f0c45c" stroke-width="5"/><polygon points="32,12 40,22 32,27 24,22" fill="#5ce69a" stroke="#fff" stroke-width="1.2"/>`),
    crit_gem: wrap("#591c22", "#1a0507", `<polygon points="32,10 50,24 42,52 22,52 14,24" fill="#e63e4f" stroke="#ffd2d6" stroke-width="2"/><polygon points="32,16 42,26 32,44 22,26" fill="#ff8f99"/>`),
    frost_orb: wrap("#194666", "#05141f", `<circle cx="32" cy="32" r="19" fill="#3ab7f5" stroke="#e6fbff" stroke-width="2"/><path d="M22 22 L42 42 M42 22 L22 42" stroke="#fff" stroke-width="2"/>`),

    battlefury: wrap("#5e2c14", "#1c0b04", `<line x1="14" y1="50" x2="48" y2="16" stroke="#8c542b" stroke-width="4.5"/><path d="M32 10 C50 12 56 26 48 38 L30 22 Z" fill="#ff9442" stroke="#fff0b5" stroke-width="1.8"/>`, "#ffad57"),
    desolator: wrap("#591418", "#170304", `<path d="M14 50 L48 16" stroke="#ff3848" stroke-width="5" stroke-linecap="round"/><path d="M34 12 L52 12 L52 30 Z" fill="#ff6673" stroke="#fff" stroke-width="1.2"/><circle cx="24" cy="40" r="5" fill="#170304" stroke="#ff5260" stroke-width="2"/>`, "#ff5260"),
    daedalus: wrap("#613615", "#1c0d03", `<path d="M14 48 Q30 14 50 16" fill="none" stroke="#ffd059" stroke-width="5"/><line x1="12" y1="20" x2="52" y2="48" stroke="#ff6b6b" stroke-width="3.5"/><polygon points="55,50 43,48 48,38" fill="#fff"/>`, "#ffcf5c"),
    mjollnir: wrap("#244278", "#081124", `<rect x="29" y="24" width="6" height="30" rx="2" fill="#8fa2bf"/><rect x="14" y="13" width="36" height="17" rx="3" fill="#63b8ff" stroke="#ffffff" stroke-width="2"/><path d="M22 21 H42" stroke="#ffe76b" stroke-width="2.5"/>`, "#82d4ff"),
    kaya: wrap("#1d3e6e", "#061224", `<line x1="18" y1="52" x2="42" y2="20" stroke="#7dc2ff" stroke-width="4"/><polygon points="46,8 52,22 40,26 36,14" fill="#66e0ff" stroke="#fff" stroke-width="1.5"/>`, "#66d2ff"),
    octarine: wrap("#4a2063", "#12061c", `<circle cx="32" cy="32" r="20" fill="#8f38d4" stroke="#e6b8ff" stroke-width="2.5"/><circle cx="32" cy="32" r="9" fill="#f0cfff"/>`, "#cf8eff"),
    butterfly: wrap("#1d5432", "#071a0e", `<path d="M32 32 C12 12 6 34 26 42 Z" fill="#5ee88d" stroke="#e6fff0" stroke-width="1.5"/><path d="M32 32 C52 12 58 34 38 42 Z" fill="#7ff5a6" stroke="#e6fff0" stroke-width="1.5"/><line x1="32" y1="18" x2="32" y2="48" stroke="#ffe794" stroke-width="3"/>`, "#7ff5a6"),
    heart: wrap("#6b1623", "#1a0408", `<path d="M32 52 C14 40 10 24 20 16 C25 12 30 16 32 20 C34 16 39 12 44 16 C54 24 50 40 32 52 Z" fill="#e62e49" stroke="#ffbac4" stroke-width="2"/><circle cx="26" cy="26" r="4" fill="rgba(255,255,255,0.45)"/>`, "#ff7388"),
    radiance: wrap("#6e5214", "#1f1503", `<circle cx="32" cy="32" r="14" fill="#ffe16b" stroke="#fff" stroke-width="2"/><g stroke="#ffd142" stroke-width="3" stroke-linecap="round"><line x1="32" y1="6" x2="32" y2="14"/><line x1="32" y1="50" x2="32" y2="58"/><line x1="6" y1="32" x2="14" y2="32"/><line x1="50" y1="32" x2="58" y2="32"/><line x1="14" y1="14" x2="19" y2="19"/><line x1="45" y1="45" x2="50" y2="50"/><line x1="50" y1="14" x2="45" y2="19"/><line x1="19" y1="45" x2="14" y2="50"/></g>`, "#ffe16b"),
    blademail: wrap("#3d434f", "#111318", `<path d="M18 18 L32 10 L46 18 V44 L32 54 L18 44 Z" fill="#596275" stroke="#d5dce8" stroke-width="2"/><path d="M12 24 L20 28 M52 24 L44 28 M12 38 L20 38 M52 38 L44 38" stroke="#ff9494" stroke-width="3.2"/>`, "#ccd6e6"),
    aghanim: wrap("#1d456b", "#071324", `<line x1="18" y1="52" x2="42" y2="20" stroke="#e0b553" stroke-width="4"/><circle cx="44" cy="18" r="11" fill="#2e9eff" stroke="#fff" stroke-width="2"/><circle cx="44" cy="18" r="4.5" fill="#fff"/>`, "#63c1ff"),
    refresher: wrap("#224f3c", "#071a12", `<circle cx="32" cy="32" r="19" fill="#32d68d" stroke="#e6fff2" stroke-width="2.2"/><path d="M22 32 A10 10 0 1 1 32 42" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/><polygon points="20,40 28,42 24,34" fill="#fff"/>`, "#66ffba"),
    satanic: wrap("#631826", "#1a0408", `<path d="M16 20 L24 10 L30 22 H34 L40 10 L48 20 V38 C48 48 32 54 32 54 C32 54 16 48 16 38 Z" fill="#a81d34" stroke="#ff99a8" stroke-width="2"/><circle cx="25" cy="32" r="3" fill="#fff299"/><circle cx="39" cy="32" r="3" fill="#fff299"/>`, "#ff667e"),

    // ==================== 34 NEW ITEM ICONS ====================
    greater_hp_pot: wrap("#7a152a", "#21040b", `<rect x="26" y="8" width="12" height="9" rx="2" fill="#e6cfa3"/><path d="M24 17 H40 L50 37 C53 47 45 56 32 56 C19 56 11 47 14 37 Z" fill="#ff3355" stroke="#ffd4dc" stroke-width="2.2"/><path d="M32 28 V44 M24 36 H40" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>`, "#ff758f"),
    ultra_hp_pot: wrap("#752b12", "#210803", `<rect x="26" y="7" width="12" height="9" rx="2" fill="#ffe48c"/><path d="M24 16 H40 L50 36 C53 47 45 56 32 56 C19 56 11 47 14 36 Z" fill="#ff6644" stroke="#fff0b0" stroke-width="2.2"/><circle cx="32" cy="37" r="9" fill="#ffe878" stroke="#fff" stroke-width="1.5"/>`, "#ffe07d"),
    arcane_flask: wrap("#1a4780", "#051429", `<rect x="26" y="8" width="12" height="9" rx="2" fill="#d9e8ff"/><path d="M24 17 H40 L48 36 C51 47 44 55 32 55 C20 55 13 47 16 36 Z" fill="#33a8ff" stroke="#d9f4ff" stroke-width="2.2"/><polygon points="32,26 39,38 32,48 25,38" fill="#e6f9ff"/>`, "#78ccff"),
    tome_all: wrap("#5e3f16", "#1c1104", `<rect x="14" y="10" width="36" height="44" rx="4" fill="#6b4499" stroke="#ffe17d" stroke-width="2.4"/><line x1="21" y1="10" x2="21" y2="54" stroke="#361c54" stroke-width="3"/><circle cx="35" cy="24" r="5" fill="#ff6666"/><circle cx="30" cy="37" r="5" fill="#66ff9e"/><circle cx="40" cy="37" r="5" fill="#66b8ff"/>`, "#ffe17d"),
    tome_dmg: wrap("#632418", "#1a0704", `<rect x="15" y="11" width="34" height="42" rx="3" fill="#8f2d1e" stroke="#f5c962" stroke-width="2.2"/><path d="M27 42 L43 22" stroke="#ffe6a8" stroke-width="4" stroke-linecap="round"/><line x1="29" y1="31" x2="38" y2="39" stroke="#ffe6a8" stroke-width="3"/>`, "#ffad70"),
    tome_xp_big: wrap("#5e4710", "#1c1403", `<rect x="14" y="10" width="36" height="44" rx="4" fill="#a87c18" stroke="#fff099" stroke-width="2.5"/><path d="M32 18 L36 28 L47 29 L39 36 L41 47 L32 41 L23 47 L25 36 L17 29 L28 28 Z" fill="#fff7bf"/>`, "#fff085"),

    bracer: wrap("#59221c", "#1a0806", `<rect x="16" y="18" width="32" height="28" rx="8" fill="#8f382e" stroke="#f0c878" stroke-width="2.5"/><rect x="26" y="25" width="12" height="14" rx="2" fill="#e06652" stroke="#fff" stroke-width="1.2"/>`),
    wraith_band: wrap("#1d453b", "#071411", `<circle cx="32" cy="32" r="17" fill="none" stroke="#42c99e" stroke-width="6"/><polygon points="32,12 40,26 32,36 24,26" fill="#a8ffe0" stroke="#fff" stroke-width="1.2"/>`),
    null_talisman: wrap("#223063", "#070c1f", `<polygon points="32,12 48,30 32,52 16,30" fill="#4766c9" stroke="#d4e2ff" stroke-width="2"/><circle cx="32" cy="30" r="6" fill="#a8d0ff"/>`),
    buckler: wrap("#4a3a22", "#140e07", `<circle cx="32" cy="32" r="20" fill="#997a46" stroke="#f2dca8" stroke-width="2.5"/><circle cx="32" cy="32" r="7" fill="#d9c291" stroke="#594322" stroke-width="2"/>`),
    javelin: wrap("#3d424d", "#12141a", `<line x1="12" y1="52" x2="46" y2="18" stroke="#c4945c" stroke-width="4"/><polygon points="56,8 38,14 50,26" fill="#e8eff7" stroke="#fff" stroke-width="1.2"/>`),
    point_booster: wrap("#213b63", "#081224", `<polygon points="32,8 50,24 44,50 20,50 14,24" fill="#3b99f0" stroke="#d9f2ff" stroke-width="2"/><polygon points="32,14 42,26 32,44 22,26" fill="#99dcff"/>`),

    phase_boots: wrap("#3d2266", "#10081c", `<path d="M22 14 H37 V36 L51 42 V50 H15 V41 L22 34 Z" fill="#8f52e0" stroke="#e8ccff" stroke-width="2"/><path d="M8 24 H18 M6 32 H16" stroke="#d5a8ff" stroke-width="2.5" stroke-linecap="round"/>`, "#cf9eff"),
    armlet: wrap("#631826", "#1a0408", `<path d="M18 44 C12 28 20 14 32 14 C44 14 52 28 46 44 Z" fill="#8c2334" stroke="#ff9ea8" stroke-width="2"/><circle cx="32" cy="30" r="8" fill="#ff596c" stroke="#ffe6a8" stroke-width="1.8"/>`, "#ff758a"),
    madness: wrap("#6e1a1a", "#1c0505", `<path d="M18 20 C20 10 44 10 46 20 V42 C46 50 32 54 32 54 C32 54 18 50 18 42 Z" fill="#9c2222" stroke="#ffb0a3" stroke-width="2"/><path d="M22 28 L30 32 L22 36 M42 28 L34 32 L42 36" fill="#fff099"/>`, "#ff7a66"),
    maelstrom: wrap("#1d3d6e", "#071121", `<rect x="29" y="25" width="6" height="29" rx="2" fill="#879ab0"/><rect x="16" y="14" width="32" height="15" rx="3" fill="#4f9eff" stroke="#e6f5ff" stroke-width="1.8"/><polyline points="22,22 30,17 34,26 42,19" fill="none" stroke="#ffe76b" stroke-width="2.2"/>`, "#75baff"),
    crystalys: wrap("#5e1d2a", "#170509", `<path d="M14 50 L46 18" stroke="#c9ccd4" stroke-width="5" stroke-linecap="round"/><polygon points="48,10 54,22 40,26 38,14" fill="#ff4d6a" stroke="#ffd9e0" stroke-width="1.5"/>`, "#ff8296"),
    tkashi: wrap("#1a4d5c", "#05171c", `<path d="M12 52 L48 16" stroke="#8ff2ff" stroke-width="6" stroke-linecap="round"/><path d="M18 54 L54 18" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" opacity="0.75"/><line x1="18" y1="36" x2="30" y2="48" stroke="#ffe27a" stroke-width="4"/>`, "#8ff2ff"),
    uthmor: wrap("#5e1810", "#1a0402", `<rect x="29" y="26" width="6" height="28" rx="2" fill="#6b4428"/><path d="M14 16 Q32 6 50 16 L46 32 Q32 24 18 32 Z" fill="#d9422e" stroke="#ffe4a3" stroke-width="2"/><circle cx="32" cy="21" r="4" fill="#fff2b5"/>`, "#ff8a5c"),
    skadi: wrap("#14496e", "#041421", `<circle cx="32" cy="32" r="20" fill="#1d85c9" stroke="#ccf2ff" stroke-width="2"/><ellipse cx="32" cy="32" rx="14" ry="8" fill="#e6fbff"/><circle cx="32" cy="32" r="5" fill="#14496e"/>`, "#8ce8ff"),
    divine_rapier: wrap("#7a5c14", "#1f1603", `<path d="M12 52 L52 12" stroke="#fff4a8" stroke-width="5.5" stroke-linecap="round"/><path d="M14 42 L26 52 M18 36 L30 48" stroke="#f2ba36" stroke-width="3.5"/><circle cx="16" cy="48" r="4.5" fill="#ffd952" stroke="#fff" stroke-width="1.2"/>`, "#ffe875"),

    arcane_boots: wrap("#193e6e", "#061124", `<path d="M22 14 H37 V36 L51 42 V50 H15 V41 L22 34 Z" fill="#2e8cff" stroke="#d9f0ff" stroke-width="2"/><circle cx="30" cy="26" r="4" fill="#9ce3ff"/>`, "#78c4ff"),
    midas: wrap("#6e5210", "#1c1303", `<path d="M18 46 V24 C18 18 24 18 24 24 V14 C24 9 30 9 30 14 V17 C30 12 36 12 36 17 V22 C36 18 42 18 42 24 V46 Z" fill="#ffd042" stroke="#fff8cc" stroke-width="2"/><circle cx="48" cy="22" r="7" fill="#ffe878" stroke="#9e7310" stroke-width="1.5"/>`, "#ffe066"),
    dagon: wrap("#631838", "#1a040e", `<line x1="12" y1="52" x2="44" y2="20" stroke="#ffd052" stroke-width="4.5"/><polygon points="48,8 56,22 40,26 36,12" fill="#ff3b7c" stroke="#fff" stroke-width="1.6"/><path d="M40 28 L30 34 M44 32 L38 42" stroke="#ff99bd" stroke-width="2"/>`, "#ff669c"),
    shiva: wrap("#1a426e", "#051224", `<path d="M18 18 L32 10 L46 18 V44 L32 54 L18 44 Z" fill="#46a3eb" stroke="#e6f9ff" stroke-width="2.2"/><path d="M32 18 V46 M22 26 L42 38 M42 26 L22 38" stroke="#e6f9ff" stroke-width="2"/>`, "#85dcff"),
    ethereal: wrap("#224f4a", "#071715", `<path d="M14 50 L48 16" stroke="#75ffe0" stroke-width="5.5" stroke-linecap="round"/><path d="M18 36 L30 48" stroke="#a8ffe8" stroke-width="3.5"/><circle cx="48" cy="16" r="6" fill="rgba(160,255,232,0.55)" stroke="#fff" stroke-width="1.2"/>`, "#75ffe0"),
    bloodstone: wrap("#63162b", "#1a0309", `<polygon points="32,8 50,24 44,50 20,50 14,24" fill="#d92952" stroke="#ffd1dc" stroke-width="2"/><polygon points="32,16 42,26 32,44 22,26" fill="#ff7899"/>`, "#ff668c"),
    veil: wrap("#4a205c", "#14061a", `<path d="M16 18 Q32 8 48 18 L44 48 Q32 56 20 48 Z" fill="#8f38bd" stroke="#e8c8ff" stroke-width="2"/><ellipse cx="26" cy="30" rx="4" ry="2.5" fill="#fff"/><ellipse cx="38" cy="30" rx="4" ry="2.5" fill="#fff"/>`, "#cf8eff"),
    kaya_sange: wrap("#52265c", "#14081a", `<path d="M14 50 L42 18" stroke="#52b8ff" stroke-width="4.5" stroke-linecap="round"/><path d="M22 50 L50 18" stroke="#ff5c72" stroke-width="4.5" stroke-linecap="round"/><circle cx="32" cy="32" r="6" fill="#e6ccff" stroke="#fff" stroke-width="1.5"/>`, "#cf9eff"),

    vanguard: wrap("#592b1c", "#1a0b06", `<path d="M18 16 L32 10 L46 16 V36 C46 46 32 54 32 54 C32 54 18 46 18 36 Z" fill="#a8422b" stroke="#f5d08a" stroke-width="2.2"/><path d="M32 18 V46" stroke="#f5d08a" stroke-width="2.5"/>`, "#ffad70"),
    mekansm: wrap("#1d4f44", "#061714", `<circle cx="32" cy="32" r="20" fill="#2d9e82" stroke="#d4fff2" stroke-width="2.2"/><path d="M32 18 V46 M18 32 H46" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/>`, "#75ffd9"),
    crimson: wrap("#63181e", "#1a0406", `<path d="M16 16 L32 10 L48 16 V36 C48 46 32 54 32 54 C32 54 16 46 16 36 Z" fill="#cf2e39" stroke="#ffe099" stroke-width="2.2"/><circle cx="32" cy="32" r="7" fill="#ffe07a"/>`, "#ff7582"),
    pipe: wrap("#1f4d3b", "#071711", `<path d="M14 40 Q28 46 38 24 L50 20" fill="none" stroke="#9e6d38" stroke-width="5" stroke-linecap="round"/><circle cx="46" cy="18" r="7" fill="#63e89c" opacity="0.72" stroke="#fff" stroke-width="1.2"/>`, "#75f0a8"),
    bkb: wrap("#664812", "#1c1303", `<line x1="20" y1="54" x2="40" y2="16" stroke="#d9a130" stroke-width="5" stroke-linecap="round"/><circle cx="42" cy="14" r="9" fill="#ffe166" stroke="#fff" stroke-width="2"/><path d="M22 28 H36" stroke="#ffe68c" stroke-width="3"/>`, "#ffe066"),
    dragon_scale: wrap("#592a14", "#1a0a04", `<path d="M16 16 L32 10 L48 16 V36 C48 46 32 54 32 54 C32 54 16 46 16 36 Z" fill="#c95a22" stroke="#ffe28a" stroke-width="2.4"/><path d="M22 26 L32 34 L42 26 M22 36 L32 44 L42 36" fill="none" stroke="#fff0b5" stroke-width="2"/>`, "#ffae5c"),

    // ==================== 10 NEW CLASS PORTRAITS (Dota 2 Splash Art!) ====================
    cleric: `<img src="assets/portraits/cleric.jpg" alt="Clérigo" class="hero-portrait-img" style="width:100%;height:100%;object-fit:cover;object-position:50% 18%;display:block;" />`,
    bard: `<img src="assets/portraits/bard.jpg" alt="Bardo" class="hero-portrait-img" style="width:100%;height:100%;object-fit:cover;object-position:50% 18%;display:block;" />`,
    templar: `<img src="assets/portraits/templar.jpg" alt="Templário" class="hero-portrait-img" style="width:100%;height:100%;object-fit:cover;object-position:50% 18%;display:block;" />`,
    viking: `<img src="assets/portraits/viking.jpg" alt="Viking" class="hero-portrait-img" style="width:100%;height:100%;object-fit:cover;object-position:50% 18%;display:block;" />`,
    monk: `<img src="assets/portraits/monk.jpg" alt="Monge" class="hero-portrait-img" style="width:100%;height:100%;object-fit:cover;object-position:50% 18%;display:block;" />`,
    ranger: `<img src="assets/portraits/ranger.jpg" alt="Caçador" class="hero-portrait-img" style="width:100%;height:100%;object-fit:cover;object-position:50% 18%;display:block;" />`,
    artillerist: `<img src="assets/portraits/artillerist.jpg" alt="Artilheiro" class="hero-portrait-img" style="width:100%;height:100%;object-fit:cover;object-position:50% 18%;display:block;" />`,
    warlock_h: `<img src="assets/portraits/warlock_h.jpg" alt="Bruxo" class="hero-portrait-img" style="width:100%;height:100%;object-fit:cover;object-position:50% 18%;display:block;" />`,
    geomancer: `<img src="assets/portraits/geomancer.jpg" alt="Geomante" class="hero-portrait-img" style="width:100%;height:100%;object-fit:cover;object-position:50% 18%;display:block;" />`,
    shaman_h: `<img src="assets/portraits/shaman_h.jpg" alt="Xamã" class="hero-portrait-img" style="width:100%;height:100%;object-fit:cover;object-position:50% 18%;display:block;" />`,

    // ==================== 40 NEW ABILITY ICONS ====================
    clr_q: wrap("#6e5c24", "#1c1607", `<circle cx="32" cy="32" r="22" fill="rgba(255,235,140,0.28)"/><path d="M32 14 V50 M14 32 H50" stroke="#fff3a8" stroke-width="8" stroke-linecap="round"/><path d="M32 16 V48 M16 32 H48" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>`),
    clr_w: wrap("#524e24", "#141308", `<path d="M32 10 L50 18 V34 C50 45 41 52 32 56 C23 52 14 45 14 34 V18 Z" fill="#ffe47a" stroke="#fff" stroke-width="2"/><circle cx="32" cy="32" r="8" fill="#ffffff"/>`),
    clr_e: wrap("#22594e", "#071714", `<circle cx="32" cy="32" r="20" fill="none" stroke="#85ffd9" stroke-width="3.5" stroke-dasharray="9 4"/><path d="M32 14 L42 32 L32 50 L22 32 Z" fill="#b5ffe8" stroke="#fff" stroke-width="1.5"/>`),
    clr_r: wrap("#856a1a", "#211904", `<circle cx="32" cy="32" r="25" fill="rgba(255,238,140,0.34)" stroke="#fff3a8" stroke-width="3"/><circle cx="32" cy="32" r="14" fill="#ffe68c" stroke="#fff" stroke-width="2"/><path d="M32 8 V56 M8 32 H56" stroke="#fff" stroke-width="3"/>`, "#fff099"),

    brd_q: wrap("#5c2052", "#170614", `<circle cx="24" cy="36" r="12" fill="none" stroke="#ff9ee0" stroke-width="3"/><circle cx="24" cy="36" r="6" fill="none" stroke="#fff" stroke-width="2"/><path d="M36 14 V40 L52 34 V10 Z" fill="#ffb8eb" stroke="#fff" stroke-width="1.5"/>`),
    brd_w: wrap("#6b2848", "#1a0811", `<path d="M16 48 V18 L48 12 V42" fill="none" stroke="#ffe07a" stroke-width="5" stroke-linecap="round"/><circle cx="14" cy="48" r="6" fill="#ff7ab0"/><circle cx="46" cy="42" r="6" fill="#ff7ab0"/>`),
    brd_e: wrap("#244c6e", "#071221", `<circle cx="32" cy="32" r="20" fill="rgba(110,210,255,0.22)" stroke="#85e0ff" stroke-width="2.5"/><path d="M24 42 V20 L44 16 V38" fill="none" stroke="#e6f9ff" stroke-width="4"/><circle cx="21" cy="43" r="4.5" fill="#75ffd9"/><circle cx="41" cy="39" r="4.5" fill="#75ffd9"/>`),
    brd_r: wrap("#7a2266", "#1c0518", `<circle cx="32" cy="32" r="24" fill="none" stroke="#ffe07a" stroke-width="3.5" stroke-dasharray="10 5"/><path d="M22 46 V18 L46 12 V40" fill="none" stroke="#fff" stroke-width="4.5"/><circle cx="19" cy="47" r="6" fill="#ff9ee0"/><circle cx="43" cy="41" r="6" fill="#ffe07a"/>`, "#ffade8"),

    tmp_q: wrap("#2c4a75", "#091221", `<path d="M32 10 L48 18 V32 C48 43 40 50 32 54 C24 50 16 43 16 32 V18 Z" fill="#5aa8ff" stroke="#fff" stroke-width="2"/><path d="M10 34 L24 30" stroke="#ffe07a" stroke-width="3.5"/>`),
    tmp_w: wrap("#594c1c", "#171206", `<circle cx="32" cy="32" r="22" fill="rgba(255,220,100,0.25)" stroke="#ffd859" stroke-width="3"/><circle cx="32" cy="32" r="9" fill="#fff2a8"/>`),
    tmp_e: wrap("#3d4a5e", "#10141c", `<path d="M18 14 H46 V42 L32 54 L18 42 Z" fill="#9fb0c9" stroke="#fff" stroke-width="2"/><path d="M32 20 V44 M22 31 H42" stroke="#2c63b8" stroke-width="4"/>`),
    tmp_r: wrap("#4a5c85", "#0e1524", `<circle cx="32" cy="32" r="24" fill="rgba(120,200,255,0.26)" stroke="#ffe07a" stroke-width="4"/><path d="M32 12 L46 20 V36 C46 44 39 50 32 54 C25 50 18 44 18 36 V20 Z" fill="#e6f4ff"/>`, "#ffd875"),

    vik_q: wrap("#1d4966", "#051421", `<line x1="12" y1="52" x2="48" y2="16" stroke="#85e0ff" stroke-width="5"/><path d="M34 10 C50 12 56 26 48 38 L32 22 Z" fill="#d9f4ff" stroke="#fff" stroke-width="1.5"/>`),
    vik_w: wrap("#632b1c", "#1a0904", `<circle cx="32" cy="32" r="20" fill="none" stroke="#ff9457" stroke-width="4" stroke-dasharray="10 4"/><polygon points="22,42 32,14 42,42" fill="#ffe07a"/>`),
    vik_e: wrap("#2c4f63", "#09171f", `<path d="M10 44 L48 18" stroke="#9be6ff" stroke-width="6" stroke-linecap="round"/><polygon points="56,12 38,14 48,26" fill="#fff"/>`),
    vik_r: wrap("#1e4475", "#061224", `<circle cx="32" cy="32" r="23" fill="rgba(120,220,255,0.24)" stroke="#8ce8ff" stroke-width="3.5"/><path d="M18 48 L32 12 L46 48 Z" fill="#63b8ff" stroke="#fff" stroke-width="2"/>`, "#9ce8ff"),

    mnk_q: wrap("#6e3d16", "#1c0e04", `<circle cx="32" cy="32" r="21" fill="none" stroke="#ffbe5c" stroke-width="5" stroke-dasharray="22 12"/><circle cx="32" cy="32" r="8" fill="#fff0b0"/>`),
    mnk_w: wrap("#634c18", "#1a1204", `<circle cx="32" cy="32" r="17" fill="#ffcf54" stroke="#fff" stroke-width="2"/><path d="M22 32 H42 M32 22 V42" stroke="#fff" stroke-width="3"/>`),
    mnk_e: wrap("#3d4f3b", "#0e170e", `<path d="M12 40 Q28 14 52 22" fill="none" stroke="#c8ffbe" stroke-width="4" stroke-linecap="round"/><path d="M12 50 Q30 30 52 36" fill="none" stroke="#fff" stroke-width="2.5"/>`),
    mnk_r: wrap("#7a3610", "#1f0b02", `<g stroke="#ffd166" stroke-width="3.5" stroke-linecap="round"><line x1="10" y1="18" x2="54" y2="18"/><line x1="10" y1="32" x2="54" y2="32"/><line x1="10" y1="46" x2="54" y2="46"/></g><circle cx="32" cy="32" r="10" fill="#fff"/>`, "#ffd166"),

    rng_q: wrap("#1d4a2a", "#07140b", `<line x1="10" y1="26" x2="54" y2="18" stroke="#9effb5" stroke-width="3.5"/><line x1="10" y1="38" x2="54" y2="46" stroke="#9effb5" stroke-width="3.5"/>`),
    rng_w: wrap("#4a3a1e", "#140e06", `<circle cx="32" cy="36" r="18" fill="none" stroke="#ffad57" stroke-width="3" stroke-dasharray="6 4"/><path d="M20 40 L26 24 L32 36 L38 22 L44 40" stroke="#ffe8a3" stroke-width="2.5" fill="none"/>`),
    rng_e: wrap("#2a4a24", "#091408", `<path d="M16 48 L22 24 L32 32 L42 20 L48 48 Z" fill="#63b85e" stroke="#e3ffb8" stroke-width="1.8"/><circle cx="26" cy="30" r="2.2" fill="#fff"/><circle cx="38" cy="30" r="2.2" fill="#fff"/>`),
    rng_r: wrap("#1d5232", "#06170d", `<g stroke="#a6ffbe" stroke-width="2.8"><line x1="16" y1="8" x2="12" y2="46"/><line x1="28" y1="8" x2="24" y2="46"/><line x1="40" y1="8" x2="36" y2="46"/><line x1="52" y1="8" x2="48" y2="46"/></g>`, "#9effbe"),

    art_q: wrap("#592b16", "#170a04", `<circle cx="32" cy="34" r="14" fill="#3a404a" stroke="#ffad57" stroke-width="2.2"/><circle cx="32" cy="34" r="6" fill="#ff7a2e"/><path d="M32 10 V18 M16 18 L22 24 M48 18 L42 24" stroke="#ffe066" stroke-width="3"/>`),
    art_w: wrap("#4a2416", "#140804", `<ellipse cx="32" cy="40" rx="20" ry="10" fill="#4f545c" stroke="#ff8c3b" stroke-width="2"/><circle cx="32" cy="36" r="5" fill="#ff4d3b"/>`),
    art_e: wrap("#5c441c", "#171005", `<circle cx="32" cy="32" r="18" fill="none" stroke="#ffd859" stroke-width="3"/><path d="M32 10 V54 M10 32 H54" stroke="#ffe899" stroke-width="2"/>`),
    art_r: wrap("#7a220e", "#1f0502", `<circle cx="24" cy="26" r="11" fill="#ff591a"/><circle cx="42" cy="38" r="10" fill="#ff9424"/><path d="M8 8 L22 22 M26 10 L40 34" stroke="#ffe88c" stroke-width="4"/>`, "#ffaa5c"),

    wlk_q: wrap("#5c1842", "#170410", `<circle cx="36" cy="28" r="14" fill="#ff4d94" stroke="#ffd1e8" stroke-width="2"/><path d="M10 52 L28 34" stroke="#ff85b8" stroke-width="4"/>`),
    wlk_w: wrap("#4f1833", "#14040c", `<circle cx="32" cy="32" r="22" fill="rgba(255,80,140,0.28)" stroke="#ff66a8" stroke-width="3"/><circle cx="32" cy="32" r="8" fill="#ffe085"/>`),
    wlk_e: wrap("#521c4a", "#140512", `<path d="M32 10 L48 20 V36 C48 45 40 52 32 55 C24 52 16 45 16 36 V20 Z" fill="#a8327d" stroke="#ffb3d9" stroke-width="2"/>`),
    wlk_r: wrap("#6b122e", "#1c020a", `<circle cx="32" cy="32" r="22" fill="#421024" stroke="#ff668c" stroke-width="3"/><path d="M18 46 L26 20 L32 14 L38 20 L46 46 Z" fill="#ff5e3a"/>`, "#ff7ab0"),

    geo_q: wrap("#4f4024", "#171108", `<polygon points="56,14 14,48 28,28" fill="#bfa172" stroke="#ffe8b0" stroke-width="2"/>`),
    geo_w: wrap("#4a3a1e", "#140e06", `<path d="M10 40 L24 28 L34 44 L44 22 L54 38" stroke="#ffd166" stroke-width="4.5" fill="none" stroke-linejoin="round"/>`),
    geo_e: wrap("#42464f", "#121418", `<path d="M32 10 L48 18 V34 C48 44 40 50 32 54 C24 50 16 44 16 34 V18 Z" fill="#8f836e" stroke="#ffe4a3" stroke-width="2"/>`),
    geo_r: wrap("#5c4218", "#170f04", `<circle cx="32" cy="32" r="23" fill="rgba(215,175,90,0.28)" stroke="#f0c869" stroke-width="3.5" stroke-dasharray="10 5"/><polygon points="22,46 32,14 42,46" fill="#bfa16d" stroke="#fff" stroke-width="1.5"/>`, "#f0c869"),

    shm_q: wrap("#1d4f52", "#07171a", `<polyline points="10,42 24,24 32,36 42,16 54,28" fill="none" stroke="#66fff0" stroke-width="4.5" stroke-linejoin="round"/>`),
    shm_w: wrap("#1d543c", "#061710", `<rect x="26" y="14" width="12" height="38" rx="3" fill="#75f0a8" stroke="#fff" stroke-width="1.8"/><circle cx="32" cy="24" r="4" fill="#ffe666"/>`),
    shm_e: wrap("#22426e", "#071121", `<circle cx="32" cy="32" r="20" fill="rgba(100,235,255,0.22)" stroke="#75f0ff" stroke-width="3" stroke-dasharray="7 4"/><circle cx="32" cy="32" r="7" fill="#fff"/>`),
    shm_r: wrap("#1c595c", "#061a1c", `<circle cx="32" cy="32" r="24" fill="rgba(100,255,220,0.24)" stroke="#ffe07a" stroke-width="3"/><polygon points="26,8 16,32 28,32 24,54 44,24 32,24" fill="#75ffe0" stroke="#fff" stroke-width="1.5"/>`, "#75ffe0"),
  };

  // ==================== MYTHIC FUSION ICONS (Nv 1→5) ====================
  ICONS.fusion_core = wrap("#5b1f8a", "#170724", `<circle cx="32" cy="32" r="19" fill="none" stroke="#d86bff" stroke-width="2.5" stroke-dasharray="5 3"/><polygon points="32,11 47,26 41,49 23,49 17,26" fill="#9b42ff" stroke="#ffe47a" stroke-width="2"/><polygon points="32,17 40,32 32,45 24,32" fill="#ffe89e"/>`, "#d86bff");
  ICONS.fus_hyperion = wrap("#8c1b1b", "#26070c", `<path d="M14 50 L50 14 M18 14 L50 46" stroke="#ff5e4d" stroke-width="5" stroke-linecap="round"/><polygon points="32,10 38,32 32,54 26,32" fill="#ffe066"/><circle cx="32" cy="32" r="6" fill="#ffffff"/>`, "#ff755c");
  ICONS.fus_tempest = wrap("#185778", "#071b2b", `<path d="M36 8 L18 34 H32 L26 56 L48 28 H34 Z" fill="#70e8ff" stroke="#ffffff" stroke-width="1.5"/><circle cx="32" cy="32" r="22" fill="none" stroke="#b578ff" stroke-width="2" stroke-dasharray="6 4"/>`, "#70e8ff");
  ICONS.fus_executioner = wrap("#6e142e", "#1c040b", `<path d="M16 48 L48 16" stroke="#d6c2a8" stroke-width="4"/><path d="M22 14 Q48 10 46 38 Q36 26 22 14 Z" fill="#ff3b5c" stroke="#ffe0d6" stroke-width="1.5"/><circle cx="20" cy="44" r="5" fill="#d86bff"/>`, "#ff4d6d");
  ICONS.fus_aegis_blade = wrap("#304b7a", "#0d1629", `<path d="M32 10 L50 18 V33 C50 44 41 51 32 55 C23 51 14 44 14 33 V18 Z" fill="#5e92d9" stroke="#ffe47a" stroke-width="2"/><path d="M32 16 V48 M22 28 H42" stroke="#ffe47a" stroke-width="4" stroke-linecap="round"/>`, "#ffd859");
  ICONS.fus_valkyrie = wrap("#2d6e5c", "#0c211b", `<path d="M8 22 Q24 14 32 34 Q40 14 56 22 Q44 36 32 52 Q20 36 8 22 Z" fill="#7affc8" stroke="#ffe47a" stroke-width="1.5"/><polygon points="32,12 36,36 32,46 28,36" fill="#ffffff"/>`, "#7affc8");
  ICONS.fus_spellblade = wrap("#52247a", "#170924", `<path d="M14 50 L48 16" stroke="#d86bff" stroke-width="5" stroke-linecap="round"/><circle cx="46" cy="18" r="7" fill="#ffe066"/><circle cx="24" cy="40" r="10" fill="none" stroke="#63d8ff" stroke-width="2.5"/>`, "#d86bff");
  ICONS.fus_chronos = wrap("#264e7a", "#0a1726", `<polygon points="20,12 44,12 32,32 44,52 20,52 32,32" fill="#63c8ff" fill-opacity="0.7" stroke="#ffe07a" stroke-width="2.5"/><circle cx="32" cy="32" r="4" fill="#ffe07a"/>`, "#ffe07a");
  ICONS.fus_archmage = wrap("#611d8a", "#1b0529", `<path d="M12 44 L18 20 L26 32 L32 14 L38 32 L46 20 L52 44 Z" fill="#f0b94a" stroke="#fff2b5" stroke-width="1.5"/><circle cx="32" cy="33" r="6" fill="#70e8ff"/>`, "#f0b94a");
  ICONS.fus_titan_bastion = wrap("#7a441a", "#211105", `<path d="M32 12 C48 14 52 30 32 52 C12 30 16 14 32 12 Z" fill="#ff6b35" stroke="#ffe47a" stroke-width="2.5"/><circle cx="32" cy="28" r="7" fill="#ffe89e"/>`, "#ff8c42");
  ICONS.fus_celestial = wrap("#304d8a", "#10122e", `<circle cx="32" cy="32" r="18" fill="none" stroke="#ffe07a" stroke-width="2.5"/><circle cx="32" cy="32" r="10" fill="none" stroke="#d86bff" stroke-width="2"/><polygon points="32,8 37,27 56,32 37,37 32,56 27,37 8,32 27,27" fill="#a8f0ff"/>`, "#a8f0ff");

  window.ENFOS.ICONS = ICONS;
})();
