import {shadowDialogue} from './shadowDialogue';

export async function consultShadow(_root:string,head:string,question:string,excerpt:string) {
  if (/^\s*\/(?:root|auto)\b/i.test(question)) return {ok:false,error:'Konsultacje MCP nie wykonują poleceń.'};
  const answer = shadowDialogue(question);
  const context = excerpt ? {lines:excerpt.split('\n').length,characters:excerpt.length} : undefined;
  return {ok:true, source:'local_project_module',agent:'linux_shadow_si_vm',model:answer.model,
    usedFallback:answer.usedFallback,communication:answer.partition,localHead:head,context,
    text:answer.responseContent + (context ? '\nFragment kodu: '+context.lines+' wierszy. Analiza semantyczna kodu jest niedostępna.' : '')};
}
