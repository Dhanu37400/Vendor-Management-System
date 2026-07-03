import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { getRiskConfig, type RiskAnswers, type RiskCategory } from '@/lib/risk/risk-categorization'
import type { Prisma } from '@prisma/client'

interface RiskDetailsTabProps {
  profile: {
    riskAssessmentAnswers: Prisma.JsonValue
    riskTotalScore: Prisma.Decimal | null
    riskCategory: string | null
  } | null
}

function categoryClass(category: string | null): string {
  switch (category) {
    case 'Low':
      return 'bg-green-100 text-green-800 hover:bg-green-100'
    case 'Medium':
      return 'bg-yellow-100 text-yellow-800 hover:bg-yellow-100'
    case 'High':
      return 'bg-red-100 text-red-800 hover:bg-red-100'
    default:
      return ''
  }
}

export function RiskDetailsTab({ profile }: RiskDetailsTabProps) {
  if (!profile) {
    return (
      <Card>
        <CardContent className="py-8">
          <p className="text-center text-muted-foreground">Profile not yet captured</p>
        </CardContent>
      </Card>
    )
  }

  const config = getRiskConfig()
  const answers: RiskAnswers =
    (profile.riskAssessmentAnswers as RiskAnswers | null) ?? {}
  const hasAnswers = Object.keys(answers).length > 0

  const score =
    profile.riskTotalScore === null || profile.riskTotalScore === undefined
      ? null
      : Number(profile.riskTotalScore)
  const category = profile.riskCategory as RiskCategory | null

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Risk Assessment Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between rounded-md border bg-card px-4 py-3">
            <div>
              <p className="text-xs uppercase text-muted-foreground">Risk Score</p>
              <p className="text-2xl font-semibold">
                {score === null ? '—' : score.toFixed(2)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs uppercase text-muted-foreground">Category</p>
              {category ? (
                <Badge className={categoryClass(category)}>{category}</Badge>
              ) : (
                <p className="text-sm text-muted-foreground">Pending</p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Risk Assessment Answers</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {!hasAnswers && (
            <p className="text-sm text-muted-foreground">
              No risk assessment answers recorded.
            </p>
          )}

          {hasAnswers &&
            config.domains.map((domain, domainIdx) => (
              <section key={domain.id} className="space-y-3">
                {domainIdx > 0 && <Separator />}
                <h4 className="text-base font-semibold">{domain.name}</h4>

                <div className="space-y-3">
                  {domain.questions.map(q => {
                    const selected = answers[q.id]
                    const selectedOption = q.options.find(o => o.value === selected)
                    return (
                      <div key={q.id} className="space-y-1">
                        <div className="flex items-baseline justify-between gap-4">
                          <p className="text-sm font-medium">{q.label}</p>
                          <span className="text-xs text-muted-foreground shrink-0">
                            weight {q.weight.toFixed(2)}
                          </span>
                        </div>
                        {selectedOption ? (
                          <p className="text-sm">
                            <span className="font-medium">{selectedOption.value}.</span>{' '}
                            {selectedOption.label}
                          </p>
                        ) : (
                          <p className="text-sm text-muted-foreground">Not answered</p>
                        )}
                      </div>
                    )
                  })}
                </div>
              </section>
            ))}
        </CardContent>
      </Card>
    </div>
  )
}
