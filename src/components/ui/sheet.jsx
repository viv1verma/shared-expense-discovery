import { X } from "lucide-react"
import { cn } from "cn"
import { Dialog as SheetPrimitive } from "radix-ui"

const Sheet = SheetPrimitive.Root
const SheetTrigger = SheetPrimitive.Trigger

/* Slides up from the bottom on a phone and in from the right on a wide screen. */
function SheetContent({ className, children, title, description, ...props }) {
  return (
    <SheetPrimitive.Portal>
      <SheetPrimitive.Overlay data-slot="sheet-overlay" className="fixed inset-0 z-50 bg-foreground/40" />
      <SheetPrimitive.Content
        data-slot="sheet-content"
        className={cn("fixed inset-x-0 bottom-0 z-50 flex max-h-[85svh] flex-col rounded-t-2xl bg-white text-lg outline-none md:inset-y-0 md:right-0 md:left-auto md:max-h-none md:w-[28rem] md:rounded-none", className)}
        {...props}
      >
        <div className="flex items-start justify-between gap-3 border-b p-5">
          <div><SheetPrimitive.Title className="text-2xl font-bold">{title}</SheetPrimitive.Title><SheetPrimitive.Description className="text-base text-muted-foreground">{description}</SheetPrimitive.Description></div>
          <SheetPrimitive.Close className="-mt-1 -mr-2 grid size-11 shrink-0 place-items-center rounded-lg outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring"><X className="size-5" aria-hidden="true" /><span className="sr-only">Close</span></SheetPrimitive.Close>
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
      </SheetPrimitive.Content>
    </SheetPrimitive.Portal>
  )
}

export { Sheet, SheetContent, SheetTrigger }
