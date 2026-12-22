-- Data for the Georgia ski trip. Does nothing if the trip has been deleted.

-- Pins in Bakuriani village for the stops that happen there, so days 4 to 6 map
-- the right town. Skips stops that already have a pin or a different location.
UPDATE "Activity" SET "latitude" = 41.7495, "longitude" = 43.5325
WHERE "id" IN (
  'georgia_jan_2027_d4_a5',  -- dinner in the village
  'georgia_jan_2027_d5_a2',  -- village stroll
  'georgia_jan_2027_d5_a3',  -- packing
  'georgia_jan_2027_d6_a1'   -- check out
) AND "latitude" IS NULL AND "location" = 'Bakuriani';

-- Bookings and packing list, from the trip guide.
INSERT INTO "TripItem" ("id","tripId","list","title","details","position")
SELECT 'georgia_jan_2027_' || v.id, t."id", v.list::"TripItemList", v.title, v.details, v.position
FROM (VALUES
  ('b01', 'BOOKING', 'Travel insurance', 'Required for Georgia: at least 30,000 GEL of cover, Jan 23 to 28, with winter sports', 0),
  ('b02', 'BOOKING', 'Check visa rules for your passport', NULL, 1),
  ('b03', 'BOOKING', 'Flight to Tbilisi', 'Sat, Jan 23', 2),
  ('b04', 'BOOKING', 'Flight to Dubai', 'Thu, Jan 28. After about 17:00 is comfortable with the drive down', 3),
  ('b05', 'BOOKING', 'Airport pickup in Tbilisi', 'Sat, Jan 23', 4),
  ('b06', 'BOOKING', 'Tbilisi hotel', 'Old Town or Sololaki, 2 nights from Jan 23', 5),
  ('b07', 'BOOKING', 'Bakuriani hotel', '3 nights from Jan 25. Late January fills up early', 6),
  ('b08', 'BOOKING', 'Driver to Bakuriani', 'Mon, Jan 25, with stops in Mtskheta and Borjomi', 7),
  ('b09', 'BOOKING', 'Driver to Tbilisi airport', 'Thu, Jan 28, timed to the Dubai flight', 8),
  ('b10', 'BOOKING', 'Sulfur bath private room', 'Sun, Jan 24, late morning', 9),
  ('b11', 'BOOKING', 'Ski and boot rental', 'Jan 26 and 27. You can also rent in the village on arrival', 10),
  ('b12', 'BOOKING', 'Ski lesson', 'Tue, Jan 26, if you''re a beginner', 11),
  ('p01', 'PACKING', 'Passport and bank card', 'Plus about 200 GEL in cash for taxis and small cafes', 0),
  ('p02', 'PACKING', 'Travel insurance certificate', 'Printed or on your phone, checked at entry', 1),
  ('p03', 'PACKING', 'Thermal base layers', '2 sets, top and bottom', 2),
  ('p04', 'PACKING', 'Fleece or down mid-layer', NULL, 3),
  ('p05', 'PACKING', 'Waterproof ski jacket and pants', 'Or rent them in Bakuriani', 4),
  ('p06', 'PACKING', 'Warm hat, neck gaiter and ski gloves', NULL, 5),
  ('p07', 'PACKING', 'Ski socks', '3 pairs', 6),
  ('p08', 'PACKING', 'Waterproof boots with grip', NULL, 7),
  ('p09', 'PACKING', 'Sunglasses, sunscreen and lip balm', NULL, 8),
  ('p10', 'PACKING', 'Swimsuit and flip-flops', 'For the sulfur baths', 9),
  ('p11', 'PACKING', 'Plug adapter', 'Type C or F, 220 V', 10),
  ('p12', 'PACKING', 'Power bank', 'Phones drain fast in the cold', 11)
) AS v(id, list, title, details, position)
JOIN "Trip" t ON t."id" = 'georgia_jan_2027'
ON CONFLICT ("id") DO NOTHING;
