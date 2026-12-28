import { AvisoAlertasSemSair } from '@/components/admin/AvisoAlertasSemSair';
import { AvisoFaixaSemAprovador } from '@/components/admin/AvisoFaixaSemAprovador';
import { DashboardExecutivo } from '@/components/dashboard/DashboardExecutivo';

const Index = () => {
  return (
    <>
      <AvisoAlertasSemSair />
      <AvisoFaixaSemAprovador comLink />
      <DashboardExecutivo />
    </>
  );
};

export default Index;
