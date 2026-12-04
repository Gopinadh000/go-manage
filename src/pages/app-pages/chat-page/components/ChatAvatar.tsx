import { GroupsOutlined } from '@mui/icons-material'
import type { ChatAvailability } from '../chat.types'

interface ChatAvatarProps {
  name?: string | null
  isGroup?: boolean
  availability?: ChatAvailability
  size?: 'sm' | 'md'
}

const getInitials = (name?: string | null) => {
  const normalizedName = (name ?? '').trim()
  return (
    normalizedName
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || '?'
  )
}

const ChatAvatar = ({
  name,
  isGroup = false,
  availability = 'offline',
  size = 'md',
}: ChatAvatarProps) => (
  <span className="relative inline-flex shrink-0">
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center rounded-full bg-app-primary-50 font-semibold text-app-primary-800 ${
        size === 'md' ? 'h-10 w-10 text-sm' : 'h-8 w-8 text-xs'
      }`}
    >
      {isGroup ? <GroupsOutlined fontSize="small" /> : getInitials(name)}
    </span>
    {!isGroup && (
      <span
        className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-app-surface ${
          availability === 'online'
            ? 'bg-emerald-500'
            : availability === 'away'
              ? 'bg-amber-500'
              : availability === 'busy'
                ? 'bg-red-500'
                : 'bg-gray-400'
        }`}
        title={availability}
      />
    )}
  </span>
)

export default ChatAvatar
