import assert from "node:assert/strict";
import { test } from "node:test";

import {
  avaliarMigrations,
  lerModelosDoKit,
  migrationsAdicionadasNoPr,
  motivosDdlSilenciado,
  semCopiaLiteralDoKit,
} from "./migration-ddl-silenciado.mjs";

test("migration nova com EXCEPTION ... THEN NULL em volta de CREATE INDEX reprova", () => {
  const sql = `
DO $t$
BEGIN
  CREATE INDEX IF NOT EXISTS idx_x ON public.contas_pagar (empresa_id);
EXCEPTION WHEN undefined_column THEN NULL;
END $t$;`;
  const achados = motivosDdlSilenciado(sql);
  assert.equal(achados.length, 1);
  assert.match(achados[0].motivo, /EXCEPTION/);
  assert.equal(achados[0].linha, 5);
});

test("migration nova com DDL dentro de DO $$ IF EXISTS (...) THEN reprova", () => {
  const sql = `
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='contas_pagar' AND column_name='fornecedor_nome') THEN
        CREATE UNIQUE INDEX IF NOT EXISTS idx_y ON public.contas_pagar (fornecedor_nome);
    END IF;
END $$;`;
  const achados = motivosDdlSilenciado(sql);
  assert.equal(achados.length, 1);
  assert.match(achados[0].motivo, /DO \$\$ IF EXISTS/);
});

test("DDL nu com IF NOT EXISTS aprova", () => {
  const sql = `
CREATE INDEX IF NOT EXISTS idx_transacoes_bancarias_status
  ON public.transacoes_bancarias USING btree (status)
  WHERE status <> 'conciliado';
ANALYZE public.transacoes_bancarias;`;
  assert.deepEqual(motivosDdlSilenciado(sql), []);
});

test("DO $$ que só suspende trigger (caso legítimo de 20261117232000) aprova", () => {
  const sql = `
DO $$
BEGIN
  ALTER TABLE public.contas_pagar DISABLE TRIGGER trg_validar_duplicidade_pagar;
  UPDATE public.contas_pagar SET status = 'cancelado' WHERE id IN (SELECT id FROM dupes);
  ALTER TABLE public.contas_pagar ENABLE TRIGGER trg_validar_duplicidade_pagar;
END $$;`;
  assert.deepEqual(motivosDdlSilenciado(sql), []);
});

test("EXCEPTION ... THEN NULL sem DDL antes (só lógica) aprova", () => {
  const sql = `
DO $$
BEGIN
  PERFORM pg_notify('canal', 'oi');
EXCEPTION WHEN others THEN NULL;
END $$;`;
  assert.deepEqual(motivosDdlSilenciado(sql), []);
});

test("migration antiga com 407 blocos não é varrida: a regra vale só para arquivo novo", () => {
  const antigas = migrationsAdicionadasNoPr({
    base: "origin/main",
    run: () => "",
  });
  assert.deepEqual(antigas, []);
});

test("a base é lida pelo git diff --diff-filter=A das migrations", () => {
  let recebido;
  const arquivos = migrationsAdicionadasNoPr({
    base: "origin/main",
    run: (args) => {
      recebido = args;
      return "supabase/migrations/20261205160000_novo.sql\nsrc/App.tsx\nsupabase/migrations/README.md";
    },
  });
  assert.deepEqual(arquivos, ["supabase/migrations/20261205160000_novo.sql"]);
  assert.deepEqual(recebido.slice(0, 2), ["diff", "--name-only"]);
  assert.ok(recebido.includes("--diff-filter=A"));
  assert.ok(recebido.includes("origin/main...HEAD"));
});

test("git indisponível não derruba o gate com stacktrace", () => {
  const arquivos = migrationsAdicionadasNoPr({
    run: () => {
      throw new Error("sem git");
    },
  });
  assert.deepEqual(arquivos, []);
});

test("avaliarMigrations nomeia arquivo e linha de cada violação", () => {
  const conteudo = {
    "supabase/migrations/a.sql": "CREATE INDEX idx_a ON public.a (x);",
    "supabase/migrations/b.sql":
      "DO $$\nBEGIN\n  IF NOT EXISTS (SELECT 1 FROM pg_class) THEN\n    CREATE POLICY p ON public.a FOR SELECT USING (true);\n  END IF;\nEND $$;",
  };
  const violacoes = avaliarMigrations(Object.keys(conteudo), { ler: (a) => conteudo[a] });
  assert.equal(violacoes.length, 1);
  assert.equal(violacoes[0].arquivo, "supabase/migrations/b.sql");
  assert.match(violacoes[0].motivo, /DO \$\$ IF/);
});

const MODELO_KIT = `create table if not exists public.outbox (id uuid primary key);
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'x') then
    alter table public.outbox add constraint x check (true);
  end if;
end $$;
create index if not exists outbox_idx on public.outbox (id);
create function public.f() returns void language plpgsql as $f$
begin
  begin perform 1; exception when others then null; end;
end $f$;
`;

test("cópia literal e inteira de modelo do kit fica fora da regra", () => {
  assert.ok(motivosDdlSilenciado(MODELO_KIT).length > 0, "o modelo sozinho reprovaria");
  const migration = `-- cabecalho do sistema\n${MODELO_KIT}\n-- bloco do sistema\nselect 1;\n`;
  const violacoes = avaliarMigrations(["supabase/migrations/kit.sql"], {
    ler: () => migration,
    modelosKit: [MODELO_KIT],
  });
  assert.deepEqual(violacoes, []);
});

test("modelo do kit EDITADO na migration não ganha a isenção", () => {
  const editado = MODELO_KIT.replace("check (true)", "check (1 = 1)");
  const violacoes = avaliarMigrations(["supabase/migrations/kit.sql"], {
    ler: () => editado,
    modelosKit: [MODELO_KIT],
  });
  assert.ok(violacoes.length > 0);
});

test("o que o sistema escreve em volta da cópia do kit continua sob a regra", () => {
  const migration = `${MODELO_KIT}
DO $t$
BEGIN
  CREATE INDEX IF NOT EXISTS idx_x ON public.contas_pagar (empresa_id);
EXCEPTION WHEN undefined_column THEN NULL;
END $t$;`;
  const violacoes = avaliarMigrations(["supabase/migrations/kit.sql"], {
    ler: () => migration,
    modelosKit: [MODELO_KIT],
  });
  assert.equal(violacoes.length, 1);
  assert.match(violacoes[0].motivo, /EXCEPTION/);
});

test("sem modelos do kit, nada muda no texto avaliado", () => {
  assert.equal(semCopiaLiteralDoKit("select 1;", []), "select 1;");
  assert.deepEqual(lerModelosDoKit({ dir: "pasta/que/nao/existe" }), []);
});
