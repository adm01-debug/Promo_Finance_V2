import { RegrasBloqueioDuplicidadePanel } from './RegrasBloqueioDuplicidadePanel';

/**
 * Aba Anti-Duplicidade das Configurações.
 *
 * O bloqueio real é `avaliar_regras_duplicidade_pagar`, que lê `regras_duplicidade`
 * — exatamente a tabela editada pelo painel abaixo. O card "Motor de
 * Anti-Duplicidade" que existia nesta aba gravava em `configuracoes_duplicidade`,
 * tabela que nenhuma função do banco consulta e que estava com 0 linhas em
 * produção: o usuário salvava critérios, recebia "versionado com sucesso" e nada
 * bloqueava. Foi removido para a tela não prometer bloqueio que não existe.
 */
export function RegrasDuplicidadeTab() {
  return (
    <div className="space-y-6">
      <RegrasBloqueioDuplicidadePanel />
    </div>
  );
}
