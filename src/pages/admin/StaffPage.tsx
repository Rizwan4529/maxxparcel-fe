import { useState } from "react"
import { Link } from "react-router-dom"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { useForm, useWatch, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Loader2, MailPlus, MoreHorizontal, Pencil, Send, ShieldCheck, ShieldOff, Trash2, UserCog, UserPlus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { TextField } from "@/components/checkout/Fields"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import { ConfirmDialog } from "@/components/admin/ConfirmDialog"
import { useForceDelete } from "@/hooks/admin/use-force-delete"
import { DataTable } from "@/components/admin/DataTable"
import { DetailSheet } from "@/components/admin/DetailSheet"
import { AccountStatePill, PersonAvatar } from "@/components/admin/people/PeopleBits"
import { PhotoPicker } from "@/components/admin/people/PhotoPicker"
import { useTableParams } from "@/hooks/admin/use-table-params"
import { usePageMeta } from "@/hooks/use-page-meta"
import { ROLES_KEY, STAFF_KEY, inviteStaff, listRoles, listStaff, removeStaff, resendInvite, toggleStaff, updateStaff, type RoleRow, type StaffMember } from "@/lib/admin/people"
import { P } from "@/lib/admin/permissions"
import { useAdminMutation } from "@/lib/admin/query"
import { adminColumnHelper } from "@/lib/admin/table"
import { parseApiDate, timeAgo } from "@/lib/format"
import { useAdminAuthStore, useCan } from "@/stores/admin-auth"
import { cn } from "@/lib/utils"

const col = adminColumnHelper<StaffMember>()
const selectClass = "h-10 rounded-xl border bg-card px-3 text-sm"
const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" })

const VIEWS = [
  { key: "", label: "Everyone" },
  { key: "Active", label: "Active" },
  { key: "Invited", label: "Invited" },
  { key: "Deactivated", label: "Deactivated" },
]

const stateOf = (s: StaffMember) => (s.deactivated ? "Deactivated" : s.status)

/** Staff: who can sign in to the admin, with which role. Invite people by email; they set their own password. */
export default function StaffPage() {
  usePageMeta({ title: "Staff", noindex: true })
  const params = useTableParams({ defaultSort: "-created_at" })
  const me = useAdminAuthStore((s) => s.user?.id)
  const canCreate = useCan(P.createUser)
  const canEdit = useCan(P.updateUser)
  const canToggle = useCan(P.toggleUser)
  const canDelete = useCan(P.deleteUser)
  const [editing, setEditing] = useState<StaffMember | "new" | null>(null)
  const [toggling, setToggling] = useState<StaffMember | null>(null)
  const [deleting, setDeleting] = useState<StaffMember | null>(null)
  const [resending, setResending] = useState<StaffMember | null>(null)

  const result = useQuery({ queryKey: [...STAFF_KEY, params.query], queryFn: ({ signal }) => listStaff(params.query, signal), placeholderData: keepPreviousData })
  const roles = useQuery({ queryKey: [...ROLES_KEY, "picker"], queryFn: ({ signal }) => listRoles({ limit: 200, offset: 0, order_by: "name", order: "asc" }, signal), staleTime: 60_000 })

  const toggle = useAdminMutation((id: number) => toggleStaff(id), { invalidate: [STAFF_KEY, ROLES_KEY] })
  // Your own account and the last super admin stay blocked: the second dialog says why
  const remove = useForceDelete({ run: ([id]) => removeStaff(id), noun: { one: "team member", many: "team members" }, invalidate: [STAFF_KEY, ROLES_KEY] })
  const resend = useAdminMutation((id: number) => resendInvite(id), { invalidate: [STAFF_KEY] })
  const status = params.filters.status ?? ""

  const columns = [
    col.accessor("full_name", {
      header: "Name",
      enableSorting: false,
      meta: { label: "Name", alsoExport: [{ header: "Email", value: (s) => s.email }, { header: "Phone", value: (s) => s.mobile ?? "" }] },
      cell: ({ row }) => {
        const s = row.original
        return (
          <div className="flex min-w-56 items-center gap-3">
            <PersonAvatar name={s.full_name || s.email} src={s.profile_image} />
            <div className="min-w-0">
              <p className="flex items-center gap-2 truncate font-semibold">
                {s.full_name || "No name"}
                {s.user_id === me && <span className="rounded-md bg-primary/10 px-1.5 py-px text-[11px] font-semibold text-primary">You</span>}
              </p>
              <p className="truncate text-xs text-muted-foreground">{s.email}</p>
            </div>
          </div>
        )
      },
    }),
    col.accessor((s) => s.role?.name ?? "", {
      id: "role",
      header: "Role",
      enableSorting: false,
      meta: { label: "Role" },
      cell: ({ row }) =>
        row.original.role ? (
          <span className={cn("inline-flex items-center gap-1.5 text-sm", row.original.role.code_name === "su" && "font-semibold text-primary")}>
            {row.original.role.code_name === "su" && <ShieldCheck className="size-3.5" aria-hidden />}
            {row.original.role.name}
          </span>
        ) : (
          <span className="text-sm text-muted-foreground">No role</span>
        ),
    }),
    col.accessor((s) => stateOf(s), {
      id: "status",
      header: "Status",
      meta: { label: "Status" },
      cell: ({ getValue }) => <AccountStatePill state={getValue()} />,
    }),
    col.accessor("last_login", {
      header: "Last sign-in",
      enableSorting: false,
      meta: { label: "Last sign-in", exportValue: (s) => s.last_login ?? "" },
      cell: ({ getValue }) => {
        const v = getValue()
        return <span className="whitespace-nowrap text-muted-foreground">{v ? timeAgo(parseApiDate(v)) : "Never"}</span>
      },
    }),
    col.accessor("created_at", {
      header: "Added",
      meta: { label: "Added", exportValue: (s) => s.created_at },
      cell: ({ row }) => (
        <span className="whitespace-nowrap text-muted-foreground tabular-nums">
          {dateFmt.format(parseApiDate(row.original.created_at))}
          {row.original.created_by && <span className="block text-xs">by {row.original.created_by}</span>}
        </span>
      ),
    }),
    col.display({
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      enableHiding: false,
      meta: { noExport: true, className: "w-12 text-right" },
      cell: ({ row }) => {
        const s = row.original
        const self = s.user_id === me
        const invited = s.status === "Invited" && !s.deactivated
        if (!canEdit && !canToggle && !canDelete && !(canCreate && invited)) return null
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${s.full_name || s.email}`} onClick={(e) => e.stopPropagation()}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56" onClick={(e) => e.stopPropagation()}>
              {canEdit && (
                <DropdownMenuItem onSelect={() => setEditing(s)}>
                  <Pencil aria-hidden /> Edit
                </DropdownMenuItem>
              )}
              {canCreate && invited && (
                <DropdownMenuItem onSelect={() => setResending(s)}>
                  <Send aria-hidden /> Resend invite
                </DropdownMenuItem>
              )}
              {self && (canToggle || canDelete) && <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">You can't deactivate or remove yourself</DropdownMenuLabel>}
              {canToggle && (
                <DropdownMenuItem disabled={self} onSelect={() => setToggling(s)}>
                  {s.deactivated ? <ShieldCheck aria-hidden /> : <ShieldOff aria-hidden />}
                  {s.deactivated ? "Reactivate" : "Deactivate"}
                </DropdownMenuItem>
              )}
              {canDelete && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" disabled={self} onSelect={() => setDeleting(s)}>
                    <Trash2 aria-hidden /> Remove
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )
      },
    }),
  ]

  return (
    <>
      <AdminPageHeader
        title="Staff"
        description={
          <>
            Who can sign in to the admin. What each person can do comes from their role in{" "}
            <Link to="/admin/roles" className="font-medium text-primary hover:underline">
              Roles & permissions
            </Link>
            .
          </>
        }
        actions={
          canCreate ? (
            <Button size="xl" onClick={() => setEditing("new")}>
              <UserPlus data-icon="inline-start" /> Invite staff
            </Button>
          ) : null
        }
      />

      <nav aria-label="Staff status" className="-mx-1 mb-4 flex gap-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
        {VIEWS.map((v) => (
          <button
            key={v.key}
            type="button"
            onClick={() => params.setFilter("status", v.key || null)}
            aria-current={status === v.key ? "page" : undefined}
            className={cn(
              "h-9 shrink-0 rounded-full px-4 text-sm font-medium transition-colors",
              status === v.key ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {v.label}
          </button>
        ))}
      </nav>

      <DataTable
        id="staff"
        columns={columns}
        rows={result.data?.data}
        count={result.data?.count ?? 0}
        loading={result.isPending}
        fetching={result.isFetching}
        error={result.error}
        onRetry={() => void result.refetch()}
        params={params}
        getRowId={(s) => String(s.id)}
        searchPlaceholder="Search name, email or role"
        filters={
          <select value={params.filters.role ?? ""} onChange={(e) => params.setFilter("role", e.target.value || null)} aria-label="Role" className={selectClass}>
            <option value="">Any role</option>
            {roles.data?.data.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        }
        onRowClick={canEdit ? (s) => setEditing(s) : undefined}
        exportRows={async () => (await listStaff({ ...params.query, limit: 1000, offset: 0 })).data}
        empty={{
          icon: <UserCog className="size-6" aria-hidden />,
          title: "No staff here",
          text: "Invite people by email. They choose their own password from the link.",
          action: canCreate ? (
            <Button size="lg" onClick={() => setEditing("new")}>
              <UserPlus data-icon="inline-start" /> Invite staff
            </Button>
          ) : undefined,
        }}
      />

      <DetailSheet
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
        title={editing === "new" ? "Invite staff" : "Edit staff member"}
        description={editing === "new" ? "They get an email with a link to set their password and sign in." : editing ? editing.email : undefined}
      >
        {editing !== null && <StaffForm key={editing === "new" ? "new" : editing.id} member={editing === "new" ? null : editing} roles={roles.data?.data ?? []} self={editing !== "new" && editing.user_id === me} onDone={() => setEditing(null)} />}
      </DetailSheet>

      <ConfirmDialog
        open={toggling !== null}
        onOpenChange={(o) => !o && setToggling(null)}
        title={toggling ? `${toggling.deactivated ? "Reactivate" : "Deactivate"} ${toggling.full_name || toggling.email}?` : ""}
        description={
          toggling?.deactivated
            ? "They can sign in to the admin again with their role's permissions."
            : "They're signed out and can't sign in to the admin until you reactivate them. Nothing they did is removed."
        }
        confirmLabel={toggling?.deactivated ? "Reactivate" : "Deactivate"}
        destructive={!toggling?.deactivated}
        onConfirm={async () => toggling && toggle.mutateAsync(toggling.id)}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={deleting ? `Remove ${deleting.full_name || deleting.email}?` : ""}
        description="Their admin account is removed and they can't sign in. The activity log keeps what they did. To pause access instead, deactivate them."
        confirmLabel="Remove"
        onConfirm={() => remove.start(deleting ? [deleting.id] : [])}
      />
      {remove.dialog}
      <ConfirmDialog
        open={resending !== null}
        onOpenChange={(o) => !o && setResending(null)}
        title="Send the invite again?"
        description={resending ? `A new sign-up link goes to ${resending.email}. The old link stops working.` : ""}
        confirmLabel="Send invite"
        destructive={false}
        onConfirm={async () => resending && resend.mutateAsync(resending.id)}
      />
    </>
  )
}

const schema = z.object({
  first_name: z.string().trim().min(1, "Enter their first name").max(60),
  last_name: z.string().trim().min(1, "Enter their last name").max(60),
  email: z.string().trim().email("Enter a valid email"),
  mobile: z.string().trim().max(20, "Too long").optional(),
  role: z.number({ message: "Pick a role" }).int().positive("Pick a role"),
})
type Values = z.infer<typeof schema>

function StaffForm({ member, roles, self, onDone }: { member: StaffMember | null; roles: RoleRow[]; self: boolean; onDone: () => void }) {
  const [photo, setPhoto] = useState<File | "" | null>(null)
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      first_name: member?.first_name ?? "",
      last_name: member?.last_name ?? "",
      email: member?.email ?? "",
      mobile: member?.mobile ?? "",
      role: member?.role?.id ?? 0,
    },
  })
  const save = useAdminMutation(
    (v: Values) => {
      const fields: Record<string, string> = { first_name: v.first_name, last_name: v.last_name, mobile: v.mobile ?? "", role: String(v.role) }
      if (!member) {
        const form = new FormData()
        Object.entries({ ...fields, username: v.email.toLowerCase() }).forEach(([k, val]) => form.append(k, val))
        if (photo instanceof File) form.append("profile_image", photo)
        return inviteStaff(form)
      }
      if (photo instanceof File) {
        const form = new FormData()
        Object.entries(fields).forEach(([k, val]) => form.append(k, val))
        form.append("profile_image", photo)
        return updateStaff(member.id, form)
      }
      return updateStaff(member.id, { ...fields, role: v.role, ...(photo === "" ? { profile_image: "" } : {}) })
    },
    { invalidate: [STAFF_KEY, ROLES_KEY], onSuccess: onDone },
  )
  const first = useWatch({ control, name: "first_name" })
  const last = useWatch({ control, name: "last_name" })

  return (
    <form onSubmit={handleSubmit((v) => save.mutate(v))} noValidate className="space-y-5">
      <PhotoPicker name={`${first} ${last}`.trim() || member?.email || ""} current={member?.profile_image ?? null} value={photo} onChange={setPhoto} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="First name" autoComplete="off" {...register("first_name")} error={errors.first_name?.message} />
        <TextField label="Last name" autoComplete="off" {...register("last_name")} error={errors.last_name?.message} />
      </div>
      <TextField
        label="Work email"
        type="email"
        autoComplete="off"
        {...register("email")}
        error={errors.email?.message}
        disabled={!!member}
        hint={member ? "This is their sign-in, so it can't be changed here." : "The invite goes here. It's also what they sign in with."}
      />
      <TextField label="Phone" type="tel" optional autoComplete="off" {...register("mobile")} error={errors.mobile?.message} />

      <Controller
        control={control}
        name="role"
        render={({ field }) => (
          <fieldset className="space-y-2">
            <legend className="mb-1.5 text-sm font-medium text-foreground/85">Role</legend>
            {self && <p className="text-xs text-muted-foreground">You're editing yourself. If you're the last Super admin, someone else needs that role before you can change yours.</p>}
            {roles.length === 0 ? (
              <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
                No roles yet.{" "}
                <Link to="/admin/roles/new" className="font-medium text-primary hover:underline">
                  Create one first
                </Link>
                .
              </p>
            ) : (
              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {roles.map((r) => (
                  <label
                    key={r.id}
                    className={cn(
                      "flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary/40",
                      field.value === r.id ? "border-primary bg-primary/5" : "hover:bg-muted/50",
                    )}
                  >
                    <input type="radio" name="role" value={r.id} checked={field.value === r.id} onChange={() => field.onChange(r.id)} className="mt-1 accent-primary" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 text-sm font-semibold">
                        {r.is_super && <ShieldCheck className="size-3.5 text-primary" aria-hidden />}
                        {r.name}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {r.is_super ? "Everything, including staff and roles" : r.description || `${r.permission_count} ${r.permission_count === 1 ? "permission" : "permissions"}`}
                      </span>
                    </span>
                    <span className="text-xs text-muted-foreground tabular-nums">{r.staff_count} staff</span>
                  </label>
                ))}
              </div>
            )}
            {errors.role && (
              <p className="text-[0.8rem] text-destructive" role="alert">
                {errors.role.message}
              </p>
            )}
          </fieldset>
        )}
      />

      <div className="flex justify-end gap-2 max-sm:action-row-end pt-2">
        <Button type="button" variant="outline" size="xl" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" size="xl" disabled={save.isPending}>
          {save.isPending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : !member && <MailPlus data-icon="inline-start" />}
          {member ? "Save changes" : "Send invite"}
        </Button>
      </div>
    </form>
  )
}
