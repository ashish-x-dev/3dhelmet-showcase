import { forwardRef, type ElementType, type HTMLAttributes } from 'react'

type Props = HTMLAttributes<HTMLElement> & {
  lines: string[]
  as?: ElementType
  lineClassName?: string
  'data-reveal'?: string
}

/** Renders each line inside an overflow mask so GSAP can slide it up. */
export const Lines = forwardRef<HTMLElement, Props>(function Lines(
  { lines, as: Tag = 'h2', className = '', lineClassName = '', ...rest },
  ref,
) {
  return (
    <Tag ref={ref} className={className} aria-label={lines.join(' ')} {...rest}>
      {lines.map((l, i) => (
        <span key={i} className="line-mask" aria-hidden>
          <span className={lineClassName}>{l}</span>
        </span>
      ))}
    </Tag>
  )
})
