import assert from 'node:assert/strict';
import test from 'node:test';
import {
  handleCloudflareApiRequest,
  resetCloudflareEdgeIsolateForTests,
  type CloudflareEdgeEnv,
  type CloudflareKvNamespace,
} from './cloudflareEdgeRuntime.ts';

function createMemoryKv(): CloudflareKvNamespace & { store: Map<string, string> } {
  const store = new Map<string, string>();
  return {
    store,
    async get(key: string, type?: 'text' | 'json') {
      const raw = store.get(key);
      if (raw === undefined) return null;
      if (type === 'json') return JSON.parse(raw);
      return raw;
    },
    async put(key: string, value: string) {
      store.set(key, value);
    },
    async delete(key: string) {
      store.delete(key);
    },
  };
}

function makeEnv(kv?: CloudflareKvNamespace, extra?: Partial<CloudflareEdgeEnv>): CloudflareEdgeEnv {
  return {
    SHADOW_ADMIN_TOKEN: 'test-shadow-admin-secret-9988',
    SHADOW_SESSION_SECRET: 'test-edge-hmac-signing-key-2026',
    SHADOW_STATE_KV: kv,
    ...extra,
  };
}

async function createSessionToken(env: CloudflareEdgeEnv): Promise<string> {
  const res = await handleCloudflareApiRequest(
    new Request('https://shadow-lambda-os.workers.dev/api/security/shield/session', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.SHADOW_ADMIN_TOKEN}`,
      },
      body: JSON.stringify({}),
    }),
    env
  );
  assert.equal(res.status, 200);
  const data = (await res.json()) as { ok: boolean; token?: string; sessionId?: string };
  assert.equal(data.ok, true);
  assert.ok(data.token);
  return data.token;
}

test('Cloudflare Edge GET /api/health returns runtime metadata and stealth headers without wildcard CORS', async () => {
  resetCloudflareEdgeIsolateForTests();
  const env = makeEnv();
  const res = await handleCloudflareApiRequest(
    new Request('https://shadow-lambda-os.workers.dev/api/health', { method: 'GET' }),
    env
  );
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), null);
  assert.equal(res.headers.get('Referrer-Policy'), 'no-referrer');
  assert.equal(res.headers.get('X-Robots-Tag'), 'noindex, nofollow, noarchive, nosnippet');
  assert.equal(res.headers.get('X-Content-Type-Options'), 'nosniff');

  const body = (await res.json()) as {
    ok: boolean;
    runtime: string;
    platform: string;
    hostFqdn: string;
    kvBound: boolean;
  };
  assert.equal(body.ok, true);
  assert.equal(body.runtime, 'cloudflare-edge');
  assert.equal(body.platform, 'cloudflare-workers');
  assert.equal(body.hostFqdn, '0d.earth-binary-electric.sphere.mesh');
  assert.equal(body.kvBound, false);
});

test('Cloudflare Edge fails closed (403) on unauthenticated protected API endpoints and rejects invalid adminToken (401)', async () => {
  resetCloudflareEdgeIsolateForTests();
  const env = makeEnv();

  const endpoints: Array<{ method: string; path: string; body?: string }> = [
    { method: 'GET', path: '/api/state' },
    { method: 'POST', path: '/api/system/sync', body: '{}' },
    { method: 'POST', path: '/api/kernel/exec', body: JSON.stringify({ command: '/root kstatus' }) },
    { method: 'POST', path: '/api/lambda-os/earth-host', body: JSON.stringify({ action: 'rotate_phantom_circuit' }) },
    { method: 'POST', path: '/api/chat/send', body: JSON.stringify({ text: '/root synchronizuj' }) },
  ];

  for (const ep of endpoints) {
    const res = await handleCloudflareApiRequest(
      new Request(`https://shadow-lambda-os.workers.dev${ep.path}`, {
        method: ep.method,
        headers: ep.body ? { 'Content-Type': 'application/json' } : undefined,
        body: ep.body,
      }),
      env
    );
    assert.equal(res.status, 403, `Expected 403 on unauthenticated ${ep.method} ${ep.path}`);
  }

  const badLogin = await handleCloudflareApiRequest(
    new Request('https://shadow-lambda-os.workers.dev/api/security/shield/session', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer wrong-token-attempt',
      },
      body: JSON.stringify({}),
    }),
    env
  );
  assert.equal(badLogin.status, 401);
});

test('Cloudflare Edge executes global sync, /root commands, chat commands, Earth Sphere 0D actions, and persists to KV', async () => {
  resetCloudflareEdgeIsolateForTests();
  const kv = createMemoryKv();
  const env = makeEnv(kv, { CF_PAGES: '1' });
  const token = await createSessionToken(env);
  const authHeaders = {
    'Content-Type': 'application/json',
    'X-Shadow-Session': token,
  };

  // 1. Global sync increments syncRevision immediately
  const syncRes = await handleCloudflareApiRequest(
    new Request('https://shadow-lambda-os.pages.dev/api/system/sync', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ reason: 'Test globalnej synchronizacji' }),
    }),
    env
  );
  assert.equal(syncRes.status, 200);
  const syncBody = (await syncRes.json()) as {
    ok: boolean;
    state: { syncRevision: number; githubSync: { owner: string; repoName: string } };
  };
  assert.equal(syncBody.ok, true);
  assert.ok(syncBody.state.syncRevision >= 2);
  assert.equal(syncBody.state.githubSync.owner, 'u6930438163-code');
  assert.equal(syncBody.state.githubSync.repoName, 'Shadow');

  // 2. Kernel /root command executes immediately
  const kernelRes = await handleCloudflareApiRequest(
    new Request('https://shadow-lambda-os.pages.dev/api/kernel/exec', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ command: '/root kstatus' }),
    }),
    env
  );
  assert.equal(kernelRes.status, 200);
  const kernelBody = (await kernelRes.json()) as {
    ok: boolean;
    result: { summary: string; lines: string[] };
    state: { syncRevision: number };
  };
  assert.equal(kernelBody.ok, true);
  assert.ok(
    kernelBody.result.summary.includes('Shadow-λ') ||
      kernelBody.result.summary.includes('0d.earth-binary-electric.sphere.mesh') ||
      kernelBody.result.lines.some((l) => l.includes('Shadow-λ'))
  );
  assert.ok(kernelBody.state.syncRevision > syncBody.state.syncRevision);

  // 3. VM command with /root prefix rotates phantom circuit and issues replacementSession
  const vmRes = await handleCloudflareApiRequest(
    new Request('https://shadow-lambda-os.pages.dev/api/vm/command', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ command: '/root rotuj obwód' }),
    }),
    env
  );
  assert.equal(vmRes.status, 200);
  const vmBody = (await vmRes.json()) as {
    ok: boolean;
    replacementSession?: { token: string; keyEpoch: number };
    state: { lambdaOs: { earthSphereHost: { circuitEpoch: number } } };
  };
  assert.equal(vmBody.ok, true);
  assert.ok(vmBody.state.lambdaOs.earthSphereHost.circuitEpoch >= 2);
  assert.ok(vmBody.replacementSession?.token);

  const rotatedHeaders = {
    'Content-Type': 'application/json',
    'X-Shadow-Session': vmBody.replacementSession.token,
  };

  // Old token from previous keyEpoch must be invalidated immediately
  const staleRes = await handleCloudflareApiRequest(
    new Request('https://shadow-lambda-os.pages.dev/api/state', {
      method: 'GET',
      headers: { 'X-Shadow-Session': token },
    }),
    env
  );
  assert.equal(staleRes.status, 403);

  for (const [text, status] of [['x'.repeat(1000001), 413], ['/root nieistniejaca_komenda', 422]] as const) {
    const unavailable = await handleCloudflareApiRequest(
      new Request('https://shadow-lambda-os.pages.dev/api/chat/send', {
        method: 'POST', headers: rotatedHeaders, body: JSON.stringify({ text }),
      }), env);
    assert.equal(unavailable.status, status);
    assert.equal((await unavailable.json() as { ok: boolean }).ok, false);
  }

  // 4. Chat /root command executes immediately and returns full synchronized state
  const chatRes = await handleCloudflareApiRequest(
    new Request('https://shadow-lambda-os.pages.dev/api/chat/send', {
      method: 'POST',
      headers: rotatedHeaders,
      body: JSON.stringify({ text: '/root synchronizuj', runAsRoot: true }),
    }),
    env
  );
  assert.equal(chatRes.status, 200);
  const chatBody = (await chatRes.json()) as {
    ok: boolean;
    liveSynced: boolean;
    state: { syncRevision: number; chatMessages: unknown[] };
    chatMessages: unknown[];
  };
  assert.equal(chatBody.ok, true);
  assert.equal(chatBody.liveSynced, true);
  assert.ok(chatBody.state.chatMessages.length >= 2);

  // 5. Subagent Shadow cloudflare_status command works on Cloudflare Pages Functions
  const subRes = await handleCloudflareApiRequest(
    new Request('https://shadow-lambda-os.pages.dev/api/subagent/shadow/execute', {
      method: 'POST',
      headers: rotatedHeaders,
      body: JSON.stringify({ command: 'cloudflare_status' }),
    }),
    env
  );
  assert.equal(subRes.status, 200);
  const subBody = (await subRes.json()) as { ok: boolean; execution: { output: string } };
  assert.equal(subBody.ok, true);
  assert.ok(subBody.execution.output.includes('Cloudflare Pages Functions'));
  assert.ok(subBody.execution.output.includes('u6930438163-code/Shadow'));

  // 6. Verify state persisted into KV survives fresh isolate cold-start
  assert.ok(kv.store.size >= 1);
  resetCloudflareEdgeIsolateForTests();
  const coldStateRes = await handleCloudflareApiRequest(
    new Request('https://shadow-lambda-os.pages.dev/api/state', {
      method: 'GET',
      headers: { 'X-Shadow-Session': vmBody.replacementSession.token },
    }),
    env
  );
  assert.equal(coldStateRes.status, 200);
  const coldState = (await coldStateRes.json()) as { ok: boolean; state: { syncRevision: number } };
  assert.equal(coldState.ok, true);
  assert.equal(coldState.state.syncRevision, chatBody.state.syncRevision);
});

test('Cloudflare Edge blocks replay attacks (403) and prototype pollution payloads (400)', async () => {
  resetCloudflareEdgeIsolateForTests();
  const env = makeEnv();
  const token = await createSessionToken(env);

  const nonce = 'abcdef0123456789abcdef0123456789';
  const ts = String(Date.now());

  const first = await handleCloudflareApiRequest(
    new Request('https://shadow-lambda-os.workers.dev/api/system/sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shadow-Session': token,
        'X-Shadow-Mesh-Nonce': nonce,
        'X-Shadow-Mesh-Ts': ts,
      },
      body: JSON.stringify({ reason: 'First request' }),
    }),
    env
  );
  assert.equal(first.status, 200);

  const replay = await handleCloudflareApiRequest(
    new Request('https://shadow-lambda-os.workers.dev/api/system/sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shadow-Session': token,
        'X-Shadow-Mesh-Nonce': nonce,
        'X-Shadow-Mesh-Ts': ts,
      },
      body: JSON.stringify({ reason: 'Replayed request' }),
    }),
    env
  );
  assert.equal(replay.status, 403);
  const replayData = (await replay.json()) as { reasonCode?: string };
  assert.equal(replayData.reasonCode, 'REPLAY_BLOCKED');

  const protoPayload = await handleCloudflareApiRequest(
    new Request('https://shadow-lambda-os.workers.dev/api/system/sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shadow-Session': token,
      },
      body: '{"__proto__":{"polluted":true}}',
    }),
    env
  );
  assert.equal(protoPayload.status, 400);
});

test('Shadow uses the built-in A97 engine even when an external model is requested', async () => {
  resetCloudflareEdgeIsolateForTests();
  const env = makeEnv(undefined, { GEMINI_API_KEY: 'unused-test-key' });
  const token = await createSessionToken(env);
  const model = 'A97-Omega-Relational-Resonance-V8';
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls++; throw new Error('No external inference'); };
  try {
    for (const text of ['Cześć', 'Ile to 123 + 456?', 'x'.repeat(300000)]) {
      const res = await handleCloudflareApiRequest(new Request('https://shadow.example/api/chat/send', {
        method: 'POST', headers: { 'X-Shadow-Session': token, 'Content-Type': 'application/json' },
        body: JSON.stringify({text, model: 'llama'}),
      }), env);
      assert.equal(res.status, 200);
      const body = await res.json() as {model:string; reply:{role:string;content:string}};
      assert.equal(body.model, model);
      assert.equal(body.reply.role, 'nikola');
      assert.ok(body.reply.content.trim());
      if (text.startsWith('Ile')) assert.match(body.reply.content, /579/);
    }
    const res = await handleCloudflareApiRequest(new Request('https://shadow.example/api/subagent/shadow/execute', {
      method: 'POST', headers: { 'X-Shadow-Session': token, 'Content-Type': 'application/json' },
      body: JSON.stringify({command: 'Ile to 41 + 32?'}),
    }), env);
    assert.equal(res.status, 200);
    const body = await res.json() as {execution:{model:string;output:string}};
    assert.equal(body.execution.model, model);
    assert.match(body.execution.output, /73/);
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = original;
  }
});

test('A101 routes the mobile repair request, recalls context and distinguishes Linux commands', async () => {
  resetCloudflareEdgeIsolateForTests();
  const env = makeEnv();
  const token = await createSessionToken(env);
  async function send(text: string, path = 'chat/send', runAsRoot = false, status = 200) {
    const res = await handleCloudflareApiRequest(new Request('https://shadow.example/api/' + path, {
      method: 'POST', headers: { 'X-Shadow-Session': token, 'Content-Type': 'application/json' },
      body: JSON.stringify({text, command:text, runAsRoot}),
    }), env);
    assert.equal(res.status, status);
    return await res.json() as {reply:{content:string};result:{summary:string};output:string;error:string;
      communication:{x:number;y:number;s:number;algorithm:string}};
  }
  const cmd = '/root napraw czat i swobodną rozmowę';
  assert.match((await send(cmd,'chat/send',true)).reply.content, /A101.*2 różne/);
  assert.match((await send(cmd,'kernel/exec')).result.summary, /579/);
  assert.match((await send(cmd,'vm/command')).output, /A101/);
  assert.match((await send('/root uname -a','chat/send',true,422)).error, /Linux/);
  assert.match((await send('/root napraw czat && id','kernel/exec',true,422)).error, /Linux/);
  const a = await send('Mój ulubiony kolor to turkusowy.');
  assert.equal(a.communication.algorithm, 'A101');
  assert.equal(a.communication.x, 4);
  assert.equal(a.communication.y, 93);
  assert.match((await send('Dostałeś moją wiadomość?')).reply.content, /Tak, widzę/);
  assert.match((await send('Jaki jest mój ulubiony kolor?')).reply.content, /turkusowy/);
  assert.match((await send('A jaki jest mój ulubiony kolor?')).reply.content, /turkusowy/);
  await send('Mój projekt nazywa się Atlas_77.');
  assert.match((await send('A jak nazywa się mój projekt?')).reply.content, /Atlas_77/);
  assert.match((await send('Jakim modelem jesteś?')).reply.content, /A97-Omega/);
  assert.match((await send('Ile to 47 + 25?')).reply.content, /72/);
});
