import InfrastructureDesigner from "../../../components/infrastructure-designer";
import PortalShell, { PortalAccessNotice } from "../../../components/portal-shell";
import { getPortalUser } from "../../../lib/portal-user";

export const dynamic = "force-dynamic";

export default async function InfrastructureDesignerPage() {
  const user = await getPortalUser();
  return <PortalShell title="Infrastructure Designer">
    {user?.roles.includes("engineer")
      ? <InfrastructureDesigner storageKey={`cloudops.infrastructure-designer.${user.id}`} />
      : <PortalAccessNotice />}
  </PortalShell>;
}
