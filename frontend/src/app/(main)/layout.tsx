import DashboardLayout from '@/features/dashboard/components/DashboardLayout';

export default function MainLayout({ children }: { children: React.ReactNode }) {
  return <DashboardLayout>{children}</DashboardLayout>;
}
