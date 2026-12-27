import { GraduationCap, Smartphone } from 'lucide-react';
import { Link } from 'react-router';
import { AppLayout } from '../layouts/AppLayout';
import { cardArtUrl } from '../lib/cardArt';
import { t } from '../lib/i18n';
import { ANDROID_APP, inPhoneApp } from '../lib/origin';
import { forgetNext } from '../lib/signIn';
import { usePageTitle } from '../lib/useApi';
import { useTutorial } from '../lib/useTutorial';

const POINTS: [string, string][] = [
    [
        t('Play right away'),
        t('Against bots or friends, on a computer, tablet or phone. The rules are applied for you.'),
    ],
    [t('Build your deck'), t('Import a list, or let the wizard build one around a card you like.')],
    [t('Draft and Brawl'), t('Open packs, pick your cards and play with what you got.')],
];

/** What someone without an account sees in place of the tables and the decks, which belong to an account. */
export function GuestWelcome() {
    usePageTitle(t('ManaForge'));
    const tutorial = useTutorial();

    return (
        <AppLayout>
            <section className="sx-panel sx-tcard sx-welcome">
                <img
                    className="sx-tcard-art"
                    src={cardArtUrl('Shivan Dragon')}
                    alt=""
                    onError={(event) => (event.currentTarget.style.display = 'none')}
                />
                <div className="sx-tcard-fade" />
                <h1 className="sx-h1">{t('Magic: The Gathering, ready to play')}</h1>
                <p className="sx-muted">
                    {t('New to the game? The first match teaches you, one step at a time, against an easy bot.')}
                </p>
                <div className="sx-row">
                    <button type="button" className="sx-btn-p" onClick={tutorial.start}>
                        <GraduationCap className="h-3.5 w-3.5" />
                        {t('Learn to play')}
                    </button>
                    <Link to="/login" onClick={forgetNext} className="sx-btn-s">
                        {t('Sign in')}
                    </Link>
                    {!inPhoneApp() && (
                        <a href={ANDROID_APP} download className="sx-btn-s">
                            <Smartphone className="h-3.5 w-3.5" />
                            {t('Android app')}
                        </a>
                    )}
                </div>
                <p className="sx-small sx-muted">
                    {t('Tables, decks and drafts need a free account. You can search the cards without one.')}
                </p>
            </section>
            <div className="sx-welcome-points">
                {POINTS.map(([title, text]) => (
                    <div key={title} className="sx-panel">
                        <h2 className="sx-h4">{title}</h2>
                        <p className="sx-muted">{text}</p>
                    </div>
                ))}
            </div>
        </AppLayout>
    );
}
