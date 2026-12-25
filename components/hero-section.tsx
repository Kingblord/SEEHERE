"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { ArrowRight, Shield, Zap, TrendingUp, Award } from "lucide-react"

export function HeroSection() {
  const [scrollY, setScrollY] = useState(0)

  useEffect(() => {
    const handleScroll = () => {
      setScrollY(window.scrollY)
    }

    window.addEventListener("scroll", handleScroll)
    return () => {
      window.removeEventListener("scroll", handleScroll)
    }
  }, [])

  return (
    <div className="relative overflow-hidden">
      {/* Masculine liquid flowing background */}
      <div className="absolute inset-0 z-0">
        <div className="absolute inset-0 bg-gradient-to-b from-slate-900 via-gray-900 to-black"></div>

        {/* Animated liquid waves with masculine colors */}
        <div className="absolute top-0 left-0 w-full h-full overflow-hidden">
          <svg
            className="absolute top-0 w-full"
            style={{
              transform: `translateY(${scrollY * 0.2}px)`,
              transition: "transform 0.1s ease-out",
            }}
            viewBox="0 0 1440 320"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              fill="rgba(30, 41, 59, 0.8)"
              fillOpacity="0.8"
              d="M0,192L48,176C96,160,192,128,288,133.3C384,139,480,181,576,186.7C672,192,768,160,864,154.7C960,149,1056,171,1152,165.3C1248,160,1344,128,1392,112L1440,96L1440,320L1392,320C1344,320,1248,320,1152,320C1056,320,960,320,864,320C768,320,672,320,576,320C480,320,384,320,288,320C192,320,96,320,48,320L0,320Z"
            ></path>
          </svg>

          <svg
            className="absolute top-0 w-full"
            style={{
              transform: `translateY(${scrollY * 0.3}px)`,
              transition: "transform 0.1s ease-out",
            }}
            viewBox="0 0 1440 320"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              fill="rgba(15, 23, 42, 0.7)"
              fillOpacity="0.7"
              d="M0,224L48,229.3C96,235,192,245,288,240C384,235,480,213,576,202.7C672,192,768,192,864,197.3C960,203,1056,213,1152,202.7C1248,192,1344,160,1392,144L1440,128L1440,320L1392,320C1344,320,1248,320,1152,320C1056,320,960,320,864,320C768,320,672,320,576,320C480,320,384,320,288,320C192,320,96,320,48,320L0,320Z"
            ></path>
          </svg>

          {/* Thick dripping liquid effect with masculine colors */}
          <div className="absolute top-0 left-0 w-full">
            <svg
              className="w-full"
              style={{
                transform: `translateY(${scrollY * 0.15}px)`,
                transition: "transform 0.1s ease-out",
              }}
              viewBox="0 0 1440 200"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                className="animate-slow-drip"
                fill="rgba(51, 65, 85, 0.9)"
                d="M0,32L80,53.3C160,75,320,117,480,117.3C640,117,800,75,960,64C1120,53,1280,75,1360,85.3L1440,96L1440,320L1360,320C1280,320,1120,320,960,320C800,320,640,320,480,320C320,320,160,320,80,320L0,320Z"
              ></path>
            </svg>

            {/* Drip elements with steel/gold colors */}
            <div className="absolute top-0 left-1/4 w-8 h-32 animate-drip-1">
              <div className="w-full h-full bg-gradient-to-b from-slate-600 to-slate-800 rounded-b-full"></div>
            </div>

            <div className="absolute top-0 left-2/3 w-10 h-48 animate-drip-2">
              <div className="w-full h-full bg-gradient-to-b from-amber-600 to-yellow-700 rounded-b-full"></div>
            </div>

            <div className="absolute top-0 left-1/2 w-12 h-40 animate-drip-3">
              <div className="w-full h-full bg-gradient-to-b from-gray-600 to-slate-800 rounded-b-full"></div>
            </div>
          </div>

          {/* Metallic bubbles */}
          <div className="absolute top-1/4 left-1/4 w-8 h-8 rounded-full bg-slate-500/20 animate-float-slow"></div>
          <div className="absolute top-1/3 left-2/3 w-6 h-6 rounded-full bg-amber-500/20 animate-float-medium"></div>
          <div className="absolute top-1/2 left-1/3 w-10 h-10 rounded-full bg-gray-500/20 animate-float-fast"></div>
        </div>
      </div>

      {/* Content */}
      <div className="container relative z-10 px-4 py-24 mx-auto sm:px-6 lg:px-8">
        <div className="grid items-center grid-cols-1 gap-12 lg:grid-cols-2">
          <div className="max-w-2xl mx-auto text-center lg:text-left lg:mx-0">
            <div className="inline-flex items-center px-4 py-1.5 mb-6 text-xs font-bold text-amber-100 bg-slate-800/80 backdrop-blur-sm border border-amber-500/30">
              <Award className="w-4 h-4 mr-2 text-amber-400" />
              <span>ELITE BANKING EXCELLENCE</span>
            </div>

            <h1 className="mb-6 text-4xl font-black tracking-tight text-white sm:text-5xl md:text-6xl">
              <span className="block">CAPITALBRIDGE BANK</span>
              <span className="block bg-gradient-to-r from-amber-400 via-yellow-500 to-amber-600 bg-clip-text text-transparent">
                DOMINATES FINANCE
              </span>
            </h1>

            <p className="mb-8 text-lg font-medium text-gray-300 sm:text-xl">
              Engineered for success. Built for leaders. CapitalBridge Bank delivers uncompromising financial power with
              military-grade security and precision-crafted banking solutions.
            </p>

            <div className="flex flex-col items-center space-y-4 sm:flex-row sm:space-y-0 sm:space-x-4 lg:justify-start">
              <Link href="/register">
                <Button
                  size="lg"
                  className="w-full sm:w-auto bg-gradient-to-r from-amber-600 to-yellow-600 hover:from-amber-700 hover:to-yellow-700 text-black font-bold text-lg border-0 shadow-lg"
                >
                  CLAIM YOUR POWER
                  <ArrowRight className="w-5 h-5 ml-2" />
                </Button>
              </Link>
              <Link href="/learn-more">
                <Button
                  size="lg"
                  variant="outline"
                  className="w-full sm:w-auto border-2 border-slate-500 text-white hover:bg-slate-800/50 font-bold"
                >
                  EXPLORE FEATURES
                </Button>
              </Link>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-6 mt-8 text-sm font-semibold lg:justify-start">
              <div className="flex items-center text-gray-300">
                <Shield className="w-5 h-5 mr-2 text-amber-400" />
                <span>FORTRESS SECURITY</span>
              </div>
              <div className="flex items-center text-gray-300">
                <Zap className="w-5 h-5 mr-2 text-amber-400" />
                <span>INSTANT EXECUTION</span>
              </div>
              <div className="flex items-center text-gray-300">
                <TrendingUp className="w-5 h-5 mr-2 text-amber-400" />
                <span>ELITE PERFORMANCE</span>
              </div>
            </div>
          </div>

          <div className="relative">
            <div className="relative p-4 lg:p-0">
              <div className="relative z-10 p-6 overflow-hidden bg-slate-900/60 backdrop-blur-lg border border-slate-700 shadow-2xl lg:p-8">
                <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-amber-500/10 to-transparent"></div>
                <div className="relative bg-black/50 p-6 border border-slate-600">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-white text-lg">PORTFOLIO COMMAND</h3>
                      <div className="w-10 h-10 bg-gradient-to-r from-amber-500 to-yellow-500 flex items-center justify-center font-black text-black p-1">
                        <img
                          src="/images/capitalbridgelogo.png"
                          alt="CapitalBridge Bank Logo"
                          className="w-full h-full object-contain"
                        />
                      </div>
                    </div>
                    <div className="text-3xl font-black text-amber-400">$847,250.00</div>
                    <div className="flex items-center text-green-400 text-sm font-semibold">
                      <TrendingUp className="w-4 h-4 mr-1" />
                      +24.7% DOMINATION
                    </div>
                  </div>
                </div>
              </div>

              {/* Floating elements with masculine design */}
              <div className="absolute top-1/4 -left-8 z-20 p-4 bg-slate-900/80 backdrop-blur-lg border border-amber-500/50 shadow-lg transform -rotate-6 animate-float-slow">
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 bg-gradient-to-br from-green-600 to-emerald-700 flex items-center justify-center font-black text-white">
                    ⚡
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white">LIGHTNING TRANSFER</p>
                    <p className="text-xs text-amber-400 font-semibold">ZERO DELAY</p>
                  </div>
                </div>
              </div>

              <div className="absolute bottom-1/4 -right-8 z-20 p-4 bg-slate-900/80 backdrop-blur-lg border border-amber-500/50 shadow-lg transform rotate-6 animate-float-medium">
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 bg-gradient-to-br from-red-600 to-rose-700 flex items-center justify-center font-black text-white">
                    🛡️
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white">VAULT SECURITY</p>
                    <p className="text-xs text-amber-400 font-semibold">IMPENETRABLE</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
