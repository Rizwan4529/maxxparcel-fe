import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { Copy, Loader2, Lock, MoreHorizontal, Pencil, Plus, ShieldCheck, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import { ConfirmDialog } from "@/components/admin/ConfirmDialog"
import { useForceDelete } from "@/hooks/admin/use-force-delete"
import { PersonAvatar } from "@/components/admin/people/PeopleBits"
import { usePageMeta } from "@/hooks/use-page-meta"
import { ROLES_KEY, STAFF_KEY, deleteRole, duplicateRole, listRoles, type RoleRow } from "@/lib/admin/people"
import { P } from "@/lib/admin/permissions"
import { useAdminMutation } from "@/lib/admin/query"
import { parseApiDate } from "@/lib/format"
import { useCan } from "@/stores/admin-auth"
import { cn } from "@/lib/utils"

const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" })

/** Roles: named sets of permissions. Every staff member has one; Super has everything and can't be changed. */
export default function RolesPage() {
  usePageMeta({ title: "Roles & permissions", noindex: true })
  const navigate = useNavigate()
  const canCreate = useCan(P.createRole)
  const canEdit = useCan(P.updateRole)
  const canDelete = useCan(P.deleteRole)
  const [deleting, setDeleting] = useState<RoleRow | null>(null)

  const roles = useQuery({ queryKey: [...ROLES_KEY, "list"], queryFn: ({ signal }) => listRoles({ limit: 200, offset: 0, order_by: "created_at", order: "asc" }, signal) })
  const duplicate = useAdminMutation((id: number) => duplicateRole(id), {
    invalidate: [ROLES_KEY],
    onSuccess: (r) => canEdit && navigate(`/admin/roles/${r.id}`),
  })
  // A role staff still have stays blocked: the second dialog says who and why
  const remove = useForceDelete({ run: ([id]) => deleteRole(id), noun: { one: "role", many: "roles" }, invalidate: [ROLES_KEY, STAFF_KEY] })

  const list = [...(roles.data?.data ?? [])].sort((a, b) => Number(b.is_super) - Number(a.is_super))

  return (
    <>
      <AdminPageHeader
        title="Roles & permissions"
        description="A role is a set of things staff can see and do. Give each person one role on the Staff page."
        actions={
          canCreate ? (
            <Button asChild size="xl">
              <Link to="/admin/roles/new">
                <Plus data-icon="inline-start" /> New role
              </Link>
            </Button>
          ) : null
        }
      />

      {roles.isPending ? (
        <div className="grid min-h-60 place-items-center">
          <Loader2 className="size-6 animate-spin text-muted-foreground" aria-label="Loading roles" />
        </div>
      ) : roles.error ? (
        <div className="rounded-2xl border border-dashed bg-card px-6 py-12 text-center">
          <p className="font-semibold">Roles didn't load</p>
          <Button className="mt-4" variant="outline" onClick={() => void roles.refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((r) => (
            <li key={r.id}>
              <article className={cn("relative flex h-full flex-col rounded-2xl border bg-card p-5 shadow-soft transition-colors", !r.is_super && "hover:border-primary/40")}>
                <header className="flex items-start gap-3">
                  <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", r.is_super ? "bg-brand-deep text-white" : "bg-primary/10 text-primary")}>
                    {r.is_super ? <Lock className="size-4.5" aria-hidden /> : <ShieldCheck className="size-4.5" aria-hidden />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="font-heading text-lg font-bold">
                      <Link to={`/admin/roles/${r.id}`} className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none after:focus-visible:ring-2 after:focus-visible:ring-primary/50">
                        {r.name}
                      </Link>
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      {r.is_super ? "Every permission, always" : `${r.permission_count} ${r.permission_count === 1 ? "permission" : "permissions"} · updated ${dateFmt.format(parseApiDate(r.updated_at))}`}
                    </p>
                  </div>
                  {(canCreate || (canDelete && !r.is_super) || (canEdit && !r.is_super)) && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon-sm" className="relative z-10 -mr-1.5 -mt-1" aria-label={`Actions for ${r.name}`}>
                          <MoreHorizontal />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48">
                        {canEdit && !r.is_super && (
                          <DropdownMenuItem asChild>
                            <Link to={`/admin/roles/${r.id}`}>
                              <Pencil aria-hidden /> Edit
                            </Link>
                          </DropdownMenuItem>
                        )}
                        {canCreate && (
                          <DropdownMenuItem disabled={duplicate.isPending} onSelect={() => duplicate.mutate(r.id)}>
                            <Copy aria-hidden /> Duplicate
                          </DropdownMenuItem>
                        )}
                        {canDelete && !r.is_super && (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(r)}>
                              <Trash2 aria-hidden /> Delete
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </header>

                <p className={cn("mt-3 line-clamp-2 text-sm", r.description || r.is_super ? "text-foreground/80" : "text-muted-foreground")}>
                  {r.is_super ? "Full access to the whole admin, including staff, roles and settings. Can't be edited or deleted." : r.description || "No description"}
                </p>

                <footer className="mt-auto flex items-center gap-3 pt-5">
                  {r.staff_count > 0 ? (
                    <>
                      <span className="flex -space-x-2">
                        {r.staff.slice(0, 5).map((s) => (
                          <span key={s.id} title={s.name || s.email} className={cn("rounded-full ring-2 ring-card", s.deactivated && "opacity-50 grayscale")}>
                            <PersonAvatar name={s.name || s.email} src={s.profile_image} size="sm" />
                          </span>
                        ))}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        {r.staff_count === 1 ? (r.staff[0]?.name || "1 person") : `${r.staff_count} people`}
                        {r.staff_count > 5 && ` · +${r.staff_count - 5}`}
                      </span>
                    </>
                  ) : (
                    <span className="text-sm text-muted-foreground">Nobody has this role yet</span>
                  )}
                </footer>
              </article>
            </li>
          ))}
          {canCreate && (
            <li>
              <Link
                to="/admin/roles/new"
                className="grid h-full min-h-44 place-items-center rounded-2xl border border-dashed text-center text-sm text-muted-foreground transition-colors hover:border-primary/50 hover:bg-primary/5 hover:text-primary"
              >
                <span>
                  <Plus className="mx-auto mb-2 size-5" aria-hidden />
                  New role
                </span>
              </Link>
            </li>
          )}
        </ul>
      )}

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={deleting ? `Delete the ${deleting.name} role?` : ""}
        description={
          deleting && deleting.staff_count > 0
            ? `${deleting.staff_count === 1 ? "1 person has" : `${deleting.staff_count} people have`} this role. Give them another role first, or they'll lose admin access.`
            : "Nobody has this role, so nothing else changes."
        }
        onConfirm={() => remove.start(deleting ? [deleting.id] : [])}
      />
      {remove.dialog}
    </>
  )
}
