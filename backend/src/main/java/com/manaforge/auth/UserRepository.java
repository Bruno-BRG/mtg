package com.manaforge.auth;

import com.manaforge.persistence.Times;
import java.time.LocalDateTime;
import java.util.Optional;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

@Repository
class UserRepository {

    private static final String COLUMNS = "id, name, email, title, avatar_icon, avatar_color, default_sleeve, "
            + "default_playmat, card_art_mode, created_at, updated_at";

    private static final RowMapper<AppUser> USER = (rs, row) -> new AppUser(
            rs.getLong("id"),
            rs.getString("name"),
            rs.getString("email"),
            rs.getString("title"),
            rs.getString("avatar_icon"),
            rs.getString("avatar_color"),
            rs.getString("default_sleeve"),
            rs.getString("default_playmat"),
            rs.getString("card_art_mode"),
            Times.instant(rs, "created_at"),
            Times.instant(rs, "updated_at"));

    private final JdbcClient jdbc;

    UserRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    Optional<AppUser> findById(long id) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM users WHERE id = :id")
                .param("id", id)
                .query(USER)
                .optional();
    }

    Optional<AuthPrincipal> principalByEmail(String email) {
        return jdbc.sql("SELECT id, email, password FROM users WHERE email = :email")
                .param("email", email)
                .query((rs, row) -> new AuthPrincipal(rs.getLong("id"), rs.getString("email"),
                        rs.getString("password")))
                .optional();
    }

    boolean emailTaken(String email) {
        return jdbc.sql("SELECT COUNT(*) FROM users WHERE email = :email")
                .param("email", email)
                .query(Long.class)
                .single() > 0;
    }

    long create(String name, String email, String passwordHash, String avatarIcon, String avatarColor) {
        LocalDateTime now = Times.utcNow();
        KeyHolder keys = new GeneratedKeyHolder();
        jdbc.sql("INSERT INTO users (name, email, password, avatar_icon, avatar_color, created_at, updated_at) "
                        + "VALUES (:name, :email, :password, :avatarIcon, :avatarColor, :now, :now)")
                .param("name", name)
                .param("email", email)
                .param("password", passwordHash)
                .param("avatarIcon", avatarIcon)
                .param("avatarColor", avatarColor)
                .param("now", now)
                .update(keys, "id");
        return keys.getKey().longValue();
    }

    void updateProfile(long id, AppUser profile) {
        jdbc.sql("UPDATE users SET name = :name, title = :title, avatar_icon = :avatarIcon, "
                        + "avatar_color = :avatarColor, default_sleeve = :defaultSleeve, "
                        + "default_playmat = :defaultPlaymat, card_art_mode = :cardArtMode, updated_at = :now "
                        + "WHERE id = :id")
                .param("id", id)
                .param("name", profile.name())
                .param("title", profile.title())
                .param("avatarIcon", profile.avatarIcon())
                .param("avatarColor", profile.avatarColor())
                .param("defaultSleeve", profile.defaultSleeve())
                .param("defaultPlaymat", profile.defaultPlaymat())
                .param("cardArtMode", profile.cardArtMode())
                .param("now", Times.utcNow())
                .update();
    }
}
