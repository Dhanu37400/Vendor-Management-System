'use client'

import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Badge } from '@/components/ui/badge'
import { AlertCircle } from 'lucide-react'
import { computeRiskScore, getRiskConfig, type RiskAnswers } from '@/lib/risk/risk-categorization'
import type { VendorCreationWizardData } from '@/lib/validations/vendor-creation-wizard'

interface Step7Props {
  data: Partial<VendorCreationWizardData>
  onUpdate: (data: Partial<VendorCreationWizardData>) => void
  error?: string
}

export function Step7RiskCategorization({ data, onUpdate, error }: Step7Props) {
  const config = getRiskConfig()
  const answers: RiskAnswers = (data.riskAssessmentAnswers as RiskAnswers | undefined) ?? {}
  const { score, category, isComplete } = computeRiskScore(answers)

  function setAnswer(questionId: string, value: 1 | 2 | 3) {
    const next: RiskAnswers = { ...answers, [questionId]: value }
    onUpdate({ riskAssessmentAnswers: next } as Partial<VendorCreationWizardData>)
  }

  const totalQuestions = config.domains.reduce((sum, d) => sum + d.questions.length, 0)
  const answeredCount = Object.keys(answers).filter(id =>
    [1, 2, 3].includes(answers[id]),
  ).length

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold mb-1">Risk Categorization</h3>
        <p className="text-sm text-muted-foreground">
          Answer each question to compute the vendor&apos;s risk score and category.
        </p>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 bg-destructive/10 text-destructive rounded-md text-sm">
          <AlertCircle className="h-4 w-4" />
          {error}
        </div>
      )}

      <div className="sticky top-2 z-10 flex items-center justify-between rounded-md border bg-card px-4 py-3 shadow-sm">
        <div>
          <p className="text-xs uppercase text-muted-foreground">Risk Score</p>
          <p className="text-2xl font-semibold">
            {score === null ? '—' : score.toFixed(2)}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs uppercase text-muted-foreground">Category</p>
          {category === null ? (
            <p className="text-sm text-muted-foreground">Pending</p>
          ) : (
            <Badge
              className={
                category === 'Low'
                  ? 'bg-green-100 text-green-800 hover:bg-green-100'
                  : category === 'Medium'
                  ? 'bg-yellow-100 text-yellow-800 hover:bg-yellow-100'
                  : 'bg-red-100 text-red-800 hover:bg-red-100'
              }
            >
              {category}
            </Badge>
          )}
        </div>
      </div>

      {!isComplete && (
        <p className="text-sm text-muted-foreground">
          {totalQuestions - answeredCount} question(s) remaining.
        </p>
      )}

      {config.domains.map(domain => (
        <section key={domain.id} className="space-y-4">
          <h4 className="text-base font-semibold border-b pb-1">{domain.name}</h4>

          {domain.questions.map(q => {
            const selected = answers[q.id]
            return (
              <div key={q.id} className="space-y-2">
                <div className="flex items-baseline justify-between gap-4">
                  <Label className="text-sm font-medium">{q.label} *</Label>
                  <span className="text-xs text-muted-foreground shrink-0">
                    weight {q.weight.toFixed(2)}
                  </span>
                </div>

                <RadioGroup
                  value={selected === undefined ? '' : String(selected)}
                  onValueChange={(v) => setAnswer(q.id, Number(v) as 1 | 2 | 3)}
                  className="flex flex-col gap-2"
                >
                  {q.options.map(opt => {
                    const inputId = `${q.id}-opt-${opt.value}`
                    return (
                      <div key={opt.value} className="flex items-start space-x-2">
                        <RadioGroupItem value={String(opt.value)} id={inputId} className="mt-1" />
                        <Label
                          htmlFor={inputId}
                          className="font-normal cursor-pointer leading-snug"
                        >
                          <span className="font-medium">{opt.value}.</span> {opt.label}
                          {opt.helperText && (
                            <span className="block text-xs text-muted-foreground italic mt-0.5">
                              {opt.helperText}
                            </span>
                          )}
                        </Label>
                      </div>
                    )
                  })}
                </RadioGroup>
              </div>
            )
          })}
        </section>
      ))}
    </div>
  )
}
