CREATE TABLE IF NOT EXISTS projectpilot_controls (
 id int PRIMARY KEY CHECK(id=1), capacity int NOT NULL DEFAULT 25 CHECK(capacity BETWEEN 1 AND 10000),
 paused boolean NOT NULL DEFAULT false, budget numeric(12,2) CHECK(budget>0),
 hosting numeric(12,2) NOT NULL DEFAULT 0 CHECK(hosting>=0),
 started timestamptz NOT NULL DEFAULT now()
);
INSERT INTO projectpilot_controls(id) VALUES (1) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS projectpilot_members (
 user_id uuid REFERENCES neon_auth."user"(id) ON DELETE CASCADE PRIMARY KEY, category text NOT NULL CHECK(category IN ('beta','student','internal','waiting')),
 expires timestamptz, changed timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS projectpilot_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, user_id uuid REFERENCES neon_auth."user"(id) ON DELETE CASCADE NOT NULL,
 feature text NOT NULL, status int NOT NULL, retries int NOT NULL DEFAULT 0,
 cost numeric(18,9) NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS projectpilot_events_time ON projectpilot_events(created_at,user_id);
CREATE OR REPLACE FUNCTION projectpilot_assign(uid text, choice text, expiry timestamptz)
RETURNS text LANGUAGE plpgsql AS $$
DECLARE seats int; used int;
BEGIN
 SELECT capacity INTO STRICT seats FROM projectpilot_controls WHERE id=1 FOR UPDATE;
 IF NOT EXISTS(SELECT FROM neon_auth."user" WHERE id::text=uid) THEN RETURN 'missing'; END IF;
 SELECT count(*) INTO used FROM projectpilot_members m JOIN neon_auth."user" u ON u.id=m.user_id
 WHERE m.category='beta' AND m.user_id<>uid::uuid AND (m.expires IS NULL OR m.expires>now());
 IF choice='beta' AND used>=seats THEN RETURN 'full'; END IF;
 INSERT INTO projectpilot_members(user_id,category,expires) VALUES(uid::uuid,choice,expiry)
 ON CONFLICT(user_id) DO UPDATE SET category=choice, expires=expiry, changed=now();
 RETURN choice;
END $$;

