import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { fakeEnv } from "../testing/contract-harness.ts";
import { resolverChaveAssinatura } from "./assinatura.ts";

Deno.test("chave dedicada tem prioridade sobre o legado", () => {
  const r = resolverChaveAssinatura(
    fakeEnv({
      CONTADOR_INVITE_SECRET: "ded",
      SUPABASE_JWT_SECRET: "leg",
      SUPABASE_SERVICE_ROLE_KEY: "sr",
    })
      .get,
  );
  assertEquals(r.origem, "dedicada");
  assertEquals(r.candidatas, ["ded"]);
});

Deno.test("sem dedicada, sobra o JWT_SECRET como legado datado", () => {
  const r = resolverChaveAssinatura(
    fakeEnv({ SUPABASE_JWT_SECRET: "leg", SUPABASE_SERVICE_ROLE_KEY: "sr" })
      .get,
  );
  assertEquals(r.origem, "jwt_legado");
  assertEquals(r.candidatas, ["leg"]);
});

Deno.test("service role key nunca assina convite (etapa 175)", () => {
  const r = resolverChaveAssinatura(
    fakeEnv({ SUPABASE_SERVICE_ROLE_KEY: "sr" }).get,
  );
  assertEquals(r.origem, "ausente");
  assertEquals(r.segredo, null);
  assertEquals(r.candidatas, []);
});

Deno.test("secret vazio não sequestra a cadeia", () => {
  const r = resolverChaveAssinatura(
    fakeEnv({ CONTADOR_INVITE_SECRET: "", SUPABASE_JWT_SECRET: "leg" }).get,
  );
  assertEquals(r.origem, "jwt_legado");
});
