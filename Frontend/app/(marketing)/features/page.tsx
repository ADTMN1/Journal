import Navbar from "@/components/Navbar";
import HeroArt from "@/components/HeroArt";
import MarketMarquee from "@/components/MarketMarquee";

export const metadata = {
  title: "Features — TradeHub",
  description:
    "Professional trading tools for crypto, stocks, and forex: real-time charts, portfolio tracking, watchlists, and secure execution.",
};

const arrow = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 12h16M14 6l6 6-6 6" />
  </svg>
);

export default function FeaturesPage() {
  return (
    <>
      <main className="stage inner">
        <Navbar />

        <p className="eyebrow"><b>PLATFORM FEATURES</b> <i>/</i> <i>BUILT FOR TRADERS</i></p>
        <h1><span id="l1">Professional Tools.</span><span id="l2">Every Market.</span></h1>
        <p className="lead">
          Analyze, execute, and manage trades across crypto, stocks,<br />
          and forex. A fast, clear workspace built for confident<br />
          decisions in real time.
        </p>

        <HeroArt
          label="Unified trading platform"
          big="3"
          sub="Crypto, stocks, and forex — with live market data in one professional workspace."
        />
      </main>
      <MarketMarquee />

      <section className="section">
        <div className="head">
          <p className="eyebrow"><b>CORE CAPABILITIES</b> <i>/</i> <i>WHAT YOU GET</i></p>
          <h2>Everything you need to trade with confidence</h2>
        </div>
        <div className="row">
          <div className="feat">
            <svg viewBox="0 0 24 24"><path d="M3 3v18h18" /><path d="M7 16l4-6 4 3 5-8" /></svg>
            <h3>Live Market Charts</h3>
            <p>Real-time price action across crypto, stocks, and forex with a clean, readable charting view.</p>
          </div>
          <div className="div" />
          <div className="feat">
            <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 3" /></svg>
            <h3>Fast Execution</h3>
            <p>A streamlined workflow designed to help you move from insight to action without friction.</p>
          </div>
          <div className="div" />
          <div className="feat">
            <svg viewBox="0 0 24 24"><path d="M12 2l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V5l7-3z" /><path d="M9 12l2 2 4-5" /></svg>
            <h3>Secure by Design</h3>
            <p>Security-first account protection and reliable infrastructure so you can focus on the market.</p>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="head">
          <p className="eyebrow"><b>WORKFLOW TOOLS</b> <i>/</i> <i>STAY IN CONTROL</i></p>
          <h2>Built around how traders actually work</h2>
        </div>
        <div className="row">
          <div className="feat">
            <svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h10" /></svg>
            <h3>Smart Watchlists</h3>
            <p>Track the assets that matter to you and spot opportunities the moment they appear.</p>
          </div>
          <div className="div" />
          <div className="feat">
            <svg viewBox="0 0 24 24"><path d="M3 7h18v10H3z" /><path d="M7 15h4M7 11h2" /></svg>
            <h3>Portfolio Overview</h3>
            <p>Monitor holdings, performance, and allocation in one clear, professional dashboard.</p>
          </div>
          <div className="div" />
          <div className="feat">
            <svg viewBox="0 0 24 24"><path d="M12 21s-7-4.4-7-10a4 4 0 017-2 4 4 0 017 2c0 5.6-7 10-7 10z" /></svg>
            <h3>Price Alerts</h3>
            <p>Set key levels and get notified at the right time so you never miss a move.</p>
          </div>
        </div>
      </section>

      <section className="band">
        <p className="eyebrow"><b>READY TO START</b> <i>/</i> <i>TRADE SMARTER</i></p>
        <h2>One platform. Every market. Your edge.</h2>
        <a className="btn" href="/sign-up?redirectTo=/dashboard">Get Started {arrow}</a>
      </section>
    </>
  );
}
