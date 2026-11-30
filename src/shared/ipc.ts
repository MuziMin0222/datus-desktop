export type PermissionProfile = 'normal' | 'auto' | 'dangerous'
export type ConnectionMode = 'local' | 'remote'

export interface RemoteSettings {
  baseUrl: string
  userId?: string
  allowInsecureTls: boolean
}

export interface DesktopSettings {
  mode: ConnectionMode
  workspace: string | null
  permissionProfile: PermissionProfile
  remote: RemoteSettings
}

export const DEFAULT_SETTINGS: DesktopSettings = {
  mode: 'local',
  workspace: null,
  permissionProfile: 'auto',
  remote: { baseUrl: '', allowInsecureTls: false }
}

export type SidecarState =
  | 'idle'
  | 'verifying'
  | 'installing-python'
  | 'creating-venv'
  | 'installing-agent'
  | 'starting'
  | 'ready'
  | 'failed'
  | 'stopped'

export interface SidecarStatus {
  state: SidecarState
  message?: string
  progress?: number
  baseUrl?: string
  version?: string
  error?: string
}

export interface ConnectionInfo {
  mode: ConnectionMode
  baseUrl: string | null
  ready: boolean
  version?: string
  platform: string
  localSupported: boolean
}

export interface SaveConnectionInput {
  mode: ConnectionMode
  workspace?: string | null
  permissionProfile?: PermissionProfile
  remote?: {
    baseUrl: string
    token?: string
    userId?: string
    allowInsecureTls?: boolean
  }
}

export interface TestRemoteInput {
  baseUrl: string
  token?: string
  allowInsecureTls?: boolean
}

export interface TestRemoteResult {
  ok: boolean
  version?: string
  error?: string
}

export interface BootstrapSnapshot {
  settings: DesktopSettings
  status: SidecarStatus
  connection: ConnectionInfo
  hasRemoteToken: boolean
  appVersion: string
}

export type UpdateState =
  'idle' | 'checking' | 'available' | 'downloading' | 'downloaded' | 'up-to-date' | 'error' | 'disabled'

export interface UpdateStatus {
  state: UpdateState
  version?: string
  percent?: number
  message?: string
}

export interface ProxiedToolRequest {
  sessionId: string
  callToolId: string
  toolName: string
  params: Record<string, unknown>
}

export interface ToolExecutionResult {
  success: 0 | 1
  result?: unknown
  error?: string
}

/** 浏览器入口（局域网访问 datus web）的状态。 */
export interface WebEntryStatus {
  running: boolean
  port: number | null
  url: string | null
}

export interface DesktopApi {
  getState(): Promise<BootstrapSnapshot>
  saveConnection(input: SaveConnectionInput): Promise<BootstrapSnapshot>
  chooseWorkspace(): Promise<string | null>
  testRemote(input: TestRemoteInput): Promise<TestRemoteResult>
  startLocal(): Promise<SidecarStatus>
  stopLocal(): Promise<SidecarStatus>
  setPermissionProfile(profile: PermissionProfile): Promise<void>
  executeProxiedTool(request: ProxiedToolRequest): Promise<ToolExecutionResult>
  getUpdateStatus(): Promise<UpdateStatus>
  checkForUpdates(): Promise<UpdateStatus>
  installUpdate(): Promise<void>
  onUpdateStatus(listener: (status: UpdateStatus) => void): () => void
  onStatus(listener: (status: SidecarStatus) => void): () => void
  readLogs(): Promise<string>
  getWebEntryStatus(): Promise<WebEntryStatus>
  startWebEntry(): Promise<WebEntryStatus>
  stopWebEntry(): Promise<WebEntryStatus>
}

export const IPC = {
  getState: 'datus:get-state',
  saveConnection: 'datus:save-connection',
  chooseWorkspace: 'datus:choose-workspace',
  testRemote: 'datus:test-remote',
  startLocal: 'datus:start-local',
  stopLocal: 'datus:stop-local',
  setPermissionProfile: 'datus:set-permission-profile',
  executeProxiedTool: 'datus:execute-proxied-tool',
  getUpdateStatus: 'datus:get-update-status',
  checkForUpdates: 'datus:check-for-updates',
  installUpdate: 'datus:install-update',
  updateStatusEvent: 'datus:update-status',
  statusEvent: 'datus:status',
  readLogs: 'datus:read-logs',
  webEntryStatus: 'datus:web-entry-status',
  startWebEntry: 'datus:start-web-entry',
  stopWebEntry: 'datus:stop-web-entry'
} as const

declare global {
  interface Window {
    datus: DesktopApi
  }
}
