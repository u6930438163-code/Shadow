import type {LiveLlmReplyGenerator} from './nikolaChat';
import type {SpontaneousChatState, VmTransmissionState} from '../types/transmission';
import {generateOmega97SpontaneousDecision} from './spontaneousChatEngine';
import {shadowDialogue, isChatCheck, checkShadowDialogue} from './shadowDialogue';
import {A97_OMEGA_MODEL_ID} from './a97OmegaNonStatisticalModel';

export function createA97OmegaServerChatGenerator(): LiveLlmReplyGenerator {
  return async input => {
    const start = Date.now();
    if (input.attachments.length) return {ok:false,error:'TEXT_ONLY'};
    if (isChatCheck(input.userText)) {
      const check = checkShadowDialogue();
      return check.ok ? {ok:true,text:check.summary,modelUsed:A97_OMEGA_MODEL_ID,latencyMs:Date.now()-start}
        : {ok:false,error:check.summary};
    }
    const result = shadowDialogue(input.userText, input.history.filter(m => !m.subagentMeta?.toolCalls.length &&
      !m.widgets?.some(w=>w.kind==='terminal') && !/^\s*\/root\b/i.test(m.content)));
    return {ok:true,text:result.responseContent,modelUsed:result.model,latencyMs:Date.now()-start};
  };
}

export async function generateA97OmegaSpontaneousLiveDecision(
  state: SpontaneousChatState, vm: VmTransmissionState,
  options: {mode:'reply'|'autonomous';userMessage?:string;nowIso?:string}
) {
  const result = generateOmega97SpontaneousDecision(state,{...options,
    stationName:vm.endpoint.stationName,vmName:vm.endpoint.vmName,recentMainChatMessages:vm.chatMessages.slice(-12)});
  if (options.mode === 'reply' && options.userMessage) {
    const answer = shadowDialogue(options.userMessage,state.messages.slice(-12).map(m => ({
      role:m.sender==='user'?'user':'nikola',content:m.content,
    })));
    result.decision.message = answer.responseContent;
    result.modelUsed = answer.model;
  }
  return {ok:true as const,...result};
}
