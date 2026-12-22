-- 016 — vues en lecture pour Grafana (tableaux de bord métier).
--
-- Un compte MariaDB en lecture seule (créé À LA MAIN, voir README § « Grafana et la
-- base ») n'a le droit de lire QUE ces vues, jamais les tables : il ne voit donc
-- ni e-mail, ni nom, ni téléphone, ni message, ni identifiant de visiteur.
-- Les vues ne contiennent que des totaux par jour (et le titre des annonces) ;
-- SQL SECURITY DEFINER (par défaut) : elles s'exécutent avec les droits de
-- l'utilisateur de l'application, qui les crée ici.
--
-- Une nouvelle vue destinée à Grafana : la préfixer `grafana_`, ne jamais y
-- exposer de donnée personnelle, puis lui donner SELECT à la main (README).

-- Pages vues, visiteurs distincts (comptés, jamais listés) et temps de lecture moyen.
CREATE OR REPLACE VIEW `grafana_page_views_daily` AS
SELECT
  DATE(pv.`created_at`)            AS `day`,
  pv.`path`                        AS `path`,
  pv.`listing_id`                  AS `listing_id`,
  l.`title`                        AS `listing_title`,
  COUNT(*)                         AS `views`,
  COUNT(DISTINCT pv.`visitor_id`)  AS `visitors`,
  ROUND(AVG(pv.`duration_seconds`)) AS `avg_seconds`
FROM `page_view` pv
LEFT JOIN `listing` l ON l.`id` = pv.`listing_id`
GROUP BY DATE(pv.`created_at`), pv.`path`, pv.`listing_id`, l.`title`;

-- Actions des visiteurs (appel, partage, itinéraire, réservation commencée, comparateur).
CREATE OR REPLACE VIEW `grafana_events_daily` AS
SELECT
  DATE(e.`created_at`) AS `day`,
  e.`name`             AS `name`,
  e.`listing_id`       AS `listing_id`,
  l.`title`            AS `listing_title`,
  COUNT(*)             AS `events`
FROM `site_event` e
LEFT JOIN `listing` l ON l.`id` = e.`listing_id`
GROUP BY DATE(e.`created_at`), e.`name`, e.`listing_id`, l.`title`;

-- Demandes de réservation par jour, type et statut (aucune donnée du client).
CREATE OR REPLACE VIEW `grafana_reservations_daily` AS
SELECT
  DATE(r.`created_at`) AS `day`,
  r.`type`             AS `type`,
  r.`status`           AS `status`,
  r.`listing_id`       AS `listing_id`,
  COUNT(*)             AS `reservations`
FROM `reservation` r
GROUP BY DATE(r.`created_at`), r.`type`, r.`status`, r.`listing_id`;

-- Favoris, messages de contact et comptes créés, par jour (totaux).
CREATE OR REPLACE VIEW `grafana_activity_daily` AS
SELECT DATE(`created_at`) AS `day`, 'favorite' AS `kind`, COUNT(*) AS `total`
  FROM `favorite` GROUP BY DATE(`created_at`)
UNION ALL
SELECT DATE(`created_at`), 'message', COUNT(*)
  FROM `contact_message` GROUP BY DATE(`created_at`)
UNION ALL
SELECT DATE(`created_at`), 'registration', COUNT(*)
  FROM `user` GROUP BY DATE(`created_at`);

-- Annonces par statut, avec prix moyen (état à l'instant).
CREATE OR REPLACE VIEW `grafana_listings_status` AS
SELECT
  `status`                 AS `status`,
  COUNT(*)                 AS `listings`,
  ROUND(AVG(`price`))      AS `avg_price`,
  ROUND(SUM(`price`))      AS `total_price`
FROM `listing`
GROUP BY `status`;

-- Journal des modifications d'annonces, sans l'auteur ni le détail des changements.
CREATE OR REPLACE VIEW `grafana_listing_changes` AS
SELECT
  h.`created_at`     AS `at`,
  h.`action`         AS `action`,
  h.`listing_id`     AS `listing_id`,
  h.`listing_title`  AS `listing_title`
FROM `listing_history` h;
