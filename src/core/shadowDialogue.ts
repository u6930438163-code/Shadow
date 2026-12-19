import {prepareA101, recallA101, isChatCheck, partitionMessage} from './a101Communication';
import {A97_OMEGA_MODEL_ID, runA97OmegaNonStatisticalInference} from './a97OmegaNonStatisticalModel';
import type {NikolaChatMessage, ChatRichWidget} from '../types/transmission';

type Turn = Pick<NikolaChatMessage,'role'|'content'>;
export const FALLBACK_ALGORITHM = 'A101';
export function shadowDialogue(prompt: string, turns: Turn[] = [], infer = runA97OmegaNonStatisticalInference) {
  const {partition, history} = prepareA101(prompt, turns.slice(-40).map(t => ({role:t.role,content:t.content.slice(0,2000)})));
  const reply = (responseContent: string, usedFallback: boolean, widget?: ChatRichWidget) => ({
    responseContent, partition, usedFallback, widget,
    model: usedFallback ? FALLBACK_ALGORITHM : A97_OMEGA_MODEL_ID,
  });
  const recalled = recallA101(prompt,history);
  try {
    const result = infer({userPrompt:prompt, conversationHistory:history, clarifyUnknown:true});
    if (recalled) return reply(recalled, true);
    if (!result.unresolved && result.responseContent.trim()) return reply(result.responseContent,false,result.widget);
  } catch {
    // Limit recovery to dialogue. Never retry a command or change authorization.
  }
  if (recalled) return reply(recalled,true);
  const words = [...partitionMessage(prompt.slice(0,2048)).tokens]
    .filter(w => w.length <= 40 && !/^(?:jak|czy|jest|jaki|jaka|który|dla|proszę|wytłumacz|czym|się|różni)$/.test(w))
    .slice(-4);
  const subject = words.length ? ' (' + words.join(', ') + ')' : '';
  return reply('A101 · Nie mam wystarczających danych do odpowiedzi' + subject + '. Podaj przykład lub doprecyzuj pytanie.',true);
}

export function checkShadowDialogue() {
  const probe = shadowDialogue('Ile to 123 + 456?');
  const p = partitionMessage('Czat czat Shadow').partition;
  const ok = probe.responseContent.includes('579') && probe.model === A97_OMEGA_MODEL_ID &&
    p.x === 2 && p.s === 97 && p.y === 95;
  return {ok, summary: ok
    ? 'Test czatu przeszedł. ' + probe.model + ' obliczył 123 + 456 = 579. A101 rozpoznał 2 różne słowa w 3 tokenach. Możesz wrócić do rozmowy. Test nie wymagał powłoki Linux.'
    : 'Test A101 lub A97 nie przeszedł. Nie zmieniono danych rozmowy.'};
}
export {isChatCheck};
