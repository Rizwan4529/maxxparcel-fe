import { useEffect, useState } from "react"
import { Controller, useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2, MapPin, Pencil, Plus, Star, Trash2 } from "lucide-react"
import { toast } from "@/lib/toast"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { SelectField, TextField } from "@/components/checkout/Fields"
import {
  COUNTRIES,
  addressDefaults,
  addressSchema,
  countryName,
  toAddressInput,
  type AddressValues,
} from "@/lib/checkout-schema"
import { createAddress, deleteAddress, listAddresses, toAddress, updateAddress, type ApiAddress } from "@/lib/orders"
import { errorMessage } from "@/lib/api"
import { useUser } from "@/stores/auth"

/** The customer's saved shipping addresses: checkout offers these, and new ones typed at checkout land here. */
export function AddressBook() {
  const [addresses, setAddresses] = useState<ApiAddress[] | null>(null)
  const [editing, setEditing] = useState<ApiAddress | "new" | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)

  const reload = () =>
    listAddresses()
      .then(setAddresses)
      .catch((e) => {
        setAddresses([])
        toast.error(errorMessage(e))
      })

  useEffect(() => {
    reload()
  }, [])

  const remove = async (a: ApiAddress) => {
    setBusyId(a.id)
    try {
      await deleteAddress(a.id)
      toast.success("Address removed")
      await reload()
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setBusyId(null)
    }
  }

  const makeDefault = async (a: ApiAddress) => {
    const address = toAddress(a)
    if (!address) return
    setBusyId(a.id)
    try {
      await updateAddress(a.id, address, { label: a.label, is_default: true })
      await reload()
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setBusyId(null)
    }
  }

  if (addresses === null) {
    return (
      <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground" role="status">
        <Loader2 className="size-4 animate-spin" aria-hidden /> Loading your addresses...
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Saved addresses show up at checkout so you don't have to type them again.</p>
        <Button size="xl" onClick={() => setEditing("new")}>
          <Plus data-icon="inline-start" /> Add address
        </Button>
      </div>

      {addresses.length === 0 ? (
        <div className="rounded-3xl border border-dashed bg-card px-6 py-14 text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-secondary text-primary">
            <MapPin className="size-7" aria-hidden />
          </span>
          <h2 className="mt-4 text-xl">No saved addresses</h2>
          <p className="mx-auto mt-1.5 max-w-sm text-sm text-muted-foreground">Add one now, or it's saved the first time you check out.</p>
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {addresses.map((a) => (
            <li key={a.id} className="flex flex-col rounded-3xl border bg-card p-5 shadow-soft">
              <div className="flex items-start justify-between gap-3">
                <p className="font-semibold">
                  {a.label}
                  {a.is_default && (
                    <span className="ml-2 rounded-full bg-primary/12 px-2 py-0.5 text-xs font-semibold text-primary">Default</span>
                  )}
                </p>
              </div>
              <address className="mt-2 flex-1 text-sm text-muted-foreground not-italic">
                <span className="block text-foreground">{a.full_name}</span>
                {a.address}
                {a.address_2 && `, ${a.address_2}`}
                <br />
                {[a.city?.name, a.state?.state_code || a.state?.name, a.postal_code].filter(Boolean).join(", ")}
                <br />
                {a.country ? countryName(a.country.iso2 ?? a.country.code) : ""}
                {a.phone && <span className="block">{a.phone}</span>}
              </address>
              <div className="mt-4 flex flex-wrap gap-2 max-sm:action-row">
                <Button variant="outline" size="lg" className="bg-card" onClick={() => setEditing(a)}>
                  <Pencil data-icon="inline-start" /> Edit
                </Button>
                {!a.is_default && (
                  <Button variant="outline" size="lg" className="bg-card" disabled={busyId === a.id} onClick={() => makeDefault(a)}>
                    <Star data-icon="inline-start" /> Make default
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="lg"
                  className="text-destructive hover:text-destructive"
                  disabled={busyId === a.id}
                  onClick={() => remove(a)}
                >
                  <Trash2 data-icon="inline-start" /> Remove
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing === "new" ? "Add an address" : "Edit address"}</DialogTitle>
            <DialogDescription>Where should we ship your orders?</DialogDescription>
          </DialogHeader>
          {editing !== null && (
            <AddressForm
              address={editing === "new" ? null : editing}
              first={addresses.length === 0}
              onSaved={async () => {
                setEditing(null)
                await reload()
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

/** Add or edit one address (also used by the bid dialog). onSaved gets the saved address. */
export function AddressForm({
  address,
  first,
  onSaved,
  submitLabel = "Save address",
}: {
  address: ApiAddress | null
  first: boolean
  onSaved: (saved: ApiAddress | null) => void
  submitLabel?: string
}) {
  const user = useUser()
  const current = toAddress(address)
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<AddressValues>({
    resolver: zodResolver(addressSchema),
    defaultValues: current
      ? {
          ...addressDefaults,
          ...current,
          line2: current.line2 ?? "",
          phone: current.phone ?? "",
          label: address?.label ?? "Home",
          isDefault: address?.is_default ?? false,
        }
      : {
          ...addressDefaults,
          firstName: user?.first_name ?? "",
          lastName: user?.last_name ?? "",
          phone: user?.mobile ?? "",
          isDefault: first,
        },
  })

  const onSubmit = handleSubmit(async (values) => {
    const extra = { label: values.label || "Home", is_default: values.isDefault }
    try {
      const { data } = address
        ? await updateAddress(address.id, toAddressInput(values), extra)
        : await createAddress(toAddressInput(values), extra)
      toast.success(address ? "Address updated" : "Address saved")
      onSaved(data ?? null)
    } catch (e) {
      toast.error(errorMessage(e))
    }
  })

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
      <TextField label="Label" placeholder="Home, Work..." wrapperClassName="sm:col-span-2" error={errors.label?.message} {...register("label")} />
      <SelectField label="Country" autoComplete="shipping country" options={COUNTRIES} wrapperClassName="sm:col-span-2" {...register("country")} />
      <TextField label="First name" autoComplete="shipping given-name" error={errors.firstName?.message} {...register("firstName")} />
      <TextField label="Last name" autoComplete="shipping family-name" error={errors.lastName?.message} {...register("lastName")} />
      <TextField
        label="Address"
        autoComplete="shipping address-line1"
        placeholder="Street and house number"
        wrapperClassName="sm:col-span-2"
        error={errors.line1?.message}
        {...register("line1")}
      />
      <TextField label="Apartment, suite, etc." optional autoComplete="shipping address-line2" wrapperClassName="sm:col-span-2" {...register("line2")} />
      <TextField label="City" autoComplete="shipping address-level2" error={errors.city?.message} {...register("city")} />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="State" autoComplete="shipping address-level1" error={errors.region?.message} {...register("region")} />
        <TextField label="ZIP code" autoComplete="shipping postal-code" error={errors.postalCode?.message} {...register("postalCode")} />
      </div>
      <TextField label="Phone" optional type="tel" autoComplete="shipping tel" wrapperClassName="sm:col-span-2" {...register("phone")} />
      <div className="flex items-center gap-2.5 sm:col-span-2">
        <Controller
          control={control}
          name="isDefault"
          render={({ field }) => (
            <Checkbox
              id="address-default"
              checked={field.value}
              onCheckedChange={(v) => field.onChange(v === true)}
              className="size-[18px]"
            />
          )}
        />
        <label htmlFor="address-default" className="cursor-pointer text-sm">
          Use as my default shipping address
        </label>
      </div>
      <Button type="submit" size="xl" className="sm:col-span-2" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="animate-spin" data-icon="inline-start" />} {submitLabel}
      </Button>
    </form>
  )
}
