package com.align.infra.migration;

import java.sql.SQLException;
import java.util.Arrays;

import org.flywaydb.core.api.MigrationVersion;
import org.springframework.boot.autoconfigure.flyway.FlywayMigrationStrategy;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import db.migration.V6__backfill_member_ownership;

@Configuration
public class AlignFlywayConfig {
    @Bean
    FlywayMigrationStrategy alignFlywayMigrationStrategy() {
        return flyway -> {
            boolean legacyOwnershipPending = Arrays.stream(flyway.info().pending())
                .anyMatch(migration -> MigrationVersion.fromVersion("6").equals(migration.getVersion()));
            if (legacyOwnershipPending) {
                // MySQL DDL commits implicitly, so check the owner before any migration changes the schema.
                try (var connection = flyway.getConfiguration().getDataSource().getConnection()) {
                    V6__backfill_member_ownership.validateLegacyData(connection);
                } catch (SQLException exception) {
                    throw new IllegalStateException("Cannot validate the legacy Align data owner", exception);
                }
            }
            flyway.migrate();
        };
    }
}
