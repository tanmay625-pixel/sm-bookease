'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { SmartTimeInput } from '@/components/smart-time-input';
import { updateSalonSettings } from '@/app/actions/owner/salon';
import { markLocalMutation } from '@/lib/realtime/salon-sync';
import { useToast } from '@/components/ui/toaster';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Check, Clock, CalendarDays, Building2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const DAYS = [
  { key: 'mon', label: 'Mon' },
  { key: 'tue', label: 'Tue' },
  { key: 'wed', label: 'Wed' },
  { key: 'thu', label: 'Thu' },
  { key: 'fri', label: 'Fri' },
  { key: 'sat', label: 'Sat' },
  { key: 'sun', label: 'Sun' },
];

interface BusinessProfileFormProps {
  salonId: string;
  defaultName: string;
  defaultWorkingHours: { start: string; end: string };
  defaultWorkingDays: string[];
  defaultTimeFormat: '12h' | '24h';
}

export function BusinessProfileForm({
  salonId,
  defaultName,
  defaultWorkingHours,
  defaultWorkingDays,
  defaultTimeFormat,
}: BusinessProfileFormProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [name, setName] = useState(defaultName);
  const [start, setStart] = useState(defaultWorkingHours.start || '09:00');
  const [end, setEnd] = useState(defaultWorkingHours.end || '17:00');
  const [timeFormat, setTimeFormat] = useState<'12h' | '24h'>(defaultTimeFormat);
  const [activeDays, setActiveDays] = useState<string[]>(defaultWorkingDays);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Studio name is required');
      return;
    }

    markLocalMutation('settings');
    startTransition(async () => {
      try {
        await updateSalonSettings(salonId, {
          name: name.trim(),
          workingHours: { start, end },
          workingDays: activeDays,
          timeFormat,
        });
        toast.success('Salon profile saved');
        router.refresh();
      } catch (err) {
        toast.error(
          'Failed to save settings',
          err instanceof Error ? err.message : 'Please try again.'
        );
      }
    });
  }

  function toggleDay(key: string) {
    setActiveDays((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }

  return (
    <section className="rounded-xl border border-border bg-card p-5 flex flex-col gap-5">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <div>
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Building2 className="size-4 text-muted-foreground" />
            Studio Profile & Schedule
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Configure your salon brand, working schedule, and display preferences
          </p>
        </div>
      </div>

      <form className="flex flex-col gap-5" onSubmit={handleSubmit}>
        {/* Studio Name */}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="salon-name" className="text-xs font-medium">Studio Name *</Label>
          <Input
            id="salon-name"
            name="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            placeholder="Studio / Salon Name"
          />
        </div>

        {/* Time Format */}
        <div className="flex flex-col gap-2">
          <Label className="text-xs font-medium flex items-center gap-1.5">
            <Clock className="size-3.5 text-muted-foreground" />
            Time Format
          </Label>
          <RadioGroup
            value={timeFormat}
            onValueChange={(val: '12h' | '24h') => setTimeFormat(val)}
            className="grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            <Label
              htmlFor="r1"
              className={cn(
                'flex items-center justify-between rounded-lg border p-3 cursor-pointer transition-colors',
                timeFormat === '12h'
                  ? 'border-primary bg-primary/5 text-foreground'
                  : 'border-border text-muted-foreground hover:bg-muted/40'
              )}
            >
              <div className="flex items-center gap-2.5">
                <RadioGroupItem value="12h" id="r1" />
                <span className="text-xs font-medium">12-hour format</span>
              </div>
              <span className="text-[11px] text-muted-foreground font-mono">1:00 PM</span>
            </Label>
            <Label
              htmlFor="r2"
              className={cn(
                'flex items-center justify-between rounded-lg border p-3 cursor-pointer transition-colors',
                timeFormat === '24h'
                  ? 'border-primary bg-primary/5 text-foreground'
                  : 'border-border text-muted-foreground hover:bg-muted/40'
              )}
            >
              <div className="flex items-center gap-2.5">
                <RadioGroupItem value="24h" id="r2" />
                <span className="text-xs font-medium">24-hour format</span>
              </div>
              <span className="text-[11px] text-muted-foreground font-mono">13:00</span>
            </Label>
          </RadioGroup>
        </div>

        {/* Working Hours */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <Label className="text-xs font-medium">Opens At</Label>
            <SmartTimeInput
              value={start}
              onChange={setStart}
              stepMinutes={30}
              minTime="00:00"
              maxTime="23:55"
              format={timeFormat}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label className="text-xs font-medium">Closes At</Label>
            <SmartTimeInput
              value={end}
              onChange={setEnd}
              stepMinutes={30}
              minTime="00:00"
              maxTime="23:55"
              format={timeFormat}
            />
          </div>
        </div>

        {/* Working Days */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <Label className="text-xs font-medium flex items-center gap-1.5">
              <CalendarDays className="size-3.5 text-muted-foreground" />
              Working Days
            </Label>
            <span className="text-[10px] text-muted-foreground">
              {activeDays.length} day{activeDays.length === 1 ? '' : 's'} active
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {DAYS.map((d) => {
              const isSelected = activeDays.includes(d.key);
              return (
                <button
                  key={d.key}
                  type="button"
                  onClick={() => toggleDay(d.key)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all border cursor-pointer',
                    isSelected
                      ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                      : 'bg-muted/40 text-muted-foreground border-border hover:bg-muted hover:text-foreground'
                  )}
                >
                  {isSelected && <Check className="size-3 stroke-[2.5]" />}
                  {d.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-2">
          <Button type="submit" size="sm" disabled={isPending}>
            {isPending ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </form>
    </section>
  );
}