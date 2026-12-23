import { createContext, useContext } from 'react';
import type { Direction, Occasion } from '../../shared/options';
import type { ContactSummary, GiftRecord } from '../../shared/types';

export interface RecordPreset {
  direction?: Direction;
  contactId?: number;
  amount?: string;
  occasion?: Occasion;
  date?: string;
  note?: string;
}

export interface RecordFormOptions {
  record?: GiftRecord;
  preset?: RecordPreset;
}

export interface UiContextValue {
  openRecordForm: (options?: RecordFormOptions) => void;
  openContactForm: (contact?: ContactSummary) => void;
  openContactDetail: (contactId: number) => void;
}

export const UiContext = createContext<UiContextValue | null>(null);

export function useUi(): UiContextValue {
  const context = useContext(UiContext);
  if (!context) {
    throw new Error('useUi must be used inside UiContext.Provider');
  }
  return context;
}
