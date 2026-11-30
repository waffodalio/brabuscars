-- 014 — alertes de recherche.
--
-- Un client connecté enregistre les filtres de la page Annonces (marque,
-- modèle, prix maximum…) ; dès qu'une annonce correspondante est publiée, il
-- reçoit un e-mail. Chaque critère est facultatif (NULL = indifférent).
--
-- `search_alert_notification` mémorise les annonces déjà signalées pour une
-- alerte : une annonce dépubliée puis republiée n'est jamais renvoyée deux
-- fois. Tout disparaît avec le compte, l'alerte ou l'annonce (cascade).

CREATE TABLE `search_alert` (
  `id`               INT           NOT NULL AUTO_INCREMENT,
  `user_id`          INT           NOT NULL,
  `brand_id`         INT           NULL,
  `model_id`         INT           NULL,
  `category_id`      INT           NULL,
  `fuel_type`        ENUM('petrol','diesel','hybrid','electric','lpg') NULL,
  `transmission`     ENUM('manual','automatic') NULL,
  `min_price`        DECIMAL(10,2) NULL,
  `max_price`        DECIMAL(10,2) NULL,
  `min_year`         SMALLINT UNSIGNED NULL,
  `max_year`         SMALLINT UNSIGNED NULL,
  `max_mileage`      INT UNSIGNED  NULL,
  `search`           VARCHAR(100)  NULL,
  `locale`           VARCHAR(5)    NOT NULL DEFAULT 'fr',
  `last_notified_at` DATETIME      NULL,
  `created_at`       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_search_alert_user` (`user_id`),
  CONSTRAINT `fk_search_alert_user`
    FOREIGN KEY (`user_id`) REFERENCES `user` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_search_alert_brand`
    FOREIGN KEY (`brand_id`) REFERENCES `brand` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_search_alert_model`
    FOREIGN KEY (`model_id`) REFERENCES `car_model` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_search_alert_category`
    FOREIGN KEY (`category_id`) REFERENCES `category` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `search_alert_notification` (
  `alert_id`   INT      NOT NULL,
  `listing_id` INT      NOT NULL,
  `sent_at`    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`alert_id`, `listing_id`),
  KEY `idx_search_alert_notification_listing` (`listing_id`),
  CONSTRAINT `fk_search_alert_notification_alert`
    FOREIGN KEY (`alert_id`) REFERENCES `search_alert` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_search_alert_notification_listing`
    FOREIGN KEY (`listing_id`) REFERENCES `listing` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
