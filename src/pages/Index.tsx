import { AvisoFaixaSemAprovador } from '@/components/admin/AvisoFaixaSemAprovador';
import { DashboardExecutivo } from '@/components/dashboard/DashboardExecutivo';

const Index = () => {
  return (
    <>
      <AvisoFaixaSemAprovador comLink />
      <DashboardExecutivo />
    </>
  );
};

export default Index;
