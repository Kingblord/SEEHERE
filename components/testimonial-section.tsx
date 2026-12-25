import { Quote } from "lucide-react"

export function TestimonialSection() {
  const testimonials = [
    {
      quote:
        "CapitalBridge Bank transformed my business operations completely. The precision and power of their platform gives me the competitive edge I need.",
      author: "Marcus Steel",
      role: "CEO, Steel Industries",
      avatar: "/placeholder.svg?height=60&width=60",
      rating: 5,
      gradient: "from-slate-700 to-slate-900",
    },
    {
      quote:
        "Three years with CapitalBridge Bank and they've never failed to deliver. Their support team operates with military precision and excellence.",
      author: "Viktor Chen",
      role: "Investment Director",
      avatar: "/placeholder.svg?height=60&width=60",
      rating: 5,
      gradient: "from-amber-600 to-yellow-700",
    },
    {
      quote:
        "The mobile command center is revolutionary. I control my entire financial empire from anywhere. CapitalBridge Bank is banking for champions.",
      author: "Alexandra Rodriguez",
      role: "Portfolio Manager",
      avatar: "/placeholder.svg?height=60&width=60",
      rating: 5,
      gradient: "from-emerald-700 to-green-800",
    },
  ]

  return (
    <section id="testimonials" className="relative w-full py-16 md:py-24 lg:py-32 overflow-hidden">
      {/* Masculine dark background */}
      <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-gray-900 to-black">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg width=&quot;60&quot; height=&quot;60&quot; viewBox=&quot;0 0 60 60&quot; xmlns=&quot;http://www.w3.org/2000/svg&quot;%3E%3Cg fill=&quot;none&quot; fillRule=&quot;evenodd&quot;%3E%3Cg fill=&quot;%23D4AF37&quot; fillOpacity=&quot;.05&quot;%3E%3Cpath d=&quot;M30 30l15-15v30l-15-15zm-15 0L0 15v30l15-15z&quot;/%3E%3C/g%3E%3C/g%3E%3C/svg%3E')] opacity-40"></div>
      </div>

      <div className="relative container px-4 md:px-6 z-10">
        <div className="flex flex-col items-center justify-center space-y-4 text-center mb-16">
          <div className="inline-flex items-center px-6 py-3 bg-slate-900/80 backdrop-blur-sm border-2 border-amber-500">
            <span className="text-sm font-black text-amber-400 tracking-wider">🏆 CAPITALBRIDGE TESTIMONIALS</span>
          </div>
          <div className="space-y-4">
            <h2 className="text-3xl font-black tracking-tight sm:text-4xl md:text-5xl text-white">
              LEADERS CHOOSE
              <span className="block bg-gradient-to-r from-amber-400 to-yellow-500 bg-clip-text text-transparent">
                CAPITALBRIDGE BANK
              </span>
            </h2>
            <p className="max-w-[900px] text-xl text-gray-300 font-semibold leading-relaxed">
              Elite professionals and industry leaders trust CapitalBridge Bank to power their financial success.
            </p>
          </div>
        </div>

        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 md:grid-cols-3">
          {testimonials.map((testimonial, index) => (
            <div
              key={index}
              className="group relative overflow-hidden bg-slate-900/60 backdrop-blur-sm border-2 border-slate-700 p-8 shadow-2xl hover:shadow-3xl transition-all duration-300 hover:-translate-y-2 hover:border-amber-500"
            >
              {/* Sharp gradient border effect */}
              <div
                className={`absolute inset-0 bg-gradient-to-r ${testimonial.gradient} opacity-0 group-hover:opacity-10 transition-opacity duration-300`}
              ></div>

              <div className="relative flex flex-col space-y-6">
                {/* Quote Icon - Angular design */}
                <div
                  className={`flex h-14 w-14 items-center justify-center bg-gradient-to-r ${testimonial.gradient} shadow-xl border-2 border-amber-500/50`}
                >
                  <Quote className="h-7 w-7 text-white" />
                </div>

                {/* Rating with sharp stars */}
                <div className="flex space-x-1">
                  {[...Array(testimonial.rating)].map((_, i) => (
                    <div key={i} className="w-5 h-5 bg-amber-500 transform rotate-45"></div>
                  ))}
                </div>

                {/* Quote */}
                <blockquote className="text-gray-100 leading-relaxed text-lg font-medium">
                  {`"${testimonial.quote}"`}
                </blockquote>

                {/* Author */}
                <div className="flex items-center space-x-4 pt-4 border-t-2 border-slate-700">
                  <div className="relative">
                    <img
                      src={testimonial.avatar || "/placeholder.svg"}
                      alt={testimonial.author}
                      className="h-14 w-14 object-cover border-2 border-amber-500/50"
                    />
                    <div
                      className={`absolute -bottom-1 -right-1 h-5 w-5 bg-gradient-to-r ${testimonial.gradient} border-2 border-slate-900 transform rotate-45`}
                    ></div>
                  </div>
                  <div>
                    <p className="font-black text-white text-lg">{testimonial.author}</p>
                    <p className="text-sm text-amber-400 font-semibold">{testimonial.role}</p>
                  </div>
                </div>

                {/* Sharp decorative element */}
                <div
                  className={`absolute -top-4 -right-4 h-24 w-24 bg-gradient-to-r ${testimonial.gradient} opacity-5 group-hover:opacity-15 transition-opacity duration-300 transform rotate-45`}
                ></div>
              </div>
            </div>
          ))}
        </div>

        {/* Bottom Stats with masculine styling */}
        <div className="mt-16 grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
          <div className="space-y-2 p-4 bg-slate-900/50 border-2 border-slate-700">
            <div className="text-3xl font-black text-amber-400">100K+</div>
            <div className="text-sm text-gray-300 font-bold">ALPHA LEADERS</div>
          </div>
          <div className="space-y-2 p-4 bg-slate-900/50 border-2 border-slate-700">
            <div className="text-3xl font-black text-amber-400">99.9%</div>
            <div className="text-sm text-gray-300 font-bold">FORTRESS UPTIME</div>
          </div>
          <div className="space-y-2 p-4 bg-slate-900/50 border-2 border-slate-700">
            <div className="text-3xl font-black text-amber-400">24/7</div>
            <div className="text-sm text-gray-300 font-bold">ELITE SUPPORT</div>
          </div>
          <div className="space-y-2 p-4 bg-slate-900/50 border-2 border-slate-700">
            <div className="text-3xl font-black text-amber-400">5.0★</div>
            <div className="text-sm text-gray-300 font-bold">CHAMPION RATING</div>
          </div>
        </div>
      </div>
    </section>
  )
}
