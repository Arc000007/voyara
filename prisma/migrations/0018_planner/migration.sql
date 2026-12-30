ALTER TABLE "Trip" ADD COLUMN itinerary jsonb NOT NULL DEFAULT '[]',
 ADD COLUMN revision integer NOT NULL DEFAULT 0,
 ADD CONSTRAINT itinerary_size CHECK(jsonb_typeof(itinerary)='array' AND jsonb_array_length(itinerary)<=80);
