# Update 12 preview
Run schema_v10.sql after schema_v9.sql on a backup/preview Neon branch. Existing features retained in source. No production database or gateway tested.
- Create WELCOME promo via existing admin, member only; discount and minimum set by owner. First active order per account enforced.
- Create FLASH-prefixed promo with start/end dates; countdown uses Jakarta end of day. Existing promo validation applies.
- Referral attribution and link only; reward disabled pending margin and fraud policy.
- Wishlist is local browser storage; notifications show latest order statuses, not unread/push.
- Popular section is curated catalog order, not measured popularity.
- PWA manifest and icons, network-only service worker; no offline checkout. Install depends on browser.
- Developer Testing uses separate table and simulates order creation only, not payment callbacks or load testing.
- Product sharing, metadata, sitemap and search added. No live build or database integration test performed.
