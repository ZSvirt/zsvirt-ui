import { SubAppLayout } from "@zstack/zsphere-components";
import { Outlet } from "react-router";

import { SuspenseWrapper } from "./suspense-wrapper";

export default function DataProtectionWrapper() {

  return (
    <SuspenseWrapper>
      <SubAppLayout customParentKey="virtualization.data.protection">
        <Outlet />
      </SubAppLayout>
    </SuspenseWrapper>
  );
}
