"use client";

import { useState } from "react";
import CuratorConsole from "@/components/CuratorConsole";
import RegisterWizard from "@/components/RegisterWizard";
import { Tabs } from "@/ui";

const items = [
  { id: "register", label: "Register a strategy" },
  { id: "console", label: "Manage strategies" },
];

export default function CuratorPage() {
  const [value, setValue] = useState("register");

  return (
    <Tabs
      items={items}
      value={value}
      onChange={setValue}
      panels={{
        register: <RegisterWizard />,
        console: <CuratorConsole />,
      }}
    />
  );
}
