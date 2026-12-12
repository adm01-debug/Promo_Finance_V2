import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { pingRealtime, statusDoHandshake, urlWebsocketRealtime } from './realtime-probe.ts';

Deno.test('url do WebSocket Realtime troca https por wss e leva a apikey', () => {
  assertEquals(
    urlWebsocketRealtime('https://bwwbeyolnnzppeuhgkcd.supabase.co', 'anon-fixture'),
    'wss://bwwbeyolnnzppeuhgkcd.supabase.co/realtime/v1/websocket?apikey=anon-fixture&vsn=1.0.0'
  );
});

Deno.test('url do WebSocket tolera barra sobrando e http', () => {
  assertEquals(
    urlWebsocketRealtime('http://127.0.0.1:54321/', 'a+b'),
    'ws://127.0.0.1:54321/realtime/v1/websocket?apikey=a%2Bb&vsn=1.0.0'
  );
});

Deno.test('handshake aberto vira operacional e recusa vira outage', () => {
  assertEquals(statusDoHandshake('aberto'), 'operational');
  assertEquals(statusDoHandshake('erro'), 'outage');
  assertEquals(statusDoHandshake('fechado'), 'outage');
});

Deno.test('handshake lento degrada em vez de derrubar', () => {
  assertEquals(statusDoHandshake('timeout'), 'degraded');
});

Deno.test('sem chave anonima o realtime fica desconhecido, nao operacional', async () => {
  assertEquals(await pingRealtime(undefined, undefined), 'unknown');
  assertEquals(await pingRealtime('https://x.supabase.co', ''), 'unknown');
});

Deno.test('endpoint inalcancavel derruba o realtime', async () => {
  assertEquals(await pingRealtime('http://127.0.0.1:1', 'anon-fixture', 500), 'outage');
});
