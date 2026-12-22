-- 017 — `grafana_activity_daily` : intitulés des types (`kind`) avec la collation
-- des tables.
--
-- Les littéraux d'un UNION prennent la collation de la connexion qui crée la vue
-- (selon le serveur : utf8mb4_uca1400_ai_ci ou utf8mb4_unicode_ci) ; comparer
-- `kind = 'favorite'` dans Grafana échouait alors (« Illegal mix of collations »).
-- Collation fixée ici, quelle que soit la connexion.

CREATE OR REPLACE VIEW `grafana_activity_daily` AS
SELECT DATE(`created_at`) AS `day`,
       CAST('favorite' AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci AS `kind`,
       COUNT(*) AS `total`
  FROM `favorite` GROUP BY DATE(`created_at`)
UNION ALL
SELECT DATE(`created_at`),
       CAST('message' AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci,
       COUNT(*)
  FROM `contact_message` GROUP BY DATE(`created_at`)
UNION ALL
SELECT DATE(`created_at`),
       CAST('registration' AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci,
       COUNT(*)
  FROM `user` GROUP BY DATE(`created_at`);
