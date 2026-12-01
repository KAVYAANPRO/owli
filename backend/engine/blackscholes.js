// Black-Scholes-Merton pricing, Greeks and implied volatility for European
// options (NSE index and stock options are European-style, cash settled).

const SQRT_2PI = Math.sqrt(2 * Math.PI);

export function normPdf(x) {
  return Math.exp(-0.5 * x * x) / SQRT_2PI;
}

// Cumulative normal via the complementary error function (W. J. Cody style
// rational approximation, absolute error < 1.2e-7).
export function normCdf(x) {
  const z = Math.abs(x) / Math.SQRT2;
  const t = 1 / (1 + 0.5 * z);
  const r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 +
    t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 +
    t * (-0.82215223 + t * 0.17087277)))))))));
  return x >= 0 ? 1 - 0.5 * r : 0.5 * r;
}

/**
 * @param {'CE'|'PE'} type
 * @param {number} S spot (or forward when q = r)
 * @param {number} K strike
 * @param {number} T time to expiry in years
 * @param {number} r continuously compounded risk-free rate
 * @param {number} sigma volatility (0.15 = 15%)
 * @param {number} q continuous dividend yield
 */
export function bsm(type, S, K, T, r, sigma, q = 0) {
  const isCall = type === 'CE';
  if (!(S > 0) || !(K > 0)) return null;
  if (T <= 0 || sigma <= 0) {
    const intrinsic = Math.max(0, isCall ? S - K : K - S);
    return { price: intrinsic, delta: isCall ? (S > K ? 1 : 0) : (S < K ? -1 : 0), gamma: 0, theta: 0, vega: 0, rho: 0 };
  }
  const sqrtT = Math.sqrt(T);
  const d1 = (Math.log(S / K) + (r - q + 0.5 * sigma * sigma) * T) / (sigma * sqrtT);
  const d2 = d1 - sigma * sqrtT;
  const dfq = Math.exp(-q * T);
  const dfr = Math.exp(-r * T);
  const pdf = normPdf(d1);
  const price = isCall
    ? S * dfq * normCdf(d1) - K * dfr * normCdf(d2)
    : K * dfr * normCdf(-d2) - S * dfq * normCdf(-d1);
  const delta = isCall ? dfq * normCdf(d1) : -dfq * normCdf(-d1);
  const gamma = (dfq * pdf) / (S * sigma * sqrtT);
  const vega = (S * dfq * pdf * sqrtT) / 100; // per 1 vol point
  const thetaYear = isCall
    ? -(S * dfq * pdf * sigma) / (2 * sqrtT) - r * K * dfr * normCdf(d2) + q * S * dfq * normCdf(d1)
    : -(S * dfq * pdf * sigma) / (2 * sqrtT) + r * K * dfr * normCdf(-d2) - q * S * dfq * normCdf(-d1);
  const rho = (isCall ? K * T * dfr * normCdf(d2) : -K * T * dfr * normCdf(-d2)) / 100;
  return { price, delta, gamma, theta: thetaYear / 365, vega, rho };
}

/** Solve for implied volatility. Returns null when the price is not attainable. */
export function impliedVol(type, price, S, K, T, r, q = 0) {
  if (!(price > 0) || !(T > 0)) return null;
  const isCall = type === 'CE';
  const intrinsic = Math.max(0, isCall ? S * Math.exp(-q * T) - K * Math.exp(-r * T) : K * Math.exp(-r * T) - S * Math.exp(-q * T));
  if (price <= intrinsic + 1e-9) return null;
  let low = 1e-4;
  let high = 5;
  if (bsm(type, S, K, T, r, high, q).price < price) return null;
  let sigma = 0.2;
  for (let i = 0; i < 60; i += 1) {
    const result = bsm(type, S, K, T, r, sigma, q);
    const diff = result.price - price;
    if (Math.abs(diff) < 1e-6) return sigma;
    if (diff > 0) high = sigma; else low = sigma;
    const vegaRaw = result.vega * 100;
    const newton = vegaRaw > 1e-8 ? sigma - diff / vegaRaw : NaN;
    sigma = newton > low && newton < high ? newton : (low + high) / 2;
  }
  return sigma;
}
