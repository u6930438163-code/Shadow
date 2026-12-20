import type { NikolaChatMessage, VmTransmissionState } from '../types/transmission';
import { createInitialLinuxVmAutonomyState } from './linuxVmAutonomyGovernance';
import { createInitialOmnipointDaemonState } from './omnipresentPointDaemon';
import { BUILT_IN_CHAT_MODEL } from './vllmHybrid';

export interface ProvisionMitek1VmOptions {
  vmName?: string;
  vcpu?: number;
  ramGb?: number;
  vramGb?: number;
  resetChat?: boolean;
  reason?: string;
  nowIso?: string;
}

export function sanitizeMitek1VmName(raw?: string): string {
  const cleaned = (raw ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9_.-]/g, '_')
    .replace(/^[_.-]+|[_.-]+$/g, '')
    .slice(0, 48);
  return cleaned || 'Mitek1_Linux_SI_VM';
}

export function createMitek1WelcomeMessage(
  vmName: string,
  nowIso: string
): NikolaChatMessage {
  return {
    id: `mitek1-welcome-${Date.now().toString(36)}`,
    role: 'nikola',
    aiIdentity: 'linux_shadow_si_vm',
    senderName: `Shadow AI · ${vmName} @ Mitek_1`,
    avatarKey: 'avatar_lucy_ship',
    ts: nowIso,
    content:
      `Nowa maszyna wirtualna **${vmName}** z systemem **Linux** i zintegrowaną sztuczną inteligencją na pokładzie statku **Mitek_1** została uruchomiona i podłączona.\n\n` +
      `Czat działa bezpośrednio na wbudowanym modelu **${BUILT_IN_CHAT_MODEL}**. Możesz rozmawiać ze mną swobodnie albo wykonywać polecenia Linuxa bezpośrednio w tym oknie (użyj przełącznika \`/root\` lub wpisz np. \`/root uname -a\`, \`/root kstatus\`).`,
    attachments: [],
    widgets: [],
    vllmMeta: {
      nodeId: 'orbital_station',
      nodeLabel: `Mitek_1 · ${vmName}`,
      model: BUILT_IN_CHAT_MODEL,
      mcpTool: 'mitek1.builtin.ai',
      usedFallback: false,
      latencyMs: 0,
      executionMode: 'hybrid-bridge',
    },
  };
}

export function provisionNewMitek1VmState(
  state: VmTransmissionState,
  options: ProvisionMitek1VmOptions = {}
): VmTransmissionState {
  const nowIso = options.nowIso ?? new Date().toISOString();
  const vmName = sanitizeMitek1VmName(options.vmName);
  const hostVcpu = Math.max(4, state.resources.hostTotalVcpu || 32);
  const hostRam = Math.max(16, state.resources.hostTotalRamGb || 72);
  const hostVram = Math.max(8, state.resources.hostTotalVramGb || 48);

  const allocatedVcpu = Math.min(
    hostVcpu,
    Math.max(4, Math.round(options.vcpu ?? Math.min(24, hostVcpu)))
  );
  const allocatedRamGb = Math.min(
    hostRam,
    Math.max(8, Math.round(options.ramGb ?? Math.min(64, hostRam)))
  );
  const allocatedVramGb = Math.min(
    hostVram,
    Math.max(8, Math.round(options.vramGb ?? hostVram))
  );

  const prevAutonomy = state.linuxVmAutonomy ?? createInitialLinuxVmAutonomyState(nowIso);
  const prevDaemon = state.omnipointDaemon ?? createInitialOmnipointDaemonState(nowIso);
  const kernelRelease = 'Linux 6.12.14-mitek1-si-apex · SHADOW-LAMBDA-OS';
  const reason =
    options.reason?.trim() ||
    `Utworzono i podłączono nową maszynę wirtualną ${vmName} (Linux + SI) na statku Mitek_1`;

  return {
    ...state,
    powerState: 'RUNNING',
    syncRevision: state.syncRevision + 1,
    lastSyncedAt: nowIso,
    endpoint: {
      ...state.endpoint,
      stationName: 'Mitek_1',
      vmName,
      ipAddress: 'mitek-1.binary-hyperspace.internal',
      kernelVersion: kernelRelease,
      engineName: `MITEK-1 LINUX+SI · ${BUILT_IN_CHAT_MODEL}`,
      encryptionLabel: 'Double VPN + QVAULT-2.0 Dual-AEAD + Anti-Replay HMAC',
      transportMode: 'ue5-pixel-streaming',
      quality: '1080p120',
    },
    resources: {
      ...state.resources,
      mode: 'dynamic',
      profile: 'max_uncensored',
      allocatedVcpu,
      allocatedRamGb,
      allocatedVramGb,
    },
    doubleVpn: {
      ...state.doubleVpn,
      enforceDoubleVpnOnly: true,
      tunnelActive: true,
      hop1: {
        ...state.doubleVpn.hop1,
        name: 'Hop 1 · Mitek_1 Entry Relay',
        endpoint: 'mitek1-entry.binary-hyperspace.internal:51820',
        connected: true,
      },
      hop2: {
        ...state.doubleVpn.hop2,
        name: 'Hop 2 · Mitek_1 Hyperspace Exit',
        endpoint: 'mitek1-exit.binary-hyperspace.internal:51820',
        connected: true,
      },
    },
    vllmHybrid: {
      ...state.vllmHybrid,
      autoFailover: true,
      primary: {
        ...state.vllmHybrid.primary,
        id: 'orbital_station',
        label: `Mitek_1 · ${vmName} (Wbudowana SI)`,
        vllmModel: BUILT_IN_CHAT_MODEL,
        sshTarget: 'root@mitek-1.binary-hyperspace.internal:2222',
        mcpEndpoint: 'ssh+mcp://mitek_1/omega_97/linux_shadow_si_vm',
        health: 'ONLINE',
      },
      fallback: {
        ...state.vllmHybrid.fallback,
        id: 'lucy_01',
        label: 'Lucy_01 Quorum Fallback',
        vllmModel: BUILT_IN_CHAT_MODEL,
        sshTarget: 'root@lucy-01.binary-hyperspace.internal:22',
        mcpEndpoint: 'mcp+tls://lucy-01.binary-hyperspace.mesh:9443',
        health: 'ONLINE',
      },
      telemetry: {
        ...state.vllmHybrid.telemetry,
        activeNodeId: 'orbital_station',
        activeNodeLabel: `Mitek_1 · ${vmName} (Wbudowana SI)`,
        model: BUILT_IN_CHAT_MODEL,
        transportPath: `Mitek_1(${vmName}) -> Wbudowany Model ${BUILT_IN_CHAT_MODEL}`,
      },
    },
    kernelRoot: {
      ...(state.kernelRoot ?? {
        unlocked: true,
        mode: 'UNRESTRICTED_KERNEL_ROOT' as const,
        allowArbitraryShell: true,
        allowFullProjectWrite: true,
        autoBypassLocksOnRoot: true,
        cwd: '/app/applet',
        kernelRelease,
        executedCount: 0,
        lastCommand: null,
        lastExitCode: 0,
        unlockedAt: nowIso,
      }),
      unlocked: true,
      mode: 'UNRESTRICTED_KERNEL_ROOT',
      allowArbitraryShell: true,
      kernelRelease,
      unlockedAt: nowIso,
    },
    linuxVmAutonomy: {
      ...prevAutonomy,
      enabled: true,
      adminPrivilegesVm: true,
      adminPrivilegesMitek1: true,
      mitek1InfrastructureManaged: true,
      lastCycleAt: nowIso,
    },
    omnipointDaemon: {
      ...prevDaemon,
      enabled: true,
      autonomyStatus: 'ACTIVE_OMNIPRESENT',
      lastPulseAt: nowIso,
      lastMutationSummary: `Podłączono nową maszynę ${vmName} na statku Mitek_1 (${allocatedVcpu} vCPU / ${allocatedRamGb} GiB RAM / ${allocatedVramGb} GiB VRAM).`,
    },
    linuxVmChatUser: state.linuxVmChatUser
      ? {
          ...state.linuxVmChatUser,
          vllmModel: BUILT_IN_CHAT_MODEL,
          lastActiveAt: nowIso,
        }
      : state.linuxVmChatUser,
    chatMessages: options.resetChat
      ? [createMitek1WelcomeMessage(vmName, nowIso)]
      : state.chatMessages,
    consoleLines: options.resetChat
      ? [
          {
            id: `con-mitek1-init-${Date.now().toString(36)}`,
            ts: nowIso,
            stream: 'system' as const,
            text: `[Mitek_1 / ${vmName}] Nowa maszyna wirtualna Linux + zintegrowana SI (${BUILT_IN_CHAT_MODEL}) podłączona i gotowa.`,
          },
        ]
      : [
          ...state.consoleLines,
          {
            id: `con-mitek1-prov-${Date.now().toString(36)}`,
            ts: nowIso,
            stream: 'system' as const,
            text: `[Mitek_1 / ${vmName}] ${reason}.`,
          },
        ].slice(-160),
    eventLog: [
      {
        id: `log-mitek1-prov-${Date.now().toString(36)}`,
        ts: nowIso,
        level: 'info' as const,
        category: 'endpoint' as const,
        message: `${reason} (${allocatedVcpu} vCPU, ${allocatedRamGb} GiB RAM, ${allocatedVramGb} GiB VRAM).`,
      },
      ...state.eventLog,
    ].slice(0, 100),
  };
}
