import { Layout } from '../components/Layout'
import { WaveIcon } from '../components/WaveIcon'

export default function DonePage() {
  return (
    <Layout hideSignIn>
      <section className="flex flex-col items-center gap-4 py-16 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-green-600 text-white">
          <WaveIcon className="h-8 w-8" />
        </span>
        <h1 className="display text-3xl sm:text-4xl">All done, thank you!</h1>
        <p className="max-w-md text-lg text-ink-600">
          Your answers have been sent to your teacher. You can close this page.
        </p>
      </section>
    </Layout>
  )
}
