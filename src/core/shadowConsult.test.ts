import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { consultShadow } from './shadowConsult';

test('Shadow consultation uses only supplied context and no execution tools', async () => {
  const reply = await consultShadow(process.cwd(),'abc','Ile to 33 + 12?', 'ls');
  assert.ok(reply.ok);
  assert.match(reply.text ?? '', /45/);
  assert.equal((await consultShadow(process.cwd(),'abc','/root ls','')).ok,false);
});

test('Shadow MCP advertises review, validates arguments and never fabricates a response without a key', () => {
  const call = (args: unknown) => ({ method: 'tools/call', params: { name: 'shadow_consult', arguments: args } });
  const input = [
    { method: 'initialize', params: { protocolVersion: '2025-11-25' } },
    { method: 'notifications/initialized' },
    { method: 'tools/list' },
    call({ question: 'a', runAsRoot: true }),
    call({ question: 'Ile to 3 + 2?' }),
  ].map((req, i) => JSON.stringify({ jsonrpc: '2.0', id: i === 1 ? undefined : i, ...req })).join('\n');
  const output = execFileSync(process.execPath, ['scripts/mcp-stdio.mjs'], {
    input, encoding: 'utf8', timeout: 30000,
  }).trim().split('\n').map(line => JSON.parse(line));
  assert.equal(output[0].result.serverInfo.name, 'shadow_local');
  assert.ok(output[1].result.tools.some((t: {name: string}) => t.name === 'shadow_consult'));
  assert.equal(output[2].error.code, -32602);
  assert.equal(output[3].result.isError, false);
  assert.match(output[3].result.content[0].text, /A97-Omega/);
});
