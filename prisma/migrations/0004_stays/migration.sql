CREATE TABLE "Hotel" (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, destination text NOT NULL,
 address text NOT NULL, description text NOT NULL, website text,
 published boolean NOT NULL DEFAULT false,
 UNIQUE(destination,name)
);
CREATE TABLE "Room" (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), hotel uuid NOT NULL REFERENCES "Hotel"(id) ON UPDATE CASCADE,
 label text NOT NULL, capacity int NOT NULL CHECK(capacity BETWEEN 1 AND 20),
 rate int NOT NULL CHECK(rate BETWEEN 1 AND 1000000), active boolean NOT NULL DEFAULT true,
 UNIQUE(hotel,label)
);
CREATE TABLE "Booking" (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner uuid NOT NULL REFERENCES "User"(id) ON DELETE CASCADE ON UPDATE CASCADE,
 room uuid NOT NULL REFERENCES "Room"(id) ON UPDATE CASCADE, arrival date NOT NULL, departure date NOT NULL,
 guests int NOT NULL CHECK(guests BETWEEN 1 AND 20), rate int NOT NULL CHECK(rate>0),
 status text NOT NULL DEFAULT 'Confirmed' CHECK(status IN ('Confirmed','Cancelled','Checked in','Completed')),
 created timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CHECK(departure-arrival BETWEEN 1 AND 60)
);
CREATE INDEX "Booking_owner_idx" ON "Booking"(owner);
CREATE INDEX "Booking_room_arrival_departure_idx" ON "Booking"(room,arrival,departure);
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE "Booking" ADD CONSTRAINT no_overlap EXCLUDE USING gist
 (room WITH =, daterange(arrival,departure,'[)') WITH &&) WHERE(status IN ('Confirmed','Checked in'));
INSERT INTO "Hotel"(name,destination,address,description,website,published) VALUES
 ('Aman Kyoto','Kyoto','Kyoto, Japan','A forest retreat with an onsen spa.','https://www.aman.com/resorts/aman-kyoto',true),
 ('Ritz Paris','Paris','Place Vendôme, Paris, France','A historic hotel on Place Vendôme.','https://www.ritzparis.com/',true),
 ('Four Seasons Resort Bali at Sayan','Bali','Sayan, Ubud, Indonesia','A riverside resort in the Ayung Valley.','https://www.fourseasons.com/sayan/',true),
 ('Hotel Marina Piccola','Manarola','Via Birolli 120, Manarola, Italy','A small hotel close to the harbour.','https://www.hotelmarinapiccola.com/en/',true),
 ('Hotel Pragser Wildsee','Dolomites','Braies, South Tyrol, Italy','A lakeside hotel at Lago di Braies.','https://www.lagodibraies.com/en/',true);
