-- Food search matches every word of the query in any order, in the name or the brand.
-- "arla fil jordgubb" or "jordgubb fil" no longer need to appear as one phrase in the name.
-- Names that begin with the query come first.
-- With three or more words, a food that matches all but one word is still shown, ranked lower.
CREATE OR REPLACE FUNCTION public.search_foods(p_query text, p_limit integer DEFAULT 30)
 RETURNS TABLE(id uuid, name text, brand text, barcode text, image_url text, package_size text, status text, zero_point boolean, kcal numeric, protein_g numeric, points_per_100g numeric, points_per_serving numeric, serving_size_g numeric, serving_description text, nutrition jsonb, source_version text, source_fetched_at timestamp with time zone)
 LANGUAGE sql STABLE SECURITY INVOKER SET search_path TO 'public'
AS $function$
  WITH q AS (
    SELECT trim(p_query) AS raw,
      ARRAY(SELECT DISTINCT w FROM regexp_split_to_table(lower(trim(p_query)),'[^[:alnum:]]+') w WHERE length(w)>=2) AS words
  ), m AS (
    SELECT f.*, s.slug AS source_slug,
      (SELECT count(*) FROM unnest(q.words) w
        WHERE strpos(lower(f.name || ' ' || coalesce(f.brand,'')), w)>0)::int AS hits,
      cardinality(q.words) AS nwords
    FROM foods f CROSS JOIN q LEFT JOIN food_sources s ON s.id=f.source_id
    WHERE f.canonical_food_id IS NULL AND length(q.raw)>=2
  )
  SELECT f.id,f.name,f.brand,f.barcode,f.image_url,f.package_size,f.status,food_is_zero_v(fr,(SELECT version FROM point_engine_versions WHERE is_active)),
    n.kcal*100/NULLIF(n.per_amount,0),n.protein_g*100/NULLIF(n.per_amount,0),
    round(p.points,1),round(p.points*COALESCE(f.serving_size_g,sv.amount_g,100)/100,1),
    COALESCE(f.serving_size_g,sv.amount_g,100),COALESCE(f.serving_description,sv.label),
    to_jsonb(n) || jsonb_build_object('food_category',(SELECT slug FROM food_categories WHERE id=f.category_id),'food_name',f.name),f.source_version,f.source_fetched_at
  FROM m f CROSS JOIN q
  JOIN foods fr ON fr.id=f.id
  LEFT JOIN LATERAL (SELECT nn.* FROM food_nutrition nn WHERE nn.food_id=f.id
    ORDER BY (nn.per_amount=100 AND nn.unit='g') DESC,nn.created_at,nn.id LIMIT 1) n ON true
  LEFT JOIN LATERAL (SELECT ss.* FROM food_servings ss WHERE ss.food_id=f.id ORDER BY ss.created_at,ss.id LIMIT 1) sv ON true
  CROSS JOIN LATERAL (SELECT food_score_v(f.id,(SELECT version FROM point_engine_versions WHERE is_active)) AS points) p
  WHERE (f.nwords>0 AND f.hits=f.nwords)
     OR (f.nwords>=3 AND f.hits>=f.nwords-1)
     OR f.name ILIKE '%' || replace(replace(replace(q.raw,'\','\\'),'%','\%'),'_','\_') || '%'
     -- Typo tolerance only for one-word queries; longer queries would otherwise match on one word.
     OR (f.nwords<=1 AND f.name OPERATOR(extensions.%) q.raw)
  ORDER BY (lower(f.name)=lower(q.raw)) DESC,
    (f.hits=f.nwords) DESC,
    -- The name begins with the query as whole words: "mjölk" ranks "Mjölk fett 3%" above "Mjölkchoklad".
    (left(regexp_replace(lower(f.name),'[^[:alnum:]]+',' ','g') || ' ', length(regexp_replace(lower(q.raw),'[^[:alnum:]]+',' ','g'))+1)
      = regexp_replace(lower(q.raw),'[^[:alnum:]]+',' ','g') || ' ') DESC,
    (strpos(' ' || regexp_replace(lower(f.name),'[^[:alnum:]]',' ','g'), ' ' || lower(q.raw))>0) DESC,
    f.hits DESC,
    extensions.similarity(f.name,q.raw) DESC,
    (f.status='verified') DESC, (f.source_slug IS DISTINCT FROM 'open_food_facts') DESC,f.name,f.id
  LIMIT GREATEST(0,LEAST(COALESCE(p_limit,30),100));
$function$;
NOTIFY pgrst, 'reload schema';
