CREATE TABLE bsc_pack_allocations (
  reservation_id TEXT NOT NULL,
  pack_id TEXT NOT NULL,
  pages INTEGER NOT NULL CHECK(pages>0),
  committed_pages INTEGER NOT NULL DEFAULT 0 CHECK(committed_pages>=0 AND committed_pages<=pages),
  position INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(reservation_id,pack_id)
);
-- Preserve uniquely attributable legacy consumption, including released/expired history.
INSERT INTO bsc_pack_allocations(reservation_id,pack_id,pages,committed_pages)
SELECT r.id,s.id,r.pages,CASE WHEN r.status='committed' THEN r.pages ELSE 0 END
FROM bsc_reservations r JOIN bsc_subscriptions s ON s.user_id=r.user_id AND s.period_start=r.period_start AND s.tier='pack_200'
WHERE (SELECT COUNT(*) FROM bsc_subscriptions p WHERE p.user_id=r.user_id AND p.period_start=r.period_start AND p.tier='pack_200')=1;
CREATE VIEW bsc_pack_balances AS
SELECT s.id AS pack_id,s.user_id,s.status,COALESCE(o.created_at,s.period_start) AS created_at,s.period_end AS expires_at,
  MAX(0,200-COALESCE((SELECT SUM(CASE WHEN r.status='committed' THEN a.committed_pages WHEN r.status='reserved' AND julianday(r.expires_at)>julianday('now') THEN a.pages ELSE 0 END)
  FROM bsc_pack_allocations a JOIN bsc_reservations r ON r.id=a.reservation_id WHERE a.pack_id=s.id),0)) AS remaining
FROM bsc_subscriptions s LEFT JOIN pancake_orders o ON o.id=s.id AND o.user_id=s.user_id WHERE s.tier='pack_200';
CREATE TRIGGER bsc_allocate_pack_reservation AFTER INSERT ON bsc_reservations
WHEN NEW.period_start='packs:v1'
BEGIN
  INSERT INTO bsc_pack_allocations(reservation_id,pack_id,pages,position)
  SELECT NEW.id,pack_id,MIN(remaining,NEW.pages-before_pages),position FROM (
    SELECT pack_id,remaining,ROW_NUMBER() OVER (ORDER BY expires_at,created_at,pack_id) AS position,COALESCE(SUM(remaining) OVER (ORDER BY expires_at,created_at,pack_id ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING),0) AS before_pages
    FROM bsc_pack_balances WHERE user_id=NEW.user_id AND status='active' AND julianday(expires_at)>julianday('now') AND remaining>0
  ) WHERE before_pages<NEW.pages;
  SELECT CASE WHEN (SELECT COALESCE(SUM(pages),0) FROM bsc_pack_allocations WHERE reservation_id=NEW.id)<>NEW.pages THEN RAISE(ABORT,'pack_quota_exceeded') END;
END;
