# AuriculoMap — Documento de Arquitetura, Prototipação e Plano de Desenvolvimento

> **Propósito deste documento:** Servir como *Single Source of Truth* (Fonte Única da Verdade) para o planejamento, tomada de decisão técnica e execução assistida por agentes de IA (ex.: Cursor, Copilot, Claude Code, Antigravity) no desenvolvimento de um software personalizado de mapeamento para auriculoterapia.

## 1. Visão Geral do Produto e Contexto de Uso

### 1.1 Contexto Real e Escala do Projeto

Atualmente, o mapeamento de protocolos em consultório costuma ser feito manualmente em papel A4 (anotando pontos a caneta sobre a imagem da orelha). Isso gera sobreposição de textos em pontos próximos (ex.: *Calcâneo*, *Tornozelo* e *Joelho*), perda de histórico entre sessões e retrabalho constante.

Este projeto possui premissas específicas que **simplificam radicalmente a engenharia** e eliminam custos recorrentes:

* **Público restrito e personalizado:** Aplicação de uso exclusivo para **1 a 2 pessoas** (sem necessidade de gestão multi-inquilino, cobrança ou infraestrutura complexa de nuvem).

* **Linguagem única e instalação descomplicada:** Código unificado em uma só linguagem para facilitar desenvolvimento, manutenção e instalação tanto em **computador (Windows/macOS/Linux)** quanto em **celular (Android/iOS)** via navegador/PWA.

* **Zero servidor (Arquitetura *Local-First*):** Sem backend para manter ou hospedar. Todos os dados rodam localmente no dispositivo, utilizando a própria **conta Google (Google Drive)** do terapeuta apenas como repositório de arquivos (`.json` de catálogo/pacientes e `.png` exportados), evitando burocracia de aprovação de APIs públicas.

### 1.2 Objetivo da Aplicação

Permitir ao terapeuta, no PC ou no celular:

1. Pesquisar pontos auriculares por parte do corpo, nome do ponto, zona anatômica ou sintoma em uma aba lateral.

2. Selecionar e visualizar pontos diretamente em um mapa interativo da orelha (2D vetorial de alta precisão no MVP, com arquitetura preparada para 3D na V2).

3. Salvar, consultar, duplicar e editar protocolos de pacientes e modelos reutilizáveis localmente.

4. Exportar o mapa finalizado em **PDF/Impressão A4** (com cabeçalho/rodapé do terapeuta) ou **Imagem PNG** (para arquivar no Drive ou enviar no WhatsApp).

5. Manter seus arquivos (`.json` de pontos, `.json` de pacientes/sessões e `.png` exportados) sob total controle na própria conta Google.

## 2. Análise Crítica de Engenharia e Decisões Arquiteturais (ADRs)

### ADR-01: Linguagem Única — 100% TypeScript (PWA) vs. Python

* **O dilema:** Trabalhar em uma única linguagem que permita rodar e instalar facilmente no PC e no celular, sem servidor.

* **Análise crítica:**

  * **Python** é excelente para backends e scripts desktop, mas **sem servidor** ele perde sua principal vantagem neste projeto. Rodar apps Python localmente em **iOS e Android** (via Kivy, BeeWare ou Flet) exige empacotamento complexo (`.apk`/`.ipa`), conta paga de desenvolvedor Apple ($99/ano) para instalar no iPhone sem expirar em 7 dias, e oferece suporte limitado para gráficos vetoriais interativos, gestos *touch* e 3D.

  * **TypeScript (React + Vite como PWA estático)** resolve tudo em uma única linguagem: roda em qualquer navegador sem instalar nada, pode ser **instalado na tela inicial do Android, iOS, Windows e macOS como aplicativo** (ícone próprio, tela cheia, funcionamento 100% offline) e tem suporte nativo de primeira classe para SVG (2D), Canvas/PNG, impressão A4 e WebGL (3D).

* **Decisão:** **100% TypeScript** (projeto único, um único `package.json`, zero servidor). A distribuição da interface estática pode ser feita gratuitamente (ex.: GitHub Pages ou Cloudflare Pages) apenas para entregar o app ao navegador — **nenhum dado de paciente é enviado para essa hospedagem**.

### ADR-02: Persistência *Local-First* e Integração com Conta Google sem Burocracia

* **O dilema:** Eliminar servidor próprio, rodar localmente e usar a conta Google para guardar os arquivos `.json` (catálogo de pontos e pacientes/sessões) e `.png` (mapas exportados) **sem sofrer com a burocracia de submeter um aplicativo à verificação do Google**.

* **Análise crítica (desmistificando a burocracia do Google):**

  * A burocracia pesada do Google (auditoria de privacidade, vídeo demonstrativo, política pública, revisão de segurança) só existe para aplicativos **públicos** ou que pedem acesso amplo ao Drive.

  * Existem **duas abordagens sem burocracia** perfeitas para 1 a 2 usuários, e a arquitetura deve suportar a primeira desde o dia 1 e deixar a segunda como extensão opcional via *Adapter Pattern*:

| Abordagem | Como funciona na prática | Burocracia Google | Experiência PC / Mobile | 
| ----- | ----- | ----- | ----- | 
| **Nível 1 (Padrão do MVP): Local-First + Integração Nativa de Arquivos / Pasta Google Drive** | O app salva instantaneamente no `IndexedDB` do navegador (rápido e offline). Para backup/sincronização, o app lê e grava arquivos `.json` e `.png` diretamente via **File System Access API** (no PC, o terapeuta aponta 1 vez para a pasta sincronizada do *Google Drive Desktop*) e via **File Picker / Web Share API** (no celular, Android e iOS abrem nativamente o app do Google Drive para salvar/abrir `.json` e `.png`). | **Zero** (não precisa nem criar conta no Google Cloud Console). | Excelente no PC (salva direto na pasta do Drive) e muito prática no celular (1 toque em "Salvar no Drive"). | 
| **Nível 2 (Opcional / Fase 5): Sync Direto via Google Drive API em "Modo Teste"** | O app usa a biblioteca oficial *Google Identity Services (GIS)* direto no navegador (sem backend) com escopo restrito `drive.file` (só acessa arquivos criados pelo próprio app na pasta `AuriculoMap/`). O projeto no Google Cloud fica em **Modo "Em Teste"**, liberado para os 2 e-mails cadastrados. | **Mínima** (setup único de 10 minutos no Google Cloud; **dispensa 100% a revisão/verificação do Google** por estar em Modo Teste). | Automática em ambos os dispositivos; única limitação do Modo Teste é clicar em "Entrar com Google" para renovar a sessão quando o token expirar. | 

* **Decisão:** Construir a persistência com **IndexedDB (`Dexie.js`)** como banco local principal (velocidade instantânea e uso offline garantido) + uma camada abstrata `SyncAdapter` implementando **Nível 1 (Arquivos `.json` / `.png` via sistema nativo + pasta Drive)** no MVP, com possibilidade de plugar o **Nível 2 (GIS `drive.file` em Modo Teste)** sem alterar nenhuma tela.

### ADR-03: Mapeamento 2D (SVG) $\rightarrow$ 3D (`Three.js`)

* **Análise crítica:** Construir uma orelha 3D anatômica completa com mapeamento $(x, y, z)$ e controle de oclusão logo na primeira entrega atrasa drasticamente o uso real em consultório.

* **Decisão (Estratégia Dual-Ready):**

  * **MVP:** Mapa **2D Vetorial (SVG)** de alta precisão com vistas **Anterior** e **Posterior**, zoom, arraste (*pan*) e espelhamento matemático para orelha esquerda/direita. O mesmo motor gera PDFs vetoriais e PNGs nítidos.

  * **V2 (Opcional):** Adicionar o componente 3D (`Three.js` / `@react-three/fiber`) lendo exatamente o mesmo arquivo `points_catalog.json`, que já nascerá com suporte aos campos `coords_2d` e `coords_3d`.

### ADR-04: Armadilhas Específicas do Domínio de Auriculoterapia & Privacidade (LGPD)

1. **Profundidade e Faces (Anterior, Posterior e Interno/Oculto):**

   * Pontos como `(INTERNO) CALCÂNEO`, `TÁLAMO` ou `Testa (Posterior)` exigem distinção clara.

   * **Solução:** Atributo `surface: "anterior" | "posterior" | "internal"` no JSON. Pontos internos ganham marcador visual distinto (ex.: anel tracejado/vazado) e prefixo/tag `(Interno)` no rótulo.

2. **Orelha Direita vs. Esquerda (Espelhamento):**

   * O catálogo armazena apenas uma orientação padrão (orelha direita) e aplica espelhamento horizontal matemático ($x' = 1 - x$) para renderizar e exportar a orelha esquerda sem duplicar dados.

3. **Colisão de Rótulos (*Label Overlap*) na Exportação:**

   * Pontos agrupados (ex.: *Calcâneo*, *Tornozelo*, *Joelho*) tornam o mapa ilegível se o nome ficar sobre o pino.

   * **Solução:** Algoritmo de **Linhas-Guia (*Leader Lines*)** organizando os nomes em colunas laterais limpas à esquerda e à direita da orelha.

4. **Privacidade e LGPD (Vantagem do Modelo Zero Servidor):**

   * Como não existe servidor de terceiros armazenando fichas clínicas, **100% dos dados sensíveis de saúde permanecem sob custódia direta do terapeuta** (no dispositivo local e na sua própria conta Google privada). Ainda assim, o app oferecerá opção de exportar o mapa apenas com o primeiro nome/iniciais do paciente.

## 3. Escopo Funcional (MVP vs. Evoluções)

### 3.1 Fase MVP (Pronto para Consultório)

* **Mapa Interativo 2D (SVG):**

  * Visualização da orelha (Anterior e Posterior), seletor de lateralidade (Direita / Esquerda), zoom/pinça e arraste (*pan*).

  * Clique/toque para marcar ou desmarcar pontos; pré-visualização rápida com nome, zona anatômica e indicações.

  * Botão **"+ Ponto Livre"** para marcar pontos customizados fora do catálogo padrão.

* **Aba Lateral de Busca Inteligente (Desktop) / *Bottom Sheet* (Mobile):**

  * Busca instantânea tolerante a erros e acentos (ex.: `calcanhar` ou `calcaneo` $\rightarrow$ `Calcâneo`; `ansiedade` $\rightarrow$ destaca `Shen Men`, `Coração`, etc.).

  * Filtros por região/sistema do corpo (*Musculoesquelético*, *Órgãos*, *Sistema Nervoso*, *Pontos Mestres*) e por zona da orelha (*Hélice*, *Antélice*, *Concha*, *Fossa Triangular*, *Trago*, *Lóbulo*).

  * Lista de **Pontos Selecionados** com tipo de estímulo (semente, esfera ouro/prata, cristal, agulha, sangria) e nota opcional.

* **Gestão Local de Pacientes, Sessões e Modelos:**

  * Cadastro rápido de pacientes (Nome, Telefone opcional, Observações).

  * Salvar, reabrir, editar e **duplicar sessões** (com botão de 1 clique para inverter a orelha da semana anterior).

  * Salvar configurações frequentes como **Protocolos Modelo** (ex.: "Protocolo Enxaqueca", "Protocolo Ansiedade").

* **Exportação Profissional (PDF / Impressão / PNG):**

  * Ficha A4 personalizável com Logo, Nome do Terapeuta, WhatsApp, E-mail e Instagram.

  * **Modo Econômico (Escala de Cinza):** Orelha em tons de cinza para impressão barata com alto contraste nos pontos e nomes.

  * Exportação em **PNG em alta resolução** com botão direto de **Compartilhar / Salvar no Drive ou WhatsApp** (usando a API nativa de compartilhamento no celular e salvamento em pasta no PC).

* **Backup, Restauração e Sincronização de Arquivos (`.json`):**

  * Exportar/Importar arquivos `.json` separados ou em pacote único (`points_catalog.json` + `auriculomap_data.json`), com **mesclagem inteligente** por data de atualização para sincronizar facilmente PC $\leftrightarrow$ Celular sem sobrescrever atendimentos recentes.

  * No PC (Chrome/Edge), opção **"Vincular Pasta do Google Drive"** (usando *File System Access API*), permitindo salvar `.json` e `.png` diretamente na pasta local sincronizada do Drive com 1 clique.

* **Modo Calibração Visual (`/calibracao`):**

  * Tela embutida para o desenvolvedor ou terapeuta clicar/arrastar pontos diretamente sobre a imagem da orelha, ajustando coordenadas normalizadas e textos e salvando no `points_catalog.json` sem editar código manualmente.

### 3.2 Evoluções Opcionais (Pós-MVP)

* **Sync Automático via Google Drive API (Modo Teste):** Botão "Conectar Conta Google" salvando e sincronizando automaticamente a pasta `AuriculoMap/` no Drive (`config/`, `patients/`, `exports/`).

* **Visualizador 3D Interativo (`Three.js`):** Orelha 3D rotacionável com controle de transparência para visualizar pontos internos/posteriores, mantendo o motor 2D para exportação A4/PNG.

* **Exportação Bilateral:** Duas orelhas (Esquerda + Direita) lado a lado na mesma folha.

## 4. Arquitetura do Sistema e Stack Tecnológica (100% TypeScript)

### 4.1 Diagrama de Arquitetura (*Local-First*, Zero Servidor)

```
graph TD
    subgraph PWA ["AuriculoMap PWA — 100% TypeScript (PC & Mobile / Offline-First)"]
        UI[React + Tailwind CSS\nDesktop Sidebar / Mobile Bottom Sheet]
        State[Zustand\nEstado do Protocolo Atual]
        Search[Fuse.js\nBusca Fuzzy sem Acentos]
        Map2D[Motor de Mapa 2D\nSVG + Pan/Zoom + Leader Lines]
        Map3D[Motor de Mapa 3D V2\nThree.js / R3F]
        Export[Motor de Exportação\nPrint A4 Vetorial + PNG Canvas]
        Storage[Camada StorageAdapter\nRepository Pattern]
        IDB[(IndexedDB / Dexie.js\nBanco Local Instantâneo)]
    end

    subgraph GoogleUser ["Conta Google / Dispositivo do Terapeuta"]
        LocalFS[PC: Pasta Sincronizada\ndo Google Drive Desktop]
        MobileShare[Mobile: Web Share API /\nApp Google Drive & WhatsApp]
        DriveGIS[Opcional Fase 5:\nGoogle Drive API Modo Teste\nescopo drive.file]
    end

    UI --> State
    UI --> Search
    State --> Map2D
    State -.-> Map3D
    State --> Export
    State <--> Storage
    Storage <--> IDB

    Storage <-->|Nível 1: .json| LocalFS
    Storage <-->|Nível 1: .json| MobileShare
    Export -->|PNG| LocalFS
    Export -->|PNG| MobileShare
    Storage <-.->|Nível 2 Opcional: .json / .png| DriveGIS

```

### 4.2 Stack Tecnológica Unificada

| Camada | Tecnologia | Justificativa | 
| ----- | ----- | ----- | 
| **Linguagem Única** | **TypeScript 5+** | 100% do projeto em uma única linguagem; tipagem forte evita bugs e potencializa o uso de agentes de IA. | 
| **Framework & Build** | **React 18+ & Vite** | Leve, rápido, gera pacote estático (HTML/JS/CSS) instalável como PWA via `vite-plugin-pwa`. | 
| **Estilização & Ícones** | **Tailwind CSS + Lucide React** | Interface limpa, responsiva (Desktop + Mobile) e regras de impressão `@media print` triviais. | 
| **Estado da Sessão** | **Zustand** | Sincronização reativa instantânea entre busca lateral, mapa 2D/3D e painel de pontos marcados. | 
| **Banco Local (Offline)** | **Dexie.js (IndexedDB)** | Banco NoSQL nativo do navegador; suporta milhares de pacientes, sessões e logo da clínica em Base64/Blob com funcionamento 100% offline. | 
| **Busca Textual** | **Fuse.js** | Busca instantânea no cliente por nome, sinônimos, partes do corpo e sintomas, ignorando acentos. | 
| **Mapa 2D** | **SVG + `react-zoom-pan-pinch`** | Resolução infinita no zoom e na impressão PDF; espelhamento L/R matemático trivial. | 
| **Exportação PDF / PNG** | **CSS `@media print` + `html-to-image`** | PDF 100% vetorial pelo navegador e geração de PNG em alta resolução (2x/3x) no próprio dispositivo. | 
| **Mapa 3D (V2)** | **Three.js + `@react-three/fiber`** | Carregado sob demanda (*lazy load*) apenas na V2, consumindo o mesmo estado e JSON. | 
| **Distribuição (Custo Zero)** | **GitHub Pages / Cloudflare Pages** | Entrega apenas os arquivos estáticos do app para abrir/instalar no PC e celular via HTTPS (requisito para PWA). Zero custo e zero dado de paciente no servidor. | 

### 4.3 Estrutura de Diretórios (Projeto Único)

```
auriculomap/
├── docs/
│   └── AURICULOMAP_ARCHITECTURE.md   # Este documento
├── public/
│   ├── manifest.json                 # Configuração PWA (nome, ícones, cores)
│   ├── icons/                        # Ícones 192x192 e 512x512 para PC/Mobile
│   └── assets/
│       ├── ear_anterior.svg          # Ilustração limpa da orelha (frente)
│       ├── ear_posterior.svg         # Ilustração limpa da orelha (verso)
│       ├── default_catalog.json      # Catálogo inicial embutido no app
│       └── ear_model.glb             # (V2) Malha 3D otimizada
├── src/
│   ├── types/
│   │   ├── catalog.ts                # Interfaces do points_catalog.json
│   │   └── clinical.ts               # Interfaces de Paciente, Sessão e Perfil
│   ├── db/
│   │   ├── database.ts               # Instância Dexie.js (IndexedDB)
│   │   ├── storageAdapter.ts         # Interface abstrata de persistência/sync
│   │   ├── fileSyncAdapter.ts        # Nível 1: Export/Import JSON + File System Access API
│   │   ├── googleDriveAdapter.ts     # Nível 2 (Opcional): GIS drive.file (Modo Teste)
│   │   └── mergeUtils.ts             # Merge inteligente por UUID + updated_at
│   ├── store/
│   │   ├── useWorkspaceStore.ts      # Estado do protocolo sendo editado
│   │   └── useAppStore.ts            # Catálogo carregado, perfil da clínica e status de sync
│   ├── utils/
│   │   ├── coordinates.ts            # Normalização [0..1] e espelhamento L/R
│   │   ├── labelLayout.ts            # Algoritmo anti-colisão de linhas-guia
│   │   ├── search.ts                 # Fuse.js + normalização sem acentos
│   │   └── exportImage.ts            # Geração de PNG + Web Share API / Download
│   ├── components/
│   │   ├── Sidebar/                  # Busca lateral, filtros e pontos marcados
│   │   ├── MobileSheet/              # Bottom Sheet deslizável para celular
│   │   ├── EarMap2D/                 # SVG interativo, pinos e linhas-guia
│   │   ├── EarMap3D/                 # (V2) Visualizador 3D
│   │   ├── ExportModal/              # Prévia A4, Modo Econômico, PDF e PNG
│   │   ├── SyncBanner/               # Indicador de backup/sincronização pendente
│   │   └── CalibrationTool/          # Editor visual do catálogo de pontos
│   ├── pages/
│   │   ├── WorkspacePage.tsx         # Tela principal de mapeamento
│   │   ├── PatientsPage.tsx          # Pacientes, histórico e protocolos modelo
│   │   ├── SettingsPage.tsx          # Logo, dados do terapeuta e Backup/Drive
│   │   └── CalibrationPage.tsx       # Rota /calibracao
│   ├── App.tsx
│   └── main.tsx
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts                    # Configurado com vite-plugin-pwa

```

## 5. Modelagem de Dados e Estrutura dos Arquivos `.json`

### 5.1 Coordenadas Normalizadas (Regra Inegociável)

Todas as coordenadas 2D devem ser normalizadas no intervalo $(x, y) \in [0.0, 1.0]^2$, vinculadas a um `viewBox` fixo do SVG (ex.: `0 0 1000 1400`):

* Renderização no SVG: $X_{\text{svg}} = x \times 1000$ e $Y_{\text{svg}} = y \times 1400$.

* Espelhamento (Orelha Direita $\leftrightarrow$ Esquerda): $x' = 1.0 - x$.

### 5.2 Organização dos Arquivos Salvos (Pasta `AuriculoMap/` no Google Drive)

Para manter tudo legível, auditável e fácil de editar até fora do app:

```
AuriculoMap/
├── points_catalog.json               # Mapa mestre de pontos auriculares (editável)
├── auriculomap_backup.json           # Perfil da clínica + pacientes + sessões + modelos
└── exports/                          # PNGs gerados para arquivamento/envio
    ├── 2026-11-27_Joao_Direita.png
    └── 2026-11-27_Maria_Esquerda.png

```

### 5.3 Esquema do Catálogo de Pontos (`points_catalog.json`)

```
{
  "schema_version": "1.0.0",
  "updated_at": "2026-11-27T22:00:00Z",
  "school": "Padrão Consultório",
  "reference_ear": "right",
  "aspect_ratio": {
    "width": 1000,
    "height": 1400
  },
  "points": [
    {
      "id": "shen_men",
      "code": "TF4",
      "name": "Shen Men",
      "aliases": ["Porta da Mente", "Porta do Espírito", "Calmante"],
      "anatomical_zone": "fossa_triangular",
      "anatomical_zone_label": "Fossa Triangular",
      "body_system": "sistema_nervoso",
      "body_parts": ["mente", "sistema nervoso", "cérebro"],
      "indications": ["ansiedade", "insônia", "estresse", "dor aguda", "inflamação"],
      "surface": "anterior",
      "coords_2d": { "x": 0.485, "y": 0.282 },
      "coords_3d": null,
      "preferred_label_side": "right",
      "clinical_notes": "Ponto mestre de abertura; potencializa os demais pontos do protocolo."
    },
    {
      "id": "calcaneo",
      "code": "AH4",
      "name": "Calcâneo",
      "aliases": ["Calcanhar", "Calcanho", "Esporão"],
      "anatomical_zone": "ramo_superior_antelice",
      "anatomical_zone_label": "Ramo Superior da Antélice",
      "body_system": "musculoesqueletico",
      "body_parts": ["pé", "calcanhar", "calcâneo", "membro inferior"],
      "indications": ["fascite plantar", "esporão de calcâneo", "dor no calcanhar"],
      "surface": "internal",
      "coords_2d": { "x": 0.410, "y": 0.165 },
      "coords_3d": null,
      "preferred_label_side": "left",
      "clinical_notes": "Localizado na face interna/borda superior da raiz superior da antélice."
    }
  ]
}

```

### 5.4 Esquema do Arquivo de Dados Clínicos (`auriculomap_backup.json` & IndexedDB)

Cada registro possui um `id` do tipo **UUID v4**, `updated_at` (ISO 8601) e `deleted_at` (*soft delete* opcional). Isso garante sincronização segura entre PC e celular sem conflitos de IDs numéricos.

```
{
  "schema_version": "1.0.0",
  "exported_at": "2026-11-27T22:30:00Z",
  "therapist_profile": {
    "id": "default_profile",
    "full_name": "Profª. Nome da Terapeuta",
    "clinic_name": "Acupuntura & Terapias Integrativas",
    "logo_data_url": "data:image/png;base64,...",
    "whatsapp": "(XX) 99999-9999",
    "email": "contato@exemplo.com.br",
    "instagram": "@terapeuta.auriculo",
    "default_instructions": "Pressionar os pontos 3x ao dia por 30s. Retirar após 5 dias.",
    "updated_at": "2026-11-27T20:00:00Z"
  },
  "patients": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "name": "João Silva",
      "phone": "(32) 99999-0000",
      "notes": "Dor no calcanhar direito e tensão nos ombros.",
      "created_at": "2026-11-20T14:00:00Z",
      "updated_at": "2026-11-27T21:00:00Z"
    }
  ],
  "sessions": [
    {
      "id": "a1b2c3d4-1111-4222-8333-444455556666",
      "patient_id": "550e8400-e29b-41d4-a716-446655440000",
      "title": "Sessão 01 - Dor em membro inferior",
      "is_template": false,
      "session_date": "2026-11-27",
      "ear_side": "right",
      "chief_complaint": "Fascite plantar e tensão cervical",
      "clinical_notes": "Retorno em 7 dias alternando para orelha esquerda.",
      "points": [
        {
          "point_id": "calcaneo",
          "label": "Calcâneo",
          "surface": "internal",
          "coords_2d": { "x": 0.410, "y": 0.165 },
          "stimulus_type": "semente",
          "note": ""
        }
      ],
      "created_at": "2026-11-27T21:00:00Z",
      "updated_at": "2026-11-27T21:15:00Z"
    }
  ]
}

```

> **Por que salvar um snapshot de `coords_2d` e `label` dentro de cada sessão?** Para que sessões antigas permaneçam visualmente íntegras mesmo que o terapeuta renomeie ou mova um ponto no catálogo mestre meses depois.

## 6. Prototipação de Telas e Fluxo de UX

### 6.1 Tela Principal — Desktop (Workspace)

```
+-----------------------------------------------------------------------------------+
| AuriculoMap | Paciente: [ João Silva v ] | [ Salvar ] [ Exportar ] [ ☁️ Backup ]  |
+---------------------------+-----------------------------------+-------------------+
| BUSCA & CATÁLOGO          |      PALCO INTERATIVO DA ORELHA   | PONTOS MARCADOS   |
| [ 🔍 Ex: joelho, rim... ] |  [ Esq | Dir ]  [ Frente | Verso ]| (8 selecionados)  |
|                           |  [ 2D | 3D (V2) ]   [ - 100% + ]  |                   |
| Filtros:                  |                                   | 1. Calcâneo (Int) |
| (Todos)(Corpo)(Zonas)     |             .--"""--.             |    [Semente v] [x]|
|                           |   Calcâneo /   .-.   \            | 2. Tornozelo      |
| > Membros Inferiores      |  Tornozelo|  o o  \   |           |    [Semente v] [x]|
|   [x] Calcâneo (Interno)  |    Joelho |   o    |  | -> Ombro  | 3. Joelho         |
|   [x] Tornozelo           |           |   (o)  |  |           |    [Semente v] [x]|
|   [x] Joelho              |           |  /     |  | -> Fígado | 4. Rim            |
|   [ ] Quadril             |           |  |  o  |  | -> Coração|    [Esf. Ouro] [x]|
|                           |           |   \___/  /            | ...               |
| > Órgãos Internos         |            \        / -> Clavícula|                   |
|   [x] Rim                 |             '------'              | + Ponto Livre     |
|   [x] Fígado              |                                   |                   |
|   [x] Coração             | [x] Mostrar linhas-guia           | Notas da Sessão:  |
|                           | [ ] Mostrar todos os pontos base  | [ Queixa de dor..]|
+---------------------------+-----------------------------------+-------------------+

```

### 6.2 Adaptação Mobile (PWA Instalado na Tela Inicial)

```
+----------------------------------+
| [=] João Silva    [Salvar] [PNG] |
+----------------------------------+
| [ Esq | Dir ]   [ Frente | Verso]|
|                                  |
|           .--"""--.              |
|  Calcâneo/   .-.   \             |
|         |  o o  \   | -> Ombro   |
|  Joelho |   o    |  |            |
|         |  /  o  |  | -> Fígado  |
|          \      /                |
|           '----'        [ + ]    |
|                         [ - ]    |
+----------------------------------+
| ────────── (arraste) ─────────── |
| [ 🔍 Buscar ponto ou sintoma... ]|
| Abas: [ Buscar ] [ Marcados (8) ]|
| • [x] Calcâneo (Interno)         |
| • [x] Tornozelo                  |
+----------------------------------+

```

### 6.3 Layout de Exportação PDF A4 / PNG

```
+====================================================================+
| [LOGO CLÍNICA]             PROTOCOLO DE AURICULOTERAPIA            |
| Nome da Terapeuta          Paciente: João Silva                    |
| Especialidade              Data: 27/11/2026 | Orelha: Direita      |
+--------------------------------------------------------------------+
|                                                                    |
|                       [ VISTA ANTERIOR ]                           |
|                                                                    |
|    (Interno) Calcâneo ─────────● .--"""--.                         |
|             Tornozelo ──────────●   .-.   \                        |
|                Joelho ───────────●     \   |                       |
|                   Rim ───────────●      |  |●────────── Ombro      |
|                                  |  /   |●─┼─────────── Fígado     |
|                                  |  |  ●───┼─────────── Coração    |
|                                   \    /  ●──────────── Clavícula  |
|                                    '--'                            |
|                                                                    |
|  LEGENDA DE ESTÍMULOS & ORIENTAÇÕES:                               |
|  ● Semente (6)   ◆ Esfera Ouro (2)   ○ Ponto Interno               |
|  Pressionar os pontos 3x ao dia por 30s. Retirar após 5 dias.      |
+--------------------------------------------------------------------+
| Profª. Nome da Terapeuta | WhatsApp: (XX) 99999-9999               |
| E-mail: contato@clinica.com.br | Instagram: @terapeuta.auriculo    |
+====================================================================+

```

## 7. Algoritmos e Detalhes Críticos de Implementação

### 7.1 Algoritmo Anti-Colisão de Rótulos (*Leader Lines*)

Para evitar amontoamento de textos quando vários pontos próximos são marcados:

1. Separe os pontos ativos em **Coluna Esquerda** (`x < 0.5` ou `preferred_label_side === "left"`) e **Coluna Direita** (`x >= 0.5` ou `preferred_label_side === "right"`).

2. Ordene cada coluna em ordem crescente pelo valor original de $y$.

3. Defina o espaçamento vertical mínimo $\Delta y_{\min}$ (ex.: `0.045` normalizado).

4. Execute o passo de relaxamento iterativo:

   * Se $y_{\text{label}}[i] - y_{\text{label}}[i-1] < \Delta y_{\min}$, ajuste $y_{\text{label}}[i] = y_{\text{label}}[i-1] + \Delta y_{\min}$.

   * Se o último item ultrapassar $y > 0.95$, desloque o conjunto proporcionalmente para cima respeitando o limite superior $y \ge 0.05$.

5. Desenhe uma `<polyline>` limpa conectando a coordenada real do ponto $(x_p, y_p)$ até a caixa de texto alinhada na margem esquerda ou direita.

### 7.2 Sincronização Segura PC $\leftrightarrow$ Celular (Merge Inteligente)

Como a aplicação roda localmente e pode ser usada no PC do consultório e no celular:

* Ao importar um arquivo `auriculomap_backup.json` (seja vindo do Google Drive no celular ou da pasta sincronizada no PC), o app **não apaga** o banco local às cegas.

* A função `mergeBackupData(local, incoming)` compara cada paciente e sessão pelo `id` (UUID):

  * Se o `id` só existe no arquivo importado $\rightarrow$ adiciona localmente.

  * Se o `id` existe em ambos $\rightarrow$ mantém a versão com `updated_at` mais recente.

  * O app exibe um badge discreto na barra superior (*"Alterações locais ainda não salvas no backup"*) sempre que houver novos atendimentos desde a última exportação/sincronização.

### 7.3 Exportação PDF, PNG e Envio Direto (Web Share API)

* **PDF / Impressão A4:** Componente `<PrintableSheet />` com regras `@page { size: A4 portrait; margin: 10mm; }` e `@media print`, gerando saída **100% vetorial**.

* **Imagem PNG:** `html-to-image` com `pixelRatio: 2.5` gerando um `Blob` PNG com nome padronizado (`YYYY-MM-DD_NomePaciente_Orelha.png`).

* **Salvamento e Compartilhamento Inteligente:**

  * **No Mobile:** Detecta suporte a `navigator.canShare({ files: [pngFile] })` e abre o menu nativo do Android/iOS para enviar direto no **WhatsApp do paciente** ou salvar direto no **Google Drive** em 1 toque.

  * **No Desktop:** Se a pasta do Google Drive estiver vinculada via *File System Access API*, grava o PNG direto em `AuriculoMap/exports/`; caso contrário, faz o download padrão.

* **Modo Econômico:** Aplica `filter: grayscale(100%) contrast(115%)` somente na imagem base da orelha, mantendo pontos e textos em preto nítido.

### 7.4 Modo de Calibração Visual (`/calibracao`)

* Permite clicar em um ponto do catálogo e clicar/arrastar diretamente sobre o SVG da orelha para gravar suas coordenadas $(x, y)$ com 3 casas decimais.

* Salva imediatamente no `IndexedDB` local e oferece botão **"Exportar `points_catalog.json`"** para manter o arquivo mestre atualizado no Google Drive / repositório.

## 8. Plano de Implementação Faseado (Roadmap para Agente de IA)

Cada fase produz um entregável funcional, testável no navegador (PC e Mobile) e sem dependências de servidor.

### Fase 0: Setup Unificado e Assets

* \[ \] Inicializar projeto único com `Vite + React + TypeScript + Tailwind CSS + vite-plugin-pwa`.

* \[ \] Preparar ilustrações limpas da orelha (`ear_anterior.svg` e `ear_posterior.svg`) com `viewBox="0 0 1000 1400"`.

* \[ \] Criar `public/assets/default_catalog.json` com 25 a 30 pontos essenciais (incluindo os pontos de referência clínica: *Shen Men*, *Ponto Zero*, *Tálamo*, *Rim*, *Fígado*, *Coração*, *Ombro*, *Clavícula*, *Joelho*, *Tornozelo*, *Calcâneo (Interno)*, etc.).

* **Critério de Aceite:** App sobe com `npm run dev`, exibe a orelha responsiva em tela desktop e mobile (375px) e carrega o catálogo JSON.

### Fase 1: Motor de Mapa 2D Interativo + Busca Lateral

* \[ \] Criar `useWorkspaceStore` (`Zustand`) gerenciando pontos ativos, lateralidade (`left`/`right`), face (`anterior`/`posterior`) e estímulos.

* \[ \] Construir `<EarMap2D />` com zoom/pan, marcadores distintos para pontos internos, espelhamento horizontal e linhas-guia (`labelLayout.ts`).

* \[ \] Implementar busca lateral com `Fuse.js` (removendo acentos) + *Bottom Sheet* para telas mobile.

* \[ \] Implementar suporte a **"+ Ponto Livre"** (clique direto na orelha para adicionar ponto customizado com nome livre).

* **Critério de Aceite:** Marcar 6 pontos agrupados no topo da orelha, alternar entre orelha direita e esquerda e conferir legibilidade total no desktop e no celular.

### Fase 2: Ferramenta de Calibração Visual

* \[ \] Implementar rota `/calibracao` para criar, editar e arrastar pontos sobre a imagem da orelha.

* \[ \] Permitir salvar alterações localmente e baixar/importar o arquivo `points_catalog.json`.

* **Critério de Aceite:** Terapeuta ou desenvolvedor consegue calibrar a posição exata dos pontos do seu curso em poucos minutos e exportar o JSON atualizado.

### Fase 3: Persistência *Local-First* (`Dexie.js`) e Sincronização de Arquivos (`.json`)

* \[ \] Configurar `Dexie.js` (`IndexedDB`) com tabelas `profile`, `catalog_points`, `patients` e `sessions`.

* \[ \] Criar telas de **Pacientes / Histórico de Sessões** (com ação de reabrir, editar e **Duplicar invertendo a orelha**) e **Protocolos Modelo**.

* \[ \] Implementar `fileSyncAdapter.ts` e `mergeUtils.ts`:

  * Exportar e importar `auriculomap_backup.json` e `points_catalog.json` com merge inteligente por UUID + `updated_at`.

  * No PC (Chrome/Edge), suporte opcional a **"Vincular Pasta Local / Google Drive Desktop"** via *File System Access API* para salvar com 1 clique.

  * Banner discreto indicando se há alterações pendentes de backup.

* **Critério de Aceite:** Criar um atendimento no PC, exportar o `.json` para o Drive, abrir o app no celular, importar o `.json`, editar um ponto e sincronizar de volta sem perder dados.

### Fase 4: Exportação Profissional (PDF / PNG) e Instalação PWA

* \[ \] Criar tela de **Configurações da Clínica** (upload de logo salvo localmente em Base64, nome, WhatsApp, Instagram, e-mail, texto padrão de orientações).

* \[ \] Implementar `<PrintableSheet />` com pré-visualização, **Modo Econômico (Escala de Cinza)**, impressão/PDF A4 vetorial e exportação **PNG** com suporte a `Web Share API` (envio direto para WhatsApp/Drive no celular).

* \[ \] Configurar `manifest.json`, ícones e Service Worker (`vite-plugin-pwa`) para funcionamento **100% offline** e instalação nativa no Windows, macOS, Android e iOS.

* \[ \] Publicar os arquivos estáticos em hospedagem gratuita (GitHub Pages ou Cloudflare Pages) para acesso instantâneo via link HTTPS.

* **Critério de Aceite:** O terapeuta instala o app no celular e no PC, cria um protocolo sem internet, imprime o A4 e compartilha o PNG no WhatsApp com qualidade profissional.

### Fase 5 (Opcional): Adaptador de Sync Automático com Google Drive (GIS — Modo Teste)

* \[ \] Criar projeto gratuito no Google Cloud Console em **Modo Teste**, adicionar os 2 e-mails autorizados e gerar um `Client ID` web (zero verificação pública necessária).

* \[ \] Implementar `googleDriveAdapter.ts` usando Google Identity Services (`drive.file`), lendo e gravando automaticamente `points_catalog.json`, `auriculomap_backup.json` e `exports/*.png` na pasta `AuriculoMap/` da conta Google.

* **Critério de Aceite:** Botão "Sincronizar com Google Drive" envia e busca alterações automaticamente entre PC e celular sem lidar manualmente com downloads.

### Fase 6 (V2 — Opcional): Visualizador 3D

* \[ \] Integrar malha 3D leve da orelha (`ear_model.glb` < 2MB) com `@react-three/fiber` carregado via *lazy loading*.

* \[ \] Adicionar controle deslizante de transparência para visualizar pontos internos e posteriores.

* \[ \] Estender `/calibracao` para capturar `coords_3d` via *raycasting* na malha 3D.

## 9. Diretrizes de Prompting para Uso com Agentes de IA

Ao utilizar este arquivo como contexto (`@AURICULOMAP_ARCHITECTURE.md`) em um agente de codificação:

1. **Execução Incremental:** Solicite **uma fase por vez** (ex.: *"Implemente apenas a Fase 0 e as interfaces TypeScript da seção 5"*).

2. **Regras Inegociáveis:**

   * **Zero backend:** Não criar servidores Node/Express/Python; toda lógica roda no navegador.

   * **100% TypeScript estrito** (`strict: true`).

   * **Coordenadas normalizadas** sempre no intervalo `[0.0, 1.0]`.

   * **Design Mobile-First:** Testar layout em `375px` (celular) e `1440px` (desktop).

   * **Desacoplamento de Armazenamento:** Componentes de tela nunca acessam arquivos ou APIs do Google diretamente — sempre via `storageAdapter.ts` / `Dexie.js`.

3. **Teste de Estresse Visual:** Sempre validar o algoritmo de linhas-guia (`labelLayout.ts`) e o `<PrintableSheet />` com um cenário de teste de **6 pontos muito próximos** (ex.: *Calcâneo*, *Tornozelo*, *Joelho*, *Quadril*, *Ciático*, *Shen Men*) para assegurar legibilidade impecável.

## 10. Riscos Técnicos e Mitigações

| Risco | Impacto | Mitigação | 
| ----- | ----- | ----- | 
| **Limpeza acidental de dados do navegador (perda do IndexedDB)** | Alto | Implementar indicador visual persistente de *"Backup pendente"* após alterações + exportação em 1 clique para a pasta do Google Drive (Nível 1) ou sync via GIS (Nível 2). | 
| **Uso simultâneo nos 2 dispositivos gerar sobrescrita** | Médio | Usar UUID v4 para todos os registros e merge por `updated_at` (`mergeUtils.ts`) em vez de substituir o banco inteiro. | 
| **Imprecisão anatômica dos pontos iniciais** | Alto | Construir o *Modo Calibração* logo na Fase 2 para o próprio terapeuta ajustar os pontos visualmente. | 
| **Expiração de login semanal no Google Drive Modo Teste (se adotar Fase 5)** | Baixo | Manter o app 100% funcional offline via `IndexedDB` e exibir apenas um botão discreto "Reconectar Google" quando necessário. | 
