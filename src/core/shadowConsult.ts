import { GoogleGenAI } from '@google/genai';
import { A97_NEURAL_BACKEND_MODELS, readServerNeuralApiKey } from './a97OmegaLiveNeuralEngine';
import { runNikolaProjectSubagent } from './nikolaProjectSubagent';
import { createInitialVmState } from './vmEngine';

// Only explicit review material goes to the model. Never import runtime chat,
// vault data, shell output or credentials from the host into this consultation.
export async function consultShadow(
  root: string, head: string, question: string, excerpt: string,
  ai?: GoogleGenAI,
) {
  const apiKey = readServerNeuralApiKey();
  if (!ai && !apiKey) return { ok: false, error: 'GEMINI_API_KEY missing in the Shadow MCP process.' };
  const result = await runNikolaProjectSubagent({
    ai: ai ?? new GoogleGenAI({ apiKey }),
    agentId: 'linux_shadow_si_vm',
    reviewOnly: true,
    workspaceRoot: root,
    state: createInitialVmState(),
    userText: JSON.stringify({ repository: 'Shadow', localHead: head, question, excerpt }),
    history: [], attachments: [], rootCommand: null, rootOutput: [], isFallback: false,
    backendModels: A97_NEURAL_BACKEND_MODELS,
    getVllmEnv: () => ({}), getHyperspaceMcpEnv: () => ({}), getLucyMcpEnv: () => ({}),
  });
  if (!result.ok) return { ok: false, error: 'Shadow did not return a verified model response.' };
  return { ok: true, source: 'local_project_module', agent: 'linux_shadow_si_vm',
    model: result.modelUsed, localHead: head, text: result.text };
}
