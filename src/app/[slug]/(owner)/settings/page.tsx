import { redirect } from 'next/navigation';
import { getCachedOwnerSalon } from '@/lib/supabase/cached';
import { listStaff } from '@/app/actions/owner/staff';
import { listServices } from '@/app/actions/owner/services';
import { StaffListCard } from './StaffListCard';
import { ServiceListCard } from './ServiceListCard';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Building2, Users, Scissors } from 'lucide-react';
import { BusinessProfileForm } from './BusinessProfileForm';
import { AddStaffForm } from './AddStaffForm';
import { AddServiceForm } from './AddServiceForm';

export default async function SettingsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  // getCachedOwnerSalon is already memoised for this request by OwnerLayout.
  const salon = await getCachedOwnerSalon(slug);
  if (!salon) redirect('/');

  const [staffList, servicesList] = await Promise.all([
    listStaff(salon.id),
    listServices(salon.id),
  ]);

  const wh = salon.working_hours as { start: string; end: string };
  const profileKey = `${salon.name}:${wh.start}:${wh.end}:${salon.working_days.join(',')}:${salon.time_format || '12h'}`;

  return (
    <div className="p-4 md:p-6 max-w-2xl flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Settings</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Manage your salon profile, team members, and offered services
        </p>
      </div>

      <Tabs defaultValue="profile">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="profile" className="gap-1.5 text-xs">
            <Building2 className="size-3.5" /> Profile
          </TabsTrigger>
          <TabsTrigger value="staff" className="gap-1.5 text-xs">
            <Users className="size-3.5" /> Staff
          </TabsTrigger>
          <TabsTrigger value="services" className="gap-1.5 text-xs">
            <Scissors className="size-3.5" /> Services
          </TabsTrigger>
        </TabsList>

        {/* ── Business Profile ─────────────────────────── */}
        <TabsContent value="profile" className="mt-4">
          <BusinessProfileForm
            key={profileKey}
            salonId={salon.id}
            defaultName={salon.name}
            defaultWorkingHours={wh}
            defaultWorkingDays={salon.working_days}
            defaultTimeFormat={salon.time_format || '12h'}
          />
        </TabsContent>

        {/* ── Staff ────────────────────────────────────── */}
        <TabsContent value="staff" className="mt-4 flex flex-col gap-6">
          <AddStaffForm salonId={salon.id} />
          <StaffListCard staffList={staffList} />
        </TabsContent>

        {/* ── Services ─────────────────────────────────── */}
        <TabsContent value="services" className="mt-4 flex flex-col gap-6">
          <AddServiceForm salonId={salon.id} />
          <ServiceListCard servicesList={servicesList} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
