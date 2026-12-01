import Avatar from '@mui/material/Avatar'

interface UserAvatarProps {
  firstName?: string
  lastName?: string
  src?: string | null
  variant?: 'circular' | 'rounded'
  size?: 'small' | 'large'
}

const getInitials = (firstName = '', lastName = '') => {
  const first = firstName.trim()
  const last = lastName.trim()
  if (first && last) return `${first[0]}${last[0]}`.toUpperCase()
  if (first) return first.slice(0, 2).toUpperCase()
  if (last) return last.slice(0, 2).toUpperCase()
  return 'U'
}

const UserAvatar = ({
  firstName,
  lastName,
  src,
  variant = 'circular',
  size = 'large',
}: UserAvatarProps) => {
  const fullName = [firstName, lastName].filter(Boolean).join(' ')
  const dimension = size === 'large' ? 40 : 28

  return (
    <Avatar
      src={src || undefined}
      alt={fullName || 'User'}
      variant={variant}
      sx={{
        width: dimension,
        height: dimension,
        fontSize: size === 'large' ? 14 : 11,
        fontWeight: 600,
        flexShrink: 0,
        bgcolor: 'var(--app-primary-50)',
        color: 'var(--app-primary-800)',
      }}
    >
      {getInitials(firstName, lastName)}
    </Avatar>
  )
}

export default UserAvatar
