import type { ReactNode } from 'react'

interface MainContainerProps  {
  children: ReactNode
  fullBleed?: boolean
}

const MainContainer = ({ children, fullBleed = false }: MainContainerProps) => {
  return (
    <div
      className={fullBleed
        ? 'flex min-h-0 w-full flex-1 flex-col overflow-hidden bg-app-surface'
        : 'custom-scrollbar flex min-h-0 w-full flex-1 flex-col overflow-x-hidden overflow-y-auto overscroll-y-contain bg-app-bg p-1 mobile:p-2 tablet:p-3 desktop:p-3'}
    >
      <div className="flex min-h-0 w-full flex-1 flex-col">{children}</div>
    </div>
  )
}

export default MainContainer
