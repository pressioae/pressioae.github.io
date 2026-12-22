-- 2026-12-21: neighbour-shop ordering (already applied to the live database by migration "neighbour_shop_orders"
-- and "neighbour_orders_tighten_grants"). Kept here as a record. Tables: partner_shops, shop_orders.
-- Functions: shop_open, shop_place_order, shop_my_orders, shop_cancel_order (public, need the shop's secret code),
-- order_set_status (staff with the "orders" or "site" permission), shop_reset_link (staff with "site").
-- See the migration history in Supabase for the full SQL.

-- 2026-12-22: migration neighbour_shops_setup (applied live): partner_shops.phone, discount_mode (all/only/except), discount_items;
-- per-line discount in shop_place_order; shop_open returns mode/items; shop_stats() for order counts per shop.

-- 2026-12-22: migration neighbour_tiers_and_order_codes (applied live): shop_discount_settings.drink_categories; tiers 0/10/20/30 on drinks;
-- shop_orders.code (6-char random, unique) for matching in DIMS.
