-- Time needed for each stop, in minutes, for the per-day time breakdown.
ALTER TABLE "Activity" ADD COLUMN "durationMinutes" INTEGER;

-- Georgia ski trip: realistic times for each stop. Updates do nothing if the
-- trip has been deleted.
UPDATE "Activity" AS a SET "durationMinutes" = v.minutes
FROM (VALUES
  ('georgia_jan_2027_d1_a1', 90),   -- passport control, bags, 30-40 min taxi into town
  ('georgia_jan_2027_d1_a2', 30),
  ('georgia_jan_2027_d1_a3', 120),
  ('georgia_jan_2027_d1_a4', 90),
  ('georgia_jan_2027_d2_a1', 120),  -- cable car up, fortress walls, walk down
  ('georgia_jan_2027_d2_a2', 90),
  ('georgia_jan_2027_d2_a3', 75),
  ('georgia_jan_2027_d2_a4', 45),
  ('georgia_jan_2027_d2_a5', 45),
  ('georgia_jan_2027_d2_a6', 75),
  ('georgia_jan_2027_d2_a7', 150),
  ('georgia_jan_2027_d3_a1', 30),
  ('georgia_jan_2027_d3_a2', 60),
  ('georgia_jan_2027_d3_a3', 45),   -- includes the short drive up the hill
  ('georgia_jan_2027_d3_a4', 90),
  ('georgia_jan_2027_d3_a5', 60),   -- ~30 km Borjomi to Bakuriani on mountain roads
  ('georgia_jan_2027_d3_a6', 90),
  ('georgia_jan_2027_d4_a1', 120),
  ('georgia_jan_2027_d4_a2', 60),
  ('georgia_jan_2027_d4_a3', 60),
  ('georgia_jan_2027_d4_a4', 180),  -- until the lifts close at 17:00
  ('georgia_jan_2027_d4_a5', 90),
  ('georgia_jan_2027_d5_a1', 270),
  ('georgia_jan_2027_d5_a2', 150),
  ('georgia_jan_2027_d5_a3', 45),
  ('georgia_jan_2027_d6_a1', 75),   -- ~30 km down to Borjomi on snowy roads
  ('georgia_jan_2027_d6_a2', 60),
  ('georgia_jan_2027_d6_a3', 90),
  ('georgia_jan_2027_d6_a4', 45)
) AS v(id, minutes)
WHERE a."id" = v.id;

-- Make the Georgia timings add up: the drives between towns get their own stops.
UPDATE "Activity" SET "notes" = 'About 30 km from Borjomi, 45 minutes to an hour. Mountain roads can be snowy.'
WHERE "id" = 'georgia_jan_2027_d3_a5';
UPDATE "Activity" SET "time" = '15:15'
WHERE "id" = 'georgia_jan_2027_d3_a6';
UPDATE "Activity" SET "time" = '10:00', "title" = 'Check out and drive down to Borjomi', "notes" = 'First leg of the way back to Tbilisi. Allow extra time if it has snowed.'
WHERE "id" = 'georgia_jan_2027_d6_a1';
UPDATE "Activity" SET "time" = '11:30'
WHERE "id" = 'georgia_jan_2027_d6_a2';

INSERT INTO "Activity" ("id","dayId","time","title","location","notes","category","position","durationMinutes")
SELECT v.id, v."dayId", v.time, v.title, v.location, v.notes, v.category::"ActivityCategory", v.position, v.minutes
FROM (VALUES
  ('georgia_jan_2027_d3_a7', 'georgia_jan_2027_d3', '10:45', 'Drive from Mtskheta to Borjomi', 'Borjomi', 'About 140 km on the main east-west highway, roughly 1 h 45 min.', 'TRANSPORT', 6, 105),
  ('georgia_jan_2027_d6_a5', 'georgia_jan_2027_d6', '12:30', 'Drive on from Borjomi to Tbilisi', 'Tbilisi', 'About 150 km, around 2 h 30 min.', 'TRANSPORT', 4, 150)
) AS v(id, "dayId", time, title, location, notes, category, position, minutes)
WHERE EXISTS (SELECT 1 FROM "Day" d WHERE d."id" = v."dayId")
ON CONFLICT ("id") DO NOTHING;

-- Every other stop gets the usual time for its kind, so existing days show a breakdown.
UPDATE "Activity" SET "durationMinutes" = CASE "category"
  WHEN 'TRANSPORT' THEN 45
  WHEN 'SIGHTSEEING' THEN 90
  WHEN 'ACTIVITY' THEN 120
  WHEN 'FOOD' THEN 75
  WHEN 'LODGING' THEN 30
  ELSE 30
END
WHERE "durationMinutes" IS NULL;
