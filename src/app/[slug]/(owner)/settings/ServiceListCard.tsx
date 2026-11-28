'use client';

import { useState } from 'react';
import { ServiceEditRow } from './ServiceEditRow';
import { Input } from '@/components/ui/input';
import { Scissors, Search, X } from 'lucide-react';
import type { Database } from '@/lib/supabase/types';

type ServiceRow = Database['public']['Tables']['services']['Row'];

export function ServiceListCard({ servicesList }: { servicesList: ServiceRow[] }) {
  const [search, setSearch] = useState('');

  const q = search.trim().toLowerCase();
  const filtered = servicesList.filter((s) => {
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      s.duration_minutes.toString().includes(q) ||
      s.price.toString().includes(q)
    );
  });

  return (
    <section className="rounded-xl border border-border bg-card p-5 flex flex-col gap-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
        <div>
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Scissors className="size-4 text-muted-foreground" />
            Service Menu ({filtered.length}{search ? ` of ${servicesList.length}` : ''})
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Services available for booking and appointment scheduling
          </p>
        </div>

        {servicesList.length > 0 && (
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground pointer-events-none" />
            <Input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, duration, price…"
              className="h-8 pl-8 pr-7 text-xs"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer p-0.5"
                aria-label="Clear search"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {filtered.length > 0 ? (
        <ul className="flex flex-col divide-y divide-border">
          {filtered.map((s) => (
            <ServiceEditRow key={s.id} service={s} />
          ))}
        </ul>
      ) : servicesList.length > 0 ? (
        <div className="text-center py-6 text-sm text-muted-foreground">
          No services match &quot;{search}&quot;.
        </div>
      ) : (
        <div className="text-center py-6 text-sm text-muted-foreground">
          No services created yet. Add your first service above.
        </div>
      )}
    </section>
  );
}
