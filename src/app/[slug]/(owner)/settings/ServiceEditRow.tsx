'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { updateService, deleteService } from '@/app/actions/owner/services';
import { markLocalMutation } from '@/lib/realtime/salon-sync';
import { useToast } from '@/components/ui/toaster';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Scissors, Clock, Pencil, Trash2, X } from 'lucide-react';

type ServiceItem = {
  id: string;
  name: string;
  duration_minutes: number;
  price: number;
};

type OptimisticServiceState = ServiceItem & { deleted?: boolean };

export function ServiceEditRow({ service }: { service: ServiceItem }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [optimisticService, setOptimisticService] = useOptimistic<
    OptimisticServiceState,
    OptimisticServiceState
  >(service, (_, next) => next);

  if (optimisticService.deleted) return null;

  function handleDelete() {
    if (!confirm(`Are you sure you want to remove "${optimisticService.name}"?`)) return;
    markLocalMutation('service');
    startTransition(async () => {
      setOptimisticService({ ...optimisticService, deleted: true });
      try {
        await deleteService(service.id);
        toast.success('Service removed');
      } catch (err) {
        toast.error(
          'Failed to remove service',
          err instanceof Error ? err.message : 'Please try again.'
        );
      }
    });
  }

  function handleSave(formData: FormData) {
    const nextName = formData.get('name') as string;
    const nextDuration = parseInt(formData.get('duration') as string, 10);
    const nextPrice = parseFloat(formData.get('price') as string);

    markLocalMutation('service');
    setOpen(false);
    startTransition(async () => {
      setOptimisticService({
        id: service.id,
        name: nextName,
        duration_minutes: nextDuration,
        price: nextPrice,
      });
      try {
        await updateService(service.id, {
          name: nextName,
          duration_minutes: nextDuration,
          price: nextPrice,
        });
        toast.success('Service updated');
      } catch (err) {
        toast.error(
          'Failed to update service',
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
            <Scissors className="size-4" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-sm font-medium text-foreground truncate">{optimisticService.name}</span>
            <div className="flex items-center gap-2 mt-0.5">
              <Badge variant="outline" className="text-[11px] font-normal gap-1 px-1.5 py-0">
                <Clock className="size-3 text-muted-foreground" />
                {optimisticService.duration_minutes} min
              </Badge>
              <Badge variant="secondary" className="text-[11px] font-semibold px-2 py-0">
                ₹{optimisticService.price}
              </Badge>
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
            title="Remove service"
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
            Edit Service Details
          </div>

          <div className="flex flex-col gap-1.5">
            <Label className="text-xs font-medium">Service Name *</Label>
            <Input
              name="name"
              defaultValue={service.name}
              required
              placeholder="e.g. Haircut & Beard Trim"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs font-medium">Duration (minutes) *</Label>
              <Input
                name="duration"
                type="number"
                defaultValue={service.duration_minutes}
                required
                min={1}
                placeholder="30"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs font-medium">Price (₹) *</Label>
              <Input
                name="price"
                type="number"
                step="0.01"
                defaultValue={service.price}
                required
                min={0}
                placeholder="250"
              />
            </div>
          </div>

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
