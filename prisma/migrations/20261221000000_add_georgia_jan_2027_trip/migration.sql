-- Data: 6-day Georgia trip, Jan 23-28 2027 (Tbilisi, Mtskheta, Borjomi, skiing in Bakuriani).
-- Fixed ids and ON CONFLICT keep this safe to apply to any database.

INSERT INTO "Trip" ("id","title","destination","startDate","endDate","notes","latitude","longitude","updatedAt") VALUES
  ('georgia_jan_2027', 'Georgia ski trip', 'Tbilisi, Georgia', '2027-01-23', '2027-01-28', 'Tbilisi, Mtskheta, Borjomi and skiing in Bakuriani, then the flight to Dubai on Jan 28. Times are rough guides for morning, afternoon and evening; adjust them once flights and transfers are booked.', 41.6938, 44.8015, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "Day" ("id","tripId","dayNumber","date","title") VALUES
  ('georgia_jan_2027_d1', 'georgia_jan_2027', 1, '2027-01-23', 'Arrive in Tbilisi'),
  ('georgia_jan_2027_d2', 'georgia_jan_2027', 2, '2027-01-24', 'Tbilisi'),
  ('georgia_jan_2027_d3', 'georgia_jan_2027', 3, '2027-01-25', 'Mtskheta, then Borjomi and Bakuriani'),
  ('georgia_jan_2027_d4', 'georgia_jan_2027', 4, '2027-01-26', 'Skiing in Bakuriani'),
  ('georgia_jan_2027_d5', 'georgia_jan_2027', 5, '2027-01-27', 'Skiing and village time in Bakuriani'),
  ('georgia_jan_2027_d6', 'georgia_jan_2027', 6, '2027-01-28', 'Return to Tbilisi and depart')
ON CONFLICT DO NOTHING;

INSERT INTO "Activity" ("id","dayId","time","title","location","notes","category","position","latitude","longitude") VALUES
  ('georgia_jan_2027_d1_a1', 'georgia_jan_2027_d1', '13:00', 'Land at Tbilisi International Airport', 'Tbilisi International Airport (TBS)', 'Take a taxi or pre-booked transfer to your hotel in the Old Town or Sololaki area.', 'TRANSPORT', 0, 41.6692, 44.9547),
  ('georgia_jan_2027_d1_a2', 'georgia_jan_2027_d1', '14:30', 'Check in to hotel', 'Old Town or Sololaki, Tbilisi', NULL, 'LODGING', 1, 41.6905, 44.8077),
  ('georgia_jan_2027_d1_a3', 'georgia_jan_2027_d1', '16:00', 'Slow walk through the Old Town and along Shardeni Street', 'Shardeni Street, Tbilisi', NULL, 'SIGHTSEEING', 2, 41.6914, 44.8075),
  ('georgia_jan_2027_d1_a4', 'georgia_jan_2027_d1', '19:30', 'Dinner of khachapuri and khinkali', 'Old Town, Tbilisi', 'With a glass of Georgian red wine.', 'FOOD', 3, NULL, NULL),
  ('georgia_jan_2027_d2_a1', 'georgia_jan_2027_d2', '09:30', 'Cable car up to Narikala Fortress', 'Narikala Fortress, Tbilisi', 'Views over the city. The cable car leaves from Rike Park.', 'SIGHTSEEING', 0, 41.6876, 44.8086),
  ('georgia_jan_2027_d2_a2', 'georgia_jan_2027_d2', '11:30', 'Sulfur baths', 'Abanotubani, Tbilisi', 'Walk down through the Sulfur Bath district. Book a bathhouse slot in advance if you want a private room.', 'ACTIVITY', 1, 41.6878, 44.8105),
  ('georgia_jan_2027_d2_a3', 'georgia_jan_2027_d2', '13:30', 'Lunch at a local restaurant near the bathhouses', 'Abanotubani, Tbilisi', NULL, 'FOOD', 2, NULL, NULL),
  ('georgia_jan_2027_d2_a4', 'georgia_jan_2027_d2', '15:00', 'Sameba Cathedral (Holy Trinity)', 'Sameba Cathedral, Tbilisi', NULL, 'SIGHTSEEING', 3, 41.6973, 44.817),
  ('georgia_jan_2027_d2_a5', 'georgia_jan_2027_d2', '16:00', 'Walk through Rike Park along the river', 'Rike Park, Tbilisi', NULL, 'SIGHTSEEING', 4, 41.693, 44.812),
  ('georgia_jan_2027_d2_a6', 'georgia_jan_2027_d2', '17:00', 'Dry Bridge flea market', 'Dry Bridge, Tbilisi', 'Sunday is the busiest day for it.', 'SIGHTSEEING', 5, 41.6967, 44.8047),
  ('georgia_jan_2027_d2_a7', 'georgia_jan_2027_d2', '20:00', 'Supra (traditional feast) or a wine bar tasting', 'Tbilisi', 'A supra with toasts, or a wine bar with a local tasting.', 'FOOD', 6, NULL, NULL),
  ('georgia_jan_2027_d3_a1', 'georgia_jan_2027_d3', '08:00', 'Leave Tbilisi for Mtskheta', 'Mtskheta', 'About 20 minutes. Leave early: mountain roads can be snowy, so ask your driver to check conditions before departure.', 'TRANSPORT', 0, NULL, NULL),
  ('georgia_jan_2027_d3_a2', 'georgia_jan_2027_d3', '08:30', 'Svetitskhoveli Cathedral', 'Svetitskhoveli Cathedral, Mtskheta', NULL, 'SIGHTSEEING', 1, 41.8421, 44.7208),
  ('georgia_jan_2027_d3_a3', 'georgia_jan_2027_d3', '10:00', 'Jvari Monastery', 'Jvari Monastery, Mtskheta', 'On the hill above the town.', 'SIGHTSEEING', 2, 41.8383, 44.7336),
  ('georgia_jan_2027_d3_a4', 'georgia_jan_2027_d3', '12:30', 'Short walk in Borjomi Park and taste the mineral water', 'Borjomi Central Park, Borjomi', NULL, 'SIGHTSEEING', 3, 41.8336, 43.3793),
  ('georgia_jan_2027_d3_a5', 'georgia_jan_2027_d3', '14:00', 'Drive up to Bakuriani', 'Bakuriani', 'Bakuriani is about 3 to 4 hours from Tbilisi. Mountain roads can be snowy.', 'TRANSPORT', 4, NULL, NULL),
  ('georgia_jan_2027_d3_a6', 'georgia_jan_2027_d3', '17:30', 'Check in and sort out gear', 'Bakuriani', 'Rent skis or boots in the village if you need them.', 'LODGING', 5, 41.7495, 43.5325),
  ('georgia_jan_2027_d4_a1', 'georgia_jan_2027_d4', '10:00', 'Ski lesson, or head straight up', 'Bakuriani', 'Take a lesson in the morning if you''re new to skiing. Lifts run in the posted hours of 10:00 to 17:00; confirm the day''s hours at the lift office.', 'ACTIVITY', 0, NULL, NULL),
  ('georgia_jan_2027_d4_a2', 'georgia_jan_2027_d4', '12:00', 'Beginner slopes or intermediate runs', 'Bakuriani', NULL, 'ACTIVITY', 1, NULL, NULL),
  ('georgia_jan_2027_d4_a3', 'georgia_jan_2027_d4', '13:00', 'Lunch at the mountain restaurant', 'Bakuriani', NULL, 'FOOD', 2, NULL, NULL),
  ('georgia_jan_2027_d4_a4', 'georgia_jan_2027_d4', '14:00', 'Keep skiing, or try the Kokhta area', 'Kokhta, Bakuriani', 'For a change of terrain. Plan to finish by mid-afternoon to avoid the rush.', 'ACTIVITY', 3, NULL, NULL),
  ('georgia_jan_2027_d4_a5', 'georgia_jan_2027_d4', '19:00', 'Quiet dinner in the village, then an early night', 'Bakuriani', NULL, 'FOOD', 4, NULL, NULL),
  ('georgia_jan_2027_d5_a1', 'georgia_jan_2027_d5', '10:00', 'Ski again, or a few easy runs and a longer lunch', 'Bakuriani', NULL, 'ACTIVITY', 0, NULL, NULL),
  ('georgia_jan_2027_d5_a2', 'georgia_jan_2027_d5', '14:30', 'Stroll the village, shop for souvenirs, hot drink at a café', 'Bakuriani', NULL, 'SIGHTSEEING', 1, NULL, NULL),
  ('georgia_jan_2027_d5_a3', 'georgia_jan_2027_d5', '19:00', 'Pack bags and book tomorrow''s morning transfer', 'Bakuriani', NULL, 'OTHER', 2, NULL, NULL),
  ('georgia_jan_2027_d6_a1', 'georgia_jan_2027_d6', '08:00', 'Check out early and drive back to Tbilisi', 'Bakuriani', 'Allow plenty of time for the road.', 'TRANSPORT', 0, NULL, NULL),
  ('georgia_jan_2027_d6_a2', 'georgia_jan_2027_d6', '12:00', 'Lunch along the route', 'Borjomi', 'Borjomi is a good option if you didn''t stop on the way up.', 'FOOD', 1, 41.839, 43.387),
  ('georgia_jan_2027_d6_a3', 'georgia_jan_2027_d6', '15:00', 'Arrive in Tbilisi and a last meal', 'Tbilisi', 'Leave time for a last meal before your flight.', 'FOOD', 2, NULL, NULL),
  ('georgia_jan_2027_d6_a4', 'georgia_jan_2027_d6', '18:00', 'Transfer to the airport for the flight to Dubai', 'Tbilisi International Airport (TBS)', NULL, 'TRANSPORT', 3, 41.6692, 44.9547)
ON CONFLICT DO NOTHING;

