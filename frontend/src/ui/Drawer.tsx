"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import type { ReactNode } from "react";

export interface DrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
}

export function Drawer({ open, onOpenChange, title, description, children, footer }: DrawerProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="ui-overlay" />
        <DialogPrimitive.Content className="ui-drawer">
          <div className="ui-drawer__head">
            <div>
              <DialogPrimitive.Title className="ui-drawer__title">{title}</DialogPrimitive.Title>
              {description ? (
                <DialogPrimitive.Description className="ui-drawer__description">
                  {description}
                </DialogPrimitive.Description>
              ) : null}
            </div>
            <DialogPrimitive.Close asChild>
              <button type="button" className="ui-close" aria-label="Close panel">
                Close
              </button>
            </DialogPrimitive.Close>
          </div>
          <div className="ui-drawer__body">{children}</div>
          {footer ? <div className="ui-drawer__footer">{footer}</div> : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export default Drawer;
