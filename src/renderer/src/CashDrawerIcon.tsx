import { createLucideIcon } from "lucide-react";

export const CashDrawerIcon = createLucideIcon("CashDrawer", [
  ["path", { d: "M5 10V3h14v7M8 6h8", key: "cash" }],
  [
    "rect",
    { x: "2", y: "10", width: "20", height: "11", rx: "2", key: "drawer" },
  ],
  ["path", { d: "M2 14h20M9 17h6", key: "handle" }],
]);
