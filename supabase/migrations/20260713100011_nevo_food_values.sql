-- Hero Fuel — values of the food library set to the Dutch food composition table.
-- Source: RIVM, NEVO-online versie 2025/9.0 (the copy in public/data/nevo-2025.json).
--
-- The library started with averages that were filled in by hand. The products
-- below have a counterpart in NEVO and differed from it. Rules:
--   * the average of NEVO where there is one, otherwise the ordinary variant
--     that comes closest to the portion (an "opscheplepel" is cooked), and the
--     highest when several fit or when one tile stands for two products: too
--     much on paper is safer here than too little;
--   * brands, low-protein products and mixed ones stay, for those the pack
--     counts. So do four that NEVO only knows prepared another way: roasted
--     pumpkin, fried rosti, mash without milk and clear tomato soup;
--   * a portion is weight x value, on one decimal as in the rest of the list,
--     or two below 0.1 so that nothing becomes zero.
-- Logs that were already made keep their value.

do $$
declare
  changed int;
begin
  update public.foods f
  set protein_per_100g = v.per_100g, protein_per_serving = v.per_serving
  from (values
    -- name, protein per 100 g, protein per portion
    ('Sinaasappel', 0.8, 1.0), -- NEVO 171 Sinaasappel
    ('Watermeloen', 0.5, 0.8), -- NEVO 1105 Meloen water-
    ('Peer', 0.3, 0.5), -- NEVO 168 Peer z schil
    ('Kiwi', 1.0, 0.8), -- NEVO 5120 Kiwi gem
    ('Mango', 0.6, 0.6), -- NEVO 692 Mango
    ('Tomaat', 0.8, 0.8), -- NEVO 2734 Tomaat rauw gem
    ('Wortel', 0.8, 0.6), -- NEVO 71 Wortel rauw gem
    ('Paprika', 0.8, 0.6), -- NEVO 2742 Paprika rauw gem
    ('IJsbergsla', 1.0, 0.5), -- NEVO 1399 Sla ijsberg- rauw
    ('Broccoli', 3.9, 2.0), -- NEVO 920 Broccoli gekookt
    ('Bloemkool', 1.8, 0.9), -- NEVO 15 Kool bloem- gekookt
    ('Sperziebonen', 1.8, 0.9), -- NEVO 951 Bonen sperzie- gekookt
    ('Courgette', 1.5, 1.1), -- NEVO 966 Courgette gekookt
    ('Champignons', 3.8, 1.9), -- NEVO 20 Champignon gekookt
    ('Chips naturel', 6.4, 1.6), -- NEVO 2923 Chips naturel
    ('Popcorn (zoet)', 9.9, 2.0), -- NEVO 2387 Popcorn zoete gepoft z olie
    ('Waterijsje', 0.2, 0.1), -- NEVO 1474 IJs water-
    ('Rijstwafel', 7.8, 0.6), -- NEVO 1481 Wafel rijst- naturel m (zee)zout
    ('Fruitsnoepjes (zonder gelatine)', 0.3, 0.08), -- NEVO 866 Fruitgom pectine gesuikerd
    ('Friet', 3.1, 3.1), -- NEVO 2108 Frites bereid gem
    ('Witte rijst (gekookt)', 3.2, 1.9), -- NEVO 658 Rijst witte gekookt
    ('Pasta (gekookt)', 5.1, 3.1), -- NEVO 659 Pasta witte gem gekookt
    ('Heldere groentesoep', 0.7, 1.4), -- NEVO 757 Soep heldere m soepgroente en vermicelli
    ('Gebakken aardappeltjes', 1.8, 1.1), -- NEVO 1457 Aardappelen gebakken
    ('Wit brood', 9.1, 3.2), -- NEVO 2351 Tarwebrood wit gem v melk- en waterwit
    ('Bruin brood', 9.9, 3.5), -- NEVO 236 Tarwebrood bruin
    ('Beschuit', 14.1, 1.4), -- NEVO 227 Beschuit naturel
    ('Cracker naturel', 13.0, 0.9), -- NEVO 5264 Cracker luchtige naturel
    ('Knäckebröd', 11.6, 1.2), -- NEVO 229 Knackebrod gem
    ('Rijstdrink', 0.3, 0.6), -- NEVO 5101 Drink rijst- z suiker
    ('Kokosdrink', 0.3, 0.6), -- NEVO 5543 Drink kokos- z suiker
    ('Haverdrink', 0.5, 1.0), -- NEVO 5427 Drink haver- z suiker verrijkt m calcium en vitamines
    ('Kokosyoghurt', 1.5, 1.5), -- NEVO 5545 Plantaardig alternatief voor yoghurt obv kokos z suiker
    ('Mandarijn', 0.7, 0.4), -- NEVO 165 Mandarijn
    ('Frambozen', 1.4, 1.1), -- NEVO 161 Frambozen
    ('Perzik', 1.0, 1.1), -- NEVO 5079 Perzik m schil
    ('Nectarine', 1.0, 1.1), -- NEVO 1812 Nectarine
    ('Rozijnen', 3.1, 0.5), -- NEVO 33 Rozijnen gedroogd
    ('Worteltjes (snack)', 0.8, 0.4), -- NEVO 71 Wortel rauw gem
    ('Spinazie (gekookt)', 2.9, 1.5), -- NEVO 52 Spinazie gekookt
    ('Rode bieten (gekookt)', 1.2, 0.7), -- NEVO 958 Biet rode gekookt
    ('Zoete aardappel', 1.7, 1.4), -- NEVO 2112 Aardappel zoete gekookt
    ('Jam / marmelade', 0.3, 0.05), -- NEVO 445 Jam
    ('Appelstroop', 1.8, 0.3), -- NEVO 427 Stroop appel- rinse
    ('Honing', 0.3, 0.05), -- NEVO 443 Honing
    ('Hagelslag puur', 5.8, 0.9), -- NEVO 1963 Hagelslag chocolade- puur
    ('Vlokken puur', 5.2, 0.8), -- NEVO 435 Vlokken chocolade- puur
    ('Speculoospasta', 3.2, 0.5), -- NEVO 2489 Pasta speculoos-
    ('Komkommersalade (broodbeleg)', 0.8, 0.2), -- NEVO 1876 Salade komkommer- lunch/borrel
    ('Tomatenketchup', 1.0, 0.2), -- NEVO 462 Ketchup tomaten-
    ('Fritessaus', 0.7, 0.1), -- NEVO 466 Saus frites- 35% olie
    ('Tomatensaus (pasta, basis)', 1.6, 1.3), -- NEVO 1524 Saus tomaten- kant-en-klaar glas
    ('Cassave kroepoek', 1.4, 0.3), -- NEVO 2706 Chips/kroepoek cassave
    ('Zoute stokjes', 11.9, 1.2), -- NEVO 267 Pepsels
    ('Maiswafel', 7.4, 0.4), -- NEVO 5462 Wafel mais- naturel m zout
    ('Speculaasje', 5.0, 0.4), -- NEVO 261 Speculaas gem
    ('Lange vinger', 7.2, 0.6), -- NEVO 260 Lange vingers
    ('Schuimpjes (meringue)', 2.1, 0.1), -- NEVO 3358 Schuimpje
    ('Zuurstok / pepermunt', 0.6, 0.06), -- NEVO 453 Pepermunt
    ('Winegums (vegan, zonder gelatine)', 0.3, 0.08), -- NEVO 866 Fruitgom pectine gesuikerd
    ('Sorbetijs (vruchten)', 0.2, 0.1), -- NEVO 3369 IJs sorbet-
    ('Tortillachips naturel', 6.8, 1.7), -- NEVO 1937 Chips tortilla naturel
    ('Aardappelkroketjes', 3.4, 2.6), -- NEVO 1680 Aardappelkroketten diepvries bereid
    ('Glasnudels / mihoen (glasnoedels)', 1.8, 1.8), -- NEVO 3206 Mihoen gekookt
    ('Couscous (gekookt)', 4.0, 2.0), -- NEVO 2158 Couscous gekookt
    ('Amandeldrink (ongezoet)', 0.9, 1.8), -- NEVO 5464 Drink amandel- z suiker
    ('Kokosijs / sorbetbekertje', 1.4, 0.8) -- NEVO 2939 Plantaardig alternatief voor roomijs/yoghurtijs obv kokos
  ) as v (name, per_100g, per_serving)
  where f.name = v.name;

  get diagnostics changed = row_count;
  if changed <> 67 then
    raise exception 'expected 67 products, changed %', changed;
  end if;
end $$;
