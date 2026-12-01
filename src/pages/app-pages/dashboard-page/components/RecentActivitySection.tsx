import { memo } from 'react'
import type { DashboardData } from '../dashboard.types'
import { dashboardCardClass, MemberAvatar, SectionHeading, ViewAllButton } from './DashboardPrimitives'

const formatActivityTime = (value: string) => {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value

  const minutes = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60_000))
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return date.toLocaleDateString()
}

function RecentActivitySection({
  activities,
}: {
  activities: DashboardData['activities']
}) {
  return (
    <section className={`${dashboardCardClass} min-w-0 p-3`}>
      <SectionHeading title="Recent Activity" action={<ViewAllButton />} />
      <ul className="divide-y divide-app-border">
        {activities.map((activity) => (
          <li key={activity.id} className="flex min-w-0 items-start gap-2.5 py-2.5 first:pt-1">
            <MemberAvatar
              initials={activity.actorName.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()}
              color="#ec4899"
              size="sm"
            />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] leading-4 text-app-text-secondary">
                <span className="font-semibold text-app-text">{activity.actorName}</span>{' '}
                {activity.action}{' '}
                {activity.subject && <span className="font-medium text-app-text">“{activity.subject}”</span>}
              </p>
              <p className="mt-0.5 text-[10px] text-app-text-muted">in {activity.project}</p>
            </div>
            <time dateTime={activity.time} className="shrink-0 pt-0.5 text-[10px] text-app-text-muted">
              {formatActivityTime(activity.time)}
            </time>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default memo(RecentActivitySection)
