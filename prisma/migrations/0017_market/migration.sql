CREATE TABLE "MarketWallet" (
 owner uuid PRIMARY KEY REFERENCES "User"(id) ON DELETE CASCADE,
 balance integer NOT NULL DEFAULT 10000 CHECK (balance>=0),
 favorites text[] NOT NULL DEFAULT '{}', positions jsonb NOT NULL DEFAULT '{}'
);
CREATE TABLE "MarketTicket" (
 booking uuid PRIMARY KEY REFERENCES "Booking"(id) ON DELETE CASCADE,
 token uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
 price integer CHECK (price BETWEEN 1 AND 10000), offer uuid,
 CHECK ((price IS NULL) = (offer IS NULL))
);
CREATE TABLE "MarketSale" (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), token uuid NOT NULL,
 sold uuid UNIQUE REFERENCES "Booking"(id) ON DELETE SET NULL,
 bought uuid UNIQUE REFERENCES "Booking"(id) ON DELETE SET NULL,
 city text NOT NULL, price integer NOT NULL, fee integer NOT NULL,
 created timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE "SandboxCharge" (
 booking uuid PRIMARY KEY REFERENCES "Booking"(id) ON DELETE CASCADE,
 receipt uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
 amount integer NOT NULL CHECK(amount>0), created timestamptz NOT NULL DEFAULT now(), refunded timestamptz
);
-- Changed terms always invalidate the public offer and reverse any simulated charge.
CREATE FUNCTION invalidate_market_terms() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF (NEW.arrival,NEW.departure,NEW.guests) IS DISTINCT FROM (OLD.arrival,OLD.departure,OLD.guests)
    OR NEW.status='Cancelled' THEN
   UPDATE "SandboxCharge" SET refunded=now() WHERE booking=NEW.id AND refunded IS NULL;
 END IF;
 IF NEW.status<>'Confirmed' OR (NEW.arrival,NEW.departure,NEW.guests) IS DISTINCT FROM (OLD.arrival,OLD.departure,OLD.guests) THEN
   UPDATE "MarketTicket" SET price=NULL,offer=NULL WHERE booking=NEW.id;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER market_terms AFTER UPDATE ON "Booking" FOR EACH ROW EXECUTE FUNCTION invalidate_market_terms();
