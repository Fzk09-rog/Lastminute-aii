import { forwardRef, type ButtonHTMLAttributes } from "react"
import { Link, type LinkProps } from "react-router-dom"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

export const buttonStyles = cva(
  "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors duration-150 disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap",
  {
    variants: {
      variant: {
        primary: "bg-violet text-white hover:bg-[#5f46d4]",
        secondary: "bg-white text-ink border border-line hover:bg-bg",
        ghost: "text-ink hover:bg-violet-soft",
        dark: "bg-navy text-white hover:bg-navy-2",
        destructive: "bg-red-600 text-white hover:bg-red-700",
      },
      size: { sm: "h-9 px-3.5 text-sm", md: "h-11 px-5 text-[15px]", lg: "h-12 px-6 text-base" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  }
)

type Styles = VariantProps<typeof buttonStyles>

export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & Styles>(
  ({ className, variant, size, ...props }, ref) => (
    <button ref={ref} className={cn(buttonStyles({ variant, size }), className)} {...props} />
  )
)
Button.displayName = "Button"

export function LinkButton({ className, variant, size, ...props }: LinkProps & Styles) {
  return <Link className={cn(buttonStyles({ variant, size }), className)} {...props} />
}
