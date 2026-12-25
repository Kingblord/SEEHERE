"use client"

import { useState, useEffect } from "react"
import Link from "next/link"

const styles = `
:root{
  --yellow:#ffd12e;--blue:#2463f6;--ink:#15161d;--muted:#66666d;--paper:#fff;
  --line:rgba(21,22,29,.14);--radius:22px;--max:1240px;
}
.cb-page *{box-sizing:border-box}
.cb-page{scroll-behavior:smooth}
.cb-page a{color:inherit;text-decoration:none}
.cb-page button{font:inherit;cursor:pointer}
.cb-page img{display:block;max-width:100%}
.cb-wrap{width:min(var(--max),calc(100% - 56px));margin-inline:auto}
.cb-site-header{position:absolute;top:0;left:0;right:0;z-index:20;color:#fff}
.cb-navbar{height:88px;display:flex;align-items:center;justify-content:space-between}
.cb-brand{font-size:30px;font-weight:650;letter-spacing:-.075em;line-height:1}
.cb-brand span{color:var(--yellow)}
.cb-nav-links{display:flex;align-items:center;gap:30px;font-size:13px;letter-spacing:.01em}
.cb-nav-links a{opacity:.9;transition:opacity .2s}
.cb-nav-links a:hover{opacity:1}
.cb-nav-actions{display:flex;align-items:center;gap:12px}
.cb-btn{display:inline-flex;align-items:center;justify-content:center;min-height:54px;padding:0 26px;border:1px solid transparent;border-radius:12px;font-size:15px;font-weight:550;transition:transform .2s,box-shadow .2s,background .2s}
.cb-btn:hover{transform:translateY(-2px)}
.cb-btn-yellow{background:var(--yellow);color:#111}
.cb-btn-outline{border-color:rgba(255,255,255,.65);background:rgba(20,20,25,.14);color:#fff}
.cb-btn-blue{background:var(--blue);color:white;box-shadow:0 5px 16px #2463f64a}
.cb-menu-toggle{width:46px;height:46px;border:0;background:transparent;color:white;display:grid;place-items:center;margin-left:8px}
.cb-hamburger{width:22px;display:grid;gap:6px}
.cb-hamburger i{height:2px;width:100%;display:block;background:currentColor;transition:transform .2s}
.cb-hero{min-height:780px;height:min(900px,100svh);display:flex;align-items:center;position:relative;overflow:hidden;color:#fff;background:#191a20}
.cb-hero-photo{position:absolute;inset:0;background-image:linear-gradient(90deg,rgba(13,14,20,.88) 0%,rgba(13,14,20,.55) 52%,rgba(13,14,20,.42) 100%),linear-gradient(0deg,rgba(12,13,18,.45),rgba(12,13,18,.1)),url('https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=2200&q=85');background-size:cover;background-position:center}
.cb-hero-photo:after{content:"";position:absolute;inset:0;opacity:.13;pointer-events:none;background-image:repeating-linear-gradient(0deg,transparent 0px,transparent 2px,rgba(255,255,255,.2) 3px),repeating-linear-gradient(90deg,transparent 0px,transparent 2px,rgba(255,255,255,.16) 3px);mix-blend-mode:screen}
.cb-hero-content{position:relative;z-index:2;padding-top:86px;max-width:760px}
.cb-eyebrow{font-size:11px;letter-spacing:.2em;text-transform:uppercase;font-weight:650;margin:0 0 25px;opacity:.82}
.cb-hero h1{font-size:clamp(52px,8vw,104px);line-height:.91;letter-spacing:-.075em;font-weight:450;text-transform:uppercase;max-width:800px;margin:0 0 30px}
.cb-pronunciation{font-size:15px;opacity:.9;margin:0 0 24px}
.cb-hero-copy{font-size:clamp(16px,1.7vw,20px);line-height:1.6;max-width:510px;color:rgba(255,255,255,.85);margin:0 0 42px}
.cb-hero-buttons{display:flex;gap:14px;flex-wrap:wrap}
.cb-hero-buttons .cb-btn{min-width:180px;min-height:64px;border-radius:14px;font-size:17px}
.cb-hero-buttons .cb-btn-yellow{min-width:220px}
.cb-scroll-cue{position:absolute;bottom:25px;left:50%;transform:translateX(-50%);font-size:10px;letter-spacing:.18em;text-transform:uppercase;opacity:.7;display:flex;gap:10px;align-items:center}
.cb-scroll-cue:before{content:"";height:1px;width:28px;background:currentColor}
.cb-section{padding:110px 0}
.cb-section-yellow{background:var(--yellow)}
.cb-section-dark{background:#15161d;color:#fff}
.cb-section-white{background:#fff}
.cb-section-head{max-width:800px;margin-bottom:58px}
.cb-kicker{font-size:11px;letter-spacing:.19em;text-transform:uppercase;font-weight:700;margin:0 0 22px;opacity:.72}
.cb-section h2{font-size:clamp(36px,5vw,68px);line-height:1.02;letter-spacing:-.065em;font-weight:480;margin:0 0 26px}
.cb-lead{font-size:clamp(17px,1.9vw,22px);line-height:1.55;max-width:760px;margin:0;color:rgba(21,22,29,.76)}
.cb-section-dark .cb-lead{color:rgba(255,255,255,.7)}
.cb-steps{display:grid;grid-template-columns:repeat(3,1fr);gap:22px}
.cb-step-card{min-width:0}
.cb-step-title{display:flex;align-items:center;gap:14px;margin-bottom:22px}
.cb-step-number{display:grid;place-items:center;flex:0 0 38px;width:38px;height:38px;background:var(--blue);color:#fff;border-radius:50%;font-weight:800;font-size:19px}
.cb-step-title h3{font-size:clamp(20px,2.1vw,28px);font-weight:520;letter-spacing:-.05em;margin:0}
.cb-step-card p{font-size:16px;line-height:1.65;color:rgba(21,22,29,.76);margin:0 0 20px}
.cb-step-card em{display:block;font-size:14px;line-height:1.65;color:rgba(21,22,29,.62)}
.cb-visual-card{margin-top:34px;border-radius:24px;overflow:hidden;position:relative;min-height:350px;background:#e9e4dc;box-shadow:0 16px 45px #6d4f1820}
.cb-visual-card img{width:100%;height:350px;object-fit:cover}
.cb-live-pill{position:absolute;top:14px;left:14px;border-radius:50px;padding:8px 12px;background:#292a30;color:#fff;font-size:10px;letter-spacing:.12em;text-transform:uppercase}
.cb-live-pill:before{content:"";display:inline-block;width:7px;height:7px;border-radius:50%;background:#ff5b63;margin-right:7px}
.cb-float-ui{position:absolute;bottom:18px;left:18px;right:18px;padding:18px;background:#fff;border-radius:15px;box-shadow:0 12px 35px #0002;color:#15161d}
.cb-float-ui small{color:#777;font-size:11px}
.cb-float-ui strong{display:block;font-size:24px;margin:5px 0 10px}
.cb-ui-line{height:8px;border-radius:8px;background:#e9e9ed;margin:9px 0;width:78%}
.cb-ui-line.short{width:48%}
.cb-ui-action{background:var(--blue);height:34px;border-radius:9px;margin-top:13px}
.cb-split{display:grid;grid-template-columns:1fr 1fr;gap:70px;align-items:center}
.cb-split.reverse .cb-split-copy{order:2}
.cb-split.reverse .cb-split-visual{order:1}
.cb-split-copy h2{max-width:620px}
.cb-split-copy p{font-size:17px;line-height:1.7;color:var(--muted);max-width:560px}
.cb-section-dark .cb-split-copy p{color:rgba(255,255,255,.68)}
.cb-split-visual{min-height:440px;position:relative;border-radius:25px;overflow:hidden;background:#e8e5df}
.cb-split-visual img{width:100%;height:440px;object-fit:cover}
.cb-ui-overlay{position:absolute;left:7%;right:7%;bottom:7%;background:#fff;border-radius:18px;padding:22px;box-shadow:0 18px 40px #0002}
.cb-ui-overlay .cb-ui-top{display:flex;justify-content:space-between;align-items:center;font-size:12px;color:#777}
.cb-amount{font-size:35px;font-weight:600;letter-spacing:-.06em;margin:16px 0}
.cb-badge{font-size:10px;background:#e8f8ed;color:#1d8e4d;border-radius:20px;padding:6px 9px}
.cb-feature-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin-top:55px}
.cb-feature-card{border:1px solid var(--line);padding:28px;border-radius:20px;min-height:210px;display:flex;flex-direction:column;justify-content:space-between}
.cb-section-dark .cb-feature-card{border-color:#ffffff28}
.cb-feature-icon{height:44px;width:44px;border-radius:13px;background:var(--yellow);color:#15161d;display:grid;place-items:center;font-size:21px;font-weight:700}
.cb-feature-card h3{font-size:23px;letter-spacing:-.05em;font-weight:520;margin:26px 0 10px}
.cb-feature-card p{font-size:14px;line-height:1.6;color:var(--muted);margin:0}
.cb-section-dark .cb-feature-card p{color:#b6b6be}
.cb-method-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}
.cb-method-card{min-height:210px;border-radius:18px;padding:22px;background:#24252c;display:flex;flex-direction:column;justify-content:space-between;overflow:hidden;position:relative}
.cb-method-card:after{content:"";position:absolute;inset:0;background:linear-gradient(145deg,transparent 15%,rgba(0,0,0,.6));pointer-events:none}
.cb-method-card img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.6}
.cb-method-card span,.cb-method-card h3{position:relative;z-index:1}
.cb-method-card span{font-size:10px;letter-spacing:.17em;text-transform:uppercase;color:#ddd}
.cb-method-card h3{font-size:23px;line-height:1.05;letter-spacing:-.05em;color:#fff;font-weight:500;margin:0}
.cb-sector-strip{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}
.cb-sector{border-radius:18px;overflow:hidden;min-height:260px;position:relative;background:#222}
.cb-sector img{width:100%;height:260px;object-fit:cover;opacity:.7}
.cb-sector:after{content:"";position:absolute;inset:0;background:linear-gradient(0deg,#121319 0%,transparent 75%)}
.cb-sector h3{position:absolute;z-index:1;bottom:20px;left:20px;color:white;font-size:24px;font-weight:500;margin:0}
.cb-quote-band{padding:70px 0;background:var(--yellow)}
.cb-quote-inner{display:flex;align-items:center;justify-content:space-between;gap:30px}
.cb-quote-inner h2{max-width:760px;margin:0;font-size:clamp(34px,4.6vw,60px)}
.cb-quote-inner .cb-btn{flex-shrink:0;background:var(--ink);color:#fff}
.cb-faq-grid{display:grid;grid-template-columns:.7fr 1.3fr;gap:70px}
.cb-faq-list details{border-top:1px solid var(--line);padding:23px 0}
.cb-faq-list details:last-child{border-bottom:1px solid var(--line)}
.cb-faq-list summary{list-style:none;display:flex;justify-content:space-between;gap:18px;cursor:pointer;font-size:20px;font-weight:500}
.cb-faq-list summary::-webkit-details-marker{display:none}
.cb-faq-list summary:after{content:"+";font-size:25px;font-weight:300}
.cb-faq-list details[open] summary:after{content:"−"}
.cb-faq-list p{font-size:15px;line-height:1.7;color:var(--muted);max-width:620px}
.cb-footer{background:#15161d;color:#fff;padding:72px 0 28px}
.cb-footer-top{display:grid;grid-template-columns:1.4fr repeat(3,1fr);gap:45px;padding-bottom:65px}
.cb-footer-brand p{max-width:260px;color:#aaaab3;line-height:1.6;font-size:14px}
.cb-footer-col h4{font-size:11px;letter-spacing:.17em;text-transform:uppercase;color:#8d8d98;margin:5px 0 22px}
.cb-footer-col a{display:block;font-size:14px;color:#e3e3e8;margin:15px 0}
.cb-footer-bottom{border-top:1px solid #ffffff24;padding-top:22px;display:flex;justify-content:space-between;gap:20px;color:#9999a4;font-size:12px}
.cb-menu-overlay{position:fixed;z-index:50;inset:0;background:#fff;color:#15161d;overflow-y:auto;display:none}
.cb-menu-overlay.open{display:block}
.cb-menu-top{height:70px;background:#15161d;color:#fff;display:flex;align-items:center;justify-content:center;position:sticky;top:0;z-index:3;background-image:linear-gradient(90deg,#15161de8,#15161d99),url('https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=900&q=70');background-position:center 40%;background-size:cover}
.cb-menu-top .cb-brand{font-size:28px}
.cb-menu-close{position:absolute;right:20px;top:17px;width:36px;height:36px;border:0;background:transparent;color:white;font-size:28px;font-weight:250;line-height:1}
.cb-menu-content{padding:27px 36px 24px;max-width:680px;margin:0 auto}
.cb-menu-label{font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:#696970;margin:0 0 24px;font-weight:650}
.cb-menu-item{display:block;margin:0 0 32px}
.cb-menu-item .cb-item-title{font-size:16px;line-height:1.35;display:block;letter-spacing:-.025em}
.cb-menu-item .cb-item-sub{display:block;color:#707077;font-size:13px;line-height:1.5;margin-top:6px;letter-spacing:-.01em}
.cb-menu-single{font-size:18px;display:block;margin:0 0 52px;letter-spacing:-.025em}
.cb-menu-single.compact{margin-bottom:32px}
.cb-menu-rule{border:0;border-top:1px solid #e5e5e9;margin:40px -14px 25px}
.cb-menu-actions{display:grid;gap:12px;padding:0 0 12px}
.cb-menu-actions .cb-btn{height:46px;min-height:46px;border-radius:10px;font-size:14px;font-weight:500}
.cb-menu-actions .cb-btn-outline-menu{background:#fff;border:1px solid #315dba;color:#15161d;box-shadow:none}
@media(max-width:850px){
 .cb-wrap{width:calc(100% - 44px)}
 .cb-navbar{height:70px}
 .cb-nav-links,.cb-nav-actions .desktop-cta{display:none}
 .cb-brand{font-size:27px}
 .cb-hero{min-height:690px;height:92svh;max-height:900px}
 .cb-hero-content{padding-top:78px}
 .cb-hero h1{font-size:clamp(48px,10.5vw,76px);max-width:570px}
 .cb-hero-buttons .cb-btn{min-width:calc(50% - 7px);flex:1}
 .cb-hero-buttons .cb-btn-yellow{min-width:calc(50% - 7px)}
 .cb-section{padding:78px 0}
 .cb-section-head{margin-bottom:42px}
 .cb-steps{grid-template-columns:1fr;gap:54px}
 .cb-step-title h3{font-size:28px}
 .cb-visual-card{max-width:420px;margin:28px auto 0}
 .cb-split{grid-template-columns:1fr;gap:34px}
 .cb-split.reverse .cb-split-copy,.cb-split.reverse .cb-split-visual{order:initial}
 .cb-split-visual,.cb-split-visual img{min-height:330px;height:330px}
 .cb-feature-grid{grid-template-columns:1fr 1fr}
 .cb-method-grid{grid-template-columns:1fr 1fr}
 .cb-sector-strip{grid-template-columns:1fr 1fr}
 .cb-quote-inner{align-items:flex-start;flex-direction:column}
 .cb-faq-grid{grid-template-columns:1fr;gap:25px}
 .cb-footer-top{grid-template-columns:1fr 1fr;gap:35px 24px}
 .cb-footer-brand{grid-column:1/-1}
}
@media(max-width:480px){
 .cb-wrap{width:calc(100% - 36px)}
 .cb-hero{min-height:690px;height:100svh}
 .cb-hero-photo{background-position:58% center}
 .cb-hero-content{padding-top:62px}
 .cb-hero h1{font-size:clamp(45px,11.5vw,62px);line-height:.94;margin-bottom:28px}
 .cb-hero-copy{font-size:16px;margin-bottom:34px}
 .cb-hero-buttons{gap:12px}
 .cb-hero-buttons .cb-btn{min-height:58px;padding:0 12px;font-size:15px;border-radius:13px}
 .cb-hero-buttons .cb-btn-yellow{min-width:0}
 .cb-section{padding:70px 0}
 .cb-section h2{font-size:42px}
 .cb-step-title{align-items:flex-start}
 .cb-step-number{flex-basis:34px;width:34px;height:34px;font-size:17px}
 .cb-step-title h3{font-size:25px}
 .cb-step-card p{font-size:15px}
 .cb-visual-card,.cb-visual-card img{min-height:300px;height:300px}
 .cb-feature-grid{grid-template-columns:1fr}
 .cb-feature-card{min-height:180px;padding:24px}
 .cb-method-card{min-height:175px;padding:16px}
 .cb-method-card h3{font-size:20px}
 .cb-sector img,.cb-sector{min-height:190px;height:190px}
 .cb-sector h3{font-size:20px;left:14px;bottom:14px}
 .cb-footer-top{grid-template-columns:1fr 1fr}
 .cb-footer-col a{font-size:13px}
 .cb-footer-bottom{flex-direction:column}
 .cb-menu-content{padding:27px 36px 22px}
 .cb-menu-item{margin-bottom:32px}
 .cb-menu-single{margin-bottom:52px}
}
@media(prefers-reduced-motion:reduce){.cb-page{scroll-behavior:auto}.cb-page *,.cb-page *:before,.cb-page *:after{animation:none!important;transition:none!important}}
`

export function CapitalBridgeLanding() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [year, setYear] = useState("")

  useEffect(() => {
    setYear(new Date().getFullYear().toString())
  }, [])

  useEffect(() => {
    if (menuOpen) {
      document.body.classList.add("menu-open")
    } else {
      document.body.classList.remove("menu-open")
    }
    return () => document.body.classList.remove("menu-open")
  }, [menuOpen])

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false)
    }
    document.addEventListener("keydown", handleEsc)
    return () => document.removeEventListener("keydown", handleEsc)
  }, [])

  const closeMenu = () => setMenuOpen(false)

  return (
    <div className="cb-page">
      <style>{styles}</style>

      {/* ─── HEADER ���── */}
      <header className="cb-site-header">
        <div className="cb-wrap cb-navbar">
          <a className="cb-brand" href="#home" aria-label="CapitalBridge Bank home">
            capital<span>bridge</span>
          </a>
          <nav className="cb-nav-links" aria-label="Main navigation">
            <a href="#services">Personal</a>
            <a href="#business">Business</a>
            <a href="#cards">Cards</a>
            <a href="#accounts">Accounts</a>
            <a href="#company">About</a>
          </nav>
          <div className="cb-nav-actions">
            <Link className="cb-btn cb-btn-outline desktop-cta" href="/login">
              Log in
            </Link>
            <Link className="cb-btn cb-btn-yellow desktop-cta" href="/register">
              Get Started
            </Link>
            <button
              className="cb-menu-toggle"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
              aria-expanded={menuOpen}
            >
              <span className="cb-hamburger">
                <i></i>
                <i></i>
                <i></i>
              </span>
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* ─── HERO ─── */}
        <section className="cb-hero" id="home">
          <div className="cb-hero-photo"></div>
          <div className="cb-wrap cb-hero-content">
            <p className="cb-eyebrow">Banking you can trust</p>
            <h1>
              CAPITALBRIDGE<br />
              YOUR BANK.<br />
              YOUR FUTURE.
            </h1>
            <p className="cb-pronunciation">Est. 2024 &mdash; New York, NY</p>
            <p className="cb-hero-copy">
              Personal checking, savings, credit cards, and business banking services designed for the way you live and work. Backed by the security and reliability you deserve.
            </p>
            <div className="cb-hero-buttons">
              <Link className="cb-btn cb-btn-outline" href="/login">
                Log in
              </Link>
              <Link className="cb-btn cb-btn-yellow" href="/register">
                Get Started
              </Link>
            </div>
          </div>
          <div className="cb-scroll-cue">Scroll to explore</div>
        </section>

        {/* ─── STEPS ─── */}
        <section className="cb-section cb-section-yellow" id="services">
          <div className="cb-wrap">
            <div className="cb-steps">
              <article className="cb-step-card">
                <div className="cb-step-title">
                  <span className="cb-step-number">1</span>
                  <h3>Open your account</h3>
                </div>
                <p>
                  Get started with a personal checking or savings account in minutes. No hidden fees, no fine print — just straightforward banking with online and mobile access.
                </p>
                <em>FDIC insured up to $250,000. Member FDIC.</em>
                <div className="cb-visual-card">
                  <img
                    loading="lazy"
                    src="https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=900&q=80"
                    alt="Customer using mobile banking"
                  />
                  <span className="cb-live-pill">New account</span>
                  <div className="cb-float-ui">
                    <small>Welcome to CapitalBridge</small>
                    <strong>Your account is ready</strong>
                    <div className="cb-ui-line"></div>
                    <div className="cb-ui-line short"></div>
                    <div className="cb-ui-action"></div>
                  </div>
                </div>
              </article>
              <article className="cb-step-card">
                <div className="cb-step-title">
                  <span className="cb-step-number">2</span>
                  <h3>Manage your money</h3>
                </div>
                <p>
                  Transfer funds, pay bills, deposit checks from your phone, and track every transaction. Real-time alerts and a clear dashboard keep you in control.
                </p>
                <em>Available 24/7 through our mobile app and online banking portal.</em>
                <div className="cb-visual-card">
                  <img
                    loading="lazy"
                    src="https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=900&q=80"
                    alt="Customer managing finances on phone"
                  />
                  <span className="cb-live-pill">Dashboard</span>
                  <div className="cb-float-ui">
                    <small>Available balance</small>
                    <strong>$12,480.00</strong>
                    <div className="cb-ui-line"></div>
                    <div className="cb-ui-line short"></div>
                    <div className="cb-ui-action"></div>
                  </div>
                </div>
              </article>
              <article className="cb-step-card">
                <div className="cb-step-title">
                  <span className="cb-step-number">3</span>
                  <h3>Bank anywhere, anytime</h3>
                </div>
                <p>
                  Secure mobile deposits, instant transfers between accounts, and 24/7 customer support. Your money moves when you need it, from wherever you are.
                </p>
                <em>Free access to over 55,000 ATMs nationwide with our partner network.</em>
                <div className="cb-visual-card">
                  <img
                    loading="lazy"
                    src="https://images.unsplash.com/photo-1551836022-d5d88e9218df?auto=format&fit=crop&w=900&q=80"
                    alt="Customer banking on mobile device"
                  />
                  <span className="cb-live-pill">Mobile banking</span>
                  <div className="cb-float-ui">
                    <small>Transfer status</small>
                    <strong>Transfer complete ✓</strong>
                    <div className="cb-ui-line"></div>
                    <div className="cb-ui-line short"></div>
                    <div className="cb-ui-action"></div>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* ─── BUSINESS BANKING ─── */}
        <section className="cb-section cb-section-white" id="business">
          <div className="cb-wrap cb-split">
            <div className="cb-split-copy">
              <p className="cb-kicker">Business banking services</p>
              <h2>Banking that works as hard as your business.</h2>
              <p>
                From merchant payment processing to business checking accounts, CapitalBridge offers the tools your business needs to accept payments, manage cash flow, and grow with confidence.
              </p>
              <Link className="cb-btn cb-btn-blue" href="/register">
                Open a business account&nbsp; ↗
              </Link>
            </div>
            <div className="cb-split-visual">
              <img
                loading="lazy"
                src="https://images.unsplash.com/photo-1556740738-b6a63e27c4df?auto=format&fit=crop&w=1200&q=85"
                alt="Small business owner managing finances"
              />
              <div className="cb-ui-overlay">
                <div className="cb-ui-top">
                  <span>CapitalBridge business dashboard</span>
                  <span className="cb-badge">● Active</span>
                </div>
                <div className="cb-amount">$48,500</div>
                <small>Monthly revenue processed</small>
                <div className="cb-ui-line"></div>
                <div className="cb-ui-line short"></div>
              </div>
            </div>
          </div>
        </section>

        {/* ─── CARDS ─── */}
        <section className="cb-section cb-section-dark" id="cards">
          <div className="cb-wrap">
            <div className="cb-section-head">
              <p className="cb-kicker">Credit &amp; debit cards</p>
              <h2>
                The card that fits<br />
                your lifestyle.
              </h2>
              <p className="cb-lead">
                Choose from our range of Visa and Mastercard options with rewards, cash back, and competitive rates.
              </p>
            </div>
            <div className="cb-feature-grid">
              <article className="cb-feature-card">
                <span className="cb-feature-icon">↗</span>
                <div>
                  <h3>Cash back rewards</h3>
                  <p>Earn unlimited 1.5% cash back on every purchase with no annual fee and no categories to track.</p>
                </div>
              </article>
              <article className="cb-feature-card">
                <span className="cb-feature-icon">◎</span>
                <div>
                  <h3>Contactless payments</h3>
                  <p>Tap to pay with your card, phone, or watch. Fast, secure, and widely accepted everywhere.</p>
                </div>
              </article>
              <article className="cb-feature-card">
                <span className="cb-feature-icon">✓</span>
                <div>
                  <h3>Fraud protection</h3>
                  <p>Real-time transaction monitoring and $0 fraud liability give you peace of mind with every purchase.</p>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* ─── ACCOUNTS ─── */}
        <section className="cb-section cb-section-white" id="accounts">
          <div className="cb-wrap cb-split reverse">
            <div className="cb-split-copy">
              <p className="cb-kicker">Personal accounts</p>
              <h2>
                Checking and savings. Made simple.
              </h2>
              <p>
                Open a checking account with no monthly maintenance fees and a savings account that earns competitive interest. Manage everything from one dashboard.
              </p>
              <p>
                Free online bill pay, mobile check deposit, and instant transfers between your CapitalBridge accounts.
              </p>
              <Link className="cb-btn cb-btn-blue" href="/register">
                Open an account&nbsp; ↗
              </Link>
            </div>
            <div className="cb-split-visual">
              <img
                loading="lazy"
                src="https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=1200&q=85"
                alt="Personal account management"
              />
              <div className="cb-ui-overlay">
                <div className="cb-ui-top">
                  <span>Total balance</span>
                  <span className="cb-badge">Verified</span>
                </div>
                <div className="cb-amount">$18,420.80</div>
                <div className="cb-ui-line"></div>
                <div className="cb-ui-line short"></div>
              </div>
            </div>
          </div>
        </section>

        {/* ─── ONLINE BANKING ─── */}
        <section className="cb-section cb-section-yellow" id="online-banking">
          <div className="cb-wrap">
            <div className="cb-section-head">
              <p className="cb-kicker">Online &amp; mobile banking</p>
              <h2>
                Your money at your<br />
                fingertips.
              </h2>
              <p className="cb-lead">
                View balances, transfer money, pay bills, and deposit checks from anywhere. Our secure platform makes banking simple and convenient.
              </p>
            </div>
            <div className="cb-feature-grid">
              <article className="cb-feature-card">
                <span className="cb-feature-icon">↔</span>
                <div>
                  <h3>Instant transfers</h3>
                  <p>Send money between your accounts or to other CapitalBridge customers instantly, anytime.</p>
                </div>
              </article>
              <article className="cb-feature-card">
                <span className="cb-feature-icon">▤</span>
                <div>
                  <h3>Mobile deposits</h3>
                  <p>Deposit checks by snapping a photo. No envelope, no branch visit, no waiting in line.</p>
                </div>
              </article>
              <article className="cb-feature-card">
                <span className="cb-feature-icon">⌁</span>
                <div>
                  <h3>Bill pay</h3>
                  <p>Schedule one-time or recurring payments for utilities, rent, subscriptions and more.</p>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* ─── SECURITY ─── */}
        <section className="cb-section cb-section-dark" id="security">
          <div className="cb-wrap">
            <div className="cb-section-head">
              <p className="cb-kicker">Bank-grade security</p>
              <h2>
                Your security is our<br />
                top priority.
              </h2>
              <p className="cb-lead">
                Multi-factor authentication, real-time fraud monitoring, and encryption keep your accounts and information safe.
              </p>
            </div>
            <div className="cb-method-grid">
              <article className="cb-method-card">
                <img
                  loading="lazy"
                  src="https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=700&q=80"
                  alt=""
                />
                <span>01 / Protection</span>
                <h3>Encryption &amp; monitoring</h3>
              </article>
              <article className="cb-method-card">
                <img
                  loading="lazy"
                  src="https://images.unsplash.com/photo-1556740738-b6a63e27c4df?auto=format&fit=crop&w=700&q=80"
                  alt=""
                />
                <span>02 / Alerts</span>
                <h3>Real-time fraud alerts</h3>
              </article>
              <article className="cb-method-card">
                <img
                  loading="lazy"
                  src="https://images.unsplash.com/photo-1556742502-ec7c0e9f34b1?auto=format&fit=crop&w=700&q=80"
                  alt=""
                />
                <span>03 / Access</span>
                <h3>Multi-factor authentication</h3>
              </article>
              <article className="cb-method-card">
                <img
                  loading="lazy"
                  src="https://images.unsplash.com/photo-1556742111-a301076d9d18?auto=format&fit=crop&w=700&q=80"
                  alt=""
                />
                <span>04 / Coverage</span>
                <h3>FDIC insured up to $250K</h3>
              </article>
            </div>
          </div>
        </section>

        {/* ─── WHY CHOOSE US ─── */}
        <section className="cb-section cb-section-white" id="why-us">
          <div className="cb-wrap">
            <div className="cb-section-head">
              <p className="cb-kicker">Why CapitalBridge</p>
              <h2>Banking built around your life.</h2>
              <p className="cb-lead">
                Whether you&rsquo;re saving for a home, running a business, or planning for retirement, CapitalBridge has the accounts and services to help you reach your goals.
              </p>
            </div>
            <div className="cb-sector-strip">
              <article className="cb-sector">
                <img
                  loading="lazy"
                  src="https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=700&q=80"
                  alt="Personal banking"
                />
                <h3>Personal</h3>
              </article>
              <article className="cb-sector">
                <img
                  loading="lazy"
                  src="https://images.unsplash.com/photo-1488648588627-7a9b7a2e4d1a?auto=format&fit=crop&w=700&q=80"
                  alt="Business banking"
                />
                <h3>Business</h3>
              </article>
              <article className="cb-sector">
                <img
                  loading="lazy"
                  src="https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=700&q=80"
                  alt="Savings"
                />
                <h3>Savings</h3>
              </article>
              <article className="cb-sector">
                <img
                  loading="lazy"
                  src="https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=700&q=80"
                  alt="Investments"
                />
                <h3>Investments</h3>
              </article>
            </div>
          </div>
        </section>

        {/* ─── CTA BANNER ─── */}
        <section className="cb-quote-band" id="get-started">
          <div className="cb-wrap cb-quote-inner">
            <h2>Ready to bank with CapitalBridge?</h2>
            <Link className="cb-btn" href="/register">
              Open an account&nbsp; ↗
            </Link>
          </div>
        </section>

        {/* ─── FAQ ─── */}
        <section className="cb-section cb-section-white" id="company">
          <div className="cb-wrap cb-faq-grid">
            <div>
              <p className="cb-kicker">Questions, answered</p>
              <h2>Good to know.</h2>
              <p className="cb-lead">Common questions about banking with CapitalBridge.</p>
            </div>
            <div className="cb-faq-list">
              <details>
                <summary>What is CapitalBridge Bank?</summary>
                <p>
                  CapitalBridge Bank is a full-service financial institution offering personal checking and savings accounts, credit cards, online and mobile banking, and business banking services. We are headquartered in New York, NY and FDIC insured.
                </p>
              </details>
              <details>
                <summary>How do I open an account?</summary>
                <p>
                  Opening an account takes just a few minutes. Click the &ldquo;Open an account&rdquo; button, fill in your details, and you&rsquo;ll be banking in no time. You just need a valid ID and basic personal information.
                </p>
              </details>
              <details>
                <summary>Is my money safe with CapitalBridge?</summary>
                <p>
                  Yes. CapitalBridge Bank uses bank-grade encryption, multi-factor authentication, and real-time fraud monitoring. Deposits are FDIC insured up to $250,000 per depositor.
                </p>
              </details>
            </div>
          </div>
        </section>
      </main>

      {/* ─── FOOTER ─── */}
      <footer className="cb-footer">
        <div className="cb-wrap">
          <div className="cb-footer-top">
            <div className="cb-footer-brand">
              <a className="cb-brand" href="#home">
                capital<span>bridge</span>
              </a>
              <p>Personal and business banking built around your life. Checking, savings, cards, and more.</p>
            </div>
            <div className="cb-footer-col">
              <h4>Personal</h4>
              <a href="#services">Checking accounts</a>
              <a href="#cards">Credit &amp; debit cards</a>
              <a href="#online-banking">Online banking</a>
              <a href="#security">Security</a>
            </div>
            <div className="cb-footer-col">
              <h4>Business</h4>
              <a href="#business">Business accounts</a>
              <a href="#business">Merchant services</a>
              <a href="#online-banking">Transfers &amp; payments</a>
              <a href="#security">Fraud protection</a>
            </div>
            <div className="cb-footer-col">
              <h4>Company</h4>
              <a href="#company">About CapitalBridge</a>
              <a href="#company">FAQ</a>
              <Link href="/contact">Contact</Link>
              <Link href="/privacy">Privacy</Link>
            </div>
          </div>
          <div className="cb-footer-bottom">
            <span>&copy; {year} CapitalBridge Bank N.A. All rights reserved.</span>
            <span>Member FDIC. Equal Housing Lender.</span>
          </div>
        </div>
      </footer>

      {/* ─── MOBILE MENU ─── */}
      <div
        className={`cb-menu-overlay${menuOpen ? " open" : ""}`}
        aria-hidden={!menuOpen}
      >
        <div className="cb-menu-top">
          <a className="cb-brand" href="#home">
            capital<span>bridge</span>
          </a>
          <button className="cb-menu-close" onClick={closeMenu} aria-label="Close menu">
            ×
          </button>
        </div>
        <nav className="cb-menu-content" aria-label="Expanded navigation">
          <p className="cb-menu-label">Personal</p>
          <a className="cb-menu-item" href="#services" onClick={closeMenu}>
            <span className="cb-item-title">Checking accounts</span>
            <span className="cb-item-sub">Everyday banking with no monthly fees</span>
          </a>
          <a className="cb-menu-item" href="#cards" onClick={closeMenu}>
            <span className="cb-item-title">Credit &amp; debit cards</span>
            <span className="cb-item-sub">Visa and Mastercard with rewards</span>
          </a>
          <a className="cb-menu-item" href="#online-banking" onClick={closeMenu}>
            <span className="cb-item-title">Online &amp; mobile banking</span>
            <span className="cb-item-sub">24/7 access from any device</span>
          </a>
          <a className="cb-menu-item" href="#security" onClick={closeMenu}>
            <span className="cb-item-title">Security &amp; fraud protection</span>
            <span className="cb-item-sub">Encryption, alerts, FDIC insurance</span>
          </a>
          <p className="cb-menu-label">Business</p>
          <a className="cb-menu-item" href="#business" onClick={closeMenu}>
            <span className="cb-item-title">Business accounts</span>
            <span className="cb-item-sub">Checking, savings, and merchant services</span>
          </a>
          <a className="cb-menu-item" href="#business" onClick={closeMenu}>
            <span className="cb-item-title">Merchant services</span>
            <span className="cb-item-sub">Payment processing, POS, online payments</span>
          </a>
          <a className="cb-menu-single" href="#online-banking" onClick={closeMenu}>
            Transfers &amp; payments
          </a>
          <a className="cb-menu-single" href="#security" onClick={closeMenu}>
            Security center
          </a>
          <p className="cb-menu-label">Company</p>
          <a className="cb-menu-item" href="#company" onClick={closeMenu}>
            <span className="cb-item-title">About CapitalBridge</span>
            <span className="cb-item-sub">Our story, mission, and values</span>
          </a>
          <a className="cb-menu-item" href="#company" onClick={closeMenu}>
            <span className="cb-item-title">FAQ</span>
            <span className="cb-item-sub">Common questions about banking</span>
          </a>
          <Link className="cb-menu-item" href="/contact" onClick={closeMenu}>
            <span className="cb-item-title">Contact</span>
            <span className="cb-item-sub">Customer support, business inquiries</span>
          </Link>
          <hr className="cb-menu-rule" />
          <div className="cb-menu-actions">
            <Link className="cb-btn cb-btn-blue" href="/register" onClick={closeMenu}>
              Get Started
            </Link>
            <Link className="cb-btn cb-btn-outline-menu" href="/login" onClick={closeMenu}>
              Log in
            </Link>
          </div>
        </nav>
      </div>
    </div>
  )
}
