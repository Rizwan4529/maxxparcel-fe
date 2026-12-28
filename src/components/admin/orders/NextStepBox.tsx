import { Link } from "react-router-dom"
import { ArrowRight, CircleCheckBig, Hourglass } from "lucide-react"
import { Button } from "@/components/ui/button"
import { G } from "@/lib/admin/guide-targets"
import type { NextStep, NextStepAction } from "@/lib/admin/next-step"
import { cn } from "@/lib/utils"

const TONES = {
  do: { box: "border-primary/30 bg-primary/6", icon: "bg-primary text-primary-foreground", Icon: ArrowRight },
  wait: { box: "bg-card", icon: "bg-info/12 text-info-ink", Icon: Hourglass },
  done: { box: "bg-card", icon: "bg-success/12 text-success-ink", Icon: CircleCheckBig },
}

/** On top of every order: the one thing to do next, with its button. */
export function NextStepBox({ step, onAction }: { step: NextStep; onAction: (action: NextStepAction) => void }) {
  const { box, icon, Icon } = TONES[step.tone]
  const { action } = step
  return (
    <section aria-label="Next step" data-guide={G.nextStep} className={cn("mb-5 flex flex-col gap-4 rounded-2xl border p-4 shadow-soft sm:flex-row sm:items-center sm:p-5", box)}>
      <div className="flex min-w-0 flex-1 items-start gap-3.5">
        <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", icon)}>
          <Icon className="size-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 className="font-sans text-xs font-bold tracking-wide text-muted-foreground uppercase">{step.tone === "do" ? "Next step" : "Right now"}</h2>
          <p className="mt-0.5 leading-snug font-semibold">{step.text}</p>
          {step.note && <p className="mt-1 text-sm text-muted-foreground">{step.note}</p>}
        </div>
      </div>
      {action &&
        (action.kind === "request" ? (
          <Button asChild size="xl" className="shrink-0">
            <Link to={`/admin/requests?open=${action.requestId}`}>{action.label}</Link>
          </Button>
        ) : (
          <Button size="xl" className="shrink-0" onClick={() => onAction(action)}>
            {action.label}
          </Button>
        ))}
    </section>
  )
}
