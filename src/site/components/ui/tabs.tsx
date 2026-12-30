import { Tabs as TabsPrimitive } from "@base-ui/react/tabs"
import { cn } from "cn"

function Tabs({ className, ...props }: TabsPrimitive.Root.Props) {
  return <TabsPrimitive.Root data-slot="tabs" className={cn("flex flex-col", className)} {...props} />
}

function TabsList({ className, ...props }: TabsPrimitive.List.Props) {
  return <TabsPrimitive.List data-slot="tabs-list" className={cn("flex border-b-2 border-ink", className)} {...props} />
}

function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={cn("min-h-11 rounded-t-md px-3 text-base font-medium whitespace-nowrap select-none hover:bg-ink/10 data-active:bg-ink data-active:text-page max-sm:flex-1 max-sm:px-1 max-sm:text-[0.9375rem] sm:px-4", className)}
      {...props}
    />
  )
}

function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
  return <TabsPrimitive.Panel data-slot="tabs-content" className={cn("", className)} {...props} />
}

export { Tabs, TabsList, TabsTrigger, TabsContent }
