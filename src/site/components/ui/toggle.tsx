"use client"

import { Toggle as TogglePrimitive } from "@base-ui/react/toggle"
import { cn } from "cn"

function Toggle({ className, ...props }: TogglePrimitive.Props) {
  return (
    <TogglePrimitive
      data-slot="toggle"
      className={cn("inline-flex min-h-11 items-center justify-center gap-2 rounded-md border-2 border-ink px-4 text-base font-medium select-none hover:bg-ink/10 aria-pressed:bg-ink aria-pressed:text-page", className)}
      {...props}
    />
  )
}

export { Toggle }
