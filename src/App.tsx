import { useCallback, useEffect, useMemo, useState } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import type { ContactSummary, GiftRecord } from '../shared/types';
import { ContactDrawer } from './components/ContactDrawer';
import { ContactModal } from './components/ContactModal';
import { BottomNav, MobileHeader } from './components/MobileChrome';
import { RecordModal } from './components/RecordModal';
import { Sidebar } from './components/Sidebar';
import { ContactsPage } from './pages/ContactsPage';
import { DashboardPage } from './pages/DashboardPage';
import { LedgerPage } from './pages/LedgerPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ReciprocityPage } from './pages/ReciprocityPage';
import {
  UiContext,
  type RecordFormOptions,
  type RecordPreset,
  type UiContextValue,
} from './ui/UiContext';

interface RecordModalState {
  record?: GiftRecord;
  preset?: RecordPreset;
}

interface ContactModalState {
  contact?: ContactSummary;
}

export default function App() {
  const location = useLocation();
  const { pathname } = location;
  const [recordModal, setRecordModal] = useState<RecordModalState | null>(null);
  const [contactModal, setContactModal] = useState<ContactModalState | null>(null);
  const [detailId, setDetailId] = useState<number | null>(null);

  useEffect(() => {
    if (!pathname) return;
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname]);

  const openRecordForm = useCallback((options?: RecordFormOptions) => {
    setContactModal(null);
    setRecordModal({ record: options?.record, preset: options?.preset });
  }, []);

  const openContactForm = useCallback((contact?: ContactSummary) => {
    setRecordModal(null);
    setContactModal({ contact });
  }, []);

  const openContactDetail = useCallback((contactId: number) => {
    setDetailId(contactId);
  }, []);

  const value = useMemo<UiContextValue>(
    () => ({ openRecordForm, openContactForm, openContactDetail }),
    [openRecordForm, openContactForm, openContactDetail],
  );

  return (
    <UiContext.Provider value={value}>
      <a className="skip-link" href="#main-content">
        跳到主要内容
      </a>
      <div className="app-shell">
        <Sidebar />
        <MobileHeader />
        <main id="main-content" className="main" tabIndex={-1}>
          <div className="page" key={pathname}>
            <Routes location={location}>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/ledger" element={<LedgerPage />} />
              <Route path="/contacts" element={<ContactsPage />} />
              <Route path="/reciprocity" element={<ReciprocityPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </div>
        </main>
        <BottomNav />
      </div>

      {recordModal ? (
        <RecordModal
          record={recordModal.record}
          preset={recordModal.preset}
          onClose={() => setRecordModal(null)}
        />
      ) : null}
      {contactModal ? (
        <ContactModal
          contact={contactModal.contact}
          onClose={() => setContactModal(null)}
        />
      ) : null}
      {detailId !== null ? (
        <ContactDrawer
          key={detailId}
          contactId={detailId}
          onClose={() => setDetailId(null)}
        />
      ) : null}
    </UiContext.Provider>
  );
}
