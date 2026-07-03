import { describe, it, expect } from 'vitest'
import {
  computeRiskScore,
  getRiskConfig,
  getAllQuestions,
} from '@/lib/risk/risk-categorization'

describe('risk-categorization config', () => {
  it('weights sum to 1.0', () => {
    const total = getAllQuestions().reduce((s, q) => s + q.weight, 0)
    expect(Math.abs(total - 1.0)).toBeLessThan(1e-9)
  })

  it('has exactly 7 questions across 5 domains', () => {
    const cfg = getRiskConfig()
    expect(cfg.domains).toHaveLength(5)
    expect(getAllQuestions()).toHaveLength(7)
  })

  it('all option values are 1, 2, or 3', () => {
    for (const q of getAllQuestions()) {
      for (const opt of q.options) {
        expect([1, 2, 3]).toContain(opt.value)
      }
    }
  })

  it('thresholds are monotonically increasing', () => {
    const cfg = getRiskConfig()
    for (let i = 1; i < cfg.thresholds.length; i++) {
      expect(cfg.thresholds[i].max).toBeGreaterThan(cfg.thresholds[i - 1].max)
    }
  })

  it('cloud-based question has only 2 options', () => {
    const cloud = getAllQuestions().find(q => q.id === 'cloud-based-service')
    expect(cloud).toBeDefined()
    expect(cloud!.options).toHaveLength(2)
  })
})

describe('computeRiskScore', () => {
  const allLow: Record<string, number> = {
    'criticality-of-service': 1,
    'difficulty-to-replace-vendor': 1,
    'data-access': 1,
    'mode-of-access': 1,
    'cloud-based-service': 1,
    'expected-contract-value': 1,
    'compliance-with-laws': 1,
  }
  const allHigh: Record<string, number> = {
    'criticality-of-service': 3,
    'difficulty-to-replace-vendor': 3,
    'data-access': 3,
    'mode-of-access': 3,
    'cloud-based-service': 2,
    'expected-contract-value': 3,
    'compliance-with-laws': 3,
  }

  it('returns isComplete=false when answers are missing', () => {
    const r = computeRiskScore({})
    expect(r.isComplete).toBe(false)
    expect(r.score).toBeNull()
    expect(r.category).toBeNull()
  })

  it('returns isComplete=false when one answer is missing', () => {
    const partial = { ...allLow }
    delete partial['compliance-with-laws']
    const r = computeRiskScore(partial)
    expect(r.isComplete).toBe(false)
    expect(r.score).toBeNull()
  })

  it('all-1s yields score=1.00 → Low', () => {
    const r = computeRiskScore(allLow)
    expect(r.isComplete).toBe(true)
    expect(r.score).toBe(1.0)
    expect(r.category).toBe('Low')
  })

  it('max-answers yields score=2.90 → High', () => {
    const r = computeRiskScore(allHigh)
    expect(r.score).toBe(2.9)
    expect(r.category).toBe('High')
  })

  it('mixed answers: criticality 1→2 adds 0.25 to baseline', () => {
    const partial: Record<string, number> = { ...allLow, 'criticality-of-service': 2 }
    const r = computeRiskScore(partial)
    expect(r.score).toBe(1.25)
    expect(r.category).toBe('Low')
  })

  it('Medium boundary: score around 1.66-2.30 yields Medium', () => {
    // baseline 1.00 + criticality 1→3 (+0.50) + mode-of-access 1→2 (+0.15) = 1.65 → Low
    const lowEdge: Record<string, number> = { ...allLow, 'criticality-of-service': 3, 'mode-of-access': 2 }
    expect(computeRiskScore(lowEdge).category).toBe('Low')
    expect(computeRiskScore(lowEdge).score).toBe(1.65)

    // 1.65 + difficulty-to-replace-vendor 1→2 (+0.15) = 1.80 → Medium
    const medium: Record<string, number> = { ...lowEdge, 'difficulty-to-replace-vendor': 2 }
    expect(computeRiskScore(medium).category).toBe('Medium')
    expect(computeRiskScore(medium).score).toBe(1.8)
  })

  it('High boundary: score above 2.30 yields High', () => {
    // baseline 1.00 + all of criticality, difficulty, data-access, mode-of-access maxed:
    // 0.50 + 0.30 + 0.50 + 0.30 = 1.60 added → 2.60 → High
    const high: Record<string, number> = {
      ...allLow,
      'criticality-of-service': 3,
      'difficulty-to-replace-vendor': 3,
      'data-access': 3,
      'mode-of-access': 3,
    }
    const r = computeRiskScore(high)
    expect(r.score).toBe(2.6)
    expect(r.category).toBe('High')
  })

  it('rejects invalid answer values', () => {
    const bad: Record<string, number> = { ...allLow, 'criticality-of-service': 5 }
    const r = computeRiskScore(bad)
    expect(r.isComplete).toBe(false)
  })
})
