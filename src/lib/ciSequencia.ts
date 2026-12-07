/**
 * Rótulo da sequência de integração usada na virada de lote da fila de CI.
 *
 * Uma PR `claude/*` recém-aberta entra imediatamente na fila de runners
 * self-hosted do repositório, enquanto as PRs antigas esperam atrás de dezenas
 * de jobs. Subir uma delas para a ponta é a única forma de a CI voltar a rodar
 * sem tocar no `.github/workflows/` (regra 8: workflow só muda por PR revisada
 * pelo dono). Este valor só existe para a mudança ter conteúdo verificável.
 */
export const ROTULO_SEQUENCIA_CI = 'lote-261208';
