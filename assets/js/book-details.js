/**
 * EntreLinhas / LoreShelf - Página Dinâmica de Detalhes da Obra
 * Integração com a API de Obras, Autores e Edições da Open Library
 */

const LANGUAGE_LABELS = {
  por: "Português",
  eng: "Inglês",
  spa: "Espanhol",
  fre: "Francês",
  fra: "Francês",
  ger: "Alemão",
  deu: "Alemão",
  ita: "Italiano",
  jpn: "Japonês",
  lat: "Latim",
  rus: "Russo",
  chi: "Chinês",
  zho: "Chinês",
  ara: "Árabe",
  dut: "Holandês",
  nld: "Holandês"
};

let currentDetailBook = null;

document.addEventListener("DOMContentLoaded", () => {
  initBookDetailsPage();
});

window.addEventListener("pageshow", () => {
  if (currentDetailBook) {
    const favBtn = document.getElementById("detail-fav-btn");
    updateDetailFavState(favBtn, isFavorite(currentDetailBook.key));
  }
});

window.addEventListener("storage", (event) => {
  if (event.key === STORAGE_KEY_FAVS && currentDetailBook) {
    const favBtn = document.getElementById("detail-fav-btn");
    updateDetailFavState(favBtn, isFavorite(currentDetailBook.key));
  }
});

/**
 * Valida e normaliza a key de obra da Open Library (/works/OL...W)
 */
function validateOpenLibraryWorkKey(rawKey) {
  if (typeof rawKey !== "string") return null;
  const trimmed = rawKey.trim();
  const match = trimmed.match(/^(?:\/?works\/)?(OL\d+W)$/i);
  if (!match) return null;
  return `/works/${match[1].toUpperCase()}`;
}

/**
 * Valida key de autor da Open Library (/authors/OL...A)
 */
function validateOpenLibraryAuthorKey(rawKey) {
  if (typeof rawKey !== "string") return null;
  const trimmed = rawKey.trim();
  const match = trimmed.match(/^\/authors\/(OL\d+A)$/i);
  if (!match) return null;
  return `/authors/${match[1].toUpperCase()}`;
}

/**
 * Extrai texto de campos da Open Library que podem ser string ou { value: string }
 */
function extractOpenLibraryText(field) {
  if (!field) return "";
  if (typeof field === "string") return field.trim();
  if (typeof field === "object" && typeof field.value === "string") {
    return field.value.trim();
  }
  return "";
}

/**
 * Extrai ano de 4 dígitos quando presente em uma string de data
 */
function extractFourDigitYear(dateStr) {
  if (!dateStr) return null;
  const match = String(dateStr).match(/\b(\d{4})\b/);
  return match ? Number(match[1]) : null;
}

/**
 * Traduz o código de idioma da Open Library para exibição legível
 */
function formatOpenLibraryLanguage(langKey) {
  if (typeof langKey !== "string" || !langKey) return "";
  const code = langKey.replace("/languages/", "").trim().toLowerCase();
  return LANGUAGE_LABELS[code] || code.toUpperCase();
}

/**
 * Controla a exibição dos estados: carregamento, erro ou conteúdo
 */
function setPageState(state, errorMessage = "") {
  const loadingEl = document.getElementById("book-details-loading");
  const errorEl = document.getElementById("book-details-error");
  const errorMsgEl = document.getElementById("book-details-error-message");
  const contentEl = document.getElementById("book-details-content");

  if (loadingEl) loadingEl.classList.toggle("d-none", state !== "loading");
  if (errorEl) errorEl.classList.toggle("d-none", state !== "error");
  if (contentEl) contentEl.classList.toggle("d-none", state !== "ready");

  if (state === "error" && errorMsgEl && errorMessage) {
    errorMsgEl.textContent = errorMessage;
  }
}

/**
 * Busca a obra e resolve redirecionamentos do tipo /type/redirect
 */
async function fetchWorkWithRedirect(workKey) {
  const response = await fetch(`https://openlibrary.org${workKey}.json`);
  if (response.status === 404) {
    throw new Error("NOT_FOUND");
  }
  if (!response.ok) {
    throw new Error("API_ERROR");
  }

  const data = await response.json();

  if (data && data.type && data.type.key === "/type/redirect" && data.location) {
    const redirectedKey = validateOpenLibraryWorkKey(data.location);
    if (redirectedKey && redirectedKey !== workKey) {
      const redirectedResponse = await fetch(`https://openlibrary.org${redirectedKey}.json`);
      if (redirectedResponse.ok) {
        const redirectedData = await redirectedResponse.json();
        return { workKey: redirectedKey, workData: redirectedData };
      }
    }
  }

  return { workKey, workData: data };
}

/**
 * Busca detalhes dos autores vinculados à obra
 */
async function fetchAuthorsDetails(authorsField) {
  if (!Array.isArray(authorsField) || authorsField.length === 0) {
    return [];
  }

  const authorKeys = authorsField
    .map((entry) => validateOpenLibraryAuthorKey(entry?.author?.key || entry?.key || ""))
    .filter(Boolean)
    .slice(0, 5);

  if (authorKeys.length === 0) {
    return [];
  }

  const results = await Promise.allSettled(
    authorKeys.map(async (authorKey) => {
      const res = await fetch(`https://openlibrary.org${authorKey}.json`);
      if (!res.ok) return null;
      const data = await res.json();
      return {
        key: authorKey,
        name: String(data.name || data.personal_name || "").trim(),
        bio: extractOpenLibraryText(data.bio),
        birthDate: data.birth_date ? String(data.birth_date).trim() : "",
        deathDate: data.death_date ? String(data.death_date).trim() : ""
      };
    })
  );

  return results
    .filter((res) => res.status === "fulfilled" && res.value && res.value.name)
    .map((res) => res.value);
}

/**
 * Busca metadados de edições da obra (páginas, editora, idioma, ISBN, capa alternativa)
 */
async function fetchEditionMetadata(workKey) {
  const emptyMeta = {
    pages: null,
    publisher: "",
    language: "",
    isbn: "",
    publishDate: "",
    coverId: null
  };

  try {
    const res = await fetch(`https://openlibrary.org${workKey}/editions.json?limit=15`);
    if (!res.ok) return emptyMeta;

    const data = await res.json();
    const entries = Array.isArray(data.entries) ? data.entries : [];

    for (const edition of entries) {
      if (!emptyMeta.pages && Number.isInteger(edition.number_of_pages) && edition.number_of_pages > 0) {
        emptyMeta.pages = edition.number_of_pages;
      }

      if (!emptyMeta.publisher && Array.isArray(edition.publishers) && edition.publishers.length > 0) {
        const pub = String(edition.publishers[0] || "").trim();
        if (pub) emptyMeta.publisher = pub;
      }

      if (!emptyMeta.language && Array.isArray(edition.languages) && edition.languages.length > 0) {
        const lang = formatOpenLibraryLanguage(edition.languages[0]?.key || "");
        if (lang) emptyMeta.language = lang;
      }

      if (!emptyMeta.isbn) {
        if (Array.isArray(edition.isbn_13) && edition.isbn_13[0]) {
          emptyMeta.isbn = String(edition.isbn_13[0]).trim();
        } else if (Array.isArray(edition.isbn_10) && edition.isbn_10[0]) {
          emptyMeta.isbn = String(edition.isbn_10[0]).trim();
        }
      }

      if (!emptyMeta.publishDate && edition.publish_date) {
        emptyMeta.publishDate = String(edition.publish_date).trim();
      }

      if (!emptyMeta.coverId && Array.isArray(edition.covers)) {
        const validCover = edition.covers.find((id) => Number.isInteger(id) && id > 0);
        if (validCover) emptyMeta.coverId = validCover;
      }
    }

    return emptyMeta;
  } catch (error) {
    console.warn("Não foi possível carregar edições da obra:", error);
    return emptyMeta;
  }
}

/**
 * Busca outras obras do autor principal para a seção relacionada
 */
async function fetchAuthorRelatedWorks(authorKey, currentWorkKey) {
  if (!authorKey) return [];

  try {
    const res = await fetch(`https://openlibrary.org${authorKey}/works.json?limit=6`);
    if (!res.ok) return [];

    const data = await res.json();
    const entries = Array.isArray(data.entries) ? data.entries : [];

    return entries
      .filter((entry) => {
        const entryKey = validateOpenLibraryWorkKey(entry.key || "");
        return entryKey && entryKey !== currentWorkKey && entry.title;
      })
      .slice(0, 4);
  } catch (error) {
    console.warn("Não foi possível carregar obras relacionadas do autor:", error);
    return [];
  }
}

/**
 * Atualiza o botão #detail-fav-btn e o banner de status da estante
 */
function updateDetailFavState(button, favorited) {
  if (button) {
    const icon = button.querySelector(".material-symbols-outlined");
    const label = button.querySelector(".btn-label-text");

    button.classList.toggle("btn-primary-custom", favorited);
    button.classList.toggle("btn-outline-custom", !favorited);
    button.setAttribute("aria-pressed", favorited ? "true" : "false");

    if (icon) {
      icon.textContent = favorited ? "favorite" : "favorite_border";
      icon.classList.toggle("fill", favorited);
    }

    if (label) {
      label.textContent = favorited ? "Favoritado" : "Adicionar aos Favoritos";
    }
  }

  const shelfStatusEl = document.getElementById("detail-shelf-status");
  if (shelfStatusEl) {
    shelfStatusEl.classList.toggle("d-none", !favorited);
  }
}

/**
 * Renderiza a capa do livro na página de detalhes
 */
function renderDetailCover(coverId, title) {
  const coverImg = document.getElementById("detail-cover-img");
  const coverFallback = document.getElementById("detail-cover-unavailable");
  if (!coverImg || !coverFallback) return;

  if (coverId && Number.isInteger(coverId) && coverId > 0) {
    const largeUrl = `https://covers.openlibrary.org/b/id/${coverId}-L.jpg`;
    coverImg.alt = `Capa de ${title}`;
    coverImg.src = largeUrl;
    coverImg.classList.remove("d-none");
    coverFallback.classList.add("d-none");
    coverFallback.classList.remove("d-flex");

    coverImg.onerror = () => {
      coverImg.classList.add("d-none");
      coverFallback.classList.remove("d-none");
      coverFallback.classList.add("d-flex");
    };
  } else {
    coverImg.removeAttribute("src");
    coverImg.classList.add("d-none");
    coverFallback.classList.remove("d-none");
    coverFallback.classList.add("d-flex");
  }
}

/**
 * Renderiza a sinopse / descrição de forma segura usando textContent
 */
function renderDetailDescription(descriptionText) {
  const descContainer = document.getElementById("detail-description");
  if (!descContainer) return;

  descContainer.innerHTML = "";

  if (!descriptionText) {
    const p = document.createElement("p");
    p.className = "text-muted-custom mb-0";
    p.textContent = "Sinopse não informada para esta obra na Open Library.";
    descContainer.appendChild(p);
    return;
  }

  const paragraphs = descriptionText
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean);

  if (paragraphs.length === 0) {
    const p = document.createElement("p");
    p.className = "text-secondary leading-relaxed mb-0";
    p.textContent = descriptionText;
    descContainer.appendChild(p);
    return;
  }

  paragraphs.forEach((paragraphText) => {
    const p = document.createElement("p");
    p.className = "text-secondary leading-relaxed";
    p.style.fontSize = "1.05rem";
    p.style.lineHeight = "1.8";
    p.textContent = paragraphText;
    descContainer.appendChild(p);
  });
}

/**
 * Renderiza assuntos/temas retornados pela API
 */
function renderDetailSubjects(subjects) {
  const topBadgesEl = document.getElementById("detail-subjects-badges");
  const themesSectionEl = document.getElementById("detail-themes-section");
  const themesListEl = document.getElementById("detail-themes-list");

  const validSubjects = Array.isArray(subjects)
    ? subjects.map((s) => String(s || "").trim()).filter(Boolean)
    : [];

  if (topBadgesEl) {
    topBadgesEl.innerHTML = "";
    topBadgesEl.classList.toggle("d-none", validSubjects.length === 0);

    validSubjects.slice(0, 4).forEach((subject) => {
      const badge = document.createElement("span");
      badge.className = "badge bg-surface-low border text-primary-custom label-caps";
      badge.textContent = subject;
      topBadgesEl.appendChild(badge);
    });
  }

  if (themesSectionEl && themesListEl) {
    themesListEl.innerHTML = "";
    themesSectionEl.classList.toggle("d-none", validSubjects.length === 0);

    validSubjects.slice(0, 12).forEach((subject) => {
      const chip = document.createElement("span");
      chip.className = "filter-chip active";
      chip.textContent = subject;
      themesListEl.appendChild(chip);
    });
  }
}

/**
 * Renderiza o bloco "Sobre o Autor" quando há dados disponíveis
 */
function renderAuthorBioSection(authors) {
  const sectionEl = document.getElementById("detail-author-bio-section");
  const nameEl = document.getElementById("detail-author-bio-name");
  const datesEl = document.getElementById("detail-author-bio-dates");
  const textEl = document.getElementById("detail-author-bio-text");

  if (!sectionEl || !nameEl || !datesEl || !textEl) return;

  const primaryAuthor = authors[0];
  if (!primaryAuthor || (!primaryAuthor.bio && !primaryAuthor.birthDate && !primaryAuthor.deathDate)) {
    sectionEl.classList.add("d-none");
    return;
  }

  nameEl.textContent = primaryAuthor.name;

  if (primaryAuthor.birthDate || primaryAuthor.deathDate) {
    const lifespan = [primaryAuthor.birthDate, primaryAuthor.deathDate].filter(Boolean).join(" – ");
    datesEl.textContent = lifespan;
    datesEl.classList.remove("d-none");
  } else {
    datesEl.textContent = "";
    datesEl.classList.add("d-none");
  }

  textEl.textContent = primaryAuthor.bio || "Biografia não informada na Open Library.";
  sectionEl.classList.remove("d-none");
}

/**
 * Renderiza obras relacionadas do mesmo autor
 */
function renderRelatedWorks(works, authorName) {
  const sectionEl = document.getElementById("detail-related-section");
  const gridEl = document.getElementById("detail-related-grid");
  const subtitleEl = document.getElementById("detail-related-subtitle");

  if (!sectionEl || !gridEl) return;

  gridEl.innerHTML = "";

  if (!Array.isArray(works) || works.length === 0) {
    sectionEl.classList.add("d-none");
    return;
  }

  if (subtitleEl) {
    subtitleEl.textContent = authorName
      ? `Outros títulos catalogados de ${authorName}`
      : "Outros títulos do mesmo autor";
  }

  works.forEach((work) => {
    const workKey = validateOpenLibraryWorkKey(work.key || "");
    if (!workKey) return;

    const title = escapeHTML(work.title || "Obra sem título");
    const safeAuthor = escapeHTML(authorName || "Autor desconhecido");
    const detailsURL = `detalhes.html?key=${encodeURIComponent(workKey)}`;
    const validCoverId = Array.isArray(work.covers)
      ? work.covers.find((id) => Number.isInteger(id) && id > 0)
      : null;

    const coverHTML = validCoverId
      ? `<img
          class="book-cover-img"
          src="https://covers.openlibrary.org/b/id/${validCoverId}-M.jpg"
          alt="Capa de ${title}"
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

    const col = document.createElement("div");
    col.className = "col";
    col.innerHTML = `
      <article class="book-card sass-card-style h-100 d-flex flex-column">
        <div class="book-cover-container">
          <div class="book-cover-wrapper rounded-2" style="background-color: #2e3c40;">
            <a href="${detailsURL}" class="d-block w-100 h-100 text-decoration-none">
              ${coverHTML}
            </a>
            <div class="book-spine-effect"></div>
          </div>
        </div>
        <div class="book-card-body">
          <div>
            <h3 class="font-title-book fs-6 text-dark mb-1 text-truncate">${title}</h3>
            <p class="text-muted-custom small mb-0">${safeAuthor}</p>
          </div>
          <a class="btn btn-sm btn-outline-custom w-100 mt-3 text-decoration-none" href="${detailsURL}">
            Ver Detalhes
          </a>
        </div>
      </article>
    `;

    const imgEl = col.querySelector("img.book-cover-img");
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

    gridEl.appendChild(col);
  });

  sectionEl.classList.remove("d-none");
}

/**
 * Inicializa e preenche toda a página dinâmica de detalhes
 */
async function initBookDetailsPage() {
  const rawKey = new URLSearchParams(window.location.search).get("key");
  const workKey = validateOpenLibraryWorkKey(rawKey || "");

  if (!workKey) {
    setPageState(
      "error",
      "Identificador da obra inválido ou não informado na URL. Volte ao catálogo e selecione um livro."
    );
    return;
  }

  setPageState("loading");

  try {
    const { workKey: resolvedWorkKey, workData } = await fetchWorkWithRedirect(workKey);

    const [authorsResult, editionsResult] = await Promise.allSettled([
      fetchAuthorsDetails(workData.authors),
      fetchEditionMetadata(resolvedWorkKey)
    ]);

    const authors = authorsResult.status === "fulfilled" ? authorsResult.value : [];
    const editionMeta = editionsResult.status === "fulfilled"
      ? editionsResult.value
      : { pages: null, publisher: "", language: "", isbn: "", publishDate: "", coverId: null };

    const title = String(workData.title || "Título não informado").trim();
    const authorNames = authors.map((a) => a.name);
    const primaryAuthorName = authorNames[0] || "Autor não informado";
    const authorsDisplay = authorNames.length > 0 ? authorNames.join(", ") : "Autor não informado";

    const workCoverId = Array.isArray(workData.covers)
      ? workData.covers.find((id) => Number.isInteger(id) && id > 0)
      : null;
    const coverId = workCoverId || editionMeta.coverId || null;
    const favoriteCoverUrl = coverId ? `https://covers.openlibrary.org/b/id/${coverId}-M.jpg` : "";

    const publishDateDisplay = String(
      workData.first_publish_date || editionMeta.publishDate || ""
    ).trim();
    const parsedYear = extractFourDigitYear(publishDateDisplay);
    const descriptionText = extractOpenLibraryText(workData.description);

    // Preenche título e breadcrumb
    document.title = `${title} | EntreLinhas`;
    const breadcrumbEl = document.getElementById("detail-breadcrumb-title");
    const titleEl = document.getElementById("detail-title");
    const authorsEl = document.getElementById("detail-authors");
    const openLibraryLinkEl = document.getElementById("detail-openlibrary-link");

    if (breadcrumbEl) breadcrumbEl.textContent = title;
    if (titleEl) titleEl.textContent = title;
    if (authorsEl) {
      authorsEl.textContent = `Por ${authorsDisplay}`;
    }
    if (openLibraryLinkEl) {
      openLibraryLinkEl.href = `https://openlibrary.org${resolvedWorkKey}`;
    }

    // Capa
    renderDetailCover(coverId, title);

    // Especificações da edição
    const pagesEl = document.getElementById("detail-pages");
    const pubDateEl = document.getElementById("detail-publish-date");
    const languageEl = document.getElementById("detail-language");
    const publisherEl = document.getElementById("detail-publisher");
    const isbnEl = document.getElementById("detail-isbn");
    const workKeyEl = document.getElementById("detail-work-key");

    if (pagesEl) pagesEl.textContent = editionMeta.pages ? `${editionMeta.pages} págs` : "Não informado";
    if (pubDateEl) pubDateEl.textContent = publishDateDisplay || "Não informado";
    if (languageEl) languageEl.textContent = editionMeta.language || "Não informado";
    if (publisherEl) publisherEl.textContent = editionMeta.publisher || "Não informado";
    if (isbnEl) isbnEl.textContent = editionMeta.isbn || "Não informado";
    if (workKeyEl) workKeyEl.textContent = resolvedWorkKey;

    // Sinopse, assuntos e biografia do autor
    renderDetailDescription(descriptionText);
    renderDetailSubjects(workData.subjects);
    renderAuthorBioSection(authors);

    // Objeto padrão para o sistema de favoritos
    currentDetailBook = {
      key: resolvedWorkKey,
      title,
      author: primaryAuthorName,
      cover: favoriteCoverUrl,
      year: parsedYear,
      isbn: editionMeta.isbn || ""
    };

    const favBtn = document.getElementById("detail-fav-btn");
    updateDetailFavState(favBtn, isFavorite(resolvedWorkKey));

    if (favBtn) {
      favBtn.addEventListener("click", () => {
        const nowFavorited = toggleFavorite(currentDetailBook);
        updateDetailFavState(favBtn, nowFavorited);
      });
    }

    const shareBtn = document.getElementById("detail-share-btn");
    if (shareBtn) {
      shareBtn.addEventListener("click", async () => {
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(window.location.href);
            showToast("Link do livro copiado!");
          } else {
            showToast("Copie o endereço na barra do navegador.", false);
          }
        } catch {
          showToast("Copie o endereço na barra do navegador.", false);
        }
      });
    }

    setPageState("ready");

    // Carrega obras relacionadas do autor principal em segundo plano
    if (authors[0]?.key) {
      const relatedWorks = await fetchAuthorRelatedWorks(authors[0].key, resolvedWorkKey);
      renderRelatedWorks(relatedWorks, authors[0].name);
    }
  } catch (error) {
    console.error("Erro ao carregar detalhes do livro:", error);
    if (error.message === "NOT_FOUND") {
      setPageState(
        "error",
        "Obra não encontrada na Open Library. Verifique o identificador ou pesquise outro título."
      );
    } else {
      setPageState(
        "error",
        "Não foi possível carregar os detalhes deste livro. Verifique sua conexão e tente novamente."
      );
    }
  }
}

