import rawConfig from '@/lib/data/risk-categorization.json'

export interface RiskOption {
  value: number
  label: string
  helperText?: string
}

export interface RiskQuestion {
  id: string
  label: string
  weight: number
  options: RiskOption[]
}

export interface RiskDomain {
  id: string
  name: string
  questions: RiskQuestion[]
}

export type RiskCategory = 'Low' | 'Medium' | 'High'

export interface RiskThreshold {
  category: RiskCategory
  max: number
}

export interface RiskConfig {
  version: number
  domains: RiskDomain[]
  thresholds: RiskThreshold[]
}

export type RiskAnswers = Record<string, number>

const config: RiskConfig = rawConfig as RiskConfig

const allQuestions = config.domains.flatMap(d => d.questions)
const totalWeight = allQuestions.reduce((s, q) => s + q.weight, 0)
if (Math.abs(totalWeight - 1.0) > 1e-9) {
  throw new Error(
    `risk-categorization.json: weights sum to ${totalWeight}, expected 1.0`,
  )
}

export function getRiskConfig(): RiskConfig {
  return config
}

export function getAllQuestions(): RiskQuestion[] {
  return allQuestions
}

export function isAnswerValid(value: unknown): value is 1 | 2 | 3 {
  return value === 1 || value === 2 || value === 3
}

export function computeRiskScore(answers: RiskAnswers): {
  score: number | null
  category: RiskCategory | null
  isComplete: boolean
} {
  const expectedIds = allQuestions.map(q => q.id)
  const isComplete = expectedIds.every(id => isAnswerValid(answers[id]))

  if (!isComplete) {
    return { score: null, category: null, isComplete: false }
  }

  const rawScore = allQuestions.reduce(
    (sum, q) => sum + answers[q.id] * q.weight,
    0,
  )
  const score = Math.round(rawScore * 1000) / 1000

  const category = categorize(score)
  return { score, category, isComplete: true }
}

function categorize(score: number): RiskCategory {
  for (const t of config.thresholds) {
    if (score <= t.max) return t.category
  }
  return 'High'
}
