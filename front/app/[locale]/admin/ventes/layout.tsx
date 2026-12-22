import type { ReactNode } from "react";
import { GarageOnly } from "@/components/admin/GarageOnly";

/** Garage register / invoicing: not available in showcase mode. */
export default function Layout({ children }: { children: ReactNode }) {
  return <GarageOnly>{children}</GarageOnly>;
}
