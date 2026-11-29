import { useEffect, useRef, useState } from 'react'

import type { ModelInfo } from '@shared/chat'
import type { PermissionProfile } from '@shared/ipc'
import type { ChatAgent } from '../chatAgents'
import type { TableContext } from '../contextTables'

const PROFILES: PermissionProfile[] = ['normal', 'auto', 'dangerous']
const PROFILE_COPY: Record<PermissionProfile, string> = {
  normal: 'Ask before write tools.',
  auto: 'Workspace writes auto; database and MCP tools still confirm.',
  dangerous: 'Almost all writes run automatically.'
}

function ChevronDownIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="h-3 w-3">
      <path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5" />
    </svg>
  )
}

function ShieldIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="h-3.5 w-3.5">
      <path
        d="M8 1.8 13 3.7v3.5c0 3.2-2.1 5.8-5 7-2.9-1.2-5-3.8-5-7V3.7L8 1.8Z"
        fill="none"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="1.3"
      />
    </svg>
  )
}

function PlanIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="h-4 w-4">
      <path d="M5 2.5h6M5 6h6M5 9.5h4" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.3" />
      <path d="M3 1.8h10v12.4H3z" fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.2" />
    </svg>
  )
}

function SendIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="h-4 w-4">
      <path d="m3 8 10-5-3.2 10L7.4 9.5 3 8Z" fill="currentColor" />
    </svg>
  )
}

interface Props {
  streaming: boolean
  commands: ChatAgent[]
  profile: PermissionProfile
  onProfileChange: (profile: PermissionProfile) => void
  planMode: boolean
  onPlanModeChange: (enabled: boolean) => void
  models: ModelInfo[]
  currentModel?: string
  onModelChange: (model: string) => void
  tables: TableContext[]
  onTablesChange: (tables: TableContext[]) => void
  tableOptions: TableContext[]
  tablesLoading: boolean
  tableErrors: string[]
  onLoadTables: () => void
  onSend: (text: string) => void
  onInsert: (text: string) => void
  onStop: () => void
}

export function Composer({
  streaming,
  commands,
  profile,
  onProfileChange,
  planMode,
  onPlanModeChange,
  models,
  currentModel,
  onModelChange,
  tables,
  onTablesChange,
  tableOptions,
  tablesLoading,
  tableErrors,
  onLoadTables,
  onSend,
  onInsert,
  onStop
}: Props) {
  const [text, setText] = useState('')
  const [commandIndex, setCommandIndex] = useState(0)
  const [showTablePicker, setShowTablePicker] = useState(false)
  const [showModeMenu, setShowModeMenu] = useState(false)
  const [tableQuery, setTableQuery] = useState('')
  const [tableError, setTableError] = useState<string | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const commandQuery = /^\/([^\s]*)$/.exec(text)?.[1]
  const options =
    commandQuery === undefined
      ? []
      : commands.filter((command) => {
          const normalized = (command.command ?? '').slice(1).toLowerCase()
          const query = commandQuery.toLowerCase()
          return normalized.startsWith(query) || command.label.toLowerCase().includes(query)
        })
  const menuOpen = options.length > 0
  const activeIndex = Math.min(commandIndex, options.length - 1)
  const modelChoices = models.map((model) => ({
    value: `${model.provider}/${model.id}`,
    label: `${model.name || model.id} · ${model.provider}`
  }))
  if (currentModel && !modelChoices.some((model) => model.value === currentModel)) {
    modelChoices.unshift({ value: currentModel, label: currentModel })
  }
  const filteredTables = tableOptions
    .filter((table) => {
      const query = tableQuery.trim().toLowerCase()
      if (!query) return true
      return [table.table, table.path, table.namespace].some((value) => value.toLowerCase().includes(query))
    })
    .slice(0, 100)

  useEffect(() => {
    setCommandIndex(0)
  }, [text])

  function chooseCommand(command: ChatAgent): void {
    if (!command.command) return
    setText(`${command.command} `)
    requestAnimationFrame(() => textareaRef.current?.focus())
  }

  function openTablePicker(): void {
    setShowTablePicker((open) => !open)
    setShowModeMenu(false)
    setTableError(null)
    onLoadTables()
  }

  function toggleTable(table: TableContext): void {
    const selected = tables.some((item) => item.datasource === table.datasource && item.path === table.path)
    if (selected) {
      onTablesChange(tables.filter((item) => !(item.datasource === table.datasource && item.path === table.path)))
      return
    }
    if (tables.length > 0 && tables[0].datasource !== table.datasource) {
      setTableError('Select tables from one datasource per message.')
      return
    }
    setTableError(null)
    onTablesChange([...tables, table])
  }

  function submit(): void {
    const trimmed = text.trim()
    if (!trimmed) return
    if (streaming) onInsert(trimmed)
    else onSend(trimmed)
    setText('')
  }

  return (
    <div className="panel relative border-[var(--border)] bg-[#0d141b] p-3 shadow-[0_18px_48px_rgba(0,0,0,0.28)] focus-within:border-[#31577d]">
      {menuOpen && (
        <div
          role="listbox"
          aria-label="Slash commands"
          className="absolute bottom-full left-2 right-2 mb-2 max-h-72 overflow-auto rounded-xl border border-[var(--border)] bg-[var(--panel-2)] p-1 shadow-xl"
        >
          {options.map((command, index) => (
            <button
              key={command.id}
              type="button"
              role="option"
              aria-selected={index === activeIndex}
              className={`flex w-full items-start gap-3 rounded-lg px-3 py-2 text-left text-xs ${
                index === activeIndex ? 'bg-[#16202b] text-[var(--text)]' : 'text-[var(--muted)] hover:bg-[#131c25]'
              }`}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => chooseCommand(command)}
            >
              <span className="w-20 shrink-0 font-medium">{command.command}</span>
              <span>
                <span className="block text-[var(--text)]">{command.label}</span>
                <span className="block text-[var(--muted)]">{command.description}</span>
              </span>
            </button>
          ))}
        </div>
      )}

      {showTablePicker && (
        <div
          role="dialog"
          aria-label="Table context"
          className="absolute bottom-full left-2 right-2 z-20 mb-2 max-h-96 overflow-auto rounded-xl border border-[var(--border)] bg-[var(--panel-2)] p-3 shadow-xl"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-medium">Reference tables</div>
              <div className="text-[11px] text-[var(--muted)]">
                Search all configured datasources; one source per turn.
              </div>
            </div>
            <button
              type="button"
              className="btn"
              aria-label="Close table picker"
              onClick={() => setShowTablePicker(false)}
            >
              Close
            </button>
          </div>
          <input
            className="input mt-3 w-full"
            placeholder="Search tables…"
            value={tableQuery}
            onChange={(event) => setTableQuery(event.target.value)}
            autoFocus
          />
          {tableError && <p className="mt-2 text-xs text-[var(--danger)]">{tableError}</p>}
          {tableErrors.length > 0 && (
            <p className="mt-2 text-xs text-[var(--muted)]">
              Some datasources could not be loaded: {tableErrors.join('; ')}
            </p>
          )}
          {tablesLoading && <p className="mt-3 text-xs text-[var(--muted)]">Loading tables…</p>}
          {!tablesLoading && filteredTables.length === 0 && (
            <p className="mt-3 text-xs text-[var(--muted)]">No tables found.</p>
          )}
          <div className="mt-2 space-y-1">
            {filteredTables.map((table) => {
              const checked = tables.some((item) => item.datasource === table.datasource && item.path === table.path)
              return (
                <label
                  key={`${table.datasource}-${table.path}`}
                  className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 text-xs hover:bg-[#131c25]"
                >
                  <input
                    type="checkbox"
                    aria-label={`${table.table} (${table.datasource})`}
                    checked={checked}
                    onChange={() => toggleTable(table)}
                    className="h-3.5 w-3.5 accent-[var(--accent)]"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[var(--text)]">{table.table}</span>
                    <span className="block truncate text-[10px] text-[var(--muted)]">{table.namespace}</span>
                  </span>
                </label>
              )
            })}
          </div>
        </div>
      )}

      {showModeMenu && (
        <div
          role="dialog"
          aria-label="Mode and permissions"
          className="absolute bottom-full left-11 z-30 mb-2 w-80 rounded-2xl border border-[var(--border)] bg-[var(--panel-2)] p-2 shadow-2xl"
        >
          <button
            type="button"
            role="switch"
            aria-checked={planMode}
            aria-label="Plan mode"
            className="flex w-full items-start gap-3 rounded-xl px-3 py-2 text-left hover:bg-[#131c25]"
            onClick={() => onPlanModeChange(!planMode)}
          >
            <span className="mt-0.5 text-[var(--accent)]">
              <PlanIcon />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-medium">Plan mode</span>
              <span className="block text-[11px] text-[var(--muted)]">Plan first, then write after confirmation.</span>
            </span>
            <span
              className={`mt-0.5 h-4 w-7 rounded-full transition ${planMode ? 'bg-[var(--accent)]' : 'bg-[#2a3644]'}`}
            >
              <span
                className={`mt-0.5 block h-3 w-3 rounded-full bg-white transition-all ${
                  planMode ? 'ml-3.5' : 'ml-0.5'
                }`}
              />
            </span>
          </button>
          <div className="my-1 h-px bg-[var(--border)]" />
          <div role="radiogroup" aria-label="Permission profile" className="space-y-0.5">
            {PROFILES.map((item) => (
              <button
                key={item}
                type="button"
                role="radio"
                aria-checked={profile === item}
                aria-label={item}
                className="flex w-full items-start gap-3 rounded-xl px-3 py-2 text-left hover:bg-[#131c25]"
                onClick={() => {
                  onProfileChange(item)
                  setShowModeMenu(false)
                }}
              >
                <span
                  className={`mt-1 grid h-3.5 w-3.5 shrink-0 place-items-center rounded-full border ${
                    profile === item ? 'border-[var(--accent)]' : 'border-[#445160]'
                  }`}
                >
                  {profile === item && <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-xs font-medium ${item === 'dangerous' ? 'text-[var(--danger)]' : ''}`}>
                    {item}
                  </span>
                  <span className="block text-[11px] text-[var(--muted)]">{PROFILE_COPY[item]}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="px-2 pt-1">
        {tables.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-1">
            {tables.map((table) => (
              <span
                key={`${table.datasource}-${table.path}`}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[#16202b] px-2 py-1 text-[11px]"
                title={`${table.datasource} · ${table.path}`}
              >
                <span>{table.table}</span>
                <button
                  type="button"
                  aria-label={`Remove ${table.table}`}
                  className="text-[var(--muted)] hover:text-[var(--danger)]"
                  onClick={() =>
                    onTablesChange(
                      tables.filter((item) => !(item.datasource === table.datasource && item.path === table.path))
                    )
                  }
                >
                  ×
                </button>
              </span>
            ))}
            <span className="self-center text-[10px] text-[var(--muted)]">source: {tables[0].datasource}</span>
          </div>
        )}
        <textarea
          ref={textareaRef}
          className="h-20 w-full resize-none bg-transparent px-1 py-1 text-sm leading-6 outline-none"
          placeholder={
            streaming ? 'Steer the running turn…' : 'Ask about your data… query, build metrics, or generate a report'
          }
          value={text}
          onChange={(event) => {
            const value = event.target.value
            if (!streaming && value.length === text.length + 1 && value.endsWith('@')) {
              setText(value.slice(0, -1))
              openTablePicker()
              return
            }
            setText(value)
          }}
          onKeyDown={(event) => {
            if (menuOpen) {
              if (event.key === 'ArrowDown') {
                event.preventDefault()
                setCommandIndex((index) => Math.min(index + 1, options.length - 1))
                return
              }
              if (event.key === 'ArrowUp') {
                event.preventDefault()
                setCommandIndex((index) => Math.max(index - 1, 0))
                return
              }
              if (event.key === 'Enter' || event.key === 'Tab') {
                event.preventDefault()
                chooseCommand(options[activeIndex])
                return
              }
            }
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault()
              submit()
            }
          }}
        />
      </div>
      <div className="flex items-center gap-2 px-1">
        <button
          type="button"
          className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg border text-sm transition ${
            showTablePicker
              ? 'border-[#31577d] bg-[#19314a] text-[#9ac7ff]'
              : 'border-[var(--border)] bg-[var(--panel-2)] text-[var(--muted)] hover:text-[var(--text)]'
          }`}
          aria-label="Add table context"
          title="引用上下文：表"
          disabled={streaming}
          onClick={openTablePicker}
        >
          @
        </button>
        <button
          type="button"
          aria-label={`Mode: ${profile}${planMode ? ', plan mode' : ''}`}
          title="Permission and plan mode"
          className={`flex h-8 items-center gap-2 rounded-lg border px-3 text-xs transition ${
            showModeMenu ? 'border-[#31577d] bg-[#16283a]' : 'border-[var(--border)] bg-[var(--panel-2)]'
          } hover:border-[#33506d]`}
          onClick={() => {
            setShowModeMenu((open) => !open)
            setShowTablePicker(false)
          }}
        >
          <span className="text-[#e5b95d]">
            <ShieldIcon />
          </span>
          <span className="capitalize">{profile}</span>
          {planMode && (
            <span className="rounded bg-[#231f40] px-1.5 py-0.5 text-[9px] font-semibold tracking-wide text-[#a89cff]">
              PLAN
            </span>
          )}
          <span className="text-[var(--muted)]">
            <ChevronDownIcon />
          </span>
        </button>
        <div className="ml-auto flex items-center gap-2">
          {streaming && (
            <button className="btn h-8 px-3 py-0 text-xs" onClick={onStop}>
              Stop
            </button>
          )}
          <div className="relative">
            <select
              aria-label="Model"
              className="h-8 w-[190px] appearance-none rounded-lg border border-[var(--border)] bg-[var(--panel-2)] pl-3 pr-8 text-xs text-[var(--text)] outline-none hover:border-[#33506d]"
              value={currentModel ?? ''}
              onChange={(event) => {
                if (event.target.value) onModelChange(event.target.value)
              }}
            >
              <option value="">Active model</option>
              {modelChoices.map((model) => (
                <option key={model.value} value={model.value}>
                  {model.label}
                </option>
              ))}
            </select>
            <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--muted)]">
              <ChevronDownIcon />
            </span>
          </div>
          <button
            type="button"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--accent)] text-[#06121f] shadow-[0_4px_16px_rgba(79,156,249,0.28)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
            aria-label={streaming ? 'Insert' : 'Send'}
            disabled={!text.trim()}
            onClick={submit}
          >
            {streaming ? <span className="text-lg leading-none">+</span> : <SendIcon />}
          </button>
        </div>
      </div>
    </div>
  )
}
