-- Especificación congelada del esquema. No se edita para que un cambio pase.
-- Ejecutar:  psql -v ON_ERROR_STOP=1 -f db/verify.sql
\set ON_ERROR_STOP on

DROP SCHEMA IF EXISTS public CASCADE;
CREATE SCHEMA public;
\ir schema.sql

-- ---------- datos de prueba ----------
INSERT INTO task (id, title, status, priority, due_date)
VALUES ('00000000-0000-0000-0000-000000000001', 'Entregar práctica', 'todo', 'high', CURRENT_DATE),
       ('00000000-0000-0000-0000-000000000002', 'Comprar pan', 'done', 'low', NULL);

INSERT INTO task_subtask (id, task_id, title, position, done)
VALUES ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000001', 'Redactar', 0, true),
       ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-000000000001', 'Revisar', 1, false);

-- sin `done`: comprueba que el DEFAULT es false
INSERT INTO task_subtask (id, task_id, title, position)
VALUES ('00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-000000000001', 'Enviar', 2);

INSERT INTO task_tag (task_id, tag) VALUES ('00000000-0000-0000-0000-000000000001', 'uni');

INSERT INTO time_block (id, title, starts_at, ends_at, type)
VALUES ('00000000-0000-0000-0000-0000000000b1', 'Gimnasio', now(), now() + interval '1 hour', 'gym'),
       ('00000000-0000-0000-0000-0000000000b2', 'DWES', now(), now() + interval '2 hours', 'class');

INSERT INTO study_session (id, subject, starts_at, ends_at, duration_min, method)
VALUES ('00000000-0000-0000-0000-0000000000c1', 'Bases de datos', now() - interval '2 hours', now() - interval '1 hour', 45, 'pomodoro'),
       ('00000000-0000-0000-0000-0000000000c2', 'Bases de datos', now() - interval '1 hour', now(), 30, 'manual'),
       ('00000000-0000-0000-0000-0000000000c3', 'Redes', now() - interval '1 day', now() - interval '1 day' + interval '20 minutes', 20, 'manual');

INSERT INTO note (id, title, content) VALUES ('00000000-0000-0000-0000-0000000000d1', 'Ideas', 'probar el histórico');
INSERT INTO note_tag (note_id, tag) VALUES ('00000000-0000-0000-0000-0000000000d1', 'producto');

INSERT INTO transaction (id, kind, amount, category, occurred_on)
VALUES ('00000000-0000-0000-0000-0000000000e1', 'expense', 10.50, 'Ocio', CURRENT_DATE),
       ('00000000-0000-0000-0000-0000000000e2', 'expense', 4.50, 'Ocio', CURRENT_DATE),
       ('00000000-0000-0000-0000-0000000000e3', 'expense', 20.00, 'Comida', CURRENT_DATE),
       ('00000000-0000-0000-0000-0000000000e4', 'income', 500.00, 'Nómina', CURRENT_DATE);

INSERT INTO holding (id, symbol, asset_type, quantity, avg_buy_price)
VALUES ('00000000-0000-0000-0000-0000000000f1', 'BTC', 'crypto', 0.01, 40000);

INSERT INTO simulated_holding (id, symbol, quantity, initial_price)
VALUES ('00000000-0000-0000-0000-0000000000f2', 'BTC', 0.02, 45000);

INSERT INTO price_cache (symbol, price) VALUES ('BTC', 45000);
INSERT INTO price_point (symbol, observed_on, asset_type, price)
VALUES ('BTC', CURRENT_DATE - 1, 'crypto', 44000),
       ('BTC', CURRENT_DATE - 2, 'crypto', 43000);

-- ---------- 1. agregado por categoría ----------
DO $$
DECLARE total numeric;
BEGIN
  SELECT sum(amount) INTO total FROM transaction WHERE category = 'Ocio' AND kind = 'expense';
  IF total <> 15.00 THEN RAISE EXCEPTION 'Ocio suma % y debería sumar 15.00', total; END IF;
  RAISE NOTICE 'ok 1: gasto por categoría';
END $$;

-- ---------- 2. minutos de estudio ----------
DO $$
DECLARE total int;
BEGIN
  SELECT sum(duration_min) INTO total FROM study_session;
  IF total <> 95 THEN RAISE EXCEPTION 'study_session suma % y debería sumar 95', total; END IF;
  RAISE NOTICE 'ok 2: minutos de estudio';
END $$;

-- ---------- 3. valor de cartera con el precio de la caché ----------
DO $$
DECLARE valor numeric;
BEGIN
  SELECT sum(h.quantity * p.price) INTO valor FROM holding h JOIN price_cache p USING (symbol);
  IF valor <> 450.00 THEN RAISE EXCEPTION 'cartera vale % y debería valer 450.00', valor; END IF;
  RAISE NOTICE 'ok 3: valor de cartera';
END $$;

-- ---------- 3b. subtareas: el flag done existe y por defecto es false ----------
DO $$
DECLARE hechas int; sin_marcar int;
BEGIN
  SELECT count(*) FILTER (WHERE done) INTO hechas FROM task_subtask;
  SELECT count(*) INTO sin_marcar FROM task_subtask
   WHERE id = '00000000-0000-0000-0000-0000000000a3' AND done = false;
  IF hechas <> 1 THEN RAISE EXCEPTION 'hay % subtareas hechas y deberia haber 1', hechas; END IF;
  IF sin_marcar <> 1 THEN RAISE EXCEPTION 'la subtarea sin done explicito no quedo en false'; END IF;
  RAISE NOTICE 'ok 3b: flag done de subtareas';
END $$;

-- ---------- 4. borrado en cascada ----------
DO $$
DECLARE restantes int;
BEGIN
  DELETE FROM task WHERE id = '00000000-0000-0000-0000-000000000001';
  SELECT count(*) INTO restantes FROM task_subtask;
  IF restantes <> 0 THEN RAISE EXCEPTION 'quedan % subtareas tras borrar la tarea', restantes; END IF;
  RAISE NOTICE 'ok 4: cascada de subtareas';
END $$;

-- ---------- 5. rechaza fin antes que inicio ----------
DO $$
BEGIN
  BEGIN
    INSERT INTO time_block (id, title, starts_at, ends_at, type)
    VALUES (gen_random_uuid(), 'imposible', now(), now() - interval '1 hour', 'other');
    RAISE EXCEPTION 'acepto ends_at < starts_at' USING ERRCODE = 'XCL01';
  EXCEPTION WHEN SQLSTATE 'XCL01' THEN RAISE; WHEN others THEN NULL;
  END;
  RAISE NOTICE 'ok 5: rechaza bloque invertido';
END $$;

-- ---------- 6. rechaza cantidad negativa ----------
DO $$
BEGIN
  BEGIN
    INSERT INTO holding (id, symbol, asset_type, quantity, avg_buy_price)
    VALUES (gen_random_uuid(), 'ETH', 'crypto', -1, 1000);
    RAISE EXCEPTION 'acepto quantity negativa' USING ERRCODE = 'XCL01';
  EXCEPTION WHEN SQLSTATE 'XCL01' THEN RAISE; WHEN others THEN NULL;
  END;
  RAISE NOTICE 'ok 6: rechaza cantidad negativa';
END $$;

-- ---------- 7. rechaza precio duplicado del mismo día ----------
DO $$
BEGIN
  BEGIN
    INSERT INTO price_point (symbol, observed_on, asset_type, price)
    VALUES ('BTC', CURRENT_DATE - 1, 'crypto', 99999);
    RAISE EXCEPTION 'acepto (symbol, observed_on) duplicado' USING ERRCODE = 'XCL01';
  EXCEPTION WHEN SQLSTATE 'XCL01' THEN RAISE; WHEN others THEN NULL;
  END;
  RAISE NOTICE 'ok 7: rechaza precio duplicado';
END $$;

-- ---------- 8. rechaza estado fuera del enum ----------
DO $$
BEGIN
  BEGIN
    INSERT INTO task (id, title, status) VALUES (gen_random_uuid(), 'x', 'hecho');
    RAISE EXCEPTION 'acepto status fuera del enum' USING ERRCODE = 'XCL01';
  EXCEPTION WHEN SQLSTATE 'XCL01' THEN RAISE; WHEN others THEN NULL;
  END;
  RAISE NOTICE 'ok 8: rechaza status invalido';
END $$;

-- ---------- 10. los índices existen ----------
DO $$
DECLARE faltan text;
BEGIN
  SELECT string_agg(i, ', ') INTO faltan FROM (
    SELECT unnest(ARRAY['task_due_date_idx','task_status_idx','transaction_occurred_on_idx',
                        'transaction_category_idx','study_session_starts_at_idx','time_block_starts_at_idx']) AS i
  ) s
  WHERE to_regclass('public.' || i) IS NULL;
  IF faltan IS NOT NULL THEN RAISE EXCEPTION 'faltan indices: %', faltan; END IF;
  RAISE NOTICE 'ok 10: indices presentes';
END $$;

\echo 'ESQUEMA VERDE: 10/10'
