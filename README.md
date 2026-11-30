# LoreShelf (EntreLinhas)

### **Autores:** Leonardo Karpinski de Almeida

O **LoreShelf (EntreLinhas)** é uma aplicação web de biblioteca digital desenvolvida para facilitar a descoberta, pesquisa, consulta detalhada e organização de livros, além do cadastro demonstrativo de perfis de leitores.

A aplicação permite pesquisar obras em tempo real na API pública da **Open Library**, visualizar detalhes bibliográficos dinâmicos, gerenciar uma estante pessoal de favoritos com persistência em **`localStorage`** e cadastrar leitores com validação HTML5 nativa, expressões regulares (Regex), **jQuery**, **jQuery Mask Plugin** e integração com **JSON Server**.

---

## 📚 Documentação do Projeto

Para entender as regras de negócio, o escopo e a arquitetura técnica da aplicação, consulte os documentos abaixo:

- [📄 Product Requirements Document (PRD)](./docs/prd.md) — Visão geral do projeto, escopo, atores e histórias de usuário.
- [🛠️ Especificação Técnica (Tech Spec)](./docs/architecture.md) — Diagrama de entidades e relacionamentos (DER), dicionário de dados e especificações técnicas.
- [🎨 Design System](./docs/design-system.md) — Identidade visual, cores, tipografia e padrões de componentes.

## 🎨 Design

- [🎨 Design System](./docs/design-system.md) — Identidade visual e padrões de componentes.
- [🖼️ Protótipo no Stitch](https://www.figma.com/design/29LHHCBpiJoam519z6mPCp/Untitled?node-id=0-1&t=xuUvfzdn3ary8XWl-1) — Protótipo das telas da aplicação.

## 🌐 Site em Produção (GitHub Pages)

> **Status:** Ainda não publicado. O projeto está configurado para execução local e ainda não possui URL de deploy publicada no GitHub Pages.  
> **Importante:** Quando publicado no GitHub Pages, as funcionalidades que consomem a API pública Open Library e o `localStorage` funcionam normalmente, porém o cadastro/listagem de leitores depende do **JSON Server** executado localmente (`http://localhost:3000`). Caso o servidor local esteja desligado, a aplicação exibe aviso ao usuário sem quebrar as demais páginas.

---

## 💻 Tecnologias Utilizadas

- **HTML5** — Estrutura semântica das páginas e validação nativa de formulários (`required`, `type`, `minlength`, `maxlength`, `min`, `max`, `pattern`).
- **Sass (SCSS)** — Pré-processamento CSS com variáveis, mixins e funções (`assets/scss/main.scss`).
- **Bootstrap 5.3.8** — Grid responsivo, componentes e utilitários (`assets/css/bootstrap.css`).
- **JavaScript (ES6+)** — Modularização da lógica, consumo de APIs com `fetch` / `async` / `await`, Expressões Regulares (`RegExp`) e `Constraint Validation API`.
- **jQuery 3.8.0** — Manipulação dinâmica do DOM, eventos, contadores em tempo real e animações de feedback.
- **jQuery Mask Plugin 1.14.16** — Máscara dinâmica de telefone brasileiro (DDD + 8 ou 9 dígitos) no formulário de cadastro.
- **Web Storage API (`localStorage`)** — Persistência local da estante de favoritos na chave `entrelinhas_favorite_books`.
- **Open Library API** — API pública real para pesquisa de livros (`/search.json`), detalhes de obras (`/works/{id}.json`), autores e edições.
- **JSON Server 0.17.4** — API REST local simulada utilizando `db.json` para persistência (`POST`) e listagem (`GET`) de leitores em `http://localhost:3000/readers`.
- **Node.js e NPM** — Gerenciamento de dependências e scripts de execução.

---

## ✨ Funcionalidades Implementadas

- **Explorar e Pesquisar Livros (`src/code/index.html` e `src/code/explorar.html`):**
  - Busca assíncrona na Open Library API com estados de carregamento, contagem de resultados, tratamento de erros e limpeza da pesquisa.
  - Botão de favorito sincronizado por identificador único (`key`) com o `localStorage`.
- **Detalhes Dinâmicos da Obra (`src/code/detalhes.html`):**
  - Carregamento dinâmico via parâmetro `?key=/works/...`, exibição de capa, autores, sinopse, especificações da edição (páginas, publicação, idioma, editora, ISBN) e outras obras do autor.
- **Estante de Favoritos (`src/code/favoritos.html`):**
  - Persistência em `localStorage` com `JSON.stringify()` / `JSON.parse()`, migração segura de favoritos antigos, busca interna, exportação em JSON e remoção imediata com atualização de contadores.
- **Cadastro e Listagem de Leitores (`src/code/registro.html`):**
  - Formulário sem armazenamento de senhas com coleta de `input`, `select`, `radio` e múltiplos `checkbox` (gêneros favoritos em array).
  - Validação HTML5 nativa combinada com `setCustomValidity()`, `reportValidity()` e Regex para telefone com DDD (`^[1-9][0-9]\d{8,9}$` e formato mascarado).
  - Máscara automática de telefone com **jQuery Mask Plugin** e feedback animado / atualização de UI com **jQuery**.
  - Envio (`POST`) e listagem dinâmica (`GET`) integrados ao JSON Server (`/readers`), com tratamento amigável caso o servidor local esteja desligado.

---

## 🗂️ Organização Modular dos Scripts (`assets/js/`)

- `assets/js/main.js` — Sistema central de favoritos (`localStorage`), badges do cabeçalho, notificações Toast e utilitários compartilhados (`escapeHTML`).
- `assets/js/openlibrary.js` — Pesquisa na API Open Library e renderização dos cards do catálogo.
- `assets/js/book-details.js` — Leitura de `?key=`, consumo dos endpoints de obra/autores/edições da Open Library e renderização de detalhes.
- `assets/js/reader-api.js` — Comunicação isolada (`GET` e `POST`) com o JSON Server em `http://localhost:3000/readers`.
- `assets/js/reader-register.js` — Validação nativa e por Regex, configuração do jQuery + jQuery Mask Plugin, coleta dos dados e renderização dinâmica da lista de leitores.

---

## 🌐 Site em Produção (GitHub Pages)

O projeto está publicado no GitHub Pages e pode ser acessado pelo link:

**[Acessar LoReShelf](https://foolishorange.github.io/letterbooked/)**

O catálogo de livros utiliza a API pública Open Library, enquanto os favoritos são armazenados localmente no navegador por meio do `localStorage`.

O cadastro e a listagem de leitores utilizam o JSON Server, executado localmente. Por esse motivo, essas funcionalidades dependem da inicialização do servidor local e não estão disponíveis para visitantes que acessam somente a versão publicada.

---

## 💻 Instalação e Execução Local

### 1. Pré-requisitos

Antes de iniciar, instale:

- [Node.js (v18 ou superior recomendado)](https://nodejs.org/), que inclui o NPM.
- [Visual Studio Code](https://code.visualstudio.com/).
- Extensão **Live Server** no VS Code.

### 2. Clonar o repositório

Abra um terminal e execute:

```bash
git clone https://github.com/FoolishOrange/letterbooked.git
```

Entre na pasta do projeto:

```bash
cd letterbooked
```

### 3. Instalar as dependências

Na raiz do projeto, execute:

```bash
npm install
```

Esse comando instala as dependências necessárias para executar o projeto, incluindo o JSON Server.

### 4. Iniciar o JSON Server

Abra um terminal no VS Code, na raiz do projeto, e execute:

```bash
npm run db
```

O JSON Server utilizará o arquivo `db.json` como banco de dados local e disponibilizará a API no endereço:

`http://localhost:3000`

**Mantenha esse terminal aberto enquanto estiver utilizando as funcionalidades de cadastro e listagem de leitores.**

### 5. Executar o site com Live Server

Com o JSON Server funcionando, abra o projeto no Visual Studio Code.

Localize o arquivo:

`src/code/index.html`

Clique com o botão direito no arquivo e selecione **Open with Live Server**.

O site será aberto no navegador por meio de um servidor local. O Live Server e o JSON Server devem permanecer em execução em terminais separados.

### 6. Páginas da aplicação

Com o Live Server iniciado, acesse as páginas abaixo. Caso a porta utilizada seja diferente de `5500`, ajuste os endereços conforme a porta apresentada pelo Live Server.

- **Catálogo / Explorar livros:** `http://localhost:5500/src/code/index.html`
- **Meus Favoritos:** `http://localhost:5500/src/code/favoritos.html`
- **Detalhes de um livro:** `http://localhost:5500/src/code/detalhes.html?key=%2Fworks%2FOL45804W`
- **Cadastro e Listagem de Leitores:** `http://localhost:5500/src/code/registro.html`
- **API de Leitores (JSON Server):** `http://localhost:3000/readers`

### 7. Verificação de funcionamento

Após iniciar os servidores, verifique:

- [ ] O catálogo de livros carrega e permite realizar pesquisas.
- [ ] A API pública Open Library responde às requisições.
- [ ] A página de detalhes de um livro carrega as informações da obra.
- [ ] É possível adicionar e remover livros dos favoritos.
- [ ] Os favoritos permanecem salvos após atualizar a página.
- [ ] O formulário de cadastro realiza as validações corretamente.
- [ ] Um novo leitor é cadastrado e enviado ao JSON Server.
- [ ] Os leitores cadastrados são exibidos dinamicamente na página.
- [ ] A API JSON Server responde no endereço `http://localhost:3000/readers`.

**Observação:** O JSON Server utiliza o arquivo `db.json` local. Os registros cadastrados durante a execução ficam salvos nesse arquivo, não em um banco de dados online.


### 5. URLs locais necessárias

- **Catálogo / Explorar livros:** `http://localhost:5500/src/code/index.html`
- **Meus Favoritos:** `http://localhost:5500/src/code/favoritos.html`
- **Detalhes do Livro:** `http://localhost:5500/src/code/detalhes.html?key=%2Fworks%2FOL45804W`
- **Cadastro e Lista de Leitores:** `http://localhost:5500/src/code/registro.html`
- **Endpoint JSON Server (Leitores):** `http://localhost:3000/readers`

*(Ajuste a porta `5500` conforme o servidor estático utilizado, como `3001`, `8080` ou a porta do Live Server.)*

---

# ✅ Checklist | Indicadores de Desempenho (ID) dos Resultados de Aprendizagem (RA)

#### RA1 - Utilizar Frameworks CSS para estilização de elementos HTML e criação de layouts responsivos.

- [x] ID 01 - Prototipa interfaces adaptáveis para no mínimo os tamanhos de tela mobile e desktop, usando ferramentas de design tradicionais (Figma, Quant UX ou Sketch) ou IA (Stitch).
- [x] ID 02 - Implementa layout responsivo com Framework CSS (Bootstrap, Materialize, Tailwind + DaisyUI) usando Flexbox ou Grid do próprio framework.
- [x] ID 03 - Implementa layout responsivo com CSS puro, usando Flexbox ou Grid Layout.
- [x] ID 04 - Utiliza componentes prontos de um Framework CSS (ex.: card, button) e componentes JavaScript do framework (ex.: modal, carousel).
- [x] ID 05 - Cria layout fluido usando unidades relativas (vw, vh, %, em, rem) no lugar de unidades fixas (px).
- [x] ID 06 - Aplica um Design System consistente (cores, tipografia, padrões de componentes) em toda a aplicação.
- [x] ID 07 - Utiliza Sass (SCSS) com ou sem framework, aplicando variáveis, mixins e funções para modularizar o código.
- [x] ID 08 - Aplica tipografia responsiva (media queries mobile first) ou tipografia fluida (função clamp() + unidades relativas).
- [x] ID 09 - Aplica técnicas de responsividade de imagens usando CSS (object-fit, containers com unidades relativas).
- [x] ID 10 - Otimiza imagens usando formatos modernos (WebP) e carregamento adaptativo (srcset, picture, ou parâmetros do Cloudinary).

#### RA2 - Realizar tratamento de formulários e aplicar validações customizadas no lado cliente.

- [x] ID 11 - Implementa validação HTML nativa (campos obrigatórios, tipos, limites de caracteres) com mensagens de erro/sucesso no lado cliente.
- [x] ID 12 - Aplica expressões regulares (REGEX) para validações customizadas (telefone com DDD e quantidade apropriada de dígitos, além de formato de e-mail).
- [x] ID 13 - Utiliza elementos de seleção em formulários (checkbox, radio, select) para coleta de dados.
- [x] ID 14 - Implementa leitura e escrita no Web Storage (localStorage/sessionStorage) para persistir dados localmente.

#### RA3 - Aplicar ferramentas para otimização do processo de desenvolvimento web.

- [x] ID 15 - Configura ambiente com Node.js e NPM para gerenciamento de pacotes e dependências.
- [x] ID 16 - Utiliza boas práticas de versionamento no Git/GitHub (branch main ou branches específicos, uso de .gitignore).
- [x] ID 17 - Mantém um README.md padronizado, conforme template da disciplina, com checklist preenchido.
- [x] ID 18 - Organiza arquivos do projeto de forma modular, seguindo padrão de exemplo fornecido.
- [ ] ID 19 - Configura linters e formatadores (ESLint, Prettier) para manter qualidade e padronização do código.

#### RA4 - Aplicar bibliotecas de funções e componentes em JavaScript para aprimorar a interatividade de páginas web.

- [x] ID 20 - Utiliza jQuery para manipulação do DOM e interatividade (eventos, animações, manipulação de elementos).
- [x] ID 21 - Integra e configura um plugin jQuery relevante (jQuery Mask Plugin no campo de telefone).

#### RA5 - Efetuar requisições assíncronas para uma API fake e APIs públicas, permitindo a obtenção e manipulação de dados dinamicamente.

- [x] ID 22 - Realiza requisições assíncronas (`POST`) para uma API fake (JSON Server) para persistir dados de um formulário.
- [x] ID 23 - Realiza requisições assíncronas (`GET`) para uma API fake para exibir dados na página.
- [x] ID 24 - Realiza requisições assíncronas para APIs públicas reais (Open Library), exibindo os dados e tratando erros.
