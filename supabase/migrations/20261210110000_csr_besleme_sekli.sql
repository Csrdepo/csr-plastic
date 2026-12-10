BEGIN;

DO $$
DECLARE
    v_sql text;
    v_eski text :=
        'CASE WHEN p_bolum=''uretim'' THEN e.backflush_elek_no END AS backflush_elek_no,';
    v_yeni text :=
        v_eski || E'\n            ' ||
        'CASE WHEN p_bolum=''uretim'' THEN e.besleme_sekli END AS besleme_sekli,';
BEGIN
    v_sql := pg_get_functiondef(
        'public.csr_gunluk_is_emri(text)'::regprocedure
    );

    IF position('END AS besleme_sekli' IN v_sql) = 0 THEN
        IF position(v_eski IN v_sql) = 0 THEN
            RAISE EXCEPTION 'Beklenen kod bulunamadi.';
        END IF;

        EXECUTE replace(v_sql, v_eski, v_yeni);
    END IF;
END;
$$;

COMMIT;