import { useMemo, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { ArrowLeft, Check, Info, Loader2, Lock, ShieldQuestion } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Textarea } from "@/components/ui/textarea"
import { TextField } from "@/components/checkout/Fields"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import { PersonAvatar } from "@/components/admin/people/PeopleBits"
import { usePageMeta } from "@/hooks/use-page-meta"
import { buildMatrix, type MatrixRow, type MatrixSection } from "@/lib/admin/permission-groups"
import { ROLES_KEY, getRole, listPermissions, saveRole, type RoleDetail } from "@/lib/admin/people"
import { P } from "@/lib/admin/permissions"
import { useAdminMutation } from "@/lib/admin/query"
import { useCan } from "@/stores/admin-auth"
import { cn } from "@/lib/utils"

const slug = (name: string) =>
  name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 50)

/** Create or edit a role: name, description and a permission matrix grouped like the sidebar. */
export default function RoleEditorPage() {
  const { roleId } = useParams()
  const isNew = !roleId || roleId === "new"
  const role = useQuery({ queryKey: [...ROLES_KEY, "detail", roleId], queryFn: ({ signal }) => getRole(roleId!, signal), enabled: !isNew })
  const permissions = useQuery({ queryKey: ["admin", "permissions"], queryFn: ({ signal }) => listPermissions(signal), staleTime: 5 * 60_000 })
  usePageMeta({ title: isNew ? "New role" : role.data ? `${role.data.name} role` : "Role", noindex: true })

  if ((!isNew && role.isPending) || permissions.isPending)
    return (
      <div className="grid min-h-80 place-items-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" aria-label="Loading the role" />
      </div>
    )
  if ((!isNew && !role.data) || !permissions.data)
    return (
      <div className="rounded-3xl border border-dashed bg-card px-6 py-16 text-center">
        <ShieldQuestion className="mx-auto size-8 text-muted-foreground" aria-hidden />
        <h1 className="mt-3 text-xl">{permissions.data ? "This role isn't here" : "Permissions didn't load"}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{permissions.data ? "It may have been deleted, or the link is wrong." : "Check your connection and try again."}</p>
        <Button asChild className="mt-5" size="lg" variant="outline">
          <Link to="/admin/roles">Back to roles</Link>
        </Button>
      </div>
    )
  return <Editor key={role.data?.id ?? "new"} role={isNew ? null : role.data!} sections={buildMatrix(permissions.data)} />
}

function Editor({ role, sections }: { role: RoleDetail | null; sections: MatrixSection[] }) {
  const navigate = useNavigate()
  const locked = !!role?.is_super
  const canSave = useCan(role ? P.updateRole : P.createRole) && !locked
  const allIds = useMemo(() => sections.flatMap((s) => s.rows.flatMap((r) => r.actions.map((a) => a.id))), [sections])
  const [name, setName] = useState(role?.name ?? "")
  const [code, setCode] = useState(role?.code_name ?? "")
  const [codeTouched, setCodeTouched] = useState(!!role)
  const [description, setDescription] = useState(role?.description ?? "")
  const [picked, setPicked] = useState<Set<number>>(() => new Set(locked ? allIds : (role?.permissions.map((p) => p.id) ?? [])))
  const [error, setError] = useState<{ name?: string; code?: string }>({})

  const save = useAdminMutation(
    () => saveRole(role?.id ?? null, { name: name.trim(), code_name: code, description: description.trim(), permissions: [...picked] }),
    {
      invalidate: [ROLES_KEY],
      onSuccess: (saved) => {
        if (!role) navigate(`/admin/roles/${saved.id}`, { replace: true })
      },
    },
  )

  const setMany = (ids: number[], on: boolean) =>
    setPicked((prev) => {
      const next = new Set(prev)
      ids.forEach((id) => (on ? next.add(id) : next.delete(id)))
      return next
    })

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const errs: typeof error = {}
    if (!name.trim()) errs.name = "Give the role a name"
    if (!/^[a-z][a-z0-9_]*$/.test(code)) errs.code = "Lowercase letters, numbers and underscores, starting with a letter"
    else if (code === "su") errs.code = "su is the Super role's code"
    setError(errs)
    if (Object.keys(errs).length === 0) save.mutate(undefined)
  }

  return (
    <form onSubmit={submit} noValidate>
      <Link to="/admin/roles" className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Roles & permissions
      </Link>
      <AdminPageHeader
        title={role ? role.name : "New role"}
        description={
          locked
            ? "Super has every permission, including new ones added later. It can't be edited or deleted."
            : `${picked.size} of ${allIds.length} permissions on. Changes apply to everyone with this role the next time their page loads.`
        }
      />

      <div className="grid gap-5 lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start">
        <aside className="space-y-5 lg:sticky lg:top-20">
          <section className="space-y-4 rounded-2xl border bg-card p-5 shadow-soft">
            <TextField
              label="Name"
              value={name}
              disabled={locked || !canSave}
              error={error.name}
              placeholder="Warehouse"
              onChange={(e) => {
                setName(e.target.value)
                if (!codeTouched) setCode(slug(e.target.value))
              }}
            />
            <TextField
              label="Code"
              value={code}
              disabled={locked || !canSave}
              error={error.code}
              className="font-mono text-sm"
              hint="Used by the system. Made from the name; change it only if you need to."
              onChange={(e) => {
                setCodeTouched(true)
                setCode(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))
              }}
            />
            <label className="block space-y-1.5">
              <span className="flex items-baseline justify-between text-sm font-medium text-foreground/85">
                Description <span className="text-xs font-normal text-muted-foreground">Optional</span>
              </span>
              <Textarea value={description} disabled={locked || !canSave} rows={3} maxLength={255} placeholder="Packs and ships orders" onChange={(e) => setDescription(e.target.value)} />
            </label>
            {canSave && (
              <Button type="submit" size="xl" className="w-full" disabled={save.isPending}>
                {save.isPending && <Loader2 className="animate-spin" data-icon="inline-start" />}
                {role ? "Save role" : "Create role"}
              </Button>
            )}
            {locked && (
              <p className="flex items-start gap-2 rounded-xl bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
                <Lock className="mt-px size-3.5 shrink-0" aria-hidden /> To give someone less access, create a new role or duplicate an existing one.
              </p>
            )}
          </section>

          {role && (
            <section className="rounded-2xl border bg-card p-5 shadow-soft">
              <h2 className="font-heading text-base font-bold">Who has this role</h2>
              {role.staff.length === 0 ? (
                <p className="mt-2 text-sm text-muted-foreground">Nobody yet. Pick this role when you invite or edit staff.</p>
              ) : (
                <ul className="mt-3 space-y-2.5">
                  {role.staff.map((s) => (
                    <li key={s.id} className={cn("flex items-center gap-2.5", s.deactivated && "opacity-60")}>
                      <PersonAvatar name={s.name || s.email} src={s.profile_image} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{s.name || s.email}</span>
                        <span className="block truncate text-xs text-muted-foreground">{s.deactivated ? "Deactivated" : s.email}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </aside>

        <div className="space-y-4">
          {!locked && canSave && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border bg-card px-4 py-3 shadow-soft">
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Info className="size-4 shrink-0 text-info" aria-hidden /> "View" opens a section; add, edit and delete only work with view on too.
              </p>
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setMany(allIds, true)}>
                  Turn all on
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setMany(allIds, false)}>
                  Clear
                </Button>
              </div>
            </div>
          )}
          {sections.map((s) => (
            <Section key={s.id} section={s} picked={picked} disabled={locked || !canSave} onSet={setMany} />
          ))}
        </div>
      </div>
    </form>
  )
}

function Section({ section, picked, disabled, onSet }: { section: MatrixSection; picked: Set<number>; disabled: boolean; onSet: (ids: number[], on: boolean) => void }) {
  const ids = section.rows.flatMap((r) => r.actions.map((a) => a.id))
  const on = ids.filter((id) => picked.has(id)).length
  const state = on === 0 ? false : on === ids.length ? true : "indeterminate"
  return (
    <section className="overflow-hidden rounded-2xl border bg-card shadow-soft" aria-labelledby={`perm-${section.id}`}>
      <header className="flex items-center justify-between gap-3 border-b bg-muted/30 px-5 py-3">
        <label className="flex items-center gap-3">
          <Checkbox checked={state} disabled={disabled} onCheckedChange={(v) => onSet(ids, v === true)} aria-label={`All ${section.label} permissions`} />
          <h2 id={`perm-${section.id}`} className="font-heading text-base font-bold">
            {section.label}
          </h2>
        </label>
        <span className={cn("text-xs font-semibold tabular-nums", on === 0 ? "text-muted-foreground" : "text-primary")}>
          {on}/{ids.length}
        </span>
      </header>
      <ul className="divide-y">
        {section.rows.map((r) => (
          <PermissionRow key={r.key} row={r} picked={picked} disabled={disabled} onSet={onSet} />
        ))}
      </ul>
    </section>
  )
}

function PermissionRow({ row, picked, disabled, onSet }: { row: MatrixRow; picked: Set<number>; disabled: boolean; onSet: (ids: number[], on: boolean) => void }) {
  return (
    <li className="flex flex-col gap-2.5 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-sm font-semibold">{row.label}</p>
        {row.hint && <p className="text-xs text-muted-foreground">{row.hint}</p>}
      </div>
      <div className="flex flex-wrap gap-1.5 sm:justify-end" role="group" aria-label={`${row.label} permissions`}>
        {row.actions.map((a) => {
          const on = picked.has(a.id)
          return (
            <button
              key={a.id}
              type="button"
              disabled={disabled}
              aria-pressed={on}
              title={a.description}
              onClick={() => onSet([a.id], !on)}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:outline-none disabled:cursor-not-allowed",
                on ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
                disabled && !on && "opacity-60",
              )}
            >
              {on && <Check className="size-3.5" aria-hidden />}
              {a.label}
            </button>
          )
        })}
      </div>
    </li>
  )
}
