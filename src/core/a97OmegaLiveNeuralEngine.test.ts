import {test} from 'node:test';
import assert from 'node:assert/strict';
import {shadowDialogue} from './shadowDialogue';
import {runA97OmegaNonStatisticalInference as infer} from './a97OmegaNonStatisticalModel';
import {createInitialVmState} from './vmEngine';
import {runNikolaProjectSubagent} from './nikolaProjectSubagent';

test('A97 answers directly and A101 recovers without network access', () => {
  assert.equal(shadowDialogue('Ile to 42 + 7?').usedFallback,false);
  const fail = () => {throw new Error('test');};
  const recovered = shadowDialogue('A jaki jest mój ulubiony kolor?', [{role:'user',content:'Mój ulubiony kolor to turkusowy'}],fail);
  assert.equal(recovered.model,'A101');
  assert.match(recovered.responseContent,/turkusowy/);
  const empty = shadowDialogue('Pytanie',[],input=>({...infer(input),responseContent:' '}));
  assert.equal(empty.model,'A101');
  assert.equal(empty.partition.s,empty.partition.x+empty.partition.y);
  assert.equal(shadowDialogue('abcXYZ123',[]).usedFallback,true);
});

test('direct project calls stay local and consultation cannot trigger a tool',async()=>{
  const input = {workspaceRoot:process.cwd(),state:createInitialVmState(),userText:'read package.json',
    rootCommand:null,rootOutput:[],attachments:[],history:[],isFallback:false,forceTools:true,
    getVllmEnv:()=>({}),getHyperspaceMcpEnv:()=>({}),getLucyMcpEnv:()=>({})};
  const read = await runNikolaProjectSubagent(input);
  assert.ok(read.ok);
  assert.equal(read.subagentMeta.toolCalls[0]?.toolName,'project_read_file');
  const review = await runNikolaProjectSubagent({...input,reviewOnly:true});
  assert.ok(review.ok);
  assert.deepEqual(review.subagentMeta.toolCalls,[]);
});
