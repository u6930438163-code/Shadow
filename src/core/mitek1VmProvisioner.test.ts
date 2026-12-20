import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialVmState } from './vmEngine';
import { BUILT_IN_CHAT_MODEL } from './vllmHybrid';
import { provisionNewMitek1VmState, sanitizeMitek1VmName } from './mitek1VmProvisioner';

test('provisionNewMitek1VmState creates and connects a Linux + AI VM on spaceship Mitek_1', () => {
  const base = createInitialVmState('2026-12-19T17:00:00.000Z');
  const provisioned = provisionNewMitek1VmState(base, {
    vmName: 'Mitek1 Custom Linux!!',
    vcpu: 16,
    ramGb: 48,
    vramGb: 36,
    resetChat: true,
    nowIso: '2026-12-19T17:08:00.000Z',
  });

  assert.equal(sanitizeMitek1VmName('Mitek1 Custom Linux!!'), 'Mitek1_Custom_Linux');
  assert.equal(provisioned.powerState, 'RUNNING');
  assert.equal(provisioned.endpoint.stationName, 'Mitek_1');
  assert.equal(provisioned.endpoint.vmName, 'Mitek1_Custom_Linux');
  assert.equal(provisioned.vllmHybrid.primary.vllmModel, BUILT_IN_CHAT_MODEL);
  assert.equal(provisioned.kernelRoot?.unlocked, true);
  assert.equal(provisioned.linuxVmAutonomy?.enabled, true);
  assert.equal(provisioned.omnipointDaemon?.enabled, true);
  assert.equal(provisioned.chatMessages.length, 1);
  assert.ok(provisioned.chatMessages[0]?.content.includes('Mitek_1'));
  assert.ok(provisioned.chatMessages[0]?.content.includes(BUILT_IN_CHAT_MODEL));
});
