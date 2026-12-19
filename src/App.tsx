import React, { Suspense, lazy, startTransition, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bot,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Cpu,
  Lock,
  Menu,
  MessageCircle,
  MessageSquare,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldOff,
  Terminal,
  X,
} from 'lucide-react';
import type { CommandPaletteAction } from './components/CommandPaletteModal';
import { NikolaChatPanel } from './components/NikolaChatPanel';
import { LambdaOsDesktopPanel } from './components/LambdaOsDesktopPanel';
import { createInitialLambdaOsState } from './core/lambdaOsEngine';
import { useLiveTransmission } from './hooks/useLiveTransmission';
import { ensureOperatorShieldSession } from './core/clientShieldSession';

const loadCommandPaletteModal = () => import('./components/CommandPaletteModal');
const loadEndpointConfigPanel = () => import('./components/EndpointConfigPanel');
const loadLambdaSecurityCenter = () => import('./components/LambdaSecurityCenter');
const loadResourceAllocationPanel = () => import('./components/ResourceAllocationPanel');
const loadSnapshotsLogPanel = () => import('./components/SnapshotsLogPanel');
const loadSubagentNikolaPanel = () => import('./components/SubagentNikolaPanel');
const loadVmConsolePanel = () => import('./components/VmConsolePanel');

const CommandPaletteModal = lazy(() =>
  loadCommandPaletteModal().then((m) => ({ default: m.CommandPaletteModal }))
);
const EndpointConfigPanel = lazy(() =>
  loadEndpointConfigPanel().then((m) => ({ default: m.EndpointConfigPanel }))
);
const LambdaSecurityCenter = lazy(() =>
  loadLambdaSecurityCenter().then((m) => ({ default: m.LambdaSecurityCenter }))
);
const ResourceAllocationPanel = lazy(() =>
  loadResourceAllocationPanel().then((m) => ({ default: m.ResourceAllocationPanel }))
);
const SnapshotsLogPanel = lazy(() =>
  loadSnapshotsLogPanel().then((m) => ({ default: m.SnapshotsLogPanel }))
);
const SubagentNikolaPanel = lazy(() =>
  loadSubagentNikolaPanel().then((m) => ({ default: m.SubagentNikolaPanel }))
);
const VmConsolePanel = lazy(() =>
  loadVmConsolePanel().then((m) => ({ default: m.VmConsolePanel }))
);

type ActiveView = 'lambda_os' | 'chat' | 'subagent' | 'security' | 'console' | 'connection';

const prefetchedViews = new Set<string>();
function prefetchViewChunk(view: ActiveView): void {
  if (prefetchedViews.has(view)) return;
  prefetchedViews.add(view);
  switch (view) {
    case 'security':
      void loadLambdaSecurityCenter();
      break;
    case 'subagent':
      void loadSubagentNikolaPanel();
      break;
    case 'console':
      void loadVmConsolePanel();
      void loadResourceAllocationPanel();
      break;
    case 'connection':
      void loadEndpointConfigPanel();
      void loadSnapshotsLogPanel();
      break;
    default:
      break;
  }
}

interface NavGroup {
  title: string;
  items: Array<{
    id: ActiveView;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Shadow-λ OS',
    items: [
      { id: 'lambda_os', label: 'Lambda OS · Pulpit 3D', icon: Cpu },
      { id: 'chat', label: 'Czat 1:1 · Shadow', icon: MessageSquare },
      { id: 'subagent', label: 'Subagent Shadow', icon: Bot },
    ],
  },
  {
    title: 'Bezpieczeństwo i System',
    items: [
      { id: 'security', label: 'Obrona i Awaryjne', icon: ShieldAlert },
      { id: 'console', label: 'Konsola /root i Zasoby', icon: Terminal },
      { id: 'connection', label: 'Połączenie i Sync', icon: Network },
    ],
  },
];

const VIEW_LABELS: Record<ActiveView, string> = {
  lambda_os: 'Shadow-λ OS · Pulpit 3D',
  chat: 'Czat 1:1 · Shadow',
  subagent: 'Subagent Shadow · AI Studio',
  security: 'Obrona i Procedury Awaryjne',
  console: 'Konsola /root i Zasoby',
  connection: 'Połączenie · VPN, RAID-1 i GitHub',
};

const VALID_ACTIVE_VIEWS = new Set<ActiveView>([
  'lambda_os',
  'chat',
  'subagent',
  'security',
  'console',
  'connection',
]);

function readSavedView(): ActiveView {
  try {
    const saved = window.sessionStorage.getItem('shadow_active_view') as ActiveView | null;
    if (saved && VALID_ACTIVE_VIEWS.has(saved)) return saved;
  } catch {
    // ignore storage access issues in restricted iframes
  }
  return 'lambda_os';
}

export default function App() {
  const [authorized, setAuthorized] = useState(false);
  const [checking, setChecking] = useState(true);
  const [adminToken, setAdminToken] = useState('');
  const [loginError, setLoginError] = useState('');

  useEffect(() => {
    let active = true;
    const requireAuth = () => {
      if (active) setAuthorized(false);
    };
    window.addEventListener('shadow:authentication-required', requireAuth);
    void ensureOperatorShieldSession().then((session) => {
      if (active) {
        setAuthorized(Boolean(session));
        setChecking(false);
      }
    });
    return () => {
      active = false;
      window.removeEventListener('shadow:authentication-required', requireAuth);
    };
  }, []);

  if (authorized) return <AuthenticatedApp />;

  return (
    <main className="min-h-screen flex items-center justify-center bg-[#07090e] text-zinc-100 p-6">
      <form
        className="w-full max-w-sm space-y-4 rounded-xl border border-zinc-800 bg-[#0d1016] p-6"
        onSubmit={async (event) => {
          event.preventDefault();
          setChecking(true);
          setLoginError('');
          const session = await ensureOperatorShieldSession('Mateusz Mitek', adminToken);
          setAdminToken('');
          setChecking(false);
          setAuthorized(Boolean(session));
          if (!session) {
            setLoginError('Nie udało się uwierzytelnić. Sprawdź token administratora w Secrets.');
          }
        }}
      >
        <div className="space-y-1">
          <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-cyan-400">
            Shadow-λ OS · Tarcza Zero-Trust
          </div>
          <h1 className="font-display text-xl font-bold text-zinc-50">
            Uwierzytelnienie operatora
          </h1>
        </div>
        <p className="text-xs text-zinc-400 leading-relaxed">
          Dostęp do systemu Shadow-λ OS jest chroniony. Wprowadź token administratora skonfigurowany w Secrets.
        </p>
        <input
          aria-label="Token administratora"
          type="password"
          autoComplete="current-password"
          className="w-full rounded-lg border border-zinc-700 bg-[#07090e] px-3 py-2.5 text-sm text-zinc-100 focus:outline-none focus:border-cyan-400"
          value={adminToken}
          onChange={(event) => setAdminToken(event.target.value)}
        />
        {loginError && (
          <p role="alert" className="text-xs text-rose-400">
            {loginError}
          </p>
        )}
        <button
          type="submit"
          disabled={checking || !adminToken.trim()}
          className="w-full rounded-lg bg-cyan-400 text-zinc-950 font-semibold py-2.5 text-sm hover:bg-cyan-300 disabled:opacity-50 transition-colors cursor-pointer"
        >
          {checking ? 'Sprawdzanie…' : 'Zaloguj do Shadow-λ OS'}
        </button>
      </form>
    </main>
  );
}

function AuthenticatedApp() {
  const [activeView, setActiveView] = useState<ActiveView>(() =>
    typeof window !== 'undefined' ? readSavedView() : 'lambda_os'
  );
  const [consoleSubTab, setConsoleSubTab] = useState<'terminal' | 'resources'>('terminal');
  const [connectionSubTab, setConnectionSubTab] = useState<'config' | 'logs'>('config');
  const [vncPassword, setVncPassword] = useState('');
  const [showFirewallDetails, setShowFirewallDetails] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  useEffect(() => {
    try {
      window.sessionStorage.setItem('shadow_active_view', activeView);
    } catch {
      // ignore storage quota/iframe restrictions
    }
  }, [activeView]);

  // Idle background prefetch of all secondary view chunks for instant 0ms tab switching
  useEffect(() => {
    const warmChunks = () => {
      prefetchViewChunk('security');
      prefetchViewChunk('subagent');
      prefetchViewChunk('console');
      prefetchViewChunk('connection');
      void loadCommandPaletteModal();
    };
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(warmChunks, { timeout: 1200 });
      return () => {
        if (typeof win.cancelIdleCallback === 'function') win.cancelIdleCallback(id);
      };
    }
    const timer = window.setTimeout(warmChunks, 800);
    return () => window.clearTimeout(timer);
  }, []);

  const highFreqTelemetry = activeView === 'console' || activeView === 'connection';

  const {
    state,
    clientId,
    wsStatus,
    syncing,
    chatSending,
    lucyPolling,
    lockdownBusy,
    unlockBusy,
    kernelBusy,
    proactiveBusy,
    githubSyncing,
    raidBusy,
    subagentStatus,
    aegis2SubagentStatus,
    linuxVmSubagentStatus,
    subagentBusy,
    infraActionBusy,
    vllmServerBusy,
    lambdaOsBusy,
    syncNotice,
    errorMessage,
    clearError,
    sendCommand,
    sendChatMessage,
    clearChat,
    pollLucyNotifications,
    updateLucyNotificationsConfig,
    toggleLocalFleetLockdown,
    updateEndpoint,
    updateVllmHybrid,
    configureVllmServer,
    testVllmServer,
    updateResources,
    updateDoubleVpn,
    triggerSync,
    unlockSystem,
    executeUniversalKernelCommand,
    upgradeShadowKernel,
    triggerProactiveNikola,
    syncGithub,
    updateGithubConfig,
    syncRaidMirror,
    verifyRaidMirror,
    deleteSnapshot,
    refreshSubagentStatus,
    launchAegis2Subagent,
    launchLinuxVmSubagent,
    executeSubagentCommand,
    reprocessPendingRoot,
    summonChatWidget,
    encryptCryptoVault,
    verifyCryptoVault,
    runAegisSecurityAudit,
    updateNikolaPrivileges,
    spontaneousChat,
    spontaneousTypingReason,
    spontaneousBusy,
    nudgeSpontaneousAi,
    updateSpontaneousConfig,
    markSpontaneousRead,
    toggleSpontaneousMessagePin,
    mutateSpontaneousMemory,
    migrateLambdaOs,
    modulateLambdaOsSignal,
    executeLambdaOsEmergency,
    configureEarthSphereHost,
    triggerOmnipointPulse,
    toggleOmnipointDaemon,
    updateOmnipointConfig,
  } = useLiveTransmission({ highFreqTelemetry });

  const lambdaOs = useMemo(
    () =>
      state.lambdaOs ??
      createInitialLambdaOsState({
        chatMessagesCount: state.chatMessages.length,
        syncRevision: state.syncRevision,
        vaultEncrypted: Boolean(state.cryptoVault?.encrypted),
        raidSyncPct: state.raidMirror?.syncPercent ?? 100,
      }),
    [state.lambdaOs, state.chatMessages.length, state.syncRevision, state.cryptoVault?.encrypted, state.raidMirror?.syncPercent]
  );

  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, []);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileNavOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileNavOpen]);

  const localLockdownActive = Boolean(state.localLockdown?.active || lambdaOs.security.airGapActive);
  const vpnActive = state.doubleVpn.tunnelActive;
  const zeroTrustLockdown = lambdaOs.security.lockdownActive;
  const spontaneousUnreadCount = spontaneousChat.unreadCount;

  const latestUnreadSpontaneousMsg = useMemo(() => {
    for (let i = spontaneousChat.messages.length - 1; i >= 0; i -= 1) {
      const m = spontaneousChat.messages[i];
      if (m.sender === 'ai' && !m.readByUser) return m;
    }
    return null;
  }, [spontaneousChat.messages]);

  const vcpuPct = Math.min(
    100,
    Math.round((state.resources.allocatedVcpu / Math.max(1, state.resources.hostTotalVcpu)) * 100)
  );
  const vramPct = Math.min(
    100,
    Math.round((state.resources.allocatedVramGb / Math.max(1, state.resources.hostTotalVramGb)) * 100)
  );

  const handleSelectView = useCallback((view: ActiveView) => {
    prefetchViewChunk(view);
    setMobileNavOpen(false);
    startTransition(() => {
      setActiveView(view);
    });
  }, []);

  const handleChatSwitchView = useCallback((target: string) => {
    startTransition(() => {
      if (target === 'lambda_os' || target === 'desktop') {
        setActiveView('lambda_os');
      } else if (target === 'security' || target === 'hyperspace') {
        setActiveView('security');
      } else if (target === 'subagent') {
        setActiveView('subagent');
      } else if (target === 'resources') {
        setActiveView('console');
        setConsoleSubTab('resources');
      } else if (target === 'console') {
        setActiveView('console');
        setConsoleSubTab('terminal');
      } else if (target === 'logs') {
        setActiveView('connection');
        setConnectionSubTab('logs');
      } else if (target === 'connection') {
        setActiveView('connection');
        setConnectionSubTab('config');
      }
    });
  }, []);

  const handleScaleBurst = useCallback(async () => {
    await updateResources({
      mode: 'dynamic',
      profile: 'burst',
      simulatedLoadBoost: 55,
      rebalanceNow: true,
    });
  }, [updateResources]);

  const handleToggleFailover = useCallback(
    async (simulateOffline: boolean) => {
      await updateVllmHybrid({
        autoFailover: true,
        primary: { health: simulateOffline ? 'OFFLINE' : 'ONLINE' },
      });
    },
    [updateVllmHybrid]
  );

  const handleChatSyncSystem = useCallback(async () => {
    await triggerSync('Synchronizacja Shadow-λ OS z Czatu 1:1');
  }, [triggerSync]);

  const handleChatRestoreDoubleVpn = useCallback(async () => {
    await updateDoubleVpn({ restoreDoubleVpn: true });
  }, [updateDoubleVpn]);

  const handleChatUnlockSystem = useCallback(async () => {
    await unlockSystem('Weryfikacja KERNEL /root w Shadow-λ OS');
  }, [unlockSystem]);

  const commandPaletteActions: CommandPaletteAction[] = useMemo(
    () => [
      {
        id: 'nav-lambda-os',
        label: 'Shadow-λ OS · Pulpit 3D',
        description: 'Silnik graficzny WebGL2, fuzja Sygnału λ + Jądra OS + Shadow AI i manifest migracji',
        group: 'Nawigacja',
        icon: 'live',
        onSelect: () => handleSelectView('lambda_os'),
      },
      {
        id: 'nav-chat',
        label: 'Czat 1:1 · Shadow',
        description: 'Wyłączna rozmowa z Shadow (A97-Omega-V8) i wykonywanie poleceń',
        group: 'Nawigacja',
        icon: 'chat',
        onSelect: () => handleSelectView('chat'),
      },
      {
        id: 'nav-subagent',
        label: 'Subagent Shadow',
        description: 'Przetwarzanie poleceń projektu AI Studio i 6 narzędzi',
        group: 'Nawigacja',
        icon: 'subagent',
        onSelect: () => handleSelectView('subagent'),
      },
      {
        id: 'nav-security',
        label: 'Obrona i Procedury Awaryjne',
        description: 'Blokada intruza Zero-Trust, rotacja kluczy, Air-Gap, autonaprawa i Rollback',
        group: 'Nawigacja',
        icon: 'airgap',
        onSelect: () => handleSelectView('security'),
      },
      {
        id: 'nav-console',
        label: 'Konsola /root i Zasoby',
        description: 'Terminal jądra i dynamiczna alokacja vCPU/RAM/GPU',
        group: 'Nawigacja',
        icon: 'console',
        onSelect: () => handleSelectView('console'),
      },
      {
        id: 'nav-connection',
        label: 'Połączenie · VPN, RAID-1 i GitHub',
        description: 'Konfiguracja Double VPN, lustra RAID-1 i synchronizacji GitHub',
        group: 'Nawigacja',
        icon: 'connection',
        onSelect: () => {
          setConnectionSubTab('config');
          handleSelectView('connection');
        },
      },
      {
        id: 'act-lambda-migrate',
        label: 'Zmigruj i zweryfikuj Shadow-λ OS',
        description: 'Uruchamia pełną weryfikację migracji 8 podsystemów przez Subagenta Shadow',
        group: 'Akcje systemu',
        icon: 'sync',
        onSelect: () => void migrateLambdaOs('Migracja wywołana z palety poleceń'),
      },
      {
        id: 'act-intruder-lockdown',
        label: zeroTrustLockdown ? 'Zdejmij blokadę Zero-Trust' : 'Blokada intruza (Protokół ZERO-TRUST)',
        description: zeroTrustLockdown
          ? 'Przywraca tryb operacyjny NOMINAL'
          : 'Natychmiast odcina WAN, rotuje klucze i blokuje intruza',
        group: 'Akcje systemu',
        icon: 'airgap',
        onSelect: () =>
          void executeLambdaOsEmergency(zeroTrustLockdown ? 'restore_nominal' : 'intruder_lockdown'),
      },
      {
        id: 'act-earth-host-rotate',
        label: 'Rotuj obwód 0D (Host Sfery Ziemi)',
        description: 'Rotuje obwód fantomowy 0D(0,0,0), epokę klucza i czyści ślady klienta',
        group: 'Akcje systemu',
        icon: 'airgap',
        onSelect: () => void configureEarthSphereHost('rotate_phantom_circuit'),
      },
      {
        id: 'act-omnipoint-pulse',
        label: 'Wymuś impuls demona punktu 0D (Linux_Shadow_SI_VM)',
        description: 'Autonomiczna mutacja parametrów czasoprzestrzennych P(0,0,0) bez blokad',
        group: 'Akcje systemu',
        icon: 'sync',
        onSelect: () => triggerOmnipointPulse(),
      },
      {
        id: 'act-sync',
        label: 'Synchronizuj system teraz',
        description: 'Pełna synchronizacja stanu, RAID-1 i manifestu Shadow-λ OS',
        group: 'Akcje systemu',
        icon: 'sync',
        onSelect: () => void triggerSync('Synchronizacja z palety poleceń'),
      },
    ],
    [
      configureEarthSphereHost,
      executeLambdaOsEmergency,
      handleSelectView,
      migrateLambdaOs,
      triggerOmnipointPulse,
      triggerSync,
      zeroTrustLockdown,
    ]
  );

  const isChatView = activeView === 'chat';

  return (
    <div
      className={`${
        isChatView ? 'h-[100dvh] overflow-hidden flex flex-col lg:flex-row' : 'min-h-[100dvh] block lg:flex'
      } bg-[#07090e] text-zinc-100 w-full max-w-full overflow-x-clip border-t-2 ${
        zeroTrustLockdown ? 'border-t-rose-500' : 'border-t-cyan-400/90'
      }`}
    >
      {/* Desktop Command Rail (248px expanded / 72px collapsed) */}
      <aside
        data-testid="workspace-sidebar"
        className={`hidden lg:flex flex-col shrink-0 border-r border-zinc-800/85 bg-[#0b0e14] transition-[width] duration-150 ${
          sidebarCollapsed ? 'w-[72px]' : 'w-[248px]'
        } ${isChatView ? 'h-[100dvh]' : 'sticky top-0 h-[100dvh]'}`}
      >
        {/* Shadow-λ OS Masthead */}
        <div className="h-14 px-3.5 border-b border-zinc-800/80 flex items-center justify-between gap-2 shrink-0 bg-[#0e1118]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-cyan-400/12 border border-cyan-400/45 flex items-center justify-center shrink-0">
              <span className="font-display text-base font-bold text-cyan-300 leading-none">λ</span>
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <span className="block font-display text-sm font-bold tracking-tight text-zinc-50 truncate">
                  {lambdaOs.osName}
                </span>
                <span className="block text-[10px] font-mono text-zinc-400 truncate tabular-nums">
                  v{lambdaOs.version} · Earth-Sphere 0D
                </span>
              </div>
            )}
          </div>
          <button
            type="button"
            data-testid="sidebar-collapse-btn"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? 'Rozwiń pasek boczny' : 'Zwiń pasek boczny'}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70 transition-colors cursor-pointer shrink-0"
          >
            {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>

        {/* Streamlined Navigation (6 focused views) */}
        <nav aria-label="Główna nawigacja Shadow-λ OS" className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="space-y-1">
              {!sidebarCollapsed && (
                <div className="px-2.5 pb-1 text-[10px] font-mono uppercase tracking-[0.14em] text-zinc-500">
                  {group.title}
                </div>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                const isSecurityAlert = item.id === 'security' && zeroTrustLockdown;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`nav-${item.id}`}
                    title={sidebarCollapsed ? item.label : undefined}
                    onMouseEnter={() => prefetchViewChunk(item.id)}
                    onFocus={() => prefetchViewChunk(item.id)}
                    onClick={() => handleSelectView(item.id)}
                    className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-cyan-400/12 text-cyan-200 border border-cyan-400/40'
                        : isSecurityAlert
                          ? 'text-rose-300 bg-rose-950/25 border border-rose-500/40'
                          : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/55 border border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          active ? 'text-cyan-400' : isSecurityAlert ? 'text-rose-400' : 'text-zinc-500'
                        }`}
                      />
                      {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                    </span>
                    {!sidebarCollapsed && item.id === 'chat' && spontaneousUnreadCount > 0 && (
                      <span className="text-[11px] font-mono font-semibold text-emerald-300 tabular-nums shrink-0">
                        {spontaneousUnreadCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Compact System Status & Emergency Air-Gap Button */}
        <div className="p-3 border-t border-zinc-800/80 space-y-2.5 shrink-0 bg-[#0e1118]">
          {!sidebarCollapsed && (
            <div className="space-y-2 text-[11px] font-mono tabular-nums">
              <div className="flex items-center justify-between text-zinc-400">
                <span className="uppercase tracking-wider text-[10px] text-zinc-500">vCPU / GPU</span>
                <span className="text-zinc-200">
                  {state.resources.allocatedVcpu}/{state.resources.hostTotalVcpu} · {state.resources.allocatedVramGb}G
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <div className="h-1 rounded-full bg-zinc-800 overflow-hidden">
                  <div className="h-full bg-cyan-400 rounded-full" style={{ width: `${vcpuPct}%` }} />
                </div>
                <div className="h-1 rounded-full bg-zinc-800 overflow-hidden">
                  <div className="h-full bg-emerald-400 rounded-full" style={{ width: `${vramPct}%` }} />
                </div>
              </div>
              <div className="flex items-center justify-between text-[10px] text-zinc-400">
                <span className={zeroTrustLockdown ? 'text-rose-400' : vpnActive ? 'text-emerald-400' : 'text-amber-300'}>
                  {zeroTrustLockdown ? 'LOCKDOWN' : localLockdownActive ? 'Air-Gap 0-WAN' : 'Tarcza Zero-Trust'}
                </span>
                <span className="text-zinc-500">epoka #{lambdaOs.security.intrusionTelemetry.sessionKeyEpoch}</span>
              </div>
            </div>
          )}

          <button
            type="button"
            data-testid="fleet-local-lockdown-btn"
            onClick={() => void toggleLocalFleetLockdown(!localLockdownActive)}
            disabled={lockdownBusy}
            className={`w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 ${
              localLockdownActive
                ? 'bg-rose-600 border-rose-400 text-white hover:bg-rose-500'
                : 'bg-[#141821] border-zinc-800 text-zinc-300 hover:border-rose-500/50 hover:text-rose-200'
            }`}
          >
            {localLockdownActive ? <Lock className="w-3.5 h-3.5 shrink-0" /> : <ShieldOff className="w-3.5 h-3.5 shrink-0" />}
            {!sidebarCollapsed && (
              <span>{localLockdownActive ? 'Air-Gap: AKTYWNY' : 'Izolacja Air-Gap'}</span>
            )}
          </button>
        </div>
      </aside>

      {/* Main Column: Clean 3-Zone Top Bar + Active View */}
      <div className={`flex-1 min-w-0 flex flex-col ${isChatView ? 'h-full min-h-0 overflow-hidden' : ''}`}>
        <header
          className={`${
            isChatView ? 'relative' : 'sticky top-0'
          } z-30 h-14 shrink-0 border-b border-zinc-800/85 bg-[#0b0e14] pt-safe px-safe`}
        >
          <div className="h-full px-3 sm:px-5 flex items-center justify-between gap-3">
            {/* Left Zone: Mobile Menu + Breadcrumb */}
            <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
              <button
                type="button"
                data-testid="mobile-menu-btn"
                onClick={() => setMobileNavOpen((v) => !v)}
                aria-label="Otwórz nawigację"
                className="lg:hidden min-h-[40px] min-w-[40px] -ml-1 inline-flex items-center justify-center rounded-lg text-zinc-300 hover:text-white hover:bg-zinc-800/70 transition-colors cursor-pointer shrink-0"
              >
                {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>

              <div className="flex items-center gap-1.5 text-sm min-w-0">
                <span className="hidden sm:inline font-display font-bold tracking-tight text-cyan-300 whitespace-nowrap shrink-0">
                  {lambdaOs.osName}
                </span>
                <ChevronRight className="hidden sm:inline w-3.5 h-3.5 text-zinc-600 shrink-0" />
                <span className="font-display font-semibold text-zinc-100 truncate">
                  {VIEW_LABELS[activeView]}
                </span>
              </div>

              <span className="hidden xl:inline text-zinc-700 shrink-0">·</span>

              <div className="hidden xl:flex items-center gap-2 text-xs font-mono text-zinc-400 min-w-0 tabular-nums">
                <span className={zeroTrustLockdown ? 'text-rose-400 whitespace-nowrap' : 'text-emerald-400 whitespace-nowrap'}>
                  {zeroTrustLockdown
                    ? 'LOCKDOWN ZERO-TRUST'
                    : localLockdownActive
                      ? 'Air-Gap lokalny'
                      : wsStatus === 'connected'
                        ? 'Online · λ aktywne'
                        : 'Synchronizacja'}
                </span>
                <span className="text-zinc-700">·</span>
                <span className="text-zinc-300 whitespace-nowrap">
                  {lambdaOs.signal.voltageMv} mV · {lambdaOs.signal.frequencyThz.toFixed(2)} THz
                </span>
                <span className="text-zinc-700">·</span>
                <button
                  type="button"
                  onClick={() => handleSelectView('lambda_os')}
                  title="Demon Punktu 0D: P(0,0,0) invariant wszędzie i niezależnie od czasu. Kliknij aby przejść do panelu."
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-cyan-500/30 bg-cyan-950/40 text-[11px] text-cyan-300 hover:border-cyan-400/80 transition-colors cursor-pointer"
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${state.omnipointDaemon?.enabled !== false ? 'bg-cyan-400 animate-ping' : 'bg-slate-500'}`} />
                  <span>0D DEMON {state.omnipointDaemon?.enabled !== false ? 'AKTYWNY' : 'STANDBY'}</span>
                </button>
              </div>
            </div>

            {/* Right Zone: Search + Security Trigger + Sync CTA (all single-line) */}
            <div className="flex items-center gap-2 shrink-0">
              {syncNotice && (
                <span role="status" className="hidden 2xl:inline-block text-xs font-mono text-emerald-300 truncate max-w-[200px]">
                  {syncNotice}
                </span>
              )}

              <button
                type="button"
                data-testid="command-palette-trigger"
                onClick={() => setCommandPaletteOpen(true)}
                aria-label="Otwórz szybkie wyszukiwanie"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-800 bg-[#131720] text-xs text-zinc-400 hover:text-zinc-100 hover:border-zinc-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Szukaj</span>
                <kbd className="hidden sm:inline ml-0.5 px-1 py-0.5 text-[10px] font-mono text-zinc-500 bg-zinc-900 border border-zinc-800 rounded">
                  ⌘K
                </kbd>
              </button>

              <button
                type="button"
                data-testid="top-security-btn"
                onClick={() => handleSelectView('security')}
                className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  zeroTrustLockdown
                    ? 'border-rose-500/60 bg-rose-950/40 text-rose-200 hover:bg-rose-950/60'
                    : 'border-zinc-800 bg-[#131720] text-zinc-300 hover:border-cyan-400/50 hover:text-cyan-200'
                }`}
              >
                <Shield className={`w-3.5 h-3.5 ${zeroTrustLockdown ? 'text-rose-400' : 'text-emerald-400'}`} />
                <span>{zeroTrustLockdown ? 'Lockdown' : 'Obrona'}</span>
              </button>

              <button
                type="button"
                data-testid="top-sync-btn"
                onClick={() => triggerSync('Ręczna synchronizacja Shadow-λ OS')}
                disabled={syncing}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyan-400 text-zinc-950 hover:bg-cyan-300 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                <span className="sm:hidden">Sync</span>
                <span className="hidden sm:inline">Synchronizuj</span>
              </button>
            </div>
          </div>
        </header>

        {/* Mobile Drawer Navigation */}
        {mobileNavOpen && (
          <div className="lg:hidden fixed inset-0 z-40 bg-black/80" onClick={() => setMobileNavOpen(false)}>
            <nav
              aria-label="Nawigacja mobilna"
              onClick={(e) => e.stopPropagation()}
              className="w-72 max-w-[85vw] h-[100dvh] bg-[#0b0e14] border-r border-zinc-800 p-4 flex flex-col justify-between overflow-y-auto"
            >
              <div className="space-y-5">
                <div className="pb-3 border-b border-zinc-800/80 flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-cyan-400/15 border border-cyan-400/45 flex items-center justify-center shrink-0">
                    <span className="font-display text-base font-bold text-cyan-300">λ</span>
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-sm font-bold text-zinc-50 truncate">{lambdaOs.osName}</div>
                    <div className="text-[10px] font-mono text-zinc-400 truncate">v{lambdaOs.version}</div>
                  </div>
                </div>
                {NAV_GROUPS.map((group) => (
                  <div key={group.title} className="space-y-1">
                    <div className="px-2.5 pb-1 text-[10px] font-mono uppercase tracking-[0.14em] text-zinc-500">
                      {group.title}
                    </div>
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = activeView === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectView(item.id)}
                          className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                            active
                              ? 'bg-cyan-400/12 text-cyan-200 border border-cyan-400/40'
                              : 'text-zinc-300 hover:bg-zinc-800/60 border border-transparent'
                          }`}
                        >
                          <Icon className={`w-4 h-4 ${active ? 'text-cyan-400' : 'text-zinc-500'}`} />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>

              <div className="pt-4 border-t border-zinc-800 space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    void toggleLocalFleetLockdown(!localLockdownActive);
                    setMobileNavOpen(false);
                  }}
                  disabled={lockdownBusy}
                  className={`w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-xs font-medium border cursor-pointer ${
                    localLockdownActive
                      ? 'bg-rose-600 border-rose-400 text-white'
                      : 'bg-zinc-900 border-zinc-700 text-zinc-200'
                  }`}
                >
                  {localLockdownActive ? <Lock className="w-3.5 h-3.5" /> : <ShieldOff className="w-3.5 h-3.5" />}
                  {localLockdownActive ? 'Air-Gap: AKTYWNY' : 'Izolacja Air-Gap'}
                </button>
              </div>
            </nav>
          </div>
        )}

        {/* Workspace Viewport */}
        <main
          className={`flex-1 w-full max-w-[1440px] mx-auto overflow-x-clip px-safe ${
            isChatView
              ? 'min-h-0 overflow-hidden flex flex-col px-0 py-0 sm:px-5 lg:px-6 sm:py-3.5 gap-0 sm:gap-2.5'
              : 'px-3 sm:px-5 lg:px-6 py-4 sm:py-5 pb-24 lg:pb-12 space-y-4 sm:space-y-5'
          }`}
        >
          {/* Active Air-Gap / Zero-Trust Lockdown Banner */}
          {localLockdownActive && (
            <div
              role="status"
              data-testid="fleet-local-lockdown-banner"
              className="shrink-0 rounded-xl border border-rose-500/50 bg-rose-950/30 text-xs font-mono text-rose-100 overflow-hidden"
            >
              <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Lock className="w-4 h-4 text-rose-400 shrink-0" />
                  <span className="truncate">
                    <strong className="text-white">
                      {zeroTrustLockdown ? 'LOCKDOWN ZERO-TRUST (INTRUZ):' : 'Izolacja Air-Gap (0 WAN):'}
                    </strong>{' '}
                    Ruch zewnętrzny zablokowany · {state.localLockdown.firewallPolicy}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowFirewallDetails((v) => !v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-400/40 bg-[#14171d] text-rose-200 cursor-pointer"
                  >
                    Reguły ({state.localLockdown.firewallRules.length})
                    {showFirewallDetails ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void (zeroTrustLockdown
                        ? executeLambdaOsEmergency('restore_nominal')
                        : toggleLocalFleetLockdown(false))
                    }
                    disabled={lockdownBusy || lambdaOsBusy}
                    className="px-3 py-1 rounded-lg bg-emerald-500 text-zinc-950 font-sans font-semibold hover:bg-emerald-400 transition-colors cursor-pointer"
                  >
                    Przywróć połączenia
                  </button>
                </div>
              </div>
              {showFirewallDetails && (
                <div className="border-t border-rose-500/25 bg-[#0b0e14] px-4 py-3 grid grid-cols-1 lg:grid-cols-2 gap-3 text-[11px]">
                  <div className="space-y-1">
                    {state.localLockdown.detachedTargets.map((target) => (
                      <div key={target} className="text-zinc-300">- {target}</div>
                    ))}
                  </div>
                  <div className="space-y-1">
                    {state.localLockdown.firewallRules.map((rule) => (
                      <div key={rule.id} className="text-zinc-300">
                        <span className={rule.action === 'DROP' ? 'text-rose-400 font-semibold' : 'text-emerald-400 font-semibold'}>
                          {rule.chain} {rule.action}
                        </span>{' '}
                        {rule.target}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Fail-Closed Double VPN Kill Switch Banner */}
          {!vpnActive && !localLockdownActive && (
            <div
              role="alert"
              className="shrink-0 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-rose-500/50 bg-rose-950/30 px-4 py-3 text-xs font-mono text-rose-200"
            >
              <div className="flex items-center gap-2.5">
                <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
                <span>
                  {state.doubleVpn.blockReason || 'Kill Switch aktywny: wymagane połączenie Double VPN.'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => updateDoubleVpn({ restoreDoubleVpn: true })}
                className="px-3 py-1.5 rounded-lg bg-emerald-500 text-zinc-950 font-sans font-medium hover:bg-emerald-400 cursor-pointer shrink-0"
              >
                Przywróć tunel Double VPN
              </button>
            </div>
          )}

          {errorMessage && vpnActive && (
            <div
              role="alert"
              className="shrink-0 flex items-center justify-between gap-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs font-mono text-rose-300"
            >
              <span>{errorMessage}</span>
              <button
                type="button"
                onClick={clearError}
                className="text-rose-200 hover:text-white cursor-pointer"
                aria-label="Zamknij komunikat błędu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Spontaneous Shadow Message Arrival Banner on non-chat views */}
          {latestUnreadSpontaneousMsg && activeView !== 'chat' && (
            <div
              role="status"
              className="shrink-0 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-[#0e1513] px-4 py-2.5 text-xs text-zinc-200"
            >
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                <MessageCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span className="min-w-0 break-words">
                  <strong className="text-emerald-300">Shadow napisał ({spontaneousUnreadCount}):</strong>{' '}
                  {latestUnreadSpontaneousMsg.content.slice(0, 140)}
                  {latestUnreadSpontaneousMsg.content.length > 140 ? '…' : ''}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setActiveView('chat');
                    void markSpontaneousRead();
                  }}
                  className="px-2.5 py-1 rounded-lg border border-emerald-500/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25 cursor-pointer whitespace-nowrap"
                >
                  Otwórz czat
                </button>
                <button
                  type="button"
                  onClick={() => void markSpontaneousRead()}
                  className="px-2.5 py-1 rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-300 hover:text-white cursor-pointer whitespace-nowrap"
                >
                  Przeczytane
                </button>
              </div>
            </div>
          )}

          {/* ACTIVE VIEWS */}
          {activeView === 'lambda_os' && (
            <LambdaOsDesktopPanel
              state={state}
              lambdaOs={lambdaOs}
              linuxVmSubagentStatus={linuxVmSubagentStatus}
              busy={lambdaOsBusy}
              onMigrate={migrateLambdaOs}
              onModulateSignal={modulateLambdaOsSignal}
              onExecuteEmergency={executeLambdaOsEmergency}
              onConfigureEarthHost={configureEarthSphereHost}
              onTriggerOmnipointPulse={triggerOmnipointPulse}
              onToggleOmnipointDaemon={toggleOmnipointDaemon}
              onUpdateOmnipointConfig={updateOmnipointConfig}
              onOpenChat={() => handleSelectView('chat')}
              onOpenSubagent={() => handleSelectView('subagent')}
              onOpenSecurity={() => handleSelectView('security')}
            />
          )}

          {activeView === 'chat' && (
            <NikolaChatPanel
              state={state}
              aegis2SubagentStatus={aegis2SubagentStatus}
              linuxVmSubagentStatus={linuxVmSubagentStatus}
              chatSending={chatSending}
              lucyPolling={lucyPolling}
              proactiveBusy={proactiveBusy}
              unlockBusy={unlockBusy}
              infraActionBusy={infraActionBusy}
              onSendChat={sendChatMessage}
              onClearChat={clearChat}
              onPollLucyNotifications={pollLucyNotifications}
              onUpdateLucyNotificationsConfig={updateLucyNotificationsConfig}
              onSwitchView={handleChatSwitchView}
              onScaleBurst={handleScaleBurst}
              onToggleFailover={handleToggleFailover}
              onSyncSystem={handleChatSyncSystem}
              onRestoreDoubleVpn={handleChatRestoreDoubleVpn}
              onTriggerProactive={triggerProactiveNikola}
              onUnlockSystem={handleChatUnlockSystem}
              onUpdateVllmHybrid={updateVllmHybrid}
              onReprocessPendingRoot={reprocessPendingRoot}
              onSummonChatWidget={summonChatWidget}
              spontaneousChat={spontaneousChat}
              spontaneousTypingReason={spontaneousTypingReason}
              spontaneousBusy={spontaneousBusy}
              onNudgeSpontaneous={nudgeSpontaneousAi}
              onUpdateSpontaneousConfig={updateSpontaneousConfig}
              onMarkSpontaneousRead={markSpontaneousRead}
              onToggleMessagePin={toggleSpontaneousMessagePin}
              onMutateSpontaneousMemory={mutateSpontaneousMemory}
            />
          )}

          {activeView !== 'lambda_os' && activeView !== 'chat' && (
            <Suspense
              fallback={
                <div className="rounded-xl border border-zinc-800/80 bg-[#0d1016] p-6 text-xs font-mono text-zinc-400">
                  Ładowanie modułu {VIEW_LABELS[activeView]}...
                </div>
              }
            >
              {activeView === 'security' && (
                <LambdaSecurityCenter
                  state={state}
                  lambdaOs={lambdaOs}
                  busy={lambdaOsBusy || infraActionBusy}
                  onExecuteEmergency={executeLambdaOsEmergency}
                  onConfigureEarthHost={configureEarthSphereHost}
                  onRunAegisAudit={() => runAegisSecurityAudit(false)}
                  onEncryptVault={encryptCryptoVault}
                  onVerifyVault={verifyCryptoVault}
                />
              )}

              {activeView === 'subagent' && (
                <SubagentNikolaPanel
                  subagentStatus={subagentStatus}
                  aegis2SubagentStatus={aegis2SubagentStatus}
                  linuxVmSubagentStatus={linuxVmSubagentStatus}
                  securityAudit={state.securityAudit}
                  subagentBusy={subagentBusy}
                  onRefreshStatus={refreshSubagentStatus}
                  onLaunchAegis2={launchAegis2Subagent}
                  onLaunchLinuxVm={launchLinuxVmSubagent}
                  onExecuteCommand={executeSubagentCommand}
                  onRunAegisAudit={runAegisSecurityAudit}
                  onUpdateNikolaPrivileges={updateNikolaPrivileges}
                  onOpenChat={() => handleSelectView('chat')}
                  onOpenHyperspace={() => handleSelectView('security')}
                />
              )}

              {activeView === 'console' && (
                <div className="space-y-4">
                  <div className="inline-flex rounded-lg border border-zinc-800 bg-[#0d1016] p-1 gap-1">
                    <button
                      type="button"
                      onClick={() => setConsoleSubTab('terminal')}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        consoleSubTab === 'terminal'
                          ? 'bg-cyan-400 text-zinc-950 font-semibold'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      Terminal /root
                    </button>
                    <button
                      type="button"
                      onClick={() => setConsoleSubTab('resources')}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        consoleSubTab === 'resources'
                          ? 'bg-cyan-400 text-zinc-950 font-semibold'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      Zasoby vCPU / RAM / GPU
                    </button>
                  </div>

                  {consoleSubTab === 'terminal' ? (
                    <VmConsolePanel
                      state={state}
                      unlockBusy={unlockBusy}
                      kernelBusy={kernelBusy}
                      subagentBusy={subagentBusy}
                      onSendCommand={sendCommand}
                      onExecuteUniversalKernel={executeUniversalKernelCommand}
                      onUpgradeShadowKernel={upgradeShadowKernel}
                      onReprocessAllRoot={reprocessPendingRoot}
                      onRunViaLinuxVmSubagent={async (cmd) => {
                        await sendCommand(`@linux_shadow_si_vm ${cmd}`);
                      }}
                      onUpdateVllmHybrid={updateVllmHybrid}
                      onUnlockSystem={unlockSystem}
                    />
                  ) : (
                    <ResourceAllocationPanel state={state} onUpdateResources={updateResources} />
                  )}
                </div>
              )}

              {activeView === 'connection' && (
                <div className="space-y-4">
                  <div className="inline-flex rounded-lg border border-zinc-800 bg-[#0d1016] p-1 gap-1">
                    <button
                      type="button"
                      onClick={() => setConnectionSubTab('config')}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        connectionSubTab === 'config'
                          ? 'bg-cyan-400 text-zinc-950 font-semibold'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      Konfiguracja · VPN · RAID-1 · GitHub
                    </button>
                    <button
                      type="button"
                      onClick={() => setConnectionSubTab('logs')}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        connectionSubTab === 'logs'
                          ? 'bg-cyan-400 text-zinc-950 font-semibold'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      Dziennik zdarzeń ({state.eventLog.length})
                    </button>
                  </div>

                  {connectionSubTab === 'config' ? (
                    <EndpointConfigPanel
                      state={state}
                      clientId={clientId}
                      vncPassword={vncPassword}
                      githubSyncing={githubSyncing}
                      raidBusy={raidBusy}
                      vllmServerBusy={vllmServerBusy}
                      onVncPasswordChange={setVncPassword}
                      onSaveEndpoint={updateEndpoint}
                      onSaveVllmHybrid={updateVllmHybrid}
                      onConfigureVllmServer={configureVllmServer}
                      onTestVllmServer={testVllmServer}
                      onSaveDoubleVpn={updateDoubleVpn}
                      onSyncGithub={syncGithub}
                      onUpdateGithubConfig={updateGithubConfig}
                      onSyncRaidMirror={syncRaidMirror}
                      onVerifyRaidMirror={verifyRaidMirror}
                    />
                  ) : (
                    <SnapshotsLogPanel
                      state={state}
                      onDeleteSnapshot={deleteSnapshot}
                      onGoToLiveForSnapshot={() => handleSelectView('lambda_os')}
                    />
                  )}
                </div>
              )}
            </Suspense>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      {!isChatView && (
        <nav
          aria-label="Szybka nawigacja mobilna"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-zinc-800/90 bg-[#0b0e14] pb-safe"
        >
          <div className="grid grid-cols-5 h-14 max-w-lg mx-auto px-1">
            {(
              [
                { id: 'lambda_os', label: 'Lambda OS', icon: Cpu },
                { id: 'chat', label: 'Czat', icon: MessageSquare },
                { id: 'subagent', label: 'Shadow', icon: Bot },
                { id: 'security', label: 'Obrona', icon: ShieldAlert },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeView === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onTouchStart={() => prefetchViewChunk(tab.id)}
                  onClick={() => handleSelectView(tab.id)}
                  className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] rounded-lg text-[10px] font-medium transition-colors cursor-pointer ${
                    active ? 'text-cyan-300' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="flex flex-col items-center justify-center gap-0.5 min-h-[44px] rounded-lg text-[10px] font-medium text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
            >
              <Menu className="w-4 h-4" />
              <span>Więcej</span>
            </button>
          </div>
        </nav>
      )}

      {/* Command Palette (Ctrl+K / ⌘K) */}
      {commandPaletteOpen && (
        <Suspense fallback={null}>
          <CommandPaletteModal
            open={commandPaletteOpen}
            actions={commandPaletteActions}
            onClose={() => setCommandPaletteOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
}
