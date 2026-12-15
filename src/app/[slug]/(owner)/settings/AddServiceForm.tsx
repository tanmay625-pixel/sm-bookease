'use client';

import { useRef, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createService } from '@/app/actions/owner/services';
import { markLocalMutation } from '@/lib/realtime/salon-sync';
import { useToast } from '@/components/ui/toaster';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';

export function AddServiceForm({ salonId }: { salonId: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const formRef = useRef<HTMLFormElement>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    markLocalMutation('service');
    startTransition(async () => {
      try {
        await createService(salonId, {
          name: formData.get('name') as string,
          duration_minutes: parseInt(formData.get('duration') as string, 10),
          price: parseFloat(formData.get('price') as string),
        });
        formRef.current?.reset();
        toast.success('Service added');
        router.refresh();
      } catch (err) {
        toast.error(
          'Failed to add service',
          err instanceof Error ? err.message : 'Please try again.'
        );
      }
    });
  }

  return (
    <section className="rounded-xl border border-border bg-card p-5 flex flex-col gap-4">
      <div className="border-b border-border pb-3">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <Plus className="size-4 text-muted-foreground" />
          Add New Service
        </h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          Define service name, duration in minutes, and price
        </p>
      </div>

      <form ref={formRef} className="flex flex-col gap-4" onSubmit={handleSubmit}>
        <div className="flex flex-col gap-1.5">
          <Label className="text-xs font-medium">Service Name *</Label>
          <Input
            name="name"
            placeholder="e.g. Classic Haircut & Beard Grooming"
            required
            disabled={isPending}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label className="text-xs font-medium">Duration (minutes) *</Label>
            <Input
              name="duration"
              type="number"
              placeholder="30"
              required
              min={1}
              disabled={isPending}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label className="text-xs font-medium">Price (₹) *</Label>
            <Input
              name="price"
              type="number"
              step="0.01"
              placeholder="250"
              required
              min={0}
              disabled={isPending}
            />
          </div>
        </div>
        <Button type="submit" size="sm" className="self-start" disabled={isPending}>
          {isPending ? 'Adding…' : 'Add Service'}
        </Button>
      </form>
    </section>
  );
}
