# 🛡️ Santuário de Enfo

<p align="center">
  <strong>Defesa de Hordas 3D no navegador inspirada em <em>Enfo's Team Survival v3.8</em> e <em>Dota 2</em></strong><br/>
  Zero build · Zero dependências · Offline (<code>index.html</code>) ou Online Cooperativo (2 a 8 jogadores + Chat de Voz)
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Her%C3%B3is-20%20Classes-f0b94a?style=for-the-badge" alt="20 Classes"/>
  <img src="https://img.shields.io/badge/Skills-80%20(Nv%201%E2%86%9210)-60a8ff?style=for-the-badge" alt="80 Skills"/>
  <img src="https://img.shields.io/badge/Itens-66%20(Nv%201%E2%86%925)-62d484?style=for-the-badge" alt="66 Itens"/>
  <img src="https://img.shields.io/badge/Aghanim-60%20Passivas-cf8eff?style=for-the-badge" alt="60 Passivas Aghanim"/>
  <img src="https://img.shields.io/badge/Talentos-0%E2%86%92100%20pts-ff6b57?style=for-the-badge" alt="Árvore de Talentos"/>
  <img src="https://img.shields.io/badge/Multiplayer-2%E2%80%938%20Jogadores%20%2B%20Voz-4be3d6?style=for-the-badge" alt="Multiplayer 2-8"/>
</p>

<p align="center">
  <img src="assets/screenshots/arena-3d.jpg" alt="Santuário de Enfo — Arena 3D em combate" width="100%"/>
</p>

---

## 📖 Visão Geral

**Santuário de Enfo** é um jogo de defesa de hordas e ação tática em **3D no navegador (Three.js)** com controles estilo Dota 2 (movimentação pelo mouse), loja completa com receitas automáticas, upgrades de itens até **Nv 5**, espaço dedicado para **Cetro de Aghanim**, **Árvore de Talentos permanente (0–100 pontos)** e **multiplayer cooperativo online (2–8 jogadores)** com servidor autoritativo em Node.js puro e **chat de voz via WebRTC**.

<p align="center">
  <img src="assets/screenshots/combat-assassin.jpg" alt="Combate intenso com Assassino e hordas" width="100%"/>
</p>

---

## 🎮 Modos de Jogo

| Modo | Descrição | Condição |
| :--- | :--- | :--- |
| **🛡️ Santuário de Enfo (Clássico v3.8)** | 40 rounds contínuos em levas cronometradas (as ondas acumulam se você demorar!) + **Modo Infinito (41+)**. Inclui Fonte de Cura, Mercador e regra **Anti-Clog** (65 aviso / 90 teleporta 5 monstros comuns ao Portal). | 100 vidas no Normal (25 no Impossível). Vença derrotando **Azazel, S'lai Screamer**. |
| **💀 Arena Survival (Infinito)** | Arena aberta **2,1× maior** com **8 portais ao redor** e hordas perseguindo os jogadores o tempo todo. Conta com **4 Altares de Runas** fixos. | **Sem Portal de Vidas — morreu, acabou!** Recorde salvo no navegador. |
| **👑 Duelo de Chefes (Boss Rush)** | **Zero creeps comuns!** Comece no Nível 3 com `520g` e enfrente apenas chefes cada vez mais fortes, cada um com sua mecânica exclusiva e telegrafada. | **Permadeath** na arena aberta maior com 4 Altares de Runas. |
| **⚔ Duelo PvP (1v1–4v4 / Bot IA)** | **Time Azul vs Time Vermelho** na arena aberta sem creeps! Comece no Nível 6 com `1200g` (`+650g` e `+2 Lv` por round), 4 Altares de Runas e zero fogo amigo. | **Melhor de 5** (primeiro time a 3 vitórias). Solo contra Bot IA ou online! |

### Os 6 Chefes e suas Mecânicas Exclusivas
- **Gorgon, Brutamontes de Pedra** — *Golpe Sísmico em Cruz* (crateras explosivas telegrafadas).
- **Malakor, Lich da Praga** — *Nova Glacial & Rajada Sombria* (5 orbes amaldiçoados).
- **Voltara, Rainha Tempestuosa** — *Raios do Céu & Orbes Elétricos*.
- **Vorath, Caçador Sombrio** — *Teleporte de Emboscada & Corte*.
- **Ignaroth, Colosso Ígneo** — *Chuva de Meteoros em Área*.
- **Azazel, S'lai Screamer** — *Barragem Abissal & Vórtices*.

---

## ⚔️ Os 20 Heróis Jogáveis

Todos os heróis possuem **retratos pintados estilo Dota 2**, **modelos 3D próprios**, **4 habilidades evoluíveis até o Nível 10 (`Q/W/E/R`)** e **3 passivas exclusivas de Aghanim** (total: **80 habilidades** e **60 passivas**).

### 💚 Suportes Dedicados (2)
| <img src="assets/portraits/cleric.jpg" width="140"/> | <img src="assets/portraits/bard.jpg" width="140"/> |
| :---: | :---: |
| **Clérigo** · `INT` · Ranged<br/>Cura global, escudo para todo o time, purificação, MP e corte de recargas | **Bardo** · `INT` · Ranged<br/>Haste, +Dano%, +CDR para a equipe, slow e **Sinfonia Épica** |

### 💪 Força — `STR` (4)
| <img src="assets/portraits/paladin.jpg" width="130"/> | <img src="assets/portraits/barbarian.jpg" width="130"/> | <img src="assets/portraits/templar.jpg" width="130"/> | <img src="assets/portraits/viking.jpg" width="130"/> |
| :---: | :---: | :---: | :---: |
| **Paladino** · Melee<br/>Tanque · Stun · Cura | **Bárbaro** · Melee<br/>Cleave · Roubo de Vida | **Templário** · Melee<br/>Tanque · Aura · Escudo | **Viking** · Melee<br/>Machado · Frio · Cleave |

### 🗡️ Agilidade — `AGI` (6)
| <img src="assets/portraits/assassin.jpg" width="115"/> | <img src="assets/portraits/archer.jpg" width="115"/> | <img src="assets/portraits/sniper.jpg" width="115"/> | <img src="assets/portraits/monk.jpg" width="115"/> | <img src="assets/portraits/ranger.jpg" width="115"/> | <img src="assets/portraits/artillerist.jpg" width="115"/> |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **Assassino** · Melee<br/>Dano Fino · Crítico | **Arqueira** · Ranged<br/>DPS · Kiting · Gelo | **Atirador** · Ranged<br/>Sniper · Execução | **Monge** · Melee<br/>Combo · Esquiva | **Caçador** · Ranged<br/>Lobos · Armadilhas | **Artilheiro** · Ranged<br/>Morteiro · Minas |

### 🔮 Inteligência — `INT` (8)
| <img src="assets/portraits/pyromancer.jpg" width="110"/> | <img src="assets/portraits/cryomancer.jpg" width="110"/> | <img src="assets/portraits/stormlord.jpg" width="110"/> | <img src="assets/portraits/necromancer.jpg" width="110"/> |
| :---: | :---: | :---: | :---: |
| **Piromante** · Ranged<br/>Explosão · Queimadura | **Criomante** · Ranged<br/>Congelamento · Slow | **Senhor dos Raios** · Ranged<br/>Raios em Cadeia · Vórtice | **Necromante** · Ranged<br/>Esqueletos · Golem Infernal |
| <img src="assets/portraits/druid.jpg" width="110"/> | <img src="assets/portraits/warlock_h.jpg" width="110"/> | <img src="assets/portraits/geomancer.jpg" width="110"/> | <img src="assets/portraits/shaman_h.jpg" width="110"/> |
| **Druida** · Ranged<br/>Raízes · Entes · Cura | **Bruxo** · Ranged<br/>Caos · Maldição · Golem | **Geomante** · Ranged<br/>Terra · Stun · Tanque | **Xamã** · Ranged<br/>Totens · Raios · Cura |

---

## 🔥 Dificuldades & Escala Avançada

Após escolher o herói, escolha entre **5 níveis de dificuldade**. Quanto maior a dificuldade, **mais inimigos, mais HP/Dano/Armadura/RM** e **menos ouro e XP líquidos por onda** — além de escalamento exponencial nas ondas avançadas (`R10+`, `R41+`, `H6+`, `C3+`):

| Dificuldade | Qtd. Horda | HP Inimigo | Dano | Armadura / RM | Vidas (Enfo's) | Bônus Talentos |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Fácil** | `0.78×` | `0.75×` | `0.72×` | `+0 / +0%` | `120` | `0.75×` |
| **Normal** | `1.00×` | `1.00×` | `1.00×` | `+0 / +0%` | `100` | `1.00×` |
| **Difícil** | `1.35×` | `1.55×` | `1.42×` | `+3 / +6%` | `80` | `1.25×` |
| **Insano** | `1.78×` | `2.65×` | `2.15×` | `+7 / +12%` | `55` | `1.55×` |
| **Impossível** | `2.45×` | `4.80×` | `3.25×` | `+14 / +20%` | `25` | `1.95×` |

---

## 🛒 Loja (66 Itens), Upgrades Nv 1→5 & Slot de Aghanim

- **66 itens** em 5 categorias: *Consumíveis & Tomos (13)*, *Básicos (15)*, *Armas & Dano (15)*, *Magia & Arcano (12)* e *Defesa & Botas (11)*, incluindo **23 itens ativáveis** e referências clássicas do Enfo's v3.8 (*Lâmina Espelho T'kashi*, *Crânio de Uthmor*, *Escudo Escama de Dragão*, *Elixir Divino de Vida*, *Manual de Combate*).
- **Combinação automática de receitas**: compre o item final e os componentes na mochila são abatidos automaticamente.
- **Upgrade de Itens `Nv 1 → Nv 5`**: cada evolução amplifica atributos em `+45%` e desbloqueia **habilidades passivas reais** nos marcos Nv 2, 3, 4 e 5 (*Impacto Sísmico*, *Execução Brutal*, *Eco Arcano*, *Sobrecarga Arcana*, *Égide Reativa*, *Bastião Imortal*).
- **Espaço dedicado de Aghanim (`[G]`)**: 3 evoluções independentes da mochila (não ocupam slot!), concedendo **3 habilidades passivas exclusivas da sua classe**.

---

## 🌳 Conta de Jogador & Árvore de Talentos Ancestral (0–100 Pontos)

Ao abrir o jogo, você pode **criar sua conta com apenas usuário e senha** (zero e-mail!) ou entrar em uma conta existente:
- Os **Pontos de Talento ganhos (0–100)** e a **árvore salva** ficam gravados na sua conta — clique em **`💾 Salvar Árvore`** para nunca precisar redistribuir os pontos ao logar novamente (mude apenas quando quiser!).
- No modo online, o servidor valida suas senhas (`scrypt` + salt), aplica **os seus próprios talentos dentro da sala multiplayer** e credita automaticamente a bonificação ao fim de cada partida!
- *(Também há modo visitante/offline usando `localStorage` ao abrir `index.html` diretamente.)*

Como a dificuldade escala de forma brutal nos rounds avançados, ao final de **toda partida** você recebe **Pontos de Talento permanentes** (proporcionais ao modo, round/horda/chefe, abates, dificuldade e vitória).

- **Limite máximo:** `100` pontos distribuíveis.
- **Tamanho total da árvore:** **`189` slots** em **5 ramificações** com **25 nós** — **impossível comprar tudo**, obrigando você a montar uma build!
- **Pré-requisitos obrigatórios:** cada nível da árvore só desbloqueia após investir **≥ 3 pontos** no talento anterior do mesmo ramo (não é possível pular direto para o *Ultimate* da linha).
- **Reset 100% grátis:** permitido **fora da partida** (devolve todos os pontos gastos).

| Ramo | Foco | Ultimate do Ramo |
| :--- | :--- | :--- |
| **⚔ Fúria Marcial** (38 pts) | ATQ, Vel.Atq, Crítico, Penetração, Cleave/Splash | *Lâmina do Titã* (+Dano & Execução) |
| **✦ Arcano Supremo** (38 pts) | Amp. Mágico, Mana, CDR, Spell Lifesteal, Dano Ult | *Arquimago Eterno* (Crítico Mágico) |
| **🛡 Bastião Inabalável** (38 pts) | HP, Armadura, RM, Esquiva, Espinhos, Escudo/Round | *Coração Imortal* (Redução de Dano + Regen %) |
| **♛ Soberania Dourada** (38 pts) | Ouro/abate, Ouro Inicial, XP, Bônus em Chefes | *Tesouro de Enfo* (+Ouro/+XP e Desconto na Loja) |
| **◈ Aura do Santuário** (37 pts) | Vel.Mov, Alcance, Cura/Escudo, Poder de Invocações | *Avatar da Aliança* (+Todos Atributos & Dano) |

---

## ✨ Efeitos Gráficos 3D Modernos

- **11 texturas procedurais** e **blending aditivo** com iluminação dinâmica (`PointLight`) em feitiços.
- **18 designs de projéteis 3D esculpidos** (sem esferas lisas): cometas flamejantes com anéis giratórios, escudos sagrados, machados duplos de gelo, ondas crescentes, cristais, morteiros e núcleos giroscópicos.
- **15 animações de zona únicas**, raios volumétricos ramificados caindo do céu (**Senhor dos Raios `R`**), meteoros 3D girando em chamas, escudo hexagonal facetado no herói, rastros direcionais nas explosões e golpes melee em arco duplo.
- Alternância entre visualização **3D 360°** e **Arte 2.5D** diretamente no HUD.

---

## 🌐 Multiplayer Online (2–8 Jogadores) + Chat de Voz

<p align="center">
  <img src="assets/screenshots/multiplayer-lobby.jpg" alt="Lobby Multiplayer Cooperativo" width="85%"/>
</p>

- Servidor dedicado **zero-dependências** em Node.js (`http` + WebSocket RFC 6455 nativo em `server/server.js`) rodando a lógica autoritativa a `20 Hz`.
- Salas privadas com código de 4 letras (ex.: `K7M2`), **ouro e inventário independentes por jogador**, ouro de assistência (`35%`), escalamento dinâmico por número de jogadores (`+42% HP / +25% qtd.` por jogador extra) e **migração automática de Host** se o anfitrião sair.
- **Chat de voz por microfone (WebRTC Mesh)** integrado com botão no lobby/HUD, tecla **`M`** para mutar/desmutar, indicador de quem está falando e mute individual por jogador. *(Requer `localhost` ou `HTTPS` no navegador.)*

---

## ⌨️ Controles

| Tecla / Botão | Ação |
| :--- | :--- |
| **`Botão Direito (RMB)`** | Mover herói / Atacar alvo (ou vender item no inventário) |
| **`A` + `Clique Esquerdo`** | Attack-Move (avança atacando inimigos no caminho) |
| **`S`** | Parar movimento/ataque |
| **`Q` `W` `E` `R`** | Conjurar habilidades (até Nv 10) |
| **`1` – `6`** | Usar item ativo / poção da mochila |
| **`G`** | Evoluir **Slot de Aghanim** (0/3 → 3/3) |
| **`B`** | Abrir / fechar a **Loja de Itens** |
| **`M`** | Ligar / mutar microfone (no multiplayer) |
| **`P` / `ESC`** | Pausar / cancelar mira / fechar janelas |

---

## 🚀 Como Jogar

### 1. Solo Offline
Abra `index.html` diretamente no navegador (não precisa de instalação ou build).

### 2. Local / Rede (LAN) com Amigos
Execute **`jogar-online.bat`** (ou `node server/server.js`) e abra **`http://localhost:3000`**. Compartilhe o endereço `Rede: http://192.168.x.x:3000` exibido no terminal com quem estiver no mesmo Wi-Fi.

### 3. Online na Internet (Grátis com HTTPS + Microfone)
O repositório já inclui [`package.json`](package.json) e [`render.yaml`](render.yaml):
1. Crie uma conta em [render.com](https://render.com) e conecte este repositório do GitHub.
2. Clique em **New → Blueprint** e confirme o deploy (`node server/server.js`, healthcheck `/health`).
3. Compartilhe o link `https://...onrender.com` com seus amigos — o cliente detecta `wss://` e libera o **chat de voz** automaticamente!

---

## 📁 Estrutura do Projeto

```text
├── index.html                 # Estrutura HTML (telas, HUD, loja, lobby MP e Árvore de Talentos)
├── jogar-online.bat           # Atalho Windows para iniciar o servidor multiplayer
├── package.json / render.yaml # Config de deploy cloud (Render / Railway / Fly.io)
├── server/
│   └── server.js              # Servidor autoritativo HTTP + WebSocket RFC 6455 (2–8 jogadores)
├── vendor/
│   └── three.min.js           # Three.js local (funciona offline via file://)
├── assets/
│   ├── portraits/             # 20 avatares pintados estilo Dota 2 (.jpg)
│   └── screenshots/           # Capturas do jogo para o README
└── src/
    ├── styles.css             # Tema dark fantasy estilo Dota 2 / Enfo's
    ├── main.js                # Inicialização e loop principal
    ├── data/
    │   ├── classes.js         # 20 heróis e 80 habilidades (Nv 1→10)
    │   ├── items.js           # 66 itens, upgrades Nv 1→5 e 60 passivas Aghanim
    │   ├── waves.js           # 40 rounds v3.8, Survival infinito e Boss Rush
    │   ├── talents.js         # Árvore de Talentos (5 ramos, 25 nós, 189 slots / cap 100)
    │   ├── icons.js           # Ícones de skills/itens e retratos dos 20 heróis
    │   └── heroSprites.js     # Sprites 2.5D opcionais
    ├── engine/
    │   ├── utils.js           # Arenas, colisões, portais e utilitários
    │   ├── audio.js           # Efeitos sonoros procedurais (Web Audio API)
    │   ├── models3d.js        # Modelos 3D articulados (heróis, creeps, chefes, invocações)
    │   ├── renderer3d.js      # Renderizador Three.js e VFX 3D modernos
    │   ├── renderer.js        # Renderizador 2D de fallback
    │   ├── game.js            # Engine de combate, IA, ondas, chefes, loja e talentos
    │   ├── netclient.js       # Cliente WebSocket multiplayer
    │   └── voice.js           # Chat de voz WebRTC Mesh
    └── ui/
        └── ui.js              # HUD, filtros, loja, modais, lobby MP e Árvore de Talentos
```
