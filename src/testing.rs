use laravel::Application;
use laravel::foundation::ApplicationBuilder;

/// Create a fresh application for tests, reading `.env.testing` or `.env` with the overrides below.
pub fn create() -> Application {
    configure().create()
}

pub fn configure() -> ApplicationBuilder {
    // The framework rebases relative SQLite paths onto the manifest directory, and sqlx 0.9
    // cannot rebuild a URL from a Windows path or from the in-memory sentinel, so name the
    // testing database with an absolute, forward-slash path it leaves alone.
    let database_url = format!(
        "sqlite://{}?mode=rwc",
        std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("storage/app/testing.sqlite")
            .to_string_lossy()
            .replace('\\', "/")
    );

    crate::configure()
        .for_testing(env!("CARGO_MANIFEST_DIR"))
        .with_env("DATABASE_URL", database_url)
        .with_envs([
            ("APP_ENV", "testing"),
            ("APP_DEBUG", "true"),
            ("BCRYPT_ROUNDS", "4"),
            ("BROADCAST_CONNECTION", "discard"),
            ("CACHE_STORE", "memory"),
            ("FEATURE_STORE", "memory"),
            ("INERTIA_SSR", "false"),
            ("MAIL_MAILER", "log"),
            ("OTEL_SDK_DISABLED", "true"),
            ("QUEUE_CONNECTION", "sync"),
            ("SEARCH_ENGINE", "database"),
            ("SESSION_DRIVER", "memory"),
            ("SMS_SENDER", "log"),
            ("WORKFLOW_STORE", "memory"),
        ])
        .refresh_database()
}
