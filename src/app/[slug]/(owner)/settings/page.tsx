import { redirect } from 'next/navigation';
import { getCachedOwnerSalon } from '@/lib/supabase/cached';
import { listStaff, createStaff } from '@/app/actions/owner/staff';
import { listServices, createService } from '@/app/actions/owner/services';
import { updateSalonSettings } from '@/app/actions/owner/salon';
import { StaffListCard } from './StaffListCard';
import { ServiceListCard } from './ServiceListCard';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Building2, Users, Scissors, UserPlus, Plus } from 'lucide-react';
import { BusinessProfileForm } from './BusinessProfileForm';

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
            salonId={salon.id}
            defaultName={salon.name}
            defaultWorkingHours={wh}
            defaultWorkingDays={salon.working_days}
            defaultTimeFormat={salon.time_format || '12h'}
          />
        </TabsContent>

        {/* ── Staff ────────────────────────────────────── */}
        <TabsContent value="staff" className="mt-4 flex flex-col gap-6">
          {/* Add Staff Card (TOP) */}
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

            <form
              className="flex flex-col gap-4"
              action={async (formData: FormData) => {
                'use server';
                await createStaff(salon.id, {
                  name:  formData.get('name')  as string,
                  role:  (formData.get('role')  as string) || null,
                  email: (formData.get('contact') as string) || null,
                  phone: formData.get('phone') as string,
                });
              }}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs font-medium">Name *</Label>
                  <Input name="name" placeholder="Staff member name" required />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs font-medium">Role (optional)</Label>
                  <Input name="role" placeholder="Stylist, Senior Barber, etc." />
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
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs font-medium">Email (optional)</Label>
                  <Input name="contact" type="email" placeholder="staff@example.com" />
                </div>
              </div>
              <Button type="submit" size="sm" className="self-start">
                Add Staff Member
              </Button>
            </form>
          </section>

          {/* Staff List Card with Instant Search (BELOW) */}
          <StaffListCard staffList={staffList} />
        </TabsContent>

        {/* ── Services ─────────────────────────────────── */}
        <TabsContent value="services" className="mt-4 flex flex-col gap-6">
          {/* Add Service Card (TOP) */}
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

            <form
              className="flex flex-col gap-4"
              action={async (formData: FormData) => {
                'use server';
                await createService(salon.id, {
                  name:             formData.get('name')     as string,
                  duration_minutes: parseInt(formData.get('duration') as string, 10),
                  price:            parseFloat(formData.get('price')    as string),
                });
              }}
            >
              <div className="flex flex-col gap-1.5">
                <Label className="text-xs font-medium">Service Name *</Label>
                <Input name="name" placeholder="e.g. Classic Haircut & Beard Grooming" required />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs font-medium">Duration (minutes) *</Label>
                  <Input name="duration" type="number" placeholder="30" required min={1} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs font-medium">Price (₹) *</Label>
                  <Input name="price" type="number" step="0.01" placeholder="250" required min={0} />
                </div>
              </div>
              <Button type="submit" size="sm" className="self-start">
                Add Service
              </Button>
            </form>
          </section>

          {/* Service List Card with Instant Search (BELOW) */}
          <ServiceListCard servicesList={servicesList} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
