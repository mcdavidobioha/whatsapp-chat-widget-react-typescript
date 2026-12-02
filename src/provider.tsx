'use client';

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { WidgetBridgeContext, type WidgetBridge, type WidgetHandle } from './context.js';
import type { WidgetDraft } from './core/types.js';

export interface WhatsAppWidgetControls {
  /** Whether the form is currently open. */
  isOpen: boolean;
  open(): void;
  close(): void;
  toggle(): void;
  /** Open the widget, fill in the form, and focus the first field that is still empty. */
  openWithDraft(draft: WidgetDraft): void;
}

const ControlsContext = createContext<WhatsAppWidgetControls | null>(null);

/**
 * Lets any component control the widget rendered inside it, through `useWhatsAppWidget()`.
 * Optional: `<WhatsAppChat />` works without it.
 *
 * @example
 * <WhatsAppWidgetProvider>
 *   <WhatsAppChat phoneNumber="+12025550123" />
 *   <PricingButtons />
 * </WhatsAppWidgetProvider>
 */
export function WhatsAppWidgetProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const handle = useRef<WidgetHandle | null>(null);
  const queue = useRef<((h: WidgetHandle) => void)[]>([]);
  const openRef = useRef(false);

  // Calls made before the widget has mounted (or while `showAfter` is still waiting) run once it registers.
  const run = useCallback((action: (h: WidgetHandle) => void) => {
    if (handle.current) action(handle.current);
    else queue.current.push(action);
  }, []);

  const bridge = useMemo<WidgetBridge>(() => ({
    register(next) {
      handle.current = next;
      const waiting = queue.current;
      queue.current = [];
      for (const action of waiting) action(next);
      return () => { if (handle.current === next) handle.current = null; };
    },
    report(open) {
      openRef.current = open;
      setIsOpen(open);
    },
  }), []);

  const controls = useMemo<WhatsAppWidgetControls>(() => ({
    isOpen,
    open: () => run((h) => h.open()),
    close: () => run((h) => h.close()),
    toggle: () => run((h) => (openRef.current ? h.close() : h.open())),
    openWithDraft: (draft) => run((h) => h.openWithDraft(draft)),
  }), [isOpen, run]);

  return (
    <WidgetBridgeContext.Provider value={bridge}>
      <ControlsContext.Provider value={controls}>{children}</ControlsContext.Provider>
    </WidgetBridgeContext.Provider>
  );
}

/** Control the widget from anywhere inside `<WhatsAppWidgetProvider>`. */
export function useWhatsAppWidget(): WhatsAppWidgetControls {
  const controls = useContext(ControlsContext);
  if (!controls) throw new Error('useWhatsAppWidget() must be used inside <WhatsAppWidgetProvider>.');
  return controls;
}
