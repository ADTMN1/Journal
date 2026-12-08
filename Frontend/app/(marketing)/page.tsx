import Link from "next/link";
import Navbar from "@/components/Navbar";
import LiveChart from "@/components/LiveChart";
import MarketMarquee from "@/components/MarketMarquee";

export const metadata = {
  title: "TradeHub — Trade Crypto, Stocks & Forex",
  description:
    "A professional trading platform for crypto, stocks, and forex. Real-time markets, powerful tools, and a secure workspace in one place.",
};

export default function Home() {
  return (
    <>
      <main className="stage">
        <Navbar />

        <p className="eyebrow"><b>CRYPTO</b> <i>/</i> <i>STOCKS</i> <i>/</i> <b>FOREX</b></p>
        <h1><span id="l1">Trade Smarter.</span><span id="l2">Every Market.</span></h1>
        <p className="lead">One professional platform to trade crypto, stocks, and forex.<br />Real-time data, powerful tools, and secure execution —<br />everything you need to move with confidence.</p>
        <Link className="btn start btnrow" href="/sign-up?redirectTo=/dashboard">Create Free Account <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12h16M14 6l6 6-6 6" /></svg></Link>
        <a className="learn" href="/features">Explore Features</a>

        <div className="hero-photo">
          <LiveChart />
        </div>

        <div className="feat f1"><svg viewBox="0 0 24 24"><path d="M3 3v18h18" /><path d="M7 16l4-6 4 3 5-8" /></svg><h3>Real-Time Data</h3><p>Live market prices</p></div>
        <div className="div d1" />
        <div className="feat f2"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 3" /></svg><h3>Fast Execution</h3><p>Trade without delay</p></div>
        <div className="div d2" />
        <div className="feat f3"><svg viewBox="0 0 24 24"><path d="M12 2l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V5l7-3z" /><path d="M9 12l2 2 4-5" /></svg><h3>Secure Platform</h3><p>Your assets protected</p></div>

        <div className="tag"><span /><h4>ALL-IN-ONE</h4><p>Crypto, stocks &amp; forex.<br />One trading platform.</p></div>
      </main>
      <MarketMarquee />

      <section className="section" id="markets">
        <div className="head">
          <p className="eyebrow"><b>MARKETS</b> <i>/</i> <i>THREE ASSET CLASSES</i></p>
          <h2>One platform. Every opportunity.</h2>
        </div>
        <div className="row">
          <div className="step"><span>01</span><h3>Crypto</h3><p>Buy and sell leading digital assets with real-time pricing and a seamless trading experience.</p></div>
          <div className="step"><span>02</span><h3>Stocks</h3><p>Invest in top global companies and track performance with clear, actionable insights.</p></div>
          <div className="step"><span>03</span><h3>Forex</h3><p>Trade major currency pairs and capture opportunities across global markets.</p></div>
        </div>
      </section>

      <section className="band">
        <p className="eyebrow"><b>READY WHEN YOU ARE</b> <i>/</i> <i>GET STARTED</i></p>
        <h2>Your next trade starts here.</h2>
        <Link className="btn" href="/sign-in?redirectTo=/dashboard">Create Free Account <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12h16M14 6l6 6-6 6" /></svg></Link>
      </section>
    </>
  );
}
