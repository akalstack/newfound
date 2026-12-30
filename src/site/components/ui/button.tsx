import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

// The shadcn button with Newfound's own shapes: flat ink blocks, tall enough for a thumb.
const buttonVariants = cva(
  "inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-md border-2 px-4 py-1.5 text-base leading-tight font-semibold select-none disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:size-4.5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "border-transparent bg-ink text-page hover:bg-ink/85",
        outline: "border-ink hover:bg-ink hover:text-page aria-expanded:bg-ink aria-expanded:text-page",
        ghost: "border-transparent px-2 underline decoration-1 underline-offset-4 hover:decoration-3",
      },
    },
    defaultVariants: { variant: "default" },
  }
)

function Button({ className, variant, ...props }: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return <ButtonPrimitive data-slot="button" className={cn(buttonVariants({ variant }), className)} {...props} />
}

export { Button, buttonVariants }
