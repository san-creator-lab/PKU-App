-- Hero Fuel V2 — expanded Dutch everyday foods & PKU low-protein products.
-- Values are indicative averages (NEVO / manufacturer nutrition tables) for
-- guidance only: families should always verify product labels or consult their
-- dietitian, and can override any item via custom_foods.

insert into public.foods
  (name, protein_per_100g, protein_per_serving, serving_description, category, emoji)
values
  -- Extra Fruit
  ('Mandarijn', 0.8, 0.5, '1 mandarijn (60 g)', 'Fruit', '🍊'),
  ('Frambozen', 1.2, 0.9, 'schaaltje (75 g)', 'Fruit', '🍓'),
  ('Ananas', 0.5, 0.5, 'schaaltje stukjes (100 g)', 'Fruit', '🍍'),
  ('Perzik', 0.9, 1.0, '1 perzik (110 g)', 'Fruit', '🍑'),
  ('Nectarine', 1.1, 1.2, '1 nectarine (110 g)', 'Fruit', '🍑'),
  ('Kersen', 0.9, 0.7, 'handje (80 g)', 'Fruit', '🍒'),
  ('Meloen (galia/cantaloupe)', 0.8, 1.0, '1 schijf (125 g)', 'Fruit', '🍈'),
  ('Rozijnen', 2.3, 0.3, 'doosje (15 g)', 'Fruit', '🍇'),
  ('Knijpfruit (appel-aardbei)', 0.4, 0.4, '1 knijpzakje (90 g)', 'Fruit', '🧃'),

  -- Extra Groente
  ('Snoeptomaatjes', 0.9, 0.5, 'handje (50 g)', 'Groente', '🍅'),
  ('Snackkomkommer', 0.7, 0.3, '1 mini-komkommer (40 g)', 'Groente', '🥒'),
  ('Worteltjes (snack)', 0.6, 0.3, 'handje (50 g)', 'Groente', '🥕'),
  ('Witlof', 1.3, 1.0, 'opscheplepel (75 g)', 'Groente', '🥬'),
  ('Spinazie (gekookt)', 2.5, 1.3, 'opscheplepel (50 g)', 'Groente', '🥬'),
  ('Rode bieten (gekookt)', 1.6, 1.0, 'opscheplepel (60 g)', 'Groente', '🟣'),
  ('Pompoen (geroosterd)', 1.0, 0.8, 'opscheplepel (75 g)', 'Groente', '🎃'),
  ('Zoete aardappel', 1.6, 1.3, 'kleine portie (80 g)', 'Groente', '🍠'),
  ('Avocado', 2.0, 1.0, 'kwart avocado (50 g)', 'Groente', '🥑'),
  ('Appelcompote', 0.3, 0.3, 'schaaltje (100 g)', 'Groente', '🍏'),

  -- Broodbeleg (zoet & hartig)
  ('Jam / marmelade', 0.4, 0.1, 'voor 1 boterham (15 g)', 'Broodbeleg', '🍓'),
  ('Appelstroop', 1.2, 0.2, 'voor 1 boterham (15 g)', 'Broodbeleg', '🍯'),
  ('Honing', 0.4, 0.1, 'voor 1 boterham (15 g)', 'Broodbeleg', '🍯'),
  ('Vruchtenhagel', 0.1, 0.0, 'voor 1 boterham (15 g)', 'Broodbeleg', '🌈'),
  ('Anijshagel', 0.0, 0.0, 'voor 1 boterham (15 g)', 'Broodbeleg', '❄️'),
  ('Hagelslag puur', 5.0, 0.8, 'voor 1 boterham (15 g)', 'Broodbeleg', '🍫'),
  ('Vlokken puur', 4.8, 0.7, 'voor 1 boterham (15 g)', 'Broodbeleg', '🍫'),
  ('Speculoospasta', 3.1, 0.5, 'voor 1 boterham (15 g)', 'Broodbeleg', '🍪'),
  ('Margarine / halvarine', 0.2, 0.0, 'mespunt voor 1 snee (5 g)', 'Broodbeleg', '🧈'),
  ('Roomboter', 0.7, 0.0, 'mespunt voor 1 snee (5 g)', 'Broodbeleg', '🧈'),
  ('Komkommersalade (broodbeleg)', 0.6, 0.1, 'eetlepel (20 g)', 'Broodbeleg', '🥒'),
  ('Plantaardige smeerkaas (op kokosbasis)', 0.5, 0.1, 'voor 1 boterham (20 g)', 'Broodbeleg', '🧀'),
  ('Violife plakjes (original)', 0.0, 0.0, '1 plak (20 g)', 'Broodbeleg', '🧀'),
  ('Violife creamy spread', 0.0, 0.0, 'portie (20 g)', 'Broodbeleg', '🧀'),

  -- Sauzen & smaakmakers
  ('Tomatenketchup', 1.2, 0.2, 'eetlepel (15 g)', 'Sauzen', '🍅'),
  ('Fritessaus', 0.6, 0.1, 'eetlepel (15 g)', 'Sauzen', '🍟'),
  ('Mayonaise', 1.1, 0.2, 'eetlepel (15 g)', 'Sauzen', '🥄'),
  ('Curry gewone saus', 0.8, 0.1, 'eetlepel (15 g)', 'Sauzen', '🥫'),
  ('Tomatensaus (pasta, basis)', 1.4, 1.1, 'portie saus (80 g)', 'Sauzen', '🍝'),
  ('Olijfolie / zonnebloemolie', 0.0, 0.0, 'eetlepel (10 g)', 'Sauzen', '🫒'),
  ('Poedersuiker', 0.0, 0.0, 'eetlepel (10 g)', 'Sauzen', '🤍'),
  ('Schenkstroop (pannenkoek)', 0.0, 0.0, 'eetlepel (15 g)', 'Sauzen', '🥞'),

  -- Extra Snacks & Tussendoortjes
  ('Cassave kroepoek', 0.9, 0.2, 'schaaltje (20 g)', 'Snacks', '🍘'),
  ('Zoute stokjes', 11.0, 1.1, 'klein handje (10 g)', 'Snacks', '🥨'),
  ('Maiswafel', 7.8, 0.5, '1 wafel (6 g)', 'Snacks', '🌽'),
  ('Speculaasje', 5.8, 0.5, '1 koekje (8 g)', 'Snacks', '🍪'),
  ('Lange vinger', 8.0, 0.6, '1 koekje (8 g)', 'Snacks', '🥖'),
  ('Schuimpjes (meringue)', 2.5, 0.1, '2 kleintjes (5 g)', 'Snacks', '☁️'),
  ('Zuurstok / pepermunt', 0.0, 0.0, '1 stuk (10 g)', 'Snacks', '🍬'),
  ('Winegums (vegan, zonder gelatine)', 0.2, 0.1, 'handje (25 g)', 'Snacks', '🍬'),
  ('Sorbetijs (vruchten)', 0.4, 0.2, '1 bolletje (50 g)', 'Snacks', '🍨'),
  ('Tortillachips naturel', 6.6, 1.7, 'klein schaaltje (25 g)', 'Snacks', '🌮'),

  -- Extra Maaltijden & Basis
  ('Aardappelpuree (met water/margarine)', 1.8, 1.8, 'portie (100 g)', 'Maaltijden', '🥔'),
  ('Rösti rondjes', 2.4, 1.9, '4 stuks (80 g)', 'Maaltijden', '🥔'),
  ('Aardappelkroketjes', 2.8, 2.1, '3 stuks (75 g)', 'Maaltijden', '🥔'),
  ('Glasnudels / mihoen (glasnoedels)', 0.2, 0.2, 'portie gekookt (100 g)', 'Maaltijden', '🍜'),
  ('Tomatensoep (helder)', 0.9, 1.8, 'kom (200 ml)', 'Maaltijden', '🍅'),
  ('Couscous (gekookt)', 5.2, 2.6, 'kleine opscheplepel (50 g)', 'Maaltijden', '🍲'),

  -- Extra Dranken & Zuivelvervangers
  ('IJsthee', 0.0, 0.0, 'glas (200 ml)', 'Dranken', '🧊'),
  ('Diksap (aangemaakt)', 0.1, 0.2, 'glas (200 ml)', 'Dranken', '🧃'),
  ('Multivitaminesap', 0.4, 0.8, 'glas (200 ml)', 'Dranken', '🧃'),
  ('Amandeldrink (ongezoet)', 0.4, 0.8, 'glas (200 ml)', 'Zuivelvervangers', '🥛'),
  ('Alpro Kokosnootdrink', 0.1, 0.2, 'glas (200 ml)', 'Zuivelvervangers', '🥥'),
  ('Kokosijs / sorbetbekertje', 0.5, 0.3, 'bekertje (60 g)', 'Zuivelvervangers', '🍧'),

  -- PKU-producten (specifieke eiwitarme merken & producten)
  ('Loprofin Gesneden witbrood', 0.4, 0.1, '1 snee (30 g)', 'PKU-producten', '🍞'),
  ('Loprofinvezelbrood', 0.5, 0.2, '1 snee (35 g)', 'PKU-producten', '🍞'),
  ('Loprofin Pasta (penne/fusilli, ongekookt)', 0.5, 0.4, 'portie (75 g ongekookt)', 'PKU-producten', '🍝'),
  ('Loprofin Rijst (ongekookt)', 0.4, 0.3, 'portie (75 g ongekookt)', 'PKU-producten', '🍚'),
  ('Loprofin Crackers', 0.4, 0.0, '2 crackers (10 g)', 'PKU-producten', '🥨'),
  ('Loprofin Mix (bakmix)', 0.3, 0.2, 'portie (50 g)', 'PKU-producten', '🌾'),
  ('Loprofin Ontbijtgranen (loops)', 0.5, 0.2, 'schaaltje (30 g)', 'PKU-producten', '🥣'),
  ('Mevalia Pan Carré (witbrood)', 0.5, 0.2, '1 snee (35 g)', 'PKU-producten', '🍞'),
  ('Mevalia Ciabattine (afbakbroodje)', 0.6, 0.3, '1 broodje (55 g)', 'PKU-producten', '🥖'),
  ('Mevalia Pasta (spaghetti/penne)', 0.5, 0.4, 'portie (75 g ongekookt)', 'PKU-producten', '🍝'),
  ('Mevalia Chocotino (chocoladereepje)', 0.7, 0.2, '1 reepje (25 g)', 'PKU-producten', '🍫'),
  ('Mevalia Frollini (koekjes)', 0.4, 0.1, '2 koekjes (20 g)', 'PKU-producten', '🍪'),
  ('Mevalia Pizza bodem', 0.5, 0.8, '1 bodem (150 g)', 'PKU-producten', '🍕'),
  ('ProZero (eiwitarme melkvervanger)', 0.0, 0.0, 'glas (200 ml)', 'PKU-producten', '🥛'),
  ('SnoPro (eiwitarme drink)', 0.1, 0.2, 'glas (200 ml)', 'PKU-producten', '🥛'),
  ('Cambrooke Kaasvervanger (shreds)', 0.2, 0.1, 'portie (30 g)', 'PKU-producten', '🧀'),
  ('Eiwitarme eivervanger (poeder)', 0.3, 0.0, '1 ei-equivalent (10 g)', 'PKU-producten', '🥚'),
  ('Eiwitarme tortillawrap', 0.6, 0.2, '1 wrap (40 g)', 'PKU-producten', '🌯');
