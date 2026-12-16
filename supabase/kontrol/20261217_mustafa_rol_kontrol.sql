-- Mustafa hesabi rol kontrolu (SALT OKUMA)
SELECT u.email, a.gorunen_isim, a.rol,
  EXISTS (SELECT 1 FROM csr_yetki_plan.plan_v1 p, jsonb_array_elements(p.icerik->'profiller') x
          WHERE p.surum = '20261128_v1' AND x->>'uid' = u.id::text) AS plan_profili_var,
  (SELECT count(*) FROM csr_yetki.atamalar a2 WHERE a2.kullanici_uid = u.id) AS rol_satiri_sayisi
FROM auth.users u
LEFT JOIN csr_yetki.atamalar a ON a.kullanici_uid = u.id
WHERE u.email ILIKE '%mustafa%' OR a.gorunen_isim ILIKE '%MUSTAFA%'
ORDER BY u.email;
