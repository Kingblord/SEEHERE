import { EnvSetupGuide } from "@/components/env-setup-guide"

export default function SetupPage() {
  return (
    <div className="min-h-screen bg-slate-950 py-12 px-4">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-4xl font-bold text-center mb-2 text-amber-500">CAPITALBRIDGE BANK</h1>
        <h2 className="text-2xl font-semibold text-center mb-12 text-slate-300">Environment Configuration</h2>

        <EnvSetupGuide />

        <div className="mt-12 text-center text-slate-400 max-w-2xl mx-auto">
          <p className="mb-4">
            After setting up your environment variables, restart your development server or redeploy your application
            for the changes to take effect.
          </p>
          <p>
            For more information on Firebase setup, refer to the{" "}
            <a
              href="https://firebase.google.com/docs"
              target="_blank"
              rel="noopener noreferrer"
              className="text-amber-500 hover:underline"
            >
              Firebase documentation
            </a>
            .
          </p>
        </div>
      </div>
    </div>
  )
}
