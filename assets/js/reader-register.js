/**
 * EntreLinhas / LoreShelf - Cadastro de Leitores
 * Validação HTML5 nativa + Regex, jQuery + jQuery Mask Plugin,
 * coleta de dados do formulário e integração com JSON Server.
 */

// Regex para validar apenas dígitos de telefone brasileiro: DDD (11-99) + 8 ou 9 dígitos (10 ou 11 dígitos)
const PHONE_DIGITS_REGEX = new RegExp("^[1-9][0-9]\\d{8,9}$");

// Regex para validar o formato com máscara aplicada pelo jQuery Mask: (DD) 99999-9999 ou (DD) 9999-9999
const PHONE_MASKED_REGEX = /^\([1-9][0-9]\)\s\d{4,5}-\d{4}$/;

// Regex complementar para e-mail válido
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

document.addEventListener("DOMContentLoaded", () => {
  initPhoneMaskPlugin();
  initReaderRegistrationForm();
  initJQueryInteractions();
  loadAndRenderReaders();
});

/**
 * ID 21: Aplica o jQuery Mask Plugin ao campo de telefone (suporta 8 e 9 dígitos)
 */
function initPhoneMaskPlugin() {
  if (typeof window.jQuery === "undefined" || typeof window.jQuery.fn.mask !== "function") {
    return;
  }

  const $phoneInput = window.jQuery("#reg-phone");
  if ($phoneInput.length === 0) return;

  const brazilianPhoneMask = function (val) {
    return val.replace(/\D/g, "").length === 11 ? "(00) 00000-0000" : "(00) 0000-00009";
  };

  const maskOptions = {
    onKeyPress: function (val, e, field, options) {
      field.mask(brazilianPhoneMask.apply({}, arguments), options);
    }
  };

  $phoneInput.mask(brazilianPhoneMask, maskOptions);
}

/**
 * ID 20: Interações reais de interface com jQuery (eventos, DOM e animações)
 */
function initJQueryInteractions() {
  if (typeof window.jQuery === "undefined") return;

  const $ = window.jQuery;

  // Atualiza contador e destaque visual dos gêneros favoritos selecionados
  const updateGenresUI = () => {
    const $checked = $(".genre-checkbox:checked");
    const count = $checked.length;

    $("#genres-selected-counter").text(
      count === 0
        ? "Nenhum gênero selecionado"
        : `${count} gênero(s) selecionado(s)`
    );

    $(".genre-checkbox").each(function () {
      const $label = $(this).closest(".genre-option-card");
      $label.toggleClass("border-warning bg-dark", $(this).is(":checked"));
    });
  };

  $(".genre-checkbox").on("change", updateGenresUI);
  updateGenresUI();

  // Botão de atualização manual da lista de leitores com efeito jQuery
  $("#refresh-readers-btn").on("click", async function () {
    const $btn = $(this);
    $btn.prop("disabled", true);
    await loadAndRenderReaders();
    $btn.prop("disabled", false);
  });
}

/**
 * Exibe mensagem de feedback animada usando jQuery
 */
function showRegisterFeedback(message, type = "success") {
  if (typeof window.jQuery !== "undefined") {
    const $feedback = window.jQuery("#register-feedback");
    const alertClass =
      type === "success"
        ? "alert-success"
        : type === "warning"
          ? "alert-warning"
          : "alert-danger";

    $feedback
      .stop(true, true)
      .hide()
      .removeClass("d-none alert-success alert-warning alert-danger")
      .addClass(alertClass)
      .text(message)
      .fadeIn(250);
    return;
  }

  const feedbackEl = document.getElementById("register-feedback");
  if (!feedbackEl) return;
  feedbackEl.className = `alert ${type === "success" ? "alert-success" : "alert-danger"}`;
  feedbackEl.textContent = message;
}

/**
 * ID 12: Valida telefone com Expressões Regulares (dígitos e formato com DDD)
 */
function validatePhoneInput(phoneInput) {
  if (!phoneInput) return false;

  const rawValue = phoneInput.value.trim();
  const digitsOnly = rawValue.replace(/\D/g, "");

  if (!rawValue) {
    phoneInput.setCustomValidity("Informe o número de telefone com DDD.");
    return false;
  }

  if (!PHONE_DIGITS_REGEX.test(digitsOnly)) {
    phoneInput.setCustomValidity(
      "Telefone inválido. Informe DDD válido (11 a 99) seguido de 8 ou 9 dígitos numéricos."
    );
    return false;
  }

  if (!PHONE_MASKED_REGEX.test(rawValue)) {
    phoneInput.setCustomValidity(
      "Use o formato (DD) 99999-9999 ou (DD) 9999-9999."
    );
    return false;
  }

  phoneInput.setCustomValidity("");
  return true;
}

/**
 * Valida campos de texto, e-mail, meta anual e seleção múltipla de gêneros
 */
function validateNameInput(nameInput) {
  if (!nameInput) return false;
  const value = nameInput.value.trim();

  if (!value) {
    nameInput.setCustomValidity("Por favor, informe seu nome completo.");
    return false;
  }

  if (value.length < 3) {
    nameInput.setCustomValidity("O nome completo deve ter pelo menos 3 caracteres.");
    return false;
  }

  nameInput.setCustomValidity("");
  return true;
}

function validateEmailInput(emailInput) {
  if (!emailInput) return false;
  const value = emailInput.value.trim();

  if (!value) {
    emailInput.setCustomValidity("Por favor, informe seu e-mail.");
    return false;
  }

  if (!EMAIL_REGEX.test(value)) {
    emailInput.setCustomValidity("Informe um endereço de e-mail válido (ex: nome@dominio.com).");
    return false;
  }

  emailInput.setCustomValidity("");
  return true;
}

function validateAnnualGoalInput(goalInput) {
  if (!goalInput) return false;
  const raw = goalInput.value.trim();
  const num = Number(raw);

  if (!raw || Number.isNaN(num)) {
    goalInput.setCustomValidity("Informe sua meta anual de livros (entre 1 e 365).");
    return false;
  }

  if (num < 1 || num > 365) {
    goalInput.setCustomValidity("A meta anual deve estar entre 1 e 365 livros.");
    return false;
  }

  goalInput.setCustomValidity("");
  return true;
}

function validateReaderTypeSelect(selectEl) {
  if (!selectEl) return false;
  if (!selectEl.value) {
    selectEl.setCustomValidity("Selecione o tipo de leitor.");
    return false;
  }
  selectEl.setCustomValidity("");
  return true;
}

function validateReadingGoalRadios(form) {
  const radios = form.querySelectorAll('input[name="readingGoal"]');
  if (radios.length === 0) return true;

  const isAnyChecked = Array.from(radios).some((radio) => radio.checked);
  radios[0].setCustomValidity(
    isAnyChecked ? "" : "Selecione seu principal objetivo de leitura."
  );
  return isAnyChecked;
}

function validateGenreCheckboxes(form) {
  const checkboxes = form.querySelectorAll(".genre-checkbox");
  if (checkboxes.length === 0) return true;

  const checkedCount = Array.from(checkboxes).filter((cb) => cb.checked).length;
  checkboxes[0].setCustomValidity(
    checkedCount > 0 ? "" : "Selecione pelo menos um gênero literário favorito."
  );
  return checkedCount > 0;
}

function validateConfirmationCheckbox(confirmCheckbox) {
  if (!confirmCheckbox) return false;
  confirmCheckbox.setCustomValidity(
    confirmCheckbox.checked
      ? ""
      : "Confirme que os dados informados são válidos para concluir o cadastro."
  );
  return confirmCheckbox.checked;
}

/**
 * Executa todas as validações customizadas antes do envio
 */
function runAllValidations(form) {
  const nameInput = document.getElementById("reg-name");
  const emailInput = document.getElementById("reg-email");
  const phoneInput = document.getElementById("reg-phone");
  const readerTypeSelect = document.getElementById("reg-reader-type");
  const annualGoalInput = document.getElementById("reg-annual-goal");
  const confirmCheckbox = document.getElementById("confirm-valid-data");

  const results = [
    validateNameInput(nameInput),
    validateEmailInput(emailInput),
    validatePhoneInput(phoneInput),
    validateReaderTypeSelect(readerTypeSelect),
    validateAnnualGoalInput(annualGoalInput),
    validateReadingGoalRadios(form),
    validateGenreCheckboxes(form),
    validateConfirmationCheckbox(confirmCheckbox)
  ];

  return results.every(Boolean);
}

/**
 * ID 13: Coleta todos os dados dos controles do formulário (input, select, radio, checkbox)
 */
function collectReaderFormData(form) {
  const name = document.getElementById("reg-name").value.trim();
  const email = document.getElementById("reg-email").value.trim();
  const phone = document.getElementById("reg-phone").value.trim();
  const phoneDigits = phone.replace(/\D/g, "");
  const readerType = document.getElementById("reg-reader-type").value;
  const annualGoal = Number(document.getElementById("reg-annual-goal").value);
  const selectedGoalRadio = form.querySelector('input[name="readingGoal"]:checked');
  const readingGoal = selectedGoalRadio ? selectedGoalRadio.value : "";

  const favoriteGenres = Array.from(
    form.querySelectorAll(".genre-checkbox:checked")
  ).map((checkbox) => checkbox.value);

  const confirmedData = document.getElementById("confirm-valid-data").checked;

  return {
    name,
    email,
    phone,
    phoneDigits,
    readerType,
    annualGoal,
    readingGoal,
    favoriteGenres,
    confirmedData,
    createdAt: new Date().toISOString()
  };
}

/**
 * ID 11 & ID 22: Configura validação em tempo real e envio via POST para o JSON Server
 */
function initReaderRegistrationForm() {
  const form = document.getElementById("reader-register-form");
  if (!form) return;

  const nameInput = document.getElementById("reg-name");
  const emailInput = document.getElementById("reg-email");
  const phoneInput = document.getElementById("reg-phone");
  const readerTypeSelect = document.getElementById("reg-reader-type");
  const annualGoalInput = document.getElementById("reg-annual-goal");
  const confirmCheckbox = document.getElementById("confirm-valid-data");

  // Inicializa mensagens customizadas para grupos de seleção
  validateReadingGoalRadios(form);
  validateGenreCheckboxes(form);

  if (nameInput) nameInput.addEventListener("input", () => validateNameInput(nameInput));
  if (emailInput) emailInput.addEventListener("input", () => validateEmailInput(emailInput));
  if (phoneInput) phoneInput.addEventListener("input", () => validatePhoneInput(phoneInput));
  if (readerTypeSelect) {
    readerTypeSelect.addEventListener("change", () => validateReaderTypeSelect(readerTypeSelect));
  }
  if (annualGoalInput) {
    annualGoalInput.addEventListener("input", () => validateAnnualGoalInput(annualGoalInput));
  }
  if (confirmCheckbox) {
    confirmCheckbox.addEventListener("change", () => validateConfirmationCheckbox(confirmCheckbox));
  }

  form.querySelectorAll('input[name="readingGoal"]').forEach((radio) => {
    radio.addEventListener("change", () => validateReadingGoalRadios(form));
  });

  form.querySelectorAll(".genre-checkbox").forEach((checkbox) => {
    checkbox.addEventListener("change", () => validateGenreCheckboxes(form));
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const customValid = runAllValidations(form);
    const nativeValid = form.reportValidity();

    if (!customValid || !nativeValid) {
      form.classList.add("was-validated");
      showRegisterFeedback(
        "Verifique os campos destacados antes de concluir o cadastro.",
        "danger"
      );
      return;
    }

    const readerData = collectReaderFormData(form);
    const submitBtn = document.getElementById("reg-submit-btn");

    if (submitBtn) submitBtn.disabled = true;

    try {
      await createReader(readerData);

      showRegisterFeedback(
        `Leitor "${readerData.name}" cadastrado com sucesso!`,
        "success"
      );

      if (typeof showToast === "function") {
        showToast(`Cadastro de "${readerData.name}" salvo com sucesso!`);
      }

      form.reset();
      form.classList.remove("was-validated");

      // Reaplica validações iniciais de grupos e atualiza UI do jQuery
      validateReadingGoalRadios(form);
      validateGenreCheckboxes(form);
      if (typeof window.jQuery !== "undefined") {
        window.jQuery(".genre-checkbox").trigger("change");
      }

      await loadAndRenderReaders();
    } catch (error) {
      console.error("Erro ao cadastrar leitor:", error);
      showRegisterFeedback(
        error.message || "Erro ao enviar cadastro para o JSON Server.",
        "warning"
      );
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}

/**
 * ID 23: Busca leitores via GET no JSON Server e renderiza dinamicamente na página
 */
async function loadAndRenderReaders() {
  const listContainer = document.getElementById("readers-list");
  const statusEl = document.getElementById("readers-status");
  const countBadge = document.getElementById("readers-count");

  if (!listContainer || !statusEl) return;

  statusEl.className = "alert alert-light border text-muted-custom mb-3";
  statusEl.textContent = "Carregando leitores cadastrados...";
  listContainer.innerHTML = "";

  try {
    const readers = await getReaders();
    const safeReaders = Array.isArray(readers) ? readers : [];

    if (countBadge) {
      countBadge.textContent = safeReaders.length;
    }

    if (safeReaders.length === 0) {
      statusEl.className = "alert alert-light border text-muted-custom mb-0";
      statusEl.textContent =
        "Nenhum leitor cadastrado ainda. Preencha o formulário acima para adicionar o primeiro leitor.";
      return;
    }

    statusEl.className = "d-none";

    // Exibe do mais recente para o mais antigo
    const orderedReaders = [...safeReaders].reverse();

    orderedReaders.forEach((reader) => {
      const genres = Array.isArray(reader.favoriteGenres) ? reader.favoriteGenres : [];
      const genresHTML = genres.length > 0
        ? genres
            .map(
              (genre) =>
                `<span class="badge bg-surface-low border text-dark me-1 mb-1">${escapeHTML(genre)}</span>`
            )
            .join("")
        : `<span class="text-muted-custom small">Não informado</span>`;

      const col = document.createElement("div");
      col.className = "col-12 col-md-6";

      col.innerHTML = `
        <article class="card h-100 border rounded-3 p-3 bg-surface-low">
          <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
            <div>
              <h3 class="font-title-book fs-5 text-dark mb-0">${escapeHTML(reader.name || "Leitor")}</h3>
              <p class="text-muted-custom small mb-0">${escapeHTML(reader.email || "")}</p>
            </div>
            <span class="badge bg-primary-custom rounded-pill">${escapeHTML(reader.readerType || "Leitor")}</span>
          </div>

          <div class="small text-secondary mb-2">
            <div><strong>Telefone:</strong> ${escapeHTML(reader.phone || "Não informado")}</div>
            <div><strong>Objetivo:</strong> ${escapeHTML(reader.readingGoal || "Não informado")}</div>
            ${reader.annualGoal ? `<div><strong>Meta anual:</strong> ${escapeHTML(reader.annualGoal)} livro(s)</div>` : ""}
          </div>

          <div class="pt-2 border-top mt-auto">
            <span class="d-block small text-muted-custom mb-1">Gêneros favoritos:</span>
            <div>${genresHTML}</div>
          </div>
        </article>
      `;

      listContainer.appendChild(col);
    });

    if (typeof window.jQuery !== "undefined") {
      window.jQuery(listContainer).hide().fadeIn(220);
    }
  } catch (error) {
    console.warn("JSON Server indisponível ao listar leitores:", error);
    if (countBadge) countBadge.textContent = "0";
    statusEl.className = "alert alert-warning mb-0";
    statusEl.textContent =
      error.message ||
      "JSON Server indisponível em http://localhost:3000. Inicie o servidor local com 'npm run db' para visualizar e salvar leitores.";
  }
}

