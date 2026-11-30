/**
 * EntreLinhas / LoreShelf - Biblioteca Digital
 * Script principal de interatividade nativa e sistema central de favoritos
 */

const STORAGE_KEY_FAVS = "entrelinhas_favorite_books";

document.addEventListener("DOMContentLoaded", () => {
  initFavoritesSystem();

  // A pesquisa estática continua funcionando em páginas que não usam o catálogo da API.
  if (!document.querySelector("[data-api-catalog]")) {
    initSearchAndFilters();
  }

  initPasswordToggles();
  initBootstrapComponents();
});

// Sincroniza contador e lista de favoritos entre abas abertas
window.addEventListener("storage", (event) => {
  if (event.key === STORAGE_KEY_FAVS) {
    const favorites = getFavorites();
    updateHeaderBadge(favorites.length);
    if (document.getElementById("favorites-list-container")) {
      renderFavorites(getCurrentFavoritesSearch());
    }
  }
});

/**
 * Escapa caracteres HTML para evitar injeção ao renderizar dados externos
 */
function escapeHTML(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

/**
 * Sanitiza URLs de imagens/links externos antes de inserir no DOM
 */
function sanitizeImageURL(url) {
  if (typeof url !== "string") return "";
  const trimmed = url.trim();
  if (!trimmed) return "";

  if (trimmed.startsWith("https://") || trimmed.startsWith("http://") || trimmed.startsWith("../../assets/")) {
    return trimmed;
  }

  return "";
}

/**
 * Normaliza o identificador de obra da Open Library (ex: /works/OL45804W)
 */
function normalizeWorkKey(key) {
  if (typeof key !== "string") return "";
  const trimmed = key.trim();
  if (!trimmed) return "";

  const workMatch = trimmed.match(/^(?:\/?works\/)?(OL\d+W)$/i);
  if (workMatch) {
    return `/works/${workMatch[1].toUpperCase()}`;
  }

  return trimmed;
}

/**
 * Padroniza um objeto de livro para armazenamento em favoritos
 */
function normalizeFavoriteBook(rawBook) {
  if (!rawBook || typeof rawBook !== "object") {
    return null;
  }

  const normalizedKey = normalizeWorkKey(rawBook.key || rawBook.openLibraryKey || "");
  const title = String(rawBook.title || "").trim();

  if (!normalizedKey && !title) {
    return null;
  }

  const authorRaw =
    rawBook.author ||
    (Array.isArray(rawBook.author_name) ? rawBook.author_name[0] : "") ||
    "Autor desconhecido";

  const yearRaw = rawBook.year ?? rawBook.firstPublishYear ?? rawBook.first_publish_year ?? null;
  const year = yearRaw !== null && yearRaw !== undefined && String(yearRaw).trim() !== ""
    ? String(yearRaw).trim()
    : null;

  const isbnRaw =
    rawBook.isbn ||
    (Array.isArray(rawBook.isbns) ? rawBook.isbns[0] : "") ||
    "";
  const isbn = Array.isArray(isbnRaw) ? String(isbnRaw[0] || "").trim() : String(isbnRaw).trim();

  const normalized = {
    key: normalizedKey,
    title: title || "Título desconhecido",
    author: String(authorRaw).trim() || "Autor desconhecido",
    cover: sanitizeImageURL(rawBook.cover || ""),
    year,
    isbn
  };

  if (rawBook.isLegacy || !normalizedKey) {
    normalized.isLegacy = true;
  }

  return normalized;
}

/**
 * Busca e valida os favoritos salvos no localStorage (com migração de strings antigas)
 */
function getFavorites() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_FAVS);
    if (!raw) return [];

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    let needsMigrationSave = false;
    const normalizedList = [];
    const seenKeys = new Set();
    const seenLegacyTitles = new Set();

    parsed.forEach((item) => {
      if (typeof item === "string") {
        const legacyTitle = item.trim();
        if (!legacyTitle) {
          needsMigrationSave = true;
          return;
        }
        const lowerTitle = legacyTitle.toLowerCase();
        if (seenLegacyTitles.has(lowerTitle)) {
          needsMigrationSave = true;
          return;
        }
        seenLegacyTitles.add(lowerTitle);
        normalizedList.push({
          key: "",
          title: legacyTitle,
          author: "Favorito antigo",
          cover: "",
          year: null,
          isbn: "",
          isLegacy: true
        });
        needsMigrationSave = true;
        return;
      }

      if (item && typeof item === "object") {
        const normalized = normalizeFavoriteBook(item);
        if (!normalized) {
          needsMigrationSave = true;
          return;
        }

        if (normalized.key) {
          if (seenKeys.has(normalized.key)) {
            needsMigrationSave = true;
            return;
          }
          seenKeys.add(normalized.key);
        } else {
          const lowerTitle = normalized.title.toLowerCase();
          if (seenLegacyTitles.has(lowerTitle)) {
            needsMigrationSave = true;
            return;
          }
          seenLegacyTitles.add(lowerTitle);
        }

        normalizedList.push(normalized);
        return;
      }

      needsMigrationSave = true;
    });

    if (needsMigrationSave) {
      try {
        localStorage.setItem(STORAGE_KEY_FAVS, JSON.stringify(normalizedList));
      } catch (storageError) {
        console.warn("Não foi possível persistir migração de favoritos:", storageError);
      }
    }

    return normalizedList;
  } catch (error) {
    console.error("Erro ao carregar favoritos do localStorage:", error);
    return [];
  }
}

/**
 * Salva a lista de favoritos no localStorage e atualiza os contadores do cabeçalho
 */
function saveFavorites(favorites) {
  const safeList = Array.isArray(favorites) ? favorites : [];
  try {
    localStorage.setItem(STORAGE_KEY_FAVS, JSON.stringify(safeList));
  } catch (error) {
    console.error("Erro ao salvar favoritos no localStorage:", error);
  }
  updateHeaderBadge(safeList.length);
}

/**
 * Atualiza o contador de favoritos no cabeçalho desktop e no menu mobile
 */
function updateHeaderBadge(count) {
  const numericCount = Number.isFinite(Number(count)) ? Number(count) : getFavorites().length;
  const desktopBadge = document.getElementById("nav-fav-badge");
  const mobileBadge = document.getElementById("mobile-nav-fav-badge");

  if (desktopBadge) {
    desktopBadge.textContent = numericCount;
  }

  if (mobileBadge) {
    mobileBadge.textContent = numericCount;
  }
}

/**
 * Verifica se um livro já está favoritado pela sua key Open Library
 */
function isFavorite(bookKey) {
  const normalizedKey = normalizeWorkKey(bookKey);
  if (!normalizedKey) return false;
  return getFavorites().some((book) => book.key === normalizedKey);
}

/**
 * Compara se um item salvo corresponde ao livro informado
 */
function isSameFavoriteBook(savedBook, targetBook) {
  if (!savedBook || !targetBook) return false;

  if (targetBook.key && savedBook.key) {
    return savedBook.key === targetBook.key;
  }

  if (!targetBook.key && !savedBook.key && savedBook.isLegacy) {
    return savedBook.title.toLowerCase() === targetBook.title.toLowerCase();
  }

  return false;
}

/**
 * Adiciona ou remove um livro dos favoritos e exibe notificação Toast
 * Retorna true se foi adicionado, false se foi removido
 */
function toggleFavorite(book) {
  const normalizedBook = normalizeFavoriteBook(book);
  if (!normalizedBook) {
    showToast("Não foi possível identificar este livro.", false);
    return false;
  }

  const favorites = getFavorites();
  const exists = favorites.some((fav) => isSameFavoriteBook(fav, normalizedBook));

  let updatedFavorites;
  if (exists) {
    updatedFavorites = favorites.filter((fav) => !isSameFavoriteBook(fav, normalizedBook));
    saveFavorites(updatedFavorites);
    showToast(`"${normalizedBook.title}" removido dos favoritos.`, false);
    return false;
  }

  if (!normalizedBook.key) {
    showToast("Livro sem identificador da Open Library não pode ser adicionado.", false);
    return false;
  }

  updatedFavorites = [...favorites, normalizedBook];
  saveFavorites(updatedFavorites);
  showToast(`"${normalizedBook.title}" adicionado aos favoritos!`, true);
  return true;
}

/**
 * Exibe notificação Toast reutilizável
 */
function showToast(message, isSuccess = true) {
  let toastEl = document.getElementById("global-toast");
  if (!toastEl) {
    toastEl = document.createElement("div");
    toastEl.id = "global-toast";
    toastEl.className = "toast-custom d-none";
    toastEl.setAttribute("role", "status");
    toastEl.setAttribute("aria-live", "polite");

    const iconSpan = document.createElement("span");
    iconSpan.className = "material-symbols-outlined text-warning";
    iconSpan.id = "toast-icon";
    iconSpan.textContent = "favorite";

    const msgSpan = document.createElement("span");
    msgSpan.id = "toast-msg";
    msgSpan.textContent = "Notificação";

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "btn btn-sm text-white p-0 ms-2";
    closeBtn.setAttribute("aria-label", "Fechar");
    closeBtn.addEventListener("click", dismissToast);

    const closeIcon = document.createElement("span");
    closeIcon.className = "material-symbols-outlined fs-6";
    closeIcon.textContent = "close";
    closeBtn.appendChild(closeIcon);

    toastEl.appendChild(iconSpan);
    toastEl.appendChild(msgSpan);
    toastEl.appendChild(closeBtn);
    document.body.appendChild(toastEl);
  }

  const msgEl = document.getElementById("toast-msg");
  const iconEl = document.getElementById("toast-icon");
  if (msgEl) msgEl.textContent = message;
  if (iconEl) iconEl.textContent = isSuccess ? "favorite" : "info";

  toastEl.classList.remove("d-none");

  if (window.toastTimeout) clearTimeout(window.toastTimeout);
  window.toastTimeout = setTimeout(() => {
    dismissToast();
  }, 3500);
}

/**
 * Oculta a notificação Toast
 */
function dismissToast() {
  const toastEl = document.getElementById("global-toast");
  if (toastEl) {
    toastEl.classList.add("d-none");
  }
}

/**
 * Retorna o filtro atual digitado na página de favoritos
 */
function getCurrentFavoritesSearch() {
  const input = document.getElementById("favorites-search-input");
  return input ? input.value.trim() : "";
}

/**
 * Renderiza dinamicamente os livros na página favoritos.html
 */
function renderFavorites(searchFilter = "") {
  const container = document.getElementById("favorites-list-container");
  const emptyState = document.getElementById("favorites-empty-state");
  const countElement = document.getElementById("fav-total-count");

  if (!container) return;

  const favorites = getFavorites();

  if (countElement) {
    countElement.textContent = favorites.length;
  }

  updateHeaderBadge(favorites.length);
  container.innerHTML = "";

  if (emptyState) {
    emptyState.classList.toggle("d-none", favorites.length > 0);
  }

  if (favorites.length === 0) {
    return;
  }

  const normalizedFilter = String(searchFilter || "").toLowerCase().trim();
  const filteredFavorites = normalizedFilter
    ? favorites.filter((book) => {
        const titleMatch = (book.title || "").toLowerCase().includes(normalizedFilter);
        const authorMatch = (book.author || "").toLowerCase().includes(normalizedFilter);
        return titleMatch || authorMatch;
      })
    : favorites;

  if (filteredFavorites.length === 0) {
    const noMatchCol = document.createElement("div");
    noMatchCol.className = "col-12 text-center py-4";
    noMatchCol.innerHTML = `
      <p class="text-muted-custom mb-0">
        Nenhum livro encontrado nos seus favoritos para "${escapeHTML(searchFilter)}".
      </p>
    `;
    container.appendChild(noMatchCol);
    return;
  }

  filteredFavorites.forEach((book) => {
    const safeCover = sanitizeImageURL(book.cover);
    const safeTitle = escapeHTML(book.title);
    const safeAuthor = escapeHTML(book.author || "Autor desconhecido");
    const safeYear = book.year ? escapeHTML(book.year) : "";
    const hasKey = Boolean(book.key);

    const detailsURL = hasKey
      ? `detalhes.html?key=${encodeURIComponent(book.key)}`
      : `index.html?q=${encodeURIComponent(book.title)}`;

    const coverHTML = safeCover
      ? `<img
          src="${escapeHTML(safeCover)}"
          alt="Capa de ${safeTitle}"
          class="book-cover-img"
          loading="lazy"
        >
        <div class="cover-unavailable d-none flex-column align-items-center justify-content-center h-100 text-white-50 p-2 text-center">
          <span class="material-symbols-outlined fs-2">menu_book</span>
        </div>`
      : `<div class="cover-unavailable d-flex flex-column align-items-center justify-content-center h-100 text-white-50 p-2 text-center">
          <span class="material-symbols-outlined fs-2">menu_book</span>
        </div>`;

    const badgeLabel = book.isLegacy || !hasKey ? "FAVORITO ANTIGO" : "FAVORITO";
    const actionLabel = hasKey ? "Ver detalhes" : "Buscar obra";
    const actionIcon = hasKey ? "arrow_forward" : "search";

    const card = document.createElement("div");
    card.className = "col-12 col-lg-6 fav-item-card";

    card.innerHTML = `
      <article class="card h-100 border rounded-3 p-3 bg-white shadow-sm">
        <div class="row g-3 align-items-center h-100">
          <div class="col-4 col-sm-3">
            <div class="book-cover-container rounded-2">
              <div class="book-cover-wrapper rounded-2" style="background-color: #3b2c35;">
                ${coverHTML}
                <div class="book-spine-effect"></div>
              </div>
            </div>
          </div>

          <div class="col-8 col-sm-9 d-flex flex-column justify-content-between h-100">
            <div>
              <div class="d-flex justify-content-between align-items-start gap-2 mb-1">
                <span class="badge bg-surface-low border text-dark label-caps">
                  ${badgeLabel}
                </span>

                <button
                  class="btn btn-link text-danger p-0 remove-favorite-btn"
                  type="button"
                  title="Remover dos favoritos"
                  aria-label="Remover ${safeTitle} dos favoritos"
                >
                  <span class="material-symbols-outlined">bookmark_remove</span>
                </button>
              </div>

              <h2 class="font-title-book text-dark mb-1 fs-5">
                ${safeTitle}
              </h2>

              <p class="text-muted-custom small mb-2">
                ${safeAuthor}${safeYear ? ` &bull; ${safeYear}` : ""}
              </p>
            </div>

            <div class="pt-2 border-top d-flex align-items-center justify-content-between gap-2">
              <a
                class="btn btn-sm btn-outline-custom d-inline-flex align-items-center gap-1 text-decoration-none"
                href="${detailsURL}"
              >
                <span>${actionLabel}</span>
                <span class="material-symbols-outlined fs-6">${actionIcon}</span>
              </a>
            </div>
          </div>
        </div>
      </article>
    `;

    const imgEl = card.querySelector("img.book-cover-img");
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

    const removeButton = card.querySelector(".remove-favorite-btn");
    removeButton.addEventListener("click", () => {
      toggleFavorite(book);
      renderFavorites(getCurrentFavoritesSearch());
    });

    container.appendChild(card);
  });
}

/**
 * Inicializa controles auxiliares da página de favoritos (busca local, limpar, exportar)
 */
function initFavoritesPageControls() {
  const searchFavInput = document.getElementById("favorites-search-input");
  if (searchFavInput) {
    searchFavInput.addEventListener("input", () => {
      renderFavorites(searchFavInput.value);
    });
  }

  const clearAllBtn = document.getElementById("clear-all-favorites-btn");
  if (clearAllBtn) {
    clearAllBtn.addEventListener("click", () => {
      const favorites = getFavorites();
      if (favorites.length === 0) {
        showToast("Sua estante de favoritos já está vazia.", false);
        return;
      }

      if (confirm("Deseja remover todos os livros da sua estante de favoritos?")) {
        saveFavorites([]);
        if (searchFavInput) searchFavInput.value = "";
        renderFavorites();
        showToast("Todos os favoritos foram removidos.", false);
      }
    });
  }

  const exportBtn = document.getElementById("export-favorites-btn");
  if (exportBtn) {
    exportBtn.addEventListener("click", () => {
      const favorites = getFavorites();
      if (favorites.length === 0) {
        showToast("Adicione livros aos favoritos antes de exportar.", false);
        return;
      }

      const blob = new Blob([JSON.stringify(favorites, null, 2)], {
        type: "application/json"
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "entrelinhas-favoritos.json";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      showToast("Lista de favoritos exportada!");
    });
  }
}

/**
 * Inicializa o sistema de favoritos sincronizado entre todas as páginas
 */
function initFavoritesSystem() {
  const favs = getFavorites();
  updateHeaderBadge(favs.length);

  if (document.getElementById("favorites-list-container")) {
    renderFavorites();
    initFavoritesPageControls();
  }
}

/**
 * Barra de pesquisa e filtros por chip (apenas para páginas sem catálogo da API)
 */
function initSearchAndFilters() {
  const clearBtn = document.getElementById("clear-search-btn");
  const searchInput = document.getElementById("main-search-input");
  const bookCards = document.querySelectorAll(".catalog-book-col");

  if (clearBtn && searchInput) {
    clearBtn.addEventListener("click", () => {
      searchInput.value = "";
      searchInput.focus();
      filterCards("");
    });

    searchInput.addEventListener("input", (e) => {
      filterCards(e.target.value.toLowerCase().trim());
    });
  }

  const chips = document.querySelectorAll(".filter-chip");
  chips.forEach((chip) => {
    chip.addEventListener("click", (e) => {
      e.preventDefault();
      chips.forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");

      const filterCategory = chip.getAttribute("data-filter") || "";
      filterCardsByCategory(filterCategory);
    });
  });

  function filterCards(query) {
    let count = 0;
    bookCards.forEach((col) => {
      const title = (col.getAttribute("data-title") || "").toLowerCase();
      const author = (col.getAttribute("data-author") || "").toLowerCase();
      const cat = (col.getAttribute("data-category") || "").toLowerCase();

      if (!query || title.includes(query) || author.includes(query) || cat.includes(query)) {
        col.style.display = "";
        count++;
      } else {
        col.style.display = "none";
      }
    });

    const resultsCount = document.getElementById("results-count");
    if (resultsCount) resultsCount.textContent = count;
  }

  function filterCardsByCategory(category) {
    let count = 0;
    bookCards.forEach((col) => {
      const cat = (col.getAttribute("data-category") || "").toLowerCase();
      if (!category || category === "all" || cat.includes(category.toLowerCase())) {
        col.style.display = "";
        count++;
      } else {
        col.style.display = "none";
      }
    });

    const resultsCount = document.getElementById("results-count");
    if (resultsCount) resultsCount.textContent = count;
  }
}

/**
 * Alternar visibilidade de senhas nas páginas de login e registro
 */
function initPasswordToggles() {
  document.querySelectorAll(".toggle-password-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetInputId = btn.getAttribute("data-target");
      const input = document.getElementById(targetInputId);
      const icon = btn.querySelector(".material-symbols-outlined");

      if (input) {
        if (input.type === "password") {
          input.type = "text";
          if (icon) icon.textContent = "visibility_off";
        } else {
          input.type = "password";
          if (icon) icon.textContent = "visibility";
        }
      }
    });
  });
}

/**
 * Inicialização de tooltips do Bootstrap
 */
function initBootstrapComponents() {
  if (typeof bootstrap === "undefined" || !bootstrap.Tooltip) return;
  const tooltipTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="tooltip"]'));
  tooltipTriggerList.map((tooltipTriggerEl) => new bootstrap.Tooltip(tooltipTriggerEl));
}
