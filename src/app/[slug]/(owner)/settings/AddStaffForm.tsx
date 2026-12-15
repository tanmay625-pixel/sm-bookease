'use client';

import { useRef, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createStaff } from '@/app/actions/owner/staff';
import { markLocalMutation } from '@/lib/realtime/salon-sync';
import { useToast } from '@/components/ui/toaster';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { UserPlus } from 'lucide-react';

export function AddStaffForm({ salonId }: { salonId: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const formRef = useRef<HTMLFormElement>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    markLocalMutation('staff');
    startTransition(async () => {
      try {
        await createStaff(salonId, {
          name: formData.get('name') as string,
          role: (formData.get('role') as string) || null,
          email: (formData.get('contact') as string) || null,
          phone: formData.get('phone') as string,
        });
        formRef.current?.reset();
        toast.success('Staff member added');
        router.refresh();
      } catch (err) {
        toast.error(
          'Failed to add staff member',
          err instanceof Error ? err.message : 'Please try again.'
        );
      }
    });
  }

  return (
    <section className="rounded-xl border border-border bg-card p-5 flex flex-col gap-4">
      <div className="border-b border-border pb-3">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <UserPlus className="size-4 text-muted-foreground" />
          Add New Staff Member
        </h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          Provide the staff member&apos;s 10-digit mobile number for portal login &amp; WhatsApp verification
        </p>
      </div>

      <form ref={formRef} className="flex flex-col gap-4" onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label className="text-xs font-medium">Name *</Label>
            <Input name="name" placeholder="Staff member name" required disabled={isPending} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label className="text-xs font-medium">Role (optional)</Label>
            <Input name="role" placeholder="Stylist, Senior Barber, etc." disabled={isPending} />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label className="text-xs font-medium">Contact Phone (10 digits) *</Label>
            <Input
              name="phone"
              type="tel"
              placeholder="9876543210"
              required
              maxLength={10}
              pattern="[0-9]{10}"
              inputMode="numeric"
              disabled={isPending}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label className="text-xs font-medium">Email (optional)</Label>
            <Input name="contact" type="email" placeholder="staff@example.com" disabled={isPending} />
          </div>
        </div>
        <Button type="submit" size="sm" className="self-start" disabled={isPending}>
          {isPending ? 'Adding…' : 'Add Staff Member'}
        </Button>
      </form>
    </section>
  );
}
