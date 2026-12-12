# Liquidity Pool Research and Paper Positions

## Scope
Discovery networks: Ethereum, Base, Solana, BNB Chain, Arbitrum, Optimism, Polygon and Avalanche. GeckoTerminal trending pools are discovery candidates, not endorsements or contract verification.

## Ranking
The research score screens reported TVL, 24-hour volume, volume/TVL turnover and absolute 24-hour price change. It is not a safety score or profit forecast. Fee APR is not inferred from volume; it requires a verified fee tier and reliable fee/volume history.

## Candles and ranges
OHLCV candles are fetched from GeckoTerminal. The endpoint computes a 14-period average true range and recent 20-candle support/resistance. The paper range expands support/resistance by one ATR. This is a research reference, not a promise to avoid impermanent loss or permanent loss. It does not persist positions or automatically reposition capital.

## Verification
A provider pool address is not automatically verified. Before marking verified, resolve the official chain-specific factory/registry, confirm registration, verify token addresses and decimals, inspect proxy/implementation and token permissions where available, and compare liquidity independently. Until passed, label unverified.

## Tokenized stocks
Never infer issuer, backing, redemption rights, or jurisdictional eligibility from a ticker or symbol. Require issuer-published contract addresses and supported chains. Only create an LP paper position if an actual liquid registered pool exists. Keep token price research separate from LP research.

## Safety
Paper research only. No signing, approvals, swaps, liquidity deposits/withdrawals, or automatic repositioning. Any future live action requires a separate explicit approval and transaction preview.