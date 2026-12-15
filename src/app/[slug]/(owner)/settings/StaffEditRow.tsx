'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { updateStaff, deleteStaff } from '@/app/actions/owner/staff';
import { markLocalMutation } from '@/lib/realtime/salon-sync';
import { useToast } from '@/components/ui/toaster';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { User, Phone, Mail, Pencil, Trash2, X, AlertTriangle } from 'lucide-react';

type StaffItem = {
  id: string;
  name: string;
  role: string | null;
  phone: string;
  email: string | null;
};

type OptimisticStaffState = StaffItem & { deleted?: boolean };

export function StaffEditRow({ staff }: { staff: StaffItem }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [phoneChanged, setPhoneChanged] = useState(false);
  const [currentPhone, setCurrentPhone] = useState(staff.phone);
  const [optimisticStaff, setOptimisticStaff] = useOptimistic<
    OptimisticStaffState,
    OptimisticStaffState
  >(staff, (_, next) => next);

  if (optimisticStaff.deleted) return null;

  function handleDelete() {
    if (!confirm(`Are you sure you want to remove ${optimisticStaff.name}?`)) return;
    markLocalMutation('staff');
    startTransition(async () => {
      setOptimisticStaff({ ...optimisticStaff, deleted: true });
      try {
        await deleteStaff(staff.id);
        toast.success('Staff member removed');
      } catch (err) {
        toast.error(
          'Failed to remove staff member',
          err instanceof Error ? err.message : 'Please try again.'
        );
      }
    });
  }

  function handleSave(formData: FormData) {
    const rawPhone = formData.get('phone') as string;
    const cleanPhone = rawPhone.replace(/\D/g, '').slice(-10);
    const nextName = formData.get('name') as string;
    const nextRole = (formData.get('role') as string) || null;
    const nextEmail = (formData.get('email') as string) || null;

    markLocalMutation('staff');
    setOpen(false);
    startTransition(async () => {
      setOptimisticStaff({
        id: staff.id,
        name: nextName,
        role: nextRole,
        phone: cleanPhone,
        email: nextEmail,
      });
      try {
        await updateStaff(staff.id, {
          name: nextName,
          role: nextRole,
          phone: cleanPhone,
          email: nextEmail,
        });
        setPhoneChanged(false);
        setCurrentPhone(cleanPhone);
        toast.success('Staff member updated');
      } catch (err) {
        toast.error(
          'Failed to update staff member',
          err instanceof Error ? err.message : 'Please try again.'
        );
      }
    });
  }

  return (
    <li className="py-3.5 flex flex-col gap-3">
      {/* Header row — always visible */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="size-8 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <User className="size-4" />
          </div>
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-medium text-foreground truncate">{optimisticStaff.name}</span>
              {optimisticStaff.role && (
                <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                  {optimisticStaff.role}
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
              <span className="flex items-center gap-1 font-mono">
                <Phone className="size-3" />
                +91 {optimisticStaff.phone}
              </span>
              {optimisticStaff.email && (
                <span className="hidden sm:flex items-center gap-1 truncate">
                  <Mail className="size-3" />
                  {optimisticStaff.email}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setOpen((o) => !o)}
            disabled={isPending}
            className="h-8 px-2.5 text-xs"
          >
            {open ? <X className="size-3.5 mr-1" /> : <Pencil className="size-3.5 mr-1" />}
            {open ? 'Cancel' : 'Edit'}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleDelete}
            disabled={isPending}
            className="h-8 px-2 text-xs text-destructive hover:text-destructive hover:bg-destructive/10"
            title="Remove staff member"
          >
            <Trash2 className="size-3.5" />
          </Button>
        </div>
      </div>

      {/* Inline edit form — shown only when open */}
      {open && (
        <form
          className="rounded-lg border border-border bg-muted/30 p-4 flex flex-col gap-3 mt-1"
          action={handleSave}
        >
          <div className="text-xs font-semibold text-muted-foreground">
            Edit Staff Member Details
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs font-medium">Name *</Label>
              <Input
                name="name"
                defaultValue={staff.name}
                required
                placeholder="Staff name"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs font-medium">Role (optional)</Label>
              <Input
                name="role"
                defaultValue={staff.role ?? ''}
                placeholder="Stylist, Senior Barber, etc."
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs font-medium">Contact Phone (10 digits) *</Label>
              <Input
                name="phone"
                type="tel"
                defaultValue={staff.phone}
                placeholder="9876543210"
                required
                inputMode="numeric"
                pattern="[0-9]{10}"
                maxLength={10}
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                  e.target.value = val;
                  setPhoneChanged(val !== currentPhone);
                }}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs font-medium">Email (optional)</Label>
              <Input
                name="email"
                type="email"
                defaultValue={staff.email ?? ''}
                placeholder="staff@example.com"
              />
            </div>
          </div>

          {phoneChanged && (
            <div className="flex items-start gap-2 rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 p-2.5 text-xs text-amber-800 dark:text-amber-300">
              <AlertTriangle className="size-4 shrink-0 mt-0.5" />
              <span>
                Changing the contact number will require the staff member to re-verify their WhatsApp number on their next login and invalidate active sessions.
              </span>
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <Button type="submit" size="sm" disabled={isPending}>
              {isPending ? 'Saving…' : 'Save Changes'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setOpen(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}
    </li>
  );
}
