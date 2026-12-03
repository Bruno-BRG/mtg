import { Head, Link } from '@inertiajs/react';

interface Props {
    error: {
        status: number;
        message: string;
    };
}

export default function Error({ error }: Props) {
    return (
        <div className="flex min-h-screen items-center justify-center bg-void px-6 text-ink">
            <Head title={`${error.status} — ManaForge`} />
            <main className="max-w-sm">
                <p className="font-mono text-sm text-ink-faint">{error.status}</p>
                <h1 className="mt-2 text-3xl text-ink">{error.message}</h1>
                <Link href="/" className="mt-6 inline-block text-sm font-medium text-ink underline underline-offset-4 hover:text-gold">
                    Back to tables
                </Link>
            </main>
        </div>
    );
}
