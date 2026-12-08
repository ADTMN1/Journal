export const dynamic = "force-dynamic";

type Point = { t: number; c: number };

async function j(url: string) {
  const r = await fetch(url, { cache: "no-store" });
  if (!r.ok) throw new Error("fetch failed");
  return r.json();
}

function daysAgo(n: number) {
  return new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
}

async function binance(symbol: string): Promise<Point[]> {
  const rows = await j(`https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=1h&limit=48`);
  return (rows as any[]).map((k) => ({ t: Number(k[0]), c: Number(k[4]) }));
}

async function yahoo(symbol: string): Promise<Point[]> {
  const d = await j(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1h&range=5d`);
  const res = d?.chart?.result?.[0];
  const ts: number[] = res?.timestamp ?? [];
  const closes: Array<number | null> = res?.indicators?.quote?.[0]?.close ?? [];
  const points: Point[] = [];
  for (let i = 0; i < ts.length; i++) {
    const c = closes[i];
    if (typeof c === "number" && Number.isFinite(c)) points.push({ t: ts[i] * 1000, c });
  }
  return points.slice(-48);
}

async function fx(): Promise<Point[]> {
  const start = daysAgo(60);
  const end = new Date().toISOString().slice(0, 10);
  const d = await j(`https://api.frankfurter.app/${start}..${end}?from=EUR&to=USD`);
  const rates = d?.rates ?? {};
  return Object.keys(rates)
    .sort()
    .map((day) => ({ t: new Date(day + "T00:00:00Z").getTime(), c: Number(rates[day].USD) }))
    .slice(-48);
}

const map: Record<string, { label: string; name: string; tf: string; load: () => Promise<Point[]> }> = {
  BTCUSD: { label: "BTC/USD", name: "Bitcoin", tf: "48H", load: () => binance("BTCUSDT") },
  ETHUSD: { label: "ETH/USD", name: "Ethereum", tf: "48H", load: () => binance("ETHUSDT") },
  AAPL: { label: "AAPL", name: "Apple Inc.", tf: "5D", load: () => yahoo("AAPL") },
  EURUSD: { label: "EUR/USD", name: "Euro / USD", tf: "60D", load: () => fx() },
};

export async function GET(req: Request) {
  const url = new URL(req.url);
  const key = (url.searchParams.get("symbol") || "BTCUSD").toUpperCase();
  const cfg = map[key] ?? map.BTCUSD;
  try {
    const points = await cfg.load();
    return Response.json({ symbol: cfg.label, name: cfg.name, tf: cfg.tf, key: key in map ? key : "BTCUSD", points, ts: Date.now() });
  } catch {
    return Response.json({ symbol: cfg.label, name: cfg.name, tf: cfg.tf, key: key in map ? key : "BTCUSD", points: [], ts: Date.now() }, { status: 200 });
  }
}
