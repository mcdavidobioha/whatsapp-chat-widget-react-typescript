import { createContext } from 'react';
import type { WidgetDraft } from './core/types.js';

/** What a mounted widget lets the provider do. Internal. */
export interface WidgetHandle {
  open(): void;
  close(): void;
  openWithDraft(draft: WidgetDraft): void;
}

/** The channel between `WhatsAppWidgetProvider` and the widget inside it. Internal. */
export interface WidgetBridge {
  register(handle: WidgetHandle): () => void;
  report(open: boolean): void;
}

export const WidgetBridgeContext = createContext<WidgetBridge | null>(null);
