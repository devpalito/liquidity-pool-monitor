# Liquidity Pool Monitor

A read-only DeFi liquidity-pool research dashboard built with Next.js 15 and React 19. It monitors pool TVL/APY, fetches multi-chain market research and OHLCV candles, calculates indicative ATR-based paper ranges, and sends Telegram reports. **It does not execute trades or move funds. Every future live transaction must remain subject to explicit user approval.**

## Features

- Liquidity-pool dashboard backed by DefiLlama's public yields API (or an optional configured endpoint).
- Pool and research API routes, including candle data.
- Uniswap Wallet connection using an injected EIP-1193 wallet or WalletConnect QR pairing.
- Read-only wallet access: account and chain information only; no private keys, seed phrases, token approvals, or transaction signatures are requested.
- Telegram delivery of a pool APY chart and text report.
- Additional multi-chain research report with OHLCV candlestick charts and indicative ATR paper bands.
- GitHub Actions scheduled trigger every two hours, plus manual workflow dispatch.
- Protected monitor endpoints using a shared CRON_SECRET.

## Stack

- Next.js 15 / React 19 / TypeScript
- WalletConnect Ethereum Provider
- DefiLlama public pool data
- Telegram Bot API
- QuickChart for report images
- GitHub Actions + Vercel

## Local setup

1. Install Node.js 20 or newer.
2. Install dependencies: `npm install`.
3. Copy `.env.example` to `.env.local` and fill in the required values.
4. Start the development server: `npm run dev`.
5. Run checks/build: `npm run lint` and `npm run build`.

## Environment variables

Configure these in Vercel Project Settings → Environment Variables (and locally in `.env.local`):

| Variable | Purpose |
| --- | --- |
| `TELEGRAM_BOT_TOKEN` | Telegram bot token. Store as a secret; never commit it. |
| `TELEGRAM_CHAT_ID` | Destination Telegram chat ID. |
| `CRON_SECRET` | Long random secret used to authorize scheduled and test endpoints. |
| `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` | WalletConnect Cloud project ID used for QR pairing when no injected wallet is available. |
| `MARKET_DATA_API_URL` | Optional override for the default DefiLlama pools endpoint. |
| `MARKET_DATA_API_KEY` | Optional provider key for a configured market-data service. |

After changing environment variables, redeploy the Vercel application so the new values are available to the build/runtime.

## GitHub Actions schedule

The workflow is `.github/workflows/liquidity-pool-monitor.yml` and runs on a two-hour UTC schedule. It calls:

`GET https://liquidity-pool-monitor-ten.vercel.app/api/monitor-cron`

Add a GitHub Actions repository secret named `CRON_SECRET` with exactly the same value configured in Vercel. The workflow can also be started manually from the Actions tab using **Run workflow**.

The endpoint sends the main pool APY alert first, then sends the candlestick research alert. A research-data failure can therefore make the overall workflow report a failure even if the first Telegram alert was already delivered. Check the Actions job log and Vercel function logs when diagnosing a failed run.

## Telegram test

The protected test endpoint is:

`POST /api/telegram-test`

It requires the header `Authorization: Bearer <CRON_SECRET>`. It sends a test APY chart and text report to the configured Telegram chat. Do not expose the secret in browser code, screenshots, logs, or source control.

## Wallet connection

Open the dashboard and select **Connect wallet**. On a device with an injected Ethereum wallet, approve the account connection there. Otherwise, configure `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID`, redeploy, and scan the displayed QR code with Uniswap Wallet.

The dashboard is read-only. Wallet connection is not a deposit, token approval, or trading authorization. Verify the selected account and network in the wallet before relying on displayed wallet status.

## Safety and data limitations

- Pool APY, TVL, volume, and candle data are provider-reported observations and can be delayed, incomplete, or unavailable.
- ATR bands are research estimates, not guaranteed entry/exit levels or loss limits.
- A pool address observed from a market-data provider is not automatically factory-verified.
- Do not deposit or trade based solely on dashboard rankings or Telegram alerts.
- No automated swaps, liquidity deposits, withdrawals, or repositioning are implemented by this monitoring service.
- Never commit `.env.local`, bot tokens, API keys, WalletConnect secrets, or CRON secrets. The repository ignore rules exclude local environment files.

## Troubleshooting

- **Telegram missing:** check `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, bot access to the target chat, and the protected test endpoint.
- **Scheduled workflow unauthorized:** ensure the GitHub Actions `CRON_SECRET` exactly matches Vercel's `CRON_SECRET`.
- **Scheduled workflow returns 502:** inspect the JSON error and Vercel logs. The research stage can fail when no eligible pool has enough verified OHLCV candles; this is a data-availability failure, not proof that Telegram is down.
- **WalletConnect QR does not appear:** verify `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID`, allowed origin settings in WalletConnect Cloud, and redeploy after changing the public build variable.
- **Wrong wallet shown:** disconnect and reconnect the intended account in Uniswap Wallet.

## Project commands

- `npm run dev` — local development
- `npm run lint` — lint
- `npm run build` — production build
- `npm start` — run the production build locally
