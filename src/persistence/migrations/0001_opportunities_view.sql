CREATE OR REPLACE VIEW opportunities AS
WITH price_stats AS (
  SELECT
    product_id,
    AVG(price_usd::numeric) AS avg_30d,
    PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY price_usd::numeric) AS median_30d,
    STDDEV(price_usd::numeric) AS stddev_30d,
    MIN(price_usd::numeric) AS min_30d,
    MAX(price_usd::numeric) AS max_30d,
    COUNT(*) AS samples_count
  FROM price_history
  WHERE recorded_at >= NOW() - INTERVAL '30 days'
  GROUP BY product_id
  HAVING COUNT(*) >= 5
)
SELECT
  p.id AS product_id,
  p.marketplace,
  p.title,
  p.product_url,
  p.image_url,
  p.seller,
  p.seller_rating,
  p.seller_review_count,
  p.condition,
  p.last_price_usd::numeric AS current_price_usd,
  p.last_shipping_usd::numeric AS current_shipping_usd,
  ps.median_30d AS median_price_usd,
  ps.avg_30d AS avg_price_usd,
  ps.min_30d AS min_price_usd,
  ps.max_30d AS max_price_usd,
  ps.samples_count,
  ROUND(
    ((ps.median_30d - p.last_price_usd::numeric) / ps.median_30d * 100)::numeric,
    2
  ) AS discount_pct,
  p.last_seen_at
FROM products p
JOIN price_stats ps ON ps.product_id = p.id
WHERE
  p.last_seen_at >= NOW() - INTERVAL '24 hours'
  AND p.seller_rating IS NOT NULL
  AND p.seller_rating >= 95
  AND p.seller_review_count IS NOT NULL
  AND p.seller_review_count >= 100
  AND p.last_price_usd IS NOT NULL
  AND ps.median_30d > 0
  AND p.last_price_usd::numeric < ps.median_30d * 0.85
ORDER BY discount_pct DESC;
