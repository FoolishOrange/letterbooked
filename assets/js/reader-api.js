/**
 * EntreLinhas / LoreShelf - Comunicação com o JSON Server (Leitores)
 * Responsável pelas requisições GET e POST no endpoint /readers
 */

const READERS_API_URL = "http://localhost:3000/readers";

/**
 * Busca todos os leitores cadastrados na API fake (JSON Server).
 */
async function getReaders() {
  try {
    const response = await fetch(READERS_API_URL);

    if (!response.ok) {
      throw new Error(`Erro HTTP ${response.status} ao carregar os leitores.`);
    }

    return await response.json();
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error(
        "JSON Server indisponível em http://localhost:3000. Inicie o servidor local com 'npm run db'."
      );
    }
    throw error;
  }
}

/**
 * Envia um novo leitor para a API fake (JSON Server) via POST.
 */
async function createReader(readerData) {
  try {
    const response = await fetch(READERS_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(readerData)
    });

    if (!response.ok) {
      throw new Error(`Erro HTTP ${response.status} ao cadastrar o leitor.`);
    }

    return await response.json();
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error(
        "Não foi possível conectar ao JSON Server (http://localhost:3000). Execute 'npm run db' para salvar cadastros."
      );
    }
    throw error;
  }
}
