import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors',
  {
    variants: {
      variant: {
        default: 'bg-kotak-red text-kotak-white',
        secondary: 'bg-kotak-grey3 text-kotak-black',
        info: 'bg-kotak-blue5 text-kotak-blue',
        success: 'bg-kotak-green text-kotak-white',
        warning: 'bg-kotak-yellow text-kotak-black',
        outline: 'border border-kotak-red text-kotak-red',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
)

function Badge({
  className,
  variant,
  ...props
}: React.HTMLAttributes<HTMLDivElement> &
  VariantProps<typeof badgeVariants>) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  )
}

export { Badge, badgeVariants }
