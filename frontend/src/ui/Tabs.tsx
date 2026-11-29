"use client";

import * as TabsPrimitive from "@radix-ui/react-tabs";
import type { ReactNode } from "react";

export interface TabItem {
  id: string;
  label: string;
}

export interface TabsProps {
  items: TabItem[];
  value: string;
  onChange: (id: string) => void;
  panels?: Record<string, ReactNode>;
}

export function Tabs({ items, value, onChange, panels }: TabsProps) {
  const panel = panels?.[value];

  return (
    <TabsPrimitive.Root value={value} onValueChange={onChange} className="ui-tabs">
      <TabsPrimitive.List className="ui-tabs__list" aria-label="Content sections">
        {items.map((item) => (
          <TabsPrimitive.Trigger key={item.id} value={item.id} className="ui-tabs__tab">
            {item.label}
          </TabsPrimitive.Trigger>
        ))}
      </TabsPrimitive.List>
      {panel !== undefined ? (
        <TabsPrimitive.Content value={value} className="ui-tabs__panel">
          {panel}
        </TabsPrimitive.Content>
      ) : null}
    </TabsPrimitive.Root>
  );
}

export default Tabs;
