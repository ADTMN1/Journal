export const dynamic = "force-dynamic";

type Quote = { symbol: string; name: string; price: number; change: number };

async function j(url: string) {
  const r = await fetch(url, { cache: "no-store" });
  if (!r.ok) throw new Error("fetch failed");
  return r.json();
}

function prevDay() {
  const d = new Date(Date.now() - 7 * 86400000);
  return d.toISOString().slice(0, 10);
}

export async function GET() {
  try {
    const [btc, eth, fx, fxPrev, aapl] = await Promise.all([
      j("https://api.binance.com/api/v3/ticker/24hr?symbol=BTCUSDT"),
      j("https://api.binance.com/api/v3/ticker/24hr?symbol=ETHUSDT"),
      j("https://api.frankfurter.app/latest?from=EUR&to=USD"),
      j(`https://api.frankfurter.app/${prevDay()}?from=EUR&to=USD`).catch(() => null),
      j("https://query1.finance.yahoo.com/v8/finance/chart/AAPL?interval=1d&range=2d"),
    ]);

    const aaplMeta = aapl?.chart?.result?.[0]?.meta;
    const aaplPrice = aaplMeta?.regularMarketPrice ?? 0;
    const aaplPrev = aaplMeta?.chartPreviousClose ?? aaplMeta?.previousClose ?? aaplPrice;
    const aaplChange = aaplPrev ? ((aaplPrice - aaplPrev) / aaplPrev) * 100 : 0;

    const eur = Number(fx?.rates?.USD ?? 0);
    const eurPrev = Number(fxPrev?.rates?.USD ?? eur);
    const eurChange = eurPrev ? ((eur - eurPrev) / eurPrev) * 100 : 0;

    const quotes: Quote[] = [
      { symbol: "BTC/USD", name: "Bitcoin", price: Number(btc.lastPrice), change: Number(btc.priceChangePercent) },
      { symbol: "ETH/USD", name: "Ethereum", price: Number(eth.lastPrice), change: Number(eth.priceChangePercent) },
      { symbol: "AAPL", name: "Apple Inc.", price: Number(aaplPrice), change: Number(aaplChange) },
      { symbol: "EUR/USD", name: "Euro / US Dollar", price: eur, change: Number(eurChange) },
    ];

    return Response.json({ quotes, ts: Date.now() });
  } catch {
    return Response.json(
      {
        quotes: [
          { symbol: "BTC/USD", name: "Bitcoin", price: 0, change: 0 },
          { symbol: "ETH/USD", name: "Ethereum", price: 0, change: 0 },
          { symbol: "AAPL", name: "Apple Inc.", price: 0, change: 0 },
          { symbol: "EUR/USD", name: "Euro / US Dollar", price: 0, change: 0 },
        ],
        ts: Date.now(),
      },
      { status: 200 }
    );
  }
}
