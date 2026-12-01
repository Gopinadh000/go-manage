import LoginBrandPanel from './LoginBrandPanel'
import LoginForm from './LoginForm'

const LoginPage = () => {
  return (
    <div className="flex min-h-dvh w-full items-center justify-center bg-app-bg p-4">
      <div className="flex h-[min(52rem,calc(100dvh-2rem))] min-h-[min(36rem,calc(100dvh-2rem))] w-full max-w-6xl overflow-hidden rounded-2xl border border-app-border bg-app-surface shadow-sm">
        <LoginBrandPanel />
        <section className="custom-scrollbar flex min-h-0 w-full flex-col items-center justify-center overflow-y-auto px-6 py-8 mobile:px-8 tablet:w-1/2 tablet:px-12 desktop:px-16">
          <LoginForm />
        </section>
      </div>
    </div>
  )
}

export default LoginPage
