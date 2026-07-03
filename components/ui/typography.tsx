import * as React from 'react'
import { cn } from '@/lib/utils'

export const H1 = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) => (
  <h1
    className={cn(
      'text-3xl md:text-4xl font-semibold tracking-tight text-kotak-red',
      className
    )}
    {...props}
  />
)

export const H2 = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) => (
  <h2
    className={cn(
      'text-2xl md:text-3xl font-semibold tracking-tight text-kotak-blue',
      className
    )}
    {...props}
  />
)

export const H3 = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) => (
  <h3
    className={cn(
      'text-xl md:text-2xl font-semibold tracking-tight text-kotak-black',
      className
    )}
    {...props}
  />
)

export const Body = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) => (
  <p
    className={cn(
      'text-sm md:text-base leading-relaxed text-kotak-black',
      className
    )}
    {...props}
  />
)

export const Byline = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement>) => (
  <span
    className={cn('text-xs md:text-sm font-light text-kotak-red', className)}
    {...props}
  />
)
