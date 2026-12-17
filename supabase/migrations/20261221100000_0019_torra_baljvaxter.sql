-- 0019: dried legumes and egg yolk were capped at the interval for ready-to-eat foods (2.5 p/100 g),
-- which made 100 kcal of dried lentils cost 0.7 points against 1.7 for cooked ones.
-- From 250 kcal/100 g the interval scales with energy (kcal/120). Mirrors calibrateV2 in src/lib/points.ts.
CREATE OR REPLACE FUNCTION calibrate_v2(raw numeric,kcal numeric,protein numeric,fat numeric,category text DEFAULT '',name text DEFAULT '')
RETURNS numeric LANGUAGE plpgsql IMMUTABLE SET search_path=public AS $$
DECLARE lo numeric; hi numeric; adjusted numeric; s numeric;
BEGIN
 IF kcal IS NULL THEN RETURN NULL; END IF;
 IF kcal<5 THEN RETURN 0; END IF;
 IF category IN ('gronsaker','svamp') AND lower(name) !~ '(potatis|avokado|avocado|oliv)' THEN RETURN 0; END IF;
 IF category='frukt' THEN lo:=.3;hi:=1.5;
 ELSIF category IN ('kycklingbrost','kalkonbrost','agg','baljvaxter','mejeri_latt') THEN
  s:=CASE WHEN kcal>=250 THEN kcal/120 ELSE 1 END; lo:=.5*s;hi:=2.5*s;
 ELSIF category='fisk' THEN IF fat>=8 THEN lo:=2.5;hi:=4.5; ELSE lo:=.5;hi:=2.5; END IF;
 ELSIF category='potatis' OR (category IN ('pasta_ris','spannmal') AND kcal<180) THEN lo:=2;hi:=4;
 ELSIF category IN ('kott','flask') THEN lo:=4;hi:=8;
 ELSIF category IN ('brod','spannmal') THEN lo:=6;hi:=10;
 ELSIF category='mejeri' THEN IF fat>=60 THEN lo:=22;hi:=30; ELSIF fat>=8 THEN lo:=8;hi:=12; ELSE lo:=.5;hi:=2.5; END IF;
 ELSIF category IN ('sotsaker','snacks') THEN lo:=14;hi:=20;
 ELSIF category='fett_olja' OR (category='sas_dressing' AND fat>=60) THEN lo:=22;hi:=30;
 ELSIF category='drycker' THEN lo:=2;hi:=3;
 END IF;
 adjusted:=greatest(raw,CASE WHEN category='snabbmat' THEN kcal*.036 ELSE 0 END,CASE WHEN kcal>=350 THEN greatest(kcal*.025,CASE WHEN protein>=20 THEN 14 ELSE 0 END) ELSE .1 END);
 IF lo IS NOT NULL THEN RETURN least(hi,greatest(lo,adjusted)); END IF;
 RETURN adjusted;
END $$;
