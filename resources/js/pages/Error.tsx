import { Link } from 'react-router';
import { usePageTitle } from '../lib/useApi';
import { t } from '../lib/i18n';

interface ErrorPageProps {
    status: number;
    message: string;
}

export default function ErrorPage({ status, message }: ErrorPageProps) {
    usePageTitle(t('{status} — ManaForge', { status }));

    return (
        <div className="flex min-h-screen items-center justify-center bg-void px-6 text-ink">
            <main className="max-w-sm">
                <p className="font-mono text-sm text-ink-faint">{status}</p>
                <h1 className="mt-2 text-3xl text-ink">{message}</h1>
                <Link
                    to="/"
                    className="mt-6 inline-block text-sm font-medium text-ink underline underline-offset-4 hover:text-gold"
                >
                    {t('Back to tables')}
                </Link>
            </main>
        </div>
    );
}
