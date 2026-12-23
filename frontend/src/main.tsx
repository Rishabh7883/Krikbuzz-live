import '@fontsource/mukta/400.css';
import '@fontsource/mukta/600.css';
import '@fontsource/saira-condensed/600.css';
import '@fontsource/saira-condensed/700.css';
import './styles.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router';
import { AuthDialog } from './components/AuthDialog';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { followPointer } from './lib/sheen';
import { SessionProvider } from './lib/session';
import { MatchList } from './MatchList';
import { MatchPage } from './MatchPage';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SessionProvider>
      <BrowserRouter>
        <div className="floodlights" aria-hidden="true" />
        <Header />
        <ErrorBoundary>
        <Routes>
          <Route path="/" element={<MatchList />} />
          <Route path="/match/:id" element={<MatchPage />} />
          <Route path="*" element={<MatchList />} />
        </Routes>
        </ErrorBoundary>
        <AuthDialog />
      </BrowserRouter>
    </SessionProvider>
  </StrictMode>,
);

followPointer();
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');
