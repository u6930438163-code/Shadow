import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import type { GoogleGenAI } from '@google/genai';
import { consultShadow } from './shadowConsult';

test('Shadow consultation uses only supplied context and no execution tools', async () => {
  const ai = { models: {
    generateContent: async (req: {config: {tools?: unknown}; contents: unknown[]}) => {
      assert.equal(req.config.tools, undefined);
      assert.equal(req.contents.length, 1);
      const data = JSON.stringify(req.contents);
      assert.match(data, /example-excerpt/);
      assert.match(data, /abc123/);
      return { text: 'A review result' };
    },
  }} as unknown as GoogleGenAI;
  const result = await consultShadow(process.cwd(), 'abc123', 'Sprawdź server.ts', 'example-excerpt', ai);
  assert.ok(result.ok);
  assert.equal(result.agent, 'linux_shadow_si_vm');
  assert.equal(result.text, 'A review result');
});

test('unexpected model tool calls are rejected before execution', async () => {
  let calls = 0;
  const ai = { models: { generateContent: async () => {
    calls++;
    return { functionCalls: [{ name: 'project_list_files', args: {} }] };
  } }} as unknown as GoogleGenAI;
  const result = await consultShadow(process.cwd(), 'abc123', '/root wymień pliki', '', ai);
  assert.equal(result.ok, false);
  assert.equal(calls, 1);
});

test('Shadow MCP advertises review, validates arguments and never fabricates a response without a key', () => {
  const call = (args: unknown) => ({ method: 'tools/call', params: { name: 'shadow_consult', arguments: args } });
  const input = [
    { method: 'initialize', params: { protocolVersion: '2025-11-25' } },
    { method: 'notifications/initialized' },
    { method: 'tools/list' },
    call({ question: 'a', runAsRoot: true }),
    call({ question: 'Co proponujesz?' }),
  ].map((req, i) => JSON.stringify({ jsonrpc: '2.0', id: i === 1 ? undefined : i, ...req })).join('\n');
  const output = execFileSync(process.execPath, ['scripts/mcp-stdio.mjs'], {
    env: { ...process.env, GEMINI_API_KEY: '' }, input, encoding: 'utf8', timeout: 30000,
  }).trim().split('\n').map(line => JSON.parse(line));
  assert.equal(output[0].result.serverInfo.name, 'shadow_local');
  assert.ok(output[1].result.tools.some((t: {name: string}) => t.name === 'shadow_consult'));
  assert.equal(output[2].error.code, -32602);
  assert.equal(output[3].result.isError, true);
  assert.match(output[3].result.content[0].text, /GEMINI_API_KEY/);
});
