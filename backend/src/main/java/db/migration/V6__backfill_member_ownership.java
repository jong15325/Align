package db.migration;

import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

import org.flywaydb.core.api.migration.BaseJavaMigration;
import org.flywaydb.core.api.migration.Context;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

public class V6__backfill_member_ownership extends BaseJavaMigration {
    private static final List<String> ROOT_TABLES = List.of("schedule_event", "routine", "task", "tag");
    private static final List<String> OWNED_TABLES = List.of(
        "routine", "routine_rule", "routine_pause", "schedule_event", "task", "tag",
        "task_schedule_link", "schedule_event_tag", "task_tag", "routine_rule_tag"
    );

    public static void validateLegacyData(Connection connection) throws SQLException {
        if (hasLegacyRows(connection)) {
            LegacyOwner.fromEnvironment();
        }
    }

    @Override
    public void migrate(Context context) throws SQLException {
        Connection connection = context.getConnection();
        if (!hasLegacyRows(connection)) {
            return;
        }
        LegacyOwner owner = LegacyOwner.fromEnvironment();
        try (var insert = connection.prepareStatement("""
            INSERT INTO member (login_id, name, password_hash, status, created_at, updated_at)
            VALUES (?, ?, ?, 'ACTIVE', UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))
            """, Statement.RETURN_GENERATED_KEYS)) {
            insert.setString(1, owner.loginId());
            insert.setString(2, owner.name());
            insert.setString(3, "{bcrypt}" + new BCryptPasswordEncoder().encode(owner.password()));
            insert.executeUpdate();
            try (var keys = insert.getGeneratedKeys()) {
                if (!keys.next()) {
                    throw new SQLException("Cannot determine the legacy member ID");
                }
                long memberId = keys.getLong(1);
                for (String table : OWNED_TABLES) {
                    try (var update = connection.prepareStatement(
                        "UPDATE " + table + " SET member_id = ? WHERE member_id IS NULL"
                    )) {
                        update.setLong(1, memberId);
                        update.executeUpdate();
                    }
                }
            }
        }
    }

    private static boolean hasLegacyRows(Connection connection) throws SQLException {
        Set<String> tables = new HashSet<>();
        try (var statement = connection.createStatement();
             var rows = statement.executeQuery("""
                 SELECT TABLE_NAME
                 FROM INFORMATION_SCHEMA.TABLES
                 WHERE TABLE_SCHEMA = DATABASE()
                   AND TABLE_NAME IN ('schedule_event', 'routine', 'task', 'tag')
                 """)) {
            while (rows.next()) {
                tables.add(rows.getString(1));
            }
        }
        try (var statement = connection.createStatement()) {
            for (String table : ROOT_TABLES) {
                if (!tables.contains(table)) {
                    continue;
                }
                try (var rows = statement.executeQuery("SELECT 1 FROM " + table + " LIMIT 1")) {
                    if (rows.next()) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    private record LegacyOwner(String loginId, String name, String password) {
        private static LegacyOwner fromEnvironment() {
            // These validation rules are fixed to this migration version.
            String loginId = System.getenv().getOrDefault("ALIGN_LEGACY_OWNER_LOGIN_ID", "").strip();
            String name = System.getenv().getOrDefault("ALIGN_LEGACY_OWNER_NAME", "").strip();
            String password = System.getenv().getOrDefault("ALIGN_LEGACY_OWNER_PASSWORD", "");
            if (!loginId.matches("[a-zA-Z0-9][a-zA-Z0-9._-]{3,39}") || name.isBlank()
                || name.codePointCount(0, name.length()) > 80
                || password.codePointCount(0, password.length()) < 12
                || password.getBytes(StandardCharsets.UTF_8).length > 72) {
                throw new IllegalStateException("""
                    Existing Align records require a valid, explicitly configured owner. Set
                    ALIGN_LEGACY_OWNER_LOGIN_ID, ALIGN_LEGACY_OWNER_NAME and ALIGN_LEGACY_OWNER_PASSWORD
                    in the backend environment before migrating.
                    """.strip());
            }
            return new LegacyOwner(loginId.toLowerCase(Locale.ROOT), name, password);
        }
    }
}
