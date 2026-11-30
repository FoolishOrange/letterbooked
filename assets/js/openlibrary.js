/**
 * EntreLinhas / LoreShelf - Pesquisa na API Open Library
 * Responsável pela busca, renderização dos cards e integração com favoritos
 */

const OPEN_LIBRARY_URL = "https://openlibrary.org/search.json";

const booksGrid = document.getElementById("books-grid");
const searchInput = document.getElementById("main-search-input");
const searchButton = document.getElementById("api-search-btn");
const catalogStatus = document.getElementById("catalog-status");
const clearButton = document.getElementById("clear-search-btn");
const resultsCountEl = document.getElementById("results-count");
const resultsTotalEl = document.getElementById("results-total");
const activeSearchTermEl = document.getElementById("active-search-term");
const loadMoreButton = document.getElementById("load-more-btn");

const PAGE_SIZE = 20;
let currentBooks = [];
let currentQuery = "";
let currentOffset = 0;
let totalFound = 0;
let isLoading = false;
let activeRequestController = null;
let searchRequestId = 0;

/**
 * Retorna a URL da capa quando disponível na Open Library
 */
function getBookCover(book) {
  if (book && book.cover_i && /^\d+$/.test(String(book.cover_i))) {
    return `https://covers.openlibrary.org/b/id/${book.cover_i}-M.jpg`;
  }
  return null;
}

/**
 * Converte um item retornado pela pesquisa da Open Library para o padrão de favoritos
 */
function toFavoriteBookObject(book) {
  const workKey = normalizeWorkKey(book.key || "");
  return {
    key: workKey,
    title: String(book.title || "Título desconhecido").trim(),
    author: Array.isArray(book.author_name) && book.author_name[0]
      ? String(book.author_name[0]).trim()
      : "Autor desconhecido",
    cover: getBookCover(book) || "",
    year: book.first_publish_year ?? null,
    isbn: Array.isArray(book.isbn) && book.isbn[0] ? String(book.isbn[0]).trim() : ""
  };
}

/**
 * Atualiza a aparência do botão de favorito de um card
 */
function updateCardFavoriteButtonUI(button, bookTitle, favorited) {
  if (!button) return;
  const icon = button.querySelector(".material-symbols-outlined");

  button.classList.toggle("favorited", favorited);
  button.setAttribute("aria-pressed", favorited ? "true" : "false");
  button.title = favorited ? "Remover dos favoritos" : "Adicionar aos favoritos";
  button.setAttribute(
    "aria-label",
    favorited
      ? `Remover ${bookTitle} dos favoritos`
      : `Adicionar ${bookTitle} aos favoritos`
  );

  if (icon) {
    icon.classList.toggle("fill", favorited);
    icon.style.color = favorited ? "var(--color-primary)" : "";
  }
}

/**
 * Atualiza os contadores e o termo ativo exibido na barra de status
 */
function updateSearchMeta(shownCount, totalFound, query) {
  if (resultsCountEl) {
    resultsCountEl.textContent = shownCount;
  }
  if (resultsTotalEl) {
    resultsTotalEl.textContent = totalFound;
  }
  if (activeSearchTermEl) {
    activeSearchTermEl.textContent = query
      ? `Termo ativo: "${query}"`
      : "Nenhum termo ativo";
  }
}

/**
 * Controla a pesquisa inicial, reiniciando a paginação.
 */
async function searchBooks(query) {
  if (!booksGrid || !catalogStatus) return;

  const trimmedQuery = String(query || "").trim();

  if (!trimmedQuery) {
    if (activeRequestController) activeRequestController.abort();
    searchRequestId++;
    isLoading = false;
    currentQuery = "";
    currentBooks = [];
    currentOffset = 0;
    totalFound = 0;
    catalogStatus.textContent = "Digite um título ou autor para pesquisar.";
    booksGrid.innerHTML = "";
    updateSearchMeta(0, 0, "");
    updateLoadMoreButton();
    return;
  }

  if (activeRequestController) activeRequestController.abort();

  currentQuery = trimmedQuery;
  currentBooks = [];
  currentOffset = 0;
  totalFound = 0;
  booksGrid.innerHTML = "";
  updateSearchMeta(0, 0, trimmedQuery);
  const requestId = ++searchRequestId;

  await fetchBooksPage(0, false, requestId);
}


/**
 * Busca um bloco de resultados usando limit e offset.
 * append=true adiciona os novos livros aos cards existentes.
 */
async function fetchBooksPage(offset, append, requestId = searchRequestId) {
  if (!booksGrid || !catalogStatus || !currentQuery) return;
  if (append && isLoading) return;

  activeRequestController = new AbortController();
  const requestController = activeRequestController;
  isLoading = true;
  if (loadMoreButton) loadMoreButton.disabled = true;
  catalogStatus.textContent = append
    ? "Carregando mais livros..."
    : "Buscando livros...";

  try {
    const params = new URLSearchParams({
      q: currentQuery,
      fields: "key,title,author_name,first_publish_year,cover_i,isbn",
      limit: String(PAGE_SIZE),
      offset: String(offset)
    });

    const response = await fetch(`${OPEN_LIBRARY_URL}?${params}`, {
      signal: requestController.signal
    });

    if (!response.ok) {
      throw new Error(`Falha na pesquisa da Open Library (HTTP ${response.status}).`);
    }

    const data = await response.json();

    // Ignora respostas de pesquisas antigas, caso o usuário pesquise novamente antes da resposta.
    if (requestId !== searchRequestId) return;

    const receivedDocs = Array.isArray(data.docs) ? data.docs : [];
    const validBooks = receivedDocs.filter((book) => book.title && book.key);

    // A API pode retornar totalFound em snake_case ou camelCase, dependendo da versão.
    const reportedTotal = Number(data.num_found ?? data.numFound);
    totalFound = Number.isFinite(reportedTotal) && reportedTotal >= 0
      ? reportedTotal
      : offset + receivedDocs.length;

    currentOffset = offset + receivedDocs.length;
    currentBooks = append
      ? currentBooks.concat(validBooks)
      : validBooks;

    renderBooks(validBooks, append);
    updateSearchMeta(currentBooks.length, totalFound, currentQuery);

    if (currentBooks.length > 0) {
      catalogStatus.textContent = `Exibindo ${currentBooks.length} de ${totalFound} resultados para "${currentQuery}".`;
    } else {
      catalogStatus.textContent = `Nenhum livro encontrado para "${currentQuery}".`;
    }

    updateLoadMoreButton();
  } catch (error) {
    if (error.name === "AbortError") return;
    console.error("Erro na pesquisa Open Library:", error);

    if (requestId === searchRequestId) {
      catalogStatus.textContent = append
        ? "Não foi possível carregar mais livros. Tente novamente."
        : "Erro ao carregar livros. Verifique sua conexão e tente novamente.";
      updateLoadMoreButton();
    }
  } finally {
    if (requestId === searchRequestId) {
      isLoading = false;
      activeRequestController = null;
      if (loadMoreButton) loadMoreButton.disabled = false;
      updateLoadMoreButton();
    }
  }
}


/**
 * Atualiza visibilidade e estado do botão Carregar Mais.
 */
function updateLoadMoreButton() {
  if (!loadMoreButton) return;

  const hasMore = currentBooks.length > 0 && currentOffset < totalFound;
  loadMoreButton.hidden = !hasMore;
  loadMoreButton.disabled = isLoading || !hasMore;

  const buttonText = loadMoreButton.querySelector(".load-more-text");
  if (buttonText) {
    buttonText.textContent = isLoading ? "Carregando..." : "Carregar Mais Obras";
  }
}


/**
 * Renderiza os cards dos resultados no catálogo
 */
function renderBooks(books, append = false) {
  if (!booksGrid) return;
  if (!append) booksGrid.innerHTML = "";

  books.forEach((book) => {
    const bookData = toFavoriteBookObject(book);
    const title = escapeHTML(bookData.title);
    const author = escapeHTML(bookData.author);
    const year = escapeHTML(bookData.year || "Não informado");
    const cover = getBookCover(book);
    const favorited = isFavorite(bookData.key);
    const detailsURL = `detalhes.html?key=${encodeURIComponent(bookData.key)}`;

    const bookCard = document.createElement("div");
    bookCard.className = "col catalog-book-col";
    bookCard.dataset.title = bookData.title;
    bookCard.dataset.author = bookData.author;
    bookCard.dataset.bookKey = bookData.key;

    const coverHTML = cover
      ? `<img
          src="${escapeHTML(cover)}"
          alt="Capa de ${title}"
          class="book-cover-img"
          loading="lazy"
        >
        <div class="cover-unavailable d-none flex-column align-items-center justify-content-center h-100 text-white-50 p-3 text-center">
          <span class="material-symbols-outlined fs-1 mb-1">menu_book</span>
          <span class="small">Capa indisponível</span>
        </div>`
      : `<div class="cover-unavailable d-flex flex-column align-items-center justify-content-center h-100 text-white-50 p-3 text-center">
          <span class="material-symbols-outlined fs-1 mb-1">menu_book</span>
          <span class="small">Capa indisponível</span>
        </div>`;

    bookCard.innerHTML = `
      <article class="book-card sass-card-style sass-card-spacing h-100 d-flex flex-column">
        <div class="book-cover-container">
          <div class="book-cover-wrapper rounded-2" style="background-color: #3b2c35;">
            <a href="${detailsURL}" class="d-block w-100 h-100 text-decoration-none" aria-label="Ver detalhes de ${title}">
              ${coverHTML}
            </a>
            <div class="book-spine-effect"></div>

            <button
              class="btn-floating-fav${favorited ? " favorited" : ""}"
              type="button"
              data-book-key="${escapeHTML(bookData.key)}"
              title="${favorited ? "Remover dos favoritos" : "Adicionar aos favoritos"}"
              aria-label="${favorited ? "Remover" : "Adicionar"} ${title} ${favorited ? "dos" : "aos"} favoritos"
              aria-pressed="${favorited ? "true" : "false"}"
            >
              <span class="material-symbols-outlined${favorited ? " fill" : ""}"${favorited ? ' style="color: var(--color-primary);"' : ""}>favorite</span>
            </button>
          </div>
        </div>

        <div class="book-card-body">
          <div>
            <h3 class="font-title-book text-dark mb-1">
              <a href="${detailsURL}" class="text-decoration-none text-dark">${title}</a>
            </h3>
            <p class="text-muted-custom small mb-0">${author}</p>
          </div>

          <div>
            <div class="book-meta-footer">
              <span class="d-flex align-items-center gap-1">
                <span class="material-symbols-outlined fs-6">calendar_today</span>
                ${year}
              </span>
            </div>

            <a class="btn btn-outline-custom w-100 mt-3 d-inline-flex align-items-center justify-content-center gap-1 text-decoration-none" href="${detailsURL}">
              <span>Ver detalhes</span>
              <span class="material-symbols-outlined fs-6">arrow_forward</span>
            </a>
          </div>
        </div>
      </article>
    `;

    const imgEl = bookCard.querySelector("img.book-cover-img");
    if (imgEl) {
      imgEl.addEventListener("error", () => {
        imgEl.classList.add("d-none");
        const fallback = imgEl.nextElementSibling;
        if (fallback) {
          fallback.classList.remove("d-none");
          fallback.classList.add("d-flex");
        }
      });
    }

    const favoriteButton = bookCard.querySelector(".btn-floating-fav");
    favoriteButton.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();

      const nowFavorited = toggleFavorite(bookData);
      updateCardFavoriteButtonUI(favoriteButton, bookData.title, nowFavorited);
    });

    booksGrid.appendChild(bookCard);
  });
}

/**
 * Re-sincroniza os corações dos cards já renderizados com o localStorage
 */
function syncRenderedFavoriteButtons() {
  if (!booksGrid) return;

  booksGrid.querySelectorAll(".btn-floating-fav").forEach((button) => {
    const key = button.getAttribute("data-book-key") || "";
    const col = button.closest(".catalog-book-col");
    const title = col ? col.dataset.title || "Livro" : "Livro";
    updateCardFavoriteButtonUI(button, title, isFavorite(key));
  });
}

// Evento do botão Carregar Mais
if (loadMoreButton) {
  loadMoreButton.addEventListener("click", () => {
    if (!isLoading && currentQuery && currentOffset < totalFound) {
      fetchBooksPage(currentOffset, true);
    }
  });
}

// Eventos de busca
if (searchButton && searchInput) {
  searchButton.addEventListener("click", () => {
    searchBooks(searchInput.value);
  });

  searchInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      searchBooks(searchInput.value);
    }
  });
}

if (clearButton && searchInput && booksGrid && catalogStatus) {
  clearButton.addEventListener("click", () => {
    searchInput.value = "";
    searchInput.focus();
    booksGrid.innerHTML = "";
    if (activeRequestController) activeRequestController.abort();
    currentBooks = [];
    currentQuery = "";
    currentOffset = 0;
    totalFound = 0;
    searchRequestId++;
    catalogStatus.textContent = "Pesquise um livro para começar.";
    updateSearchMeta(0, 0, "");
    updateLoadMoreButton();
  });
}

// Sincroniza favoritos ao voltar pelo histórico ou alterar em outra aba
window.addEventListener("pageshow", () => {
  updateHeaderBadge(getFavorites().length);
  syncRenderedFavoriteButtons();
});

window.addEventListener("storage", (event) => {
  if (event.key === STORAGE_KEY_FAVS) {
    syncRenderedFavoriteButtons();
  }
});

// Inicializa o botão de paginação oculto
updateLoadMoreButton();

// Pesquisa inicial (prioriza parâmetro ?q= da URL quando informado)
document.addEventListener("DOMContentLoaded", () => {
  if (!searchInput) return;

  const urlQuery = new URLSearchParams(window.location.search).get("q");
  if (urlQuery && urlQuery.trim()) {
    searchInput.value = urlQuery.trim();
  }

  if (searchInput.value.trim()) {
    searchBooks(searchInput.value);
  } else {
    updateSearchMeta(0, 0, "");
  }
});
