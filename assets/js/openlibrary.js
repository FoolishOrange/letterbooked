
const OPEN_LIBRARY_URL = "https://openlibrary.org/search.json";
const DB_URL = "http://localhost:3000";
const TEST_USER_ID = 1;

const booksGrid = document.getElementById("books-grid");
const searchInput = document.getElementById("main-search-input");
const searchButton = document.getElementById("api-search-btn");
const catalogStatus = document.getElementById("catalog-status");
const clearButton = document.getElementById("clear-search-btn");

let currentBooks = [];

function escapeHTML(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

// Pesquisa na Open Library
async function searchBooks(query) {
  query = query.trim();

  if (!query) {
    catalogStatus.textContent = "Digite um título ou autor para pesquisar.";
    booksGrid.innerHTML = "";
    return;
  }

  catalogStatus.textContent = "Buscando livros...";
  booksGrid.innerHTML = "";

  try {
    const params = new URLSearchParams({
      q: query,
      fields: "key,title,author_name,first_publish_year,cover_i,isbn",
      limit: "20"
    });

    const response = await fetch(`${OPEN_LIBRARY_URL}?${params}`);

    if (!response.ok) {
      throw new Error("Falha na pesquisa da Open Library.");
    }

    const data = await response.json();

    currentBooks = (data.docs || []).filter(book => book.title);

    renderBooks(currentBooks);

    catalogStatus.textContent =
      `${currentBooks.length} resultados encontrados para "${query}".`;

  } catch (error) {
    console.error(error);
    catalogStatus.textContent =
      "Erro ao carregar livros. Verifique sua conexão e tente novamente.";
  }
}

// Retorna a URL da capa quando disponível
function getBookCover(book) {
  if (book.cover_i && /^\d+$/.test(String(book.cover_i))) {
    return `https://covers.openlibrary.org/b/id/${book.cover_i}-M.jpg`;
  }

  return null;
}

// Renderiza os resultados no catálogo
function renderBooks(books) {
  booksGrid.innerHTML = "";

  books.forEach(book => {
    const title = escapeHTML(book.title || "Título desconhecido");
    const author = escapeHTML(book.author_name?.[0] || "Autor desconhecido");
    const year = escapeHTML(book.first_publish_year || "Não informado");
    const cover = getBookCover(book);

    const bookCard = document.createElement("div");
    bookCard.className = "col catalog-book-col";

    bookCard.dataset.title = book.title || "";
    bookCard.dataset.author = book.author_name?.[0] || "";

    const coverHTML = cover
      ? `<img
          src="${cover}"
          alt="Capa de ${title}"
          class="book-cover"
          loading="lazy"
          onerror="this.style.display='none';this.nextElementSibling.style.display='flex'"
        />
        <div class="cover-unavailable" style="display:none">
          <span class="material-symbols-outlined">menu_book</span>
          <span>Capa indisponível</span>
        </div>`
      : `<div class="cover-unavailable">
          <span class="material-symbols-outlined">menu_book</span>
          <span>Capa indisponível</span>
        </div>`;

    bookCard.innerHTML = `
      <article class="book-card sass-card-style sass-card-spacing">
        <div class="book-cover-container">
          <div class="book-cover-wrapper" style="background-color: #3b2c35;">
            ${coverHTML}
            <div class="book-spine-effect"></div>

            <button
              class="btn-floating-fav"
              type="button"
              title="Adicionar aos favoritos"
              aria-label="Adicionar ${title} aos favoritos"
            >
              <span class="material-symbols-outlined">favorite</span>
            </button>
          </div>
        </div>

        <div class="book-card-body">
          <div>
            <h3 class="font-title-book text-dark mb-1">${title}</h3>
            <p class="text-muted-custom small mb-0">${author}</p>
          </div>

          <div>
            <div class="book-meta-footer">
              <span class="d-flex align-items-center gap-1">
                <span class="material-symbols-outlined fs-6">calendar_today</span>
                ${year}
              </span>
            </div>

            <button class="btn btn-outline-custom w-100 mt-3 save-book-btn" type="button">
              Salvar no catálogo
            </button>
          </div>
        </div>
      </article>
    `;

    const favoriteButton = bookCard.querySelector(".btn-floating-fav");
    const saveButton = bookCard.querySelector(".save-book-btn");

    favoriteButton.addEventListener("click", () => {
      saveFavorite(book, favoriteButton);
    });

    saveButton.addEventListener("click", () => {
      saveBookToDatabase(book, saveButton);
    });

    booksGrid.appendChild(bookCard);
  });

  if (books.length === 0) {
    catalogStatus.textContent = "Nenhum livro encontrado.";
  }
}

// Padroniza o formato do livro para nosso banco
function normalizeBook(book) {
  return {
    openLibraryKey: book.key || "",
    title: book.title || "Título desconhecido",
    author: book.author_name?.[0] || "Autor desconhecido",
    cover: getBookCover(book) || "",
    firstPublishYear: book.first_publish_year || null,
    isbn: book.isbn?.[0] || "",
    category: "Não categorizado"
  };
}

// Salva livro no catálogo local
async function saveBookToDatabase(book, button) {
  const normalizedBook = normalizeBook(book);

  if (!normalizedBook.openLibraryKey) {
    button.textContent = "Identificador indisponível";
    return;
  }

  button.disabled = true;

  try {
    const checkResponse = await fetch(
      `${DB_URL}/books?openLibraryKey=${encodeURIComponent(normalizedBook.openLibraryKey)}`
    );

    if (!checkResponse.ok) {
      throw new Error("Erro ao consultar o banco.");
    }

    const existingBooks = await checkResponse.json();

    if (existingBooks.length > 0) {
      button.textContent = "Já está no catálogo";
      return;
    }

    const saveResponse = await fetch(`${DB_URL}/books`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(normalizedBook)
    });

    if (!saveResponse.ok) {
      throw new Error("Não foi possível salvar o livro.");
    }

    button.textContent = "Livro salvo!";
  } catch (error) {
    console.error(error);
    button.textContent = "Erro ao salvar";
  } finally {
    button.disabled = false;
  }
}

// Salva livro nos favoritos do usuário de teste
async function saveFavorite(book, button) {
  const normalizedBook = normalizeBook(book);

  if (!normalizedBook.openLibraryKey) {
    alert("Não foi possível identificar essa obra.");
    return;
  }

  button.disabled = true;

  try {
    const checkResponse = await fetch(
      `${DB_URL}/favorites?userId=${TEST_USER_ID}&openLibraryKey=${encodeURIComponent(normalizedBook.openLibraryKey)}`
    );

    if (!checkResponse.ok) {
      throw new Error("Erro ao consultar favoritos.");
    }

    const favorites = await checkResponse.json();

    if (favorites.length > 0) {
      button.title = "Já está nos favoritos";
      alert("Esse livro já está nos favoritos.");
      return;
    }

    const saveResponse = await fetch(`${DB_URL}/favorites`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        userId: TEST_USER_ID,
        openLibraryKey: normalizedBook.openLibraryKey,
        title: normalizedBook.title,
        author: normalizedBook.author,
        cover: normalizedBook.cover,
        firstPublishYear: normalizedBook.firstPublishYear
      })
    });

    if (!saveResponse.ok) {
      throw new Error("Não foi possível salvar o favorito.");
    }

    button.classList.add("favorited");
    button.title = "Adicionado aos favoritos";
    alert("Livro adicionado aos favoritos!");

  } catch (error) {
    console.error(error);
    alert("Erro ao salvar favorito. Verifique se o JSON Server está funcionando.");
  } finally {
    button.disabled = false;
  }
}

// Pesquisa ao clicar
searchButton.addEventListener("click", () => {
  searchBooks(searchInput.value);
});

// Pesquisa ao pressionar Enter
searchInput.addEventListener("keydown", event => {
  if (event.key === "Enter") {
    searchBooks(searchInput.value);
  }
});

// Limpar pesquisa
clearButton.addEventListener("click", () => {
  searchInput.value = "";
  booksGrid.innerHTML = "";
  catalogStatus.textContent = "Pesquise um livro para começar.";
});

// Pesquisa inicial (usa o texto já presente no input)
searchBooks(searchInput.value);
