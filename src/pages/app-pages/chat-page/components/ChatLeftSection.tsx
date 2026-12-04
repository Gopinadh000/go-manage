import { memo, useMemo, useState } from 'react'
import { AddOutlined, SearchOutlined } from '@mui/icons-material'
import type { ChatAvailability, ChatConversation } from '../chat.types'
import ChatUserCard from './ChatUserCard'

interface ChatLeftSectionProps {
  conversations: ChatConversation[]
  selectedConversationId: string
  onSelectConversation: (conversationId: string) => void
  onCreateConversation: () => void
  mobileHidden: boolean
  loading: boolean
  availability: ChatAvailability
  onAvailabilityChange: (availability: ChatAvailability) => void
  currentUserId: number | null
}

const ChatLeftSection = memo(({
  conversations,
  selectedConversationId,
  onSelectConversation,
  onCreateConversation,
  mobileHidden,
  loading,
  availability,
  onAvailabilityChange,
  currentUserId,
}: ChatLeftSectionProps) => {
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'all' | 'direct' | 'group'>('all')
  const visibleConversations = useMemo(() => {
    const query = search.trim().toLowerCase()
    return conversations.filter((conversation) =>
      (filter === 'all' || conversation.type === filter) &&
      conversation.name.toLowerCase().includes(query),
    )
  }, [conversations, filter, search])

  return (
    <aside
      className={`${mobileHidden ? 'hidden tablet:flex' : 'flex'} min-h-0 w-full shrink-0 flex-col border-r border-app-border bg-app-surface tablet:w-[17rem] desktop:w-[19rem]`}
      aria-label="Conversations"
    >
      <header className="flex items-center justify-between border-b border-app-border px-4 py-3">
        <div>
          <h1 className="text-base font-semibold text-app-text">Chat</h1>
          <label className="mt-1 flex items-center gap-1.5 text-[11px] text-app-text-muted">
            <span className={`h-2 w-2 rounded-full ${availability === 'offline' ? 'bg-gray-400' : availability === 'busy' ? 'bg-red-500' : availability === 'away' ? 'bg-amber-500' : 'bg-emerald-500'}`} />
            <span>Your status</span>
            <select
              aria-label="Set your chat status"
              value={availability}
              onChange={(event) => onAvailabilityChange(event.target.value as ChatAvailability)}
              className="max-w-20 cursor-pointer bg-transparent font-medium text-app-text outline-none"
            >
              <option value="offline" disabled>Offline</option>
              <option value="online">Online</option>
              <option value="away">Away</option>
              <option value="busy">Busy</option>
            </select>
          </label>
        </div>
        <button
          type="button"
          onClick={onCreateConversation}
          aria-label="Start a chat or create a group"
          title="Start a chat or create a group"
          className="flex h-9 w-9 items-center justify-center rounded-full text-app-primary-700 transition hover:bg-app-primary-50"
        >
          <AddOutlined fontSize="small" />
        </button>
      </header>

      <label className="mx-3 my-3 flex h-9 items-center gap-2 rounded-full bg-app-bg px-3 text-app-text-muted focus-within:ring-2 focus-within:ring-app-primary-100">
        <SearchOutlined sx={{ fontSize: 17 }} />
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search chats"
          aria-label="Search conversations"
          className="min-w-0 flex-1 bg-transparent text-xs text-app-text outline-none placeholder:text-app-text-muted"
        />
      </label>

      <div className="flex gap-1 px-3 pb-2" role="group" aria-label="Filter chats">
        {([
          ['all', 'All'],
          ['direct', 'Direct'],
          ['group', 'Groups'],
        ] as const).map(([key, label]) => (
          <button
            type="button"
            key={key}
            onClick={() => setFilter(key)}
            aria-pressed={filter === key}
            className={`rounded-full px-3 py-1 text-[11px] font-medium transition ${filter === key ? 'bg-app-primary-50 text-app-primary-800' : 'text-app-text-muted hover:bg-app-bg'}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2">
        {loading ? (
          <p role="status" className="px-3 py-6 text-center text-xs text-app-text-muted">
            Loading chats…
          </p>
        ) : visibleConversations.length ? (
          visibleConversations.map((conversation) => (
            <ChatUserCard
              key={conversation.id}
              conversation={conversation}
              selected={selectedConversationId === conversation.id}
              currentUserId={currentUserId}
              onClick={() => onSelectConversation(conversation.id)}
            />
          ))
        ) : (
          <div className="px-4 py-8 text-center">
            <p className="text-xs font-medium text-app-text">No chats yet</p>
            <p className="mt-1 text-[11px] text-app-text-muted">
              Start a conversation with the + button.
            </p>
          </div>
        )}
      </div>
    </aside>
  )
})

ChatLeftSection.displayName = 'ChatLeftSection'

export default ChatLeftSection
