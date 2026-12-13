import '../css/app.css';
import '../css/screens.css';
import '../css/performance.css';
import '../css/mobile.css';
import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router';

import { readCardMotion, setCardMotion } from './lib/cardMotion';
import { applyDevice } from './lib/device';
import { applyPerformance } from './lib/performance';
import { applyTheme, getSavedThemeId } from './lib/themes';
import { registerServiceWorker } from './lib/pwa';
import { RequireUser, SessionProvider } from './lib/session';
import Login from './pages/Auth/Login';
import Register from './pages/Auth/Register';
import ErrorPage from './pages/Error';
import LobbyIndex from './pages/Lobby/Index';

const BrawlIndex = lazy(() => import('./pages/Brawl/Index'));
const CardsIndex = lazy(() => import('./pages/Cards/Index'));
const DecksIndex = lazy(() => import('./pages/Decks/Index'));
const DeckShow = lazy(() => import('./pages/Decks/Show'));
const DeckWizard = lazy(() => import('./pages/Decks/Wizard'));
const MatchReplayPage = lazy(() => import('./pages/Matches/Replay'));
const ProfileEdit = lazy(() => import('./pages/Profile/Edit'));
const TablesShow = lazy(() => import('./pages/Tables/Show'));

setCardMotion(readCardMotion());
applyPerformance();
applyDevice();
// Pages outside the app layout, such as the table, take the saved theme too.
applyTheme(getSavedThemeId());
registerServiceWorker();

const root = document.getElementById('root');
if (!root) throw new Error('The #root element is missing from index.html.');

createRoot(root).render(
    <StrictMode>
        <BrowserRouter>
            <SessionProvider>
                <Suspense
                    fallback={
                        <div className="flex min-h-screen items-center justify-center bg-void text-xs text-ink-faint">
                            Loading…
                        </div>
                    }
                >
                    <Routes>
                        <Route index element={<LobbyIndex />} />
                        <Route path="login" element={<Login />} />
                        <Route path="register" element={<Register />} />
                        <Route
                            path="profile"
                            element={
                                <RequireUser>
                                    <ProfileEdit />
                                </RequireUser>
                            }
                        />
                        <Route
                            path="matches/:matchId"
                            element={
                                <RequireUser>
                                    <MatchReplayPage />
                                </RequireUser>
                            }
                        />
                        <Route path="brawl" element={<BrawlIndex />} />
                        <Route path="cards" element={<CardsIndex />} />
                        <Route path="decks" element={<DecksIndex />} />
                        <Route path="decks/wizard" element={<DeckWizard />} />
                        <Route path="decks/:id" element={<DeckShow />} />
                        <Route path="tables/:code" element={<TablesShow />} />
                        <Route path="*" element={<ErrorPage status={404} message="Page not found" />} />
                    </Routes>
                </Suspense>
            </SessionProvider>
        </BrowserRouter>
    </StrictMode>,
);
