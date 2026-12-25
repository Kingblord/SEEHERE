import { CreditCard, Lock, BarChart, RefreshCw, Smartphone, Shield } from "lucide-react"

export function FeatureSection() {
  const features = [
    {
      icon: <CreditCard className="h-8 w-8 text-white" />,
      title: "MULTI-ACCOUNT MASTERY",
      description:
        "Command multiple accounts with military precision. Checking, savings, and investment portfolios under total control.",
      gradient: "from-slate-700 to-slate-900",
      bgColor: "bg-slate-100 dark:bg-slate-950/40",
      accentColor: "border-slate-500",
    },
    {
      icon: <Lock className="h-8 w-8 text-white" />,
      title: "FORTRESS SECURITY",
      description:
        "Bank-grade encryption meets military-level protection. Your assets are secured behind impenetrable digital walls.",
      gradient: "from-amber-600 to-yellow-700",
      bgColor: "bg-amber-50 dark:bg-amber-950/20",
      accentColor: "border-amber-500",
    },
    {
      icon: <BarChart className="h-8 w-8 text-white" />,
      title: "TACTICAL ANALYTICS",
      description:
        "Advanced intelligence on your financial battlefield. Strategic insights that give you the competitive edge.",
      gradient: "from-emerald-700 to-green-800",
      bgColor: "bg-emerald-50 dark:bg-emerald-950/20",
      accentColor: "border-emerald-500",
    },
    {
      icon: <RefreshCw className="h-8 w-8 text-white" />,
      title: "LIGHTNING STRIKES",
      description:
        "Execute transfers with the speed of lightning. No delays, no compromises, just pure financial velocity.",
      gradient: "from-red-700 to-rose-800",
      bgColor: "bg-red-50 dark:bg-red-950/20",
      accentColor: "border-red-500",
    },
    {
      icon: <Smartphone className="h-8 w-8 text-white" />,
      title: "MOBILE COMMAND",
      description: "Your financial empire at your fingertips. Command center technology in the palm of your hand.",
      gradient: "from-blue-800 to-indigo-900",
      bgColor: "bg-blue-50 dark:bg-blue-950/20",
      accentColor: "border-blue-500",
    },
    {
      icon: <Shield className="h-8 w-8 text-white" />,
      title: "THREAT ELIMINATION",
      description: "Advanced threat detection and elimination systems. Your financial perimeter is always protected.",
      gradient: "from-purple-800 to-violet-900",
      bgColor: "bg-purple-50 dark:bg-purple-950/20",
      accentColor: "border-purple-500",
    },
  ]

  return (
    <section id="features" className="w-full py-16 md:py-24 lg:py-32 bg-slate-50 dark:bg-slate-950">
      <div className="container px-4 md:px-6">
        <div className="flex flex-col items-center justify-center space-y-4 text-center mb-16">
          <div className="inline-flex items-center px-6 py-3 bg-slate-900 border-2 border-amber-500">
            <span className="text-sm font-black text-amber-400 tracking-wider">⚡ ALPHA FEATURES</span>
          </div>
          <div className="space-y-4">
            <h2 className="text-3xl font-black tracking-tight sm:text-4xl md:text-5xl text-slate-900 dark:text-white">
              ENGINEERED FOR
              <span className="block bg-gradient-to-r from-amber-600 to-yellow-600 bg-clip-text text-transparent">
                DOMINANCE
              </span>
            </h2>
            <p className="max-w-[900px] text-xl text-slate-700 dark:text-slate-300 font-semibold leading-relaxed">
              CapitalBridge Bank delivers uncompromising financial power with precision-engineered features built for leaders
              who demand excellence.
            </p>
          </div>
        </div>

        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
          {features.map((feature, index) => (
            <div
              key={index}
              className={`group relative overflow-hidden ${feature.bgColor} border-2 ${feature.accentColor} p-8 shadow-lg hover:shadow-2xl transition-all duration-300 hover:-translate-y-2 hover:border-amber-500`}
            >
              {/* Sharp geometric background */}
              <div className="absolute inset-0 bg-gradient-to-br from-slate-900/5 to-transparent dark:from-white/5 dark:to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>

              <div className="relative flex flex-col items-center space-y-4 text-center">
                {/* Icon Container - Angular design */}
                <div
                  className={`flex h-16 w-16 items-center justify-center bg-gradient-to-r ${feature.gradient} shadow-xl group-hover:scale-110 transition-transform duration-300 border-2 border-amber-500/50`}
                >
                  {feature.icon}
                </div>

                <div className="space-y-3">
                  <h3 className="text-xl font-black text-slate-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors tracking-wide">
                    {feature.title}
                  </h3>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed font-medium">
                    {feature.description}
                  </p>
                </div>

                {/* Sharp decorative element */}
                <div
                  className={`absolute -bottom-2 -right-2 h-20 w-20 bg-gradient-to-r ${feature.gradient} opacity-10 group-hover:opacity-20 transition-opacity duration-300 transform rotate-45`}
                ></div>
              </div>
            </div>
          ))}
        </div>

        {/* Bottom CTA with masculine styling */}
        <div className="mt-16 text-center">
          <div className="inline-flex items-center space-x-4 text-sm font-bold text-slate-600 dark:text-slate-400 bg-slate-900 dark:bg-slate-800 px-6 py-3 border-2 border-amber-500">
            <div className="flex space-x-1">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="w-3 h-3 bg-amber-500 transform rotate-45"></div>
              ))}
            </div>
            <span className="text-amber-400">TRUSTED BY 100,000+ ALPHA LEADERS WORLDWIDE</span>
          </div>
        </div>
      </div>
    </section>
  )
}
