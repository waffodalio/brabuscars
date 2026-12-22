-- 015 — suivi : durée de lecture, actions des visiteurs, historique des annonces.
--
-- 1. `page_view.duration_seconds` : temps réellement passé sur la page (onglet
--    visible), envoyé à la sortie de la page. NULL = inconnu. Plafonné à 30 min
--    par l'API. Même consentement et même durée de conservation que `page_view`.
-- 2. `site_event` : actions d'un visiteur sur le site (appel, partage, itinéraire,
--    ouverture du formulaire de réservation, ajout au comparateur). Même cookie
--    de mesure anonyme que `page_view`, jamais lié à un compte ; purgé à 13 mois.
-- 3. `listing_history` : qui a créé / modifié / publié / supprimé une annonce, et
--    ce qui a changé (prix, statut…). Pas de donnée de visiteur. Le titre est
--    copié : la ligne survit à la suppression de l'annonce (listing_id → NULL),
--    de même que si l'auteur (admin) est supprimé (actor_id → NULL).

ALTER TABLE `page_view`
  ADD COLUMN `duration_seconds` SMALLINT UNSIGNED NULL AFTER `listing_id`;

CREATE TABLE `site_event` (
  `id`         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `visitor_id` CHAR(36)        NOT NULL,
  `name`       VARCHAR(32)     NOT NULL,
  `listing_id` INT             NULL,
  `created_at` DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_site_event_created` (`created_at`),
  KEY `idx_site_event_listing` (`listing_id`, `name`, `created_at`),
  CONSTRAINT `fk_site_event_listing`
    FOREIGN KEY (`listing_id`) REFERENCES `listing` (`id`)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `listing_history` (
  `id`            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `listing_id`    INT             NULL,
  `listing_title` VARCHAR(255)    NOT NULL,
  `actor_id`      INT             NULL,
  `action`        ENUM('created','updated','status','deleted') NOT NULL,
  `changes`       JSON            NULL,
  `created_at`    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_listing_history_listing` (`listing_id`, `created_at`),
  KEY `idx_listing_history_created` (`created_at`),
  CONSTRAINT `fk_listing_history_listing`
    FOREIGN KEY (`listing_id`) REFERENCES `listing` (`id`)
    ON DELETE SET NULL,
  CONSTRAINT `fk_listing_history_actor`
    FOREIGN KEY (`actor_id`) REFERENCES `user` (`id`)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
