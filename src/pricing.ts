import './pricing.css'

export type PriceTier = {
  name: string
  maxMinutes: number
  priceUsd: number
}

export const PRICE_TIERS: PriceTier[] = [
  { name: 'Quick', maxMinutes: 1, priceUsd: 2.99 },
  { name: 'Standard', maxMinutes: 3, priceUsd: 5.99 },
  { name: 'Extended', maxMinutes: 5, priceUsd: 8.99 },
]

const INPUT_USD_PER_MILLION = 8
const OUTPUT_USD_PER_MILLION = 40
const AUDIO_TOKENS_PER_SECOND = 20
const VIDEO_TOKENS_PER_SECOND = 100
const OUTPUT_TOKENS_PER_MINUTE = 300
const PROMPT_TOKENS = 700
const COST_BUFFER = 1.2

export function estimateCloudUsage(durationSeconds: number) {
  const minutes = Math.max(0, durationSeconds) / 60
  const inputTokens = Math.ceil(
    PROMPT_TOKENS + durationSeconds * (AUDIO_TOKENS_PER_SECOND + VIDEO_TOKENS_PER_SECOND),
  )
  const outputTokens = Math.ceil(minutes * OUTPUT_TOKENS_PER_MINUTE)
  const estimatedApiCostUsd =
    (inputTokens * INPUT_USD_PER_MILLION + outputTokens * OUTPUT_USD_PER_MILLION) *
    (COST_BUFFER / 1_000_000)

  return { inputTokens, outputTokens, totalTokens: inputTokens + outputTokens, estimatedApiCostUsd }
}

export function tierForDuration(durationSeconds: number) {
  const minutes = Math.max(1, Math.ceil(durationSeconds / 60))
  return PRICE_TIERS.find((tier) => minutes <= tier.maxMinutes) ?? null
}

export function formatUsd(amount: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}
