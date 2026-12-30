ALTER TABLE "Hotel" ADD COLUMN amenities text[] NOT NULL DEFAULT '{}',
 ADD COLUMN city text NOT NULL DEFAULT '', ADD COLUMN photo bytea,
 ADD COLUMN revised timestamptz;
ALTER TABLE "Room" ADD COLUMN quoted timestamptz;
ALTER TABLE "Booking" ADD COLUMN requests text NOT NULL DEFAULT '' CHECK(length(requests)<=400),
 ADD COLUMN confirmation jsonb;
CREATE FUNCTION keep_confirmation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='UPDATE' THEN
  IF NEW.confirmation IS DISTINCT FROM OLD.confirmation OR NEW.owner<>OLD.owner OR NEW.room<>OLD.room OR NEW.rate<>OLD.rate THEN
   RAISE EXCEPTION 'Original reservation is immutable';
  END IF;
 ELSE
  SELECT jsonb_build_object('property',h.name,'address',h.address,'room',r.label,
   'arrival',NEW.arrival,'departure',NEW.departure,'guests',NEW.guests,
   'nightlyInr',NEW.rate,'totalInr',NEW.rate*(NEW.departure-NEW.arrival),
   'requests',NEW.requests,'issued',now(),'reference',NEW.id)
   INTO NEW.confirmation FROM "Room" r JOIN "Hotel" h ON h.id=r.hotel WHERE r.id=NEW.room;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER booking_confirmation BEFORE INSERT OR UPDATE ON "Booking"
FOR EACH ROW EXECUTE FUNCTION keep_confirmation();
