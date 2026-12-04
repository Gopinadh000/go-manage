export type ChatAvailability = 'online' | 'away' | 'busy' | 'offline'

export interface ChatUser {
  id: number
  name: string
  email: string
  userStatus: string
  availability: ChatAvailability
  lastSeenAt: string | null
}

export interface ChatParticipant extends ChatUser {
  lastReadMessageId: number
}

export interface ChatFile {
  id: number
  fileName: string
  mimeType: string
  byteSize: number
}

export interface ChatMessage {
  id: string
  cursor: number
  senderId: number
  senderName: string
  text: string
  deleted: boolean
  createdAt: string
  seen: boolean
  files: ChatFile[]
}

export interface ChatConversation {
  id: string
  name: string
  type: 'direct' | 'group'
  participants: ChatParticipant[]
  lastMessage: string
  lastMessageAt: string | null
  unreadCount: number
  lastReadMessageId: number
}
