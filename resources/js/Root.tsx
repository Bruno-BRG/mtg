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
import { GuestWelcome } from './components/GuestWelcome';
import LobbyIndex from './pages/Lobby/Index';
import { t } from './lib/i18n';

const BrawlIndex = lazy(() => import('./pages/Brawl/Index'));
const CardsIndex = lazy(() => import('./pages/Cards/Index'));
const DecksIndex = lazy(() => import('./pages/Decks/Index'));
const DraftIndex = lazy(() => import('./pages/Draft/Index'));
const DraftShow = lazy(() => import('./pages/Draft/Show'));
const DeckShow = lazy(() => import('./pages/Decks/Show'));
const DeckWizard = lazy(() => import('./pages/Decks/Wizard'));
const BoardReplay = lazy(() => import('./pages/Matches/BoardReplay'));
const SharedBoardReplay = lazy(() =>
    import('./pages/Matches/BoardReplay').then((page) => ({ default: page.SharedBoardReplay })),
);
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
                            {t('Loading…')}
                        </div>
                    }
                >
                    <Routes>
                        <Route
                            index
                            element={
                                <RequireUser guest={<GuestWelcome />}>
                                    <LobbyIndex />
                                </RequireUser>
                            }
                        />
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
                        <Route
                            path="matches/:matchId/table"
                            element={
                                <RequireUser>
                                    <BoardReplay />
                                </RequireUser>
                            }
                        />
                        <Route path="replays/:token" element={<SharedBoardReplay />} />
                        <Route
                            path="brawl"
                            element={
                                <RequireUser>
                                    <BrawlIndex />
                                </RequireUser>
                            }
                        />
                        <Route path="cards" element={<CardsIndex />} />
                        <Route
                            path="drafts"
                            element={
                                <RequireUser>
                                    <DraftIndex />
                                </RequireUser>
                            }
                        />
                        <Route
                            path="drafts/:code"
                            element={
                                <RequireUser>
                                    <DraftShow />
                                </RequireUser>
                            }
                        />
                        <Route
                            path="decks"
                            element={
                                <RequireUser guest={<GuestWelcome />}>
                                    <DecksIndex />
                                </RequireUser>
                            }
                        />
                        <Route
                            path="decks/wizard"
                            element={
                                <RequireUser>
                                    <DeckWizard />
                                </RequireUser>
                            }
                        />
                        <Route
                            path="decks/:id"
                            element={
                                <RequireUser>
                                    <DeckShow />
                                </RequireUser>
                            }
                        />
                        <Route path="tables/:code" element={<TablesShow />} />
                        <Route path="*" element={<ErrorPage status={404} message={t('Page not found')} />} />
                    </Routes>
                </Suspense>
            </SessionProvider>
        </BrowserRouter>
    </StrictMode>,
);
