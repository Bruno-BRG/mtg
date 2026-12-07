import '../css/app.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router';

import { readCardMotion, setCardMotion } from './lib/cardMotion';
import { registerServiceWorker } from './lib/pwa';
import { RequireUser, SessionProvider } from './lib/session';
import Login from './pages/Auth/Login';
import Register from './pages/Auth/Register';
import BrawlIndex from './pages/Brawl/Index';
import CardsIndex from './pages/Cards/Index';
import DecksIndex from './pages/Decks/Index';
import DeckShow from './pages/Decks/Show';
import DeckWizard from './pages/Decks/Wizard';
import ErrorPage from './pages/Error';
import LobbyIndex from './pages/Lobby/Index';
import ProfileEdit from './pages/Profile/Edit';
import TablesShow from './pages/Tables/Show';
import Welcome from './pages/Welcome';

setCardMotion(readCardMotion());
registerServiceWorker();

const root = document.getElementById('root');
if (!root) throw new Error('The #root element is missing from index.html.');

createRoot(root).render(
    <StrictMode>
        <BrowserRouter>
            <SessionProvider>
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
                    <Route path="brawl" element={<BrawlIndex />} />
                    <Route path="cards" element={<CardsIndex />} />
                    <Route path="decks" element={<DecksIndex />} />
                    <Route path="decks/wizard" element={<DeckWizard />} />
                    <Route path="decks/:id" element={<DeckShow />} />
                    <Route path="tables/:code" element={<TablesShow />} />
                    <Route path="welcome" element={<Welcome />} />
                    <Route path="*" element={<ErrorPage status={404} message="Page not found" />} />
                </Routes>
            </SessionProvider>
        </BrowserRouter>
    </StrictMode>,
);
