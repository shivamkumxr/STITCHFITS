-- StitchFits Demo Seed Data, fixed version (separate from schema migrations)
-- Part 1 inserts corrected rows (fresh DB). Part 2 updates rows that were already seeded.
-- Part 2 WILL overwrite manual edits to these demo rows.

-- ===== PART 1: INSERT =====
insert into public.products (
  id, slug, title, description, brand, gender, category, subcategory, occasion,
  colors, sizes, tags, price, mrp, stock, is_available, is_active, is_affiliate,
  affiliate_link, platforms, image_urls, thumbnail_url, popularity_score
) values
(
  '00000000-0000-4000-8000-000000000001', 'prod-1',
  'Pleated Midi Skirt',
  'Accordion pleats and a soft stretch waistband. Tuck in a shirt, add a blazer, or keep it simple with a fitted top.',
  'Aurora Studio', 'Women', 'Skirts', 'Midi', 'Casual',
  array['Green', 'Cream'], array['XS', 'S', 'M', 'L'],
  array['pleated', 'midi', 'accordion', 'summer'],
  249000, 329000, 24, true, true, true,
  'https://www.ajio.com/aurora-studio-pleated-midi-skirt/p/461829011_green?utm_source=stitchfits_affiliate',
  '[{"platform":"ajio","affiliateUrl":"https://www.ajio.com/aurora-studio-pleated-midi-skirt/p/461829011_green?utm_source=stitchfits_affiliate"},{"platform":"myntra","affiliateUrl":"https://www.myntra.com/skirts/aurora-studio/pleated-midi-skirt/19482910/buy?utm_source=stitchfits_affiliate"}]'::jsonb,
  array['https://images.unsplash.com/photo-1583496661160-fb5886a0aaaa?w=800&q=80', 'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?w=800&q=80'],
  'https://images.unsplash.com/photo-1583496661160-fb5886a0aaaa?w=800&q=80',
  95
),
(
  '00000000-0000-4000-8000-000000000002', 'prod-2',
  'Oversized Linen Shirt',
  'Pure linen, cut loose. Built for the walk to class when the sun is not negotiating.',
  'Cobalt & Co', 'Unisex', 'Shirts', 'Linen', 'Casual',
  array['Beige', 'Sand'], array['S', 'M', 'L', 'XL'],
  array['linen', 'oversized', 'breathable', 'summer', 'minimal'],
  199000, 249000, 18, true, true, true,
  'https://www.myntra.com/shirts/cobalt-co/oversized-linen-shirt/18392019/buy?utm_source=stitchfits_affiliate',
  '[{"platform":"myntra","affiliateUrl":"https://www.myntra.com/shirts/cobalt-co/oversized-linen-shirt/18392019/buy?utm_source=stitchfits_affiliate"},{"platform":"amazon","affiliateUrl":"https://www.amazon.in/dp/B08LINENSHIRT?tag=stitchfits-21"}]'::jsonb,
  array['https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&q=80'],
  'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&q=80',
  92
),
(
  '00000000-0000-4000-8000-000000000003', 'prod-3',
  'Structured Leather Tote',
  'Full-grain cognac leather with a laptop sleeve inside. Your charger, your notes and your lunch all get a seat.',
  'Marrow Goods', 'Women', 'Accessories', 'Bags', 'Office',
  array['Cognac', 'Brown'], array['One Size'],
  array['leather', 'tote', 'handcrafted', 'office', 'formal'],
  479000, 599000, 12, true, true, true,
  'https://www.ajio.com/marrow-goods-structured-leather-tote/p/469918231_brown?utm_source=stitchfits_affiliate',
  '[{"platform":"ajio","affiliateUrl":"https://www.ajio.com/marrow-goods-structured-leather-tote/p/469918231_brown?utm_source=stitchfits_affiliate"},{"platform":"amazon","affiliateUrl":"https://www.amazon.in/dp/B07LEATHERTOTE?tag=stitchfits-21"},{"platform":"flipkart","affiliateUrl":"https://www.flipkart.com/marrow-goods-structured-leather-tote/p/itmstitch33?affid=stitchfits"}]'::jsonb,
  array['https://images.unsplash.com/photo-1590874103328-eac38a683ce7?w=800&q=80', 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=800&q=80'],
  'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?w=800&q=80',
  88
),
(
  '00000000-0000-4000-8000-000000000004', 'prod-4',
  'Tailored Wide Trousers',
  'High waist, front pleats, wide charcoal leg. Sharp enough for the review meeting, easy enough for dinner after.',
  'Threadline', 'Women', 'Trousers', 'Wide Leg', 'Office',
  array['Charcoal', 'Black'], array['26', '28', '30', '32', 'S', 'M', 'L'],
  array['tailored', 'wide leg', 'pleated', 'minimal', 'formal', 'office'],
  229000, 299000, 20, true, true, true,
  'https://www.ajio.com/threadline-tailored-wide-trousers/p/462981772_charcoal?utm_source=stitchfits_affiliate',
  '[{"platform":"ajio","affiliateUrl":"https://www.ajio.com/threadline-tailored-wide-trousers/p/462981772_charcoal?utm_source=stitchfits_affiliate"},{"platform":"myntra","affiliateUrl":"https://www.myntra.com/threadline-tailored-wide-trousers/itmstitch4?affid=stitchfits"},{"platform":"amazon","affiliateUrl":"https://www.amazon.in/dp/B0STITCH04?tag=stitchfits-21"}]'::jsonb,
  array['https://images.unsplash.com/photo-1509551388413-e18d0ac5d495?w=800&q=80'],
  'https://images.unsplash.com/photo-1509551388413-e18d0ac5d495?w=800&q=80',
  89
),
(
  '00000000-0000-4000-8000-000000000005', 'prod-5',
  'Ribbed Knit Sweater',
  'Terracotta ribbed knit for foggy mornings and an office AC with no mercy.',
  'Loom & Field', 'Unisex', 'Sweaters', 'Knitwear', 'Casual',
  array['Rust', 'Terracotta'], array['S', 'M', 'L', 'XL'],
  array['ribbed', 'knit', 'sweater', 'warm', 'casual'],
  179000, 229000, 15, true, true, true,
  'https://www.myntra.com/sweaters/loom-field/ribbed-knit-sweater/17283921/buy?utm_source=stitchfits_affiliate',
  '[{"platform":"myntra","affiliateUrl":"https://www.myntra.com/sweaters/loom-field/ribbed-knit-sweater/17283921/buy?utm_source=stitchfits_affiliate"},{"platform":"ajio","affiliateUrl":"https://www.ajio.com/loom-field-ribbed-knit-sweater/p/461298452_rust?utm_source=stitchfits_affiliate"}]'::jsonb,
  array['https://images.unsplash.com/photo-1576871337622-98d48d1cf531?w=800&q=80'],
  'https://images.unsplash.com/photo-1576871337622-98d48d1cf531?w=800&q=80',
  82
),
(
  '00000000-0000-4000-8000-000000000006', 'prod-6',
  'Tailored Wool Blazer',
  'Beige wool, tailored but relaxed. The one you reach for on interview morning.',
  'Studio Atelier', 'Women', 'Outerwear', 'Blazers', 'Office',
  array['Beige', 'Camel'], array['XS', 'S', 'M', 'L'],
  array['blazer', 'wool', 'tailored', 'minimal', 'formal', 'office'],
  449000, 599000, 16, true, true, true,
  'https://www.ajio.com/studio-atelier-tailored-wool-blazer/p/462991001_beige?utm_source=stitchfits_affiliate',
  '[{"platform":"ajio","affiliateUrl":"https://www.ajio.com/studio-atelier-tailored-wool-blazer/p/462991001_beige?utm_source=stitchfits_affiliate"},{"platform":"myntra","affiliateUrl":"https://www.myntra.com/blazers/studio-atelier/tailored-wool-blazer/19283746/buy?utm_source=stitchfits_affiliate"}]'::jsonb,
  array['https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800&q=80'],
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800&q=80',
  93
),
(
  '00000000-0000-4000-8000-000000000007', 'prod-7',
  'Floral Wrap Dress',
  'Floral georgette that moves when you do, tied at the waist. Made for festive evenings and second dates.',
  'Petals & Thread', 'Women', 'Dresses', 'Wrap Dress', 'Festive',
  array['Red', 'Blush', 'Floral'], array['XS', 'S', 'M', 'L'],
  array['floral', 'wrap', 'dress', 'festive'],
  319000, 399000, 14, true, true, true,
  'https://www.myntra.com/dresses/petals-thread/floral-wrap-dress/19823412/buy?utm_source=stitchfits_affiliate',
  '[{"platform":"myntra","affiliateUrl":"https://www.myntra.com/dresses/petals-thread/floral-wrap-dress/19823412/buy?utm_source=stitchfits_affiliate"},{"platform":"ajio","affiliateUrl":"https://www.ajio.com/petals-thread-women-floral-wrap-dress/p/461239871_red?utm_source=stitchfits_affiliate"},{"platform":"amazon","affiliateUrl":"https://www.amazon.in/dp/B09STITCHFITS7?tag=stitchfits-21"},{"platform":"flipkart","affiliateUrl":"https://www.flipkart.com/petals-thread-floral-wrap-dress/p/itmstitch77?affid=stitchfits"}]'::jsonb,
  array['https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=800&q=80', 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=800&q=80'],
  'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=800&q=80',
  93
),
(
  '00000000-0000-4000-8000-000000000008', 'prod-8',
  'Chunky Knit Cardigan',
  'Chunky knit, dropped shoulders, buttons down the front. Throw it over a tee when the fan suddenly feels too much.',
  'Hearth Studio', 'Women', 'Sweaters', 'Cardigan', 'Casual',
  array['Cream', 'Oatmeal'], array['S', 'M', 'L'],
  array['cardigan', 'chunky', 'knit', 'winter', 'minimal'],
  289000, 349000, 16, true, true, true,
  'https://www.ajio.com/hearth-studio-chunky-knit-cardigan/p/461029381_cream?utm_source=stitchfits_affiliate',
  '[{"platform":"ajio","affiliateUrl":"https://www.ajio.com/hearth-studio-chunky-knit-cardigan/p/461029381_cream?utm_source=stitchfits_affiliate"},{"platform":"myntra","affiliateUrl":"https://www.myntra.com/sweaters/hearth-studio/chunky-knit-cardigan/18492019/buy?utm_source=stitchfits_affiliate"}]'::jsonb,
  array['https://images.unsplash.com/photo-1434389677669-e08b4cac3105?w=800&q=80'],
  'https://images.unsplash.com/photo-1434389677669-e08b4cac3105?w=800&q=80',
  87
),
(
  '00000000-0000-4000-8000-000000000009', 'prod-9',
  'Minimal Gold Pendant',
  'Hammered 18k gold-plated pendant on an adjustable chain. Small enough for Monday, bright enough for a wedding.',
  'Glint Jewels', 'Women', 'Accessories', 'Jewelry', 'Festive',
  array['Gold'], array['One Size'],
  array['jewelry', 'pendant', 'minimal', 'gold', 'festive'],
  149000, 199000, 30, true, true, true,
  'https://www.myntra.com/jewelry/glint-jewels/minimal-gold-pendant/17392810/buy?utm_source=stitchfits_affiliate',
  '[{"platform":"myntra","affiliateUrl":"https://www.myntra.com/jewelry/glint-jewels/minimal-gold-pendant/17392810/buy?utm_source=stitchfits_affiliate"},{"platform":"amazon","affiliateUrl":"https://www.amazon.in/dp/B08PENDANTGOLD?tag=stitchfits-21"}]'::jsonb,
  array['https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=800&q=80', 'https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?w=800&q=80'],
  'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=800&q=80',
  90
),
(
  '00000000-0000-4000-8000-000000000010', 'prod-10',
  'White Leather Sneakers',
  'Clean white leather on cushioned soles. From the metro stairs to the weekend plan.',
  'Stride Co', 'Unisex', 'Footwear', 'Sneakers', 'Casual',
  array['White'], array['UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10'],
  array['sneakers', 'leather', 'white', 'minimal', 'streetwear'],
  399000, 499000, 22, true, true, true,
  'https://www.ajio.com/stride-co-white-leather-sneakers/p/461998231_white?utm_source=stitchfits_affiliate',
  '[{"platform":"ajio","affiliateUrl":"https://www.ajio.com/stride-co-white-leather-sneakers/p/461998231_white?utm_source=stitchfits_affiliate"},{"platform":"myntra","affiliateUrl":"https://www.myntra.com/shoes/stride-co/white-leather-sneakers/19382019/buy?utm_source=stitchfits_affiliate"},{"platform":"flipkart","affiliateUrl":"https://www.flipkart.com/stride-co-white-sneakers/p/itmsneaker10?affid=stitchfits"}]'::jsonb,
  array['https://images.unsplash.com/photo-1549298916-b41d501d3772?w=800&q=80', 'https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?w=800&q=80'],
  'https://images.unsplash.com/photo-1549298916-b41d501d3772?w=800&q=80',
  91
),
(
  '00000000-0000-4000-8000-000000000011', 'prod-11',
  'Abstract Silk Scarf',
  'Printed silk in teal and more. Knot it at your neck or let it trail from your bag.',
  'Weave House', 'Women', 'Accessories', 'Scarves', 'Casual',
  array['Teal', 'Multi'], array['One Size'],
  array['silk', 'scarf', 'abstract', 'accessory'],
  99000, 149000, 25, true, true, true,
  'https://www.myntra.com/accessories/weave-house/abstract-silk-scarf/18293849/buy?utm_source=stitchfits_affiliate',
  '[{"platform":"myntra","affiliateUrl":"https://www.myntra.com/accessories/weave-house/abstract-silk-scarf/18293849/buy?utm_source=stitchfits_affiliate"},{"platform":"ajio","affiliateUrl":"https://www.ajio.com/weave-house-abstract-silk-scarf/p/461298371_teal?utm_source=stitchfits_affiliate"}]'::jsonb,
  array['https://images.unsplash.com/photo-1601924994987-69e26d50dc26?w=800&q=80', 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=800&q=80'],
  'https://images.unsplash.com/photo-1601924994987-69e26d50dc26?w=800&q=80',
  80
),
(
  '00000000-0000-4000-8000-000000000012', 'prod-12',
  'Silk Satin Slip Dress',
  'Champagne silk, fine straps, liquid drape. For the night that ends with photos.',
  'Aura Studio', 'Women', 'Dresses', 'Slip Dress', 'Party',
  array['Champagne', 'Ivory'], array['XS', 'S', 'M', 'L'],
  array['silk', 'satin', 'slip dress', 'minimal', 'date night', 'party'],
  369000, 459000, 19, true, true, true,
  'https://www.myntra.com/dresses/aura-studio/silk-satin-slip-dress/20192834/buy?utm_source=stitchfits_affiliate',
  '[{"platform":"myntra","affiliateUrl":"https://www.myntra.com/dresses/aura-studio/silk-satin-slip-dress/20192834/buy?utm_source=stitchfits_affiliate"},{"platform":"ajio","affiliateUrl":"https://www.ajio.com/aura-studio-silk-satin-slip-dress/p/461982734_champagne?utm_source=stitchfits_affiliate"}]'::jsonb,
  array['https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=800&q=80'],
  'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=800&q=80',
  86
),
(
  '00000000-0000-4000-8000-000000000013', 'prod-13',
  'Mandarin Collar Cotton Shirt',
  'Long-staple cotton with a mandarin collar. No tie, no fuss, still the best dressed at the dinner table.',
  'Vastra Loom', 'Men', 'Shirts', 'Band Collar', 'Festive',
  array['Ivory', 'Beige'], array['S', 'M', 'L', 'XL'],
  array['cotton', 'mandarin', 'shirt', 'festive', 'minimal'],
  219000, 289000, 20, true, true, true,
  'https://www.myntra.com/shirts/vastra-loom/mandarin-collar-cotton-shirt/21093811/buy?utm_source=stitchfits_affiliate',
  '[{"platform":"myntra","affiliateUrl":"https://www.myntra.com/shirts/vastra-loom/mandarin-collar-cotton-shirt/21093811/buy?utm_source=stitchfits_affiliate"},{"platform":"ajio","affiliateUrl":"https://www.ajio.com/vastra-loom-mandarin-cotton-shirt/p/463110291_ivory?utm_source=stitchfits_affiliate"}]'::jsonb,
  array['https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?w=800&q=80'],
  'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?w=800&q=80',
  91
),
(
  '00000000-0000-4000-8000-000000000014', 'prod-14',
  'Heavyweight Supima Crew Tee',
  '240 GSM combed Supima with a collar that refuses to sag.',
  'Kora Basics', 'Men', 'T-Shirts', 'Crewneck', 'Casual',
  array['Black', 'White'], array['XS', 'S', 'M', 'L', 'XL'],
  array['supima', 't-shirt', 'minimal', 'casual', 'streetwear'],
  129000, 169000, 32, true, true, true,
  'https://www.ajio.com/kora-basics-supima-crew-tee/p/463190221_black?utm_source=stitchfits_affiliate',
  '[{"platform":"ajio","affiliateUrl":"https://www.ajio.com/kora-basics-supima-crew-tee/p/463190221_black?utm_source=stitchfits_affiliate"},{"platform":"amazon","affiliateUrl":"https://www.amazon.in/dp/B09SUPIMACREW?tag=stitchfits-21"}]'::jsonb,
  array['https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=800&q=80', 'https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?w=800&q=80'],
  'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=800&q=80',
  89
),
(
  '00000000-0000-4000-8000-000000000015', 'prod-15',
  'Pleated Relaxed Wool Trousers',
  'Single pleat, wool-blend twill, gently tapered. Office at ten, reception at eight.',
  'Threadline', 'Men', 'Trousers', 'Tailored', 'Office',
  array['Charcoal', 'Black'], array['S', 'M', 'L', 'XL', '30', '32', '34'],
  array['trousers', 'pleated', 'office', 'formal', 'minimal'],
  299000, 389000, 18, true, true, true,
  'https://www.myntra.com/trousers/threadline/pleated-relaxed-wool-trousers/21400912/buy?utm_source=stitchfits_affiliate',
  '[{"platform":"myntra","affiliateUrl":"https://www.myntra.com/trousers/threadline/pleated-relaxed-wool-trousers/21400912/buy?utm_source=stitchfits_affiliate"},{"platform":"ajio","affiliateUrl":"https://www.ajio.com/threadline-mens-pleated-trousers/p/463201881_charcoal?utm_source=stitchfits_affiliate"}]'::jsonb,
  array['https://images.unsplash.com/photo-1473966968600-fa801b869a1a?w=800&q=80'],
  'https://images.unsplash.com/photo-1473966968600-fa801b869a1a?w=800&q=80',
  90
),
(
  '00000000-0000-4000-8000-000000000016', 'prod-16',
  'Structured Twill Overshirt',
  'Brushed cotton twill with utility attitude. Layer it for the window seat and the hill-station evening.',
  'Cobalt & Co', 'Men', 'Outerwear', 'Overshirt', 'Travel',
  array['Olive', 'Charcoal'], array['S', 'M', 'L', 'XL'],
  array['overshirt', 'jacket', 'travel', 'streetwear', 'minimal'],
  349000, 449000, 14, true, true, true,
  'https://www.ajio.com/cobalt-co-structured-twill-overshirt/p/463310442_olive?utm_source=stitchfits_affiliate',
  '[{"platform":"ajio","affiliateUrl":"https://www.ajio.com/cobalt-co-structured-twill-overshirt/p/463310442_olive?utm_source=stitchfits_affiliate"},{"platform":"flipkart","affiliateUrl":"https://www.flipkart.com/cobalt-co-twill-overshirt/p/itmovershirt16?affid=stitchfits"}]'::jsonb,
  array['https://images.unsplash.com/photo-1591047139829-d91aecb6caea?w=800&q=80', 'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=800&q=80'],
  'https://images.unsplash.com/photo-1591047139829-d91aecb6caea?w=800&q=80',
  87
),
(
  '00000000-0000-4000-8000-000000000017', 'prod-17',
  'Merino Knit Polo Sweater',
  'Fine-gauge merino, open collar, ribbed cuffs. Looks like effort, feels like a T-shirt day.',
  'Loom & Field', 'Men', 'Sweaters', 'Knit Polo', 'Date night',
  array['Navy', 'Cream'], array['S', 'M', 'L', 'XL'],
  array['sweater', 'merino', 'knit', 'date night', 'minimal'],
  269000, 349000, 15, true, true, true,
  'https://www.myntra.com/sweaters/loom-field/merino-knit-polo/21499821/buy?utm_source=stitchfits_affiliate',
  '[{"platform":"myntra","affiliateUrl":"https://www.myntra.com/sweaters/loom-field/merino-knit-polo/21499821/buy?utm_source=stitchfits_affiliate"},{"platform":"amazon","affiliateUrl":"https://www.amazon.in/dp/B09MERINOPOLO?tag=stitchfits-21"}]'::jsonb,
  array['https://images.unsplash.com/photo-1617137984095-74e4e5e3613f?w=800&q=80'],
  'https://images.unsplash.com/photo-1617137984095-74e4e5e3613f?w=800&q=80',
  88
),
(
  '00000000-0000-4000-8000-000000000018', 'prod-18',
  'Hand-Stitched Suede Loafers',
  'Brown suede penny loafers with leather insoles. They make tailored trousers look intentional.',
  'Stride Co', 'Men', 'Footwear', 'Loafers', 'Party',
  array['Brown', 'Tan'], array['UK 7', 'UK 8', 'UK 9', 'UK 10'],
  array['loafers', 'suede', 'party', 'formal', 'footwear'],
  449000, 569000, 12, true, true, true,
  'https://www.ajio.com/stride-co-suede-loafers/p/463489012_brown?utm_source=stitchfits_affiliate',
  '[{"platform":"ajio","affiliateUrl":"https://www.ajio.com/stride-co-suede-loafers/p/463489012_brown?utm_source=stitchfits_affiliate"},{"platform":"myntra","affiliateUrl":"https://www.myntra.com/casual-shoes/stride-co/suede-loafers/21588901/buy?utm_source=stitchfits_affiliate"}]'::jsonb,
  array['https://images.unsplash.com/photo-1533867617858-e7b97e060509?w=800&q=80'],
  'https://images.unsplash.com/photo-1533867617858-e7b97e060509?w=800&q=80',
  86
),
(
  '00000000-0000-4000-8000-000000000019', 'look-corset-1',
  'Sculpted Strapless Corset',
  'Black, strapless, softly boned. Holds its shape long after the cake is cut.',
  'Atelier Noir', 'Women', 'Tops', 'Corsets', 'Party',
  array['Black'], array['XS', 'S', 'M', 'L'],
  array['corset', 'strapless', 'sweetheart', 'evening', 'genz', 'party'],
  289000, 379000, 15, true, true, true,
  'https://www.ajio.com/atelier-noir-sculpted-corset/p/461234891_black?utm_source=stitchfits_affiliate',
  '[{"platform":"ajio","affiliateUrl":"https://www.ajio.com/atelier-noir-sculpted-corset/p/461234891_black?utm_source=stitchfits_affiliate"}]'::jsonb,
  array['/images/look-item-corset.jpg', '/images/shop-the-look-v3.jpg'],
  '/images/look-item-corset.jpg',
  98
),
(
  '00000000-0000-4000-8000-000000000020', 'look-trousers-1',
  'Fluid Wide-Leg Trousers',
  'High waist, sharp pleats, and a charcoal leg that swishes when you walk in.',
  'Threadline', 'Women', 'Trousers', 'Wide Leg', 'Party',
  array['Charcoal'], array['26', '28', '30', '32'],
  array['wide leg', 'tailored', 'charcoal', 'pleated', 'belted'],
  249000, 329000, 22, true, true, true,
  'https://www.myntra.com/trousers/threadline-fluid-wide-leg-trousers/19283741/buy?utm_source=stitchfits_affiliate',
  '[{"platform":"myntra","affiliateUrl":"https://www.myntra.com/trousers/threadline-fluid-wide-leg-trousers/19283741/buy?utm_source=stitchfits_affiliate"}]'::jsonb,
  array['/images/look-item-trousers.jpg'],
  '/images/look-item-trousers.jpg',
  95
),
(
  '00000000-0000-4000-8000-000000000021', 'look-bag-1',
  'Petite Leather Shoulder Bag',
  'Small black leather, gold chain. Phone, keys, cards, and nothing you will regret carrying.',
  'Marrow Goods', 'Women', 'Accessories', 'Bags', 'Party',
  array['Noir'], array['One Size'],
  array['shoulder bag', 'leather', 'gold chain', 'minimal'],
  349000, 449000, 14, true, true, true,
  'https://www.amazon.in/dp/B08LEATHERBAG1?tag=stitchfits-21',
  '[{"platform":"amazon","affiliateUrl":"https://www.amazon.in/dp/B08LEATHERBAG1?tag=stitchfits-21"},{"platform":"ajio","affiliateUrl":"https://www.ajio.com/marrow-goods-shoulder-bag/p/itmstitchbag1?affid=stitchfits"}]'::jsonb,
  array['/images/look-item-bag.jpg'],
  '/images/look-item-bag.jpg',
  93
),
(
  '00000000-0000-4000-8000-000000000022', 'look-blazer-2',
  'Tailored Linen Blazer',
  'Pure European linen, notched lapels, single-breasted. Throw it over a tee and look like you planned it.',
  'Cobalt & Co', 'Women', 'Outerwear', 'Blazers', 'Casual',
  array['Beige', 'Natural Beige'], array['XS', 'S', 'M', 'L'],
  array['linen', 'blazer', 'tailored', 'summer'],
  449000, 599000, 12, true, true, true,
  'https://www.ajio.com/cobalt-co-beige-linen-blazer/p/461829023_beige?utm_source=stitchfits_affiliate',
  '[{"platform":"ajio","affiliateUrl":"https://www.ajio.com/cobalt-co-beige-linen-blazer/p/461829023_beige?utm_source=stitchfits_affiliate"}]'::jsonb,
  array['/images/look-item-blazer.jpg'],
  '/images/look-item-blazer.jpg',
  94
),
(
  '00000000-0000-4000-8000-000000000023', 'look-halter-3',
  'Silk Satin Halter Top',
  'Chocolate silk satin with a halter neck. Shoulders out, candlelight on.',
  'Atelier Noir', 'Women', 'Tops', 'Halter', 'Date night',
  array['Brown', 'Espresso Brown'], array['XS', 'S', 'M', 'L'],
  array['silk', 'satin', 'halter', 'evening', 'date night'],
  249000, 349000, 18, true, true, true,
  'https://www.myntra.com/tops/atelier-noir/satin-halter-top/19827361/buy?utm_source=stitchfits_affiliate',
  '[{"platform":"myntra","affiliateUrl":"https://www.myntra.com/tops/atelier-noir/satin-halter-top/19827361/buy?utm_source=stitchfits_affiliate"}]'::jsonb,
  array['/images/look-item-halter.jpg'],
  '/images/look-item-halter.jpg',
  96
),
(
  '00000000-0000-4000-8000-000000000024', 'look-trousers-3',
  'Ivory Tailored Palazzo',
  'Crisp ivory, wide from the hip. Every step looks a little slower and a lot grander.',
  'Threadline', 'Women', 'Trousers', 'Palazzo', 'Date night',
  array['Ivory'], array['26', '28', '30', '32'],
  array['tailored', 'ivory', 'palazzo', 'wide leg'],
  289000, 379000, 19, true, true, true,
  'https://www.ajio.com/threadline-ivory-wide-leg-palazzo/p/462981992_ivory?utm_source=stitchfits_affiliate',
  '[{"platform":"ajio","affiliateUrl":"https://www.ajio.com/threadline-ivory-wide-leg-palazzo/p/462981992_ivory?utm_source=stitchfits_affiliate"}]'::jsonb,
  array['/images/look-item-ivory-trousers.jpg'],
  '/images/look-item-ivory-trousers.jpg',
  93
),
(
  '00000000-0000-4000-8000-000000000025', 'look-clutch-3',
  'Woven Leather Clutch',
  'Handwoven brown leather with a metal lock. Fits under your arm, gets noticed across the table.',
  'Marrow Goods', 'Women', 'Accessories', 'Bags', 'Date night',
  array['Brown', 'Espresso'], array['One Size'],
  array['woven', 'clutch', 'leather', 'intrecciato'],
  289000, 399000, 14, true, true, true,
  'https://www.flipkart.com/marrow-goods-woven-clutch/p/itmstitchclutch3?affid=stitchfits',
  '[{"platform":"flipkart","affiliateUrl":"https://www.flipkart.com/marrow-goods-woven-clutch/p/itmstitchclutch3?affid=stitchfits"}]'::jsonb,
  array['/images/look-item-clutch.jpg'],
  '/images/look-item-clutch.jpg',
  92
)
on conflict (id) do nothing;

insert into public.curated_looks (
  id, slug, tag, title, occasion, description, editorial_notes, styling_tips,
  model_image, images, model_alt, tags, items, is_available
) values
(
  '00000000-0000-4000-9000-000000000001', 'look-after-dark',
  'Look 01 · Party Wear', 'Black Corset Look', 'Party',
  'Black strapless corset, charcoal wide-leg trousers and a compact shoulder bag.',
  'The birthday dinner that turns into a dance floor. You will not want to go home to change.',
  array['Drape an oversized blazer over your shoulders if it turns chilly.','Block heels for height, flat loafers for a long night.','Finish with a fine gold necklace or hoops.'],
  '/images/shop-the-look-v3.jpg', array['/images/shop-the-look-v3.jpg', '/images/look-item-corset.jpg'],
  'Model wearing sculpted black corset and charcoal wide-leg trousers',
  array['corset', 'evening', 'noir', 'party', 'trousers', 'tailoring', 'strapless'],
  '[{"productId":"00000000-0000-4000-8000-000000000019","slug":"look-corset-1","label":"Sculpted Corset","tag":"Top"},{"productId":"00000000-0000-4000-8000-000000000020","slug":"look-trousers-1","label":"Fluid Trousers","tag":"Bottom"},{"productId":"00000000-0000-4000-8000-000000000021","slug":"look-bag-1","label":"Leather Shoulder Bag","tag":"Bag"}]'::jsonb,
  true
),
(
  '00000000-0000-4000-9000-000000000002', 'look-sunlit-atelier',
  'Look 02 · Everyday Casual', 'Beige Linen Look', 'Casual',
  'Beige linen blazer, pleated cream midi skirt and a cognac leather tote.',
  'Brunch ran till 4? Push up the sleeves, let the pleats swing, order the second cold coffee.',
  array['Push the blazer sleeves to the elbow.','Try leather slides, juttis or neutral sandals.','Add a small pendant and stop there.'],
  '/images/shop-the-look.jpg', array['/images/shop-the-look.jpg', '/images/look-item-blazer.jpg'],
  'Model wearing tailored beige linen blazer and cream pleated skirt',
  array['linen', 'blazer', 'skirt', 'pleated', 'summer', 'casual', 'resort'],
  '[{"productId":"00000000-0000-4000-8000-000000000022","slug":"look-blazer-2","label":"Linen Blazer","tag":"Layer"},{"productId":"00000000-0000-4000-8000-000000000001","slug":"prod-1","label":"Pleated Midi Skirt","tag":"Bottom"},{"productId":"00000000-0000-4000-8000-000000000003","slug":"prod-3","label":"Structured Handbag","tag":"Bag"}]'::jsonb,
  true
),
(
  '00000000-0000-4000-9000-000000000003', 'look-penthouse-minimal',
  'Look 03 · Date Night', 'Satin Dinner Look', 'Date night',
  'Chocolate satin halter, ivory palazzo trousers and a woven clutch.',
  'A rooftop table, a slow dinner, and nowhere else to be.',
  array['A low bun or soft waves lets the halter neckline show.','Keep jewellery to gold hoops and thin rings.','Strappy heels or wedges both work.'],
  '/images/shop-the-look-3.jpg', array['/images/shop-the-look-3.jpg', '/images/look-item-halter.jpg'],
  'Model wearing chocolate silk halter top and ivory wide-leg trousers',
  array['silk', 'satin', 'halter', 'ivory', 'palazzo', 'evening', 'dinner'],
  '[{"productId":"00000000-0000-4000-8000-000000000023","slug":"look-halter-3","label":"Silk Satin Halter","tag":"Top"},{"productId":"00000000-0000-4000-8000-000000000024","slug":"look-trousers-3","label":"Ivory Palazzo","tag":"Bottom"},{"productId":"00000000-0000-4000-8000-000000000025","slug":"look-clutch-3","label":"Woven Clutch","tag":"Bag"}]'::jsonb,
  true
),
(
  '00000000-0000-4000-9000-000000000004', 'look-city-tailored',
  'Look 04 · Office Wear', 'Formal Office Look', 'Office',
  'Tailored wool blazer, charcoal wide-leg trousers and a leather laptop tote.',
  'Presentation at eleven, team dinner at eight. One outfit, no wardrobe panic.',
  array['Fasten only the centre button for a clean line.','Pointed flats or block heels finish it.','Let the tote carry the laptop so your hands stay free.'],
  '/images/hero-model-v2.jpg', array['/images/hero-model-v2.jpg'],
  'Model wearing tailored wool blazer and charcoal wide-leg trousers',
  array['office', 'blazer', 'tailored', 'trousers', 'workwear', 'minimal'],
  '[{"productId":"00000000-0000-4000-8000-000000000006","slug":"prod-6","label":"Tailored Blazer","tag":"Layer"},{"productId":"00000000-0000-4000-8000-000000000004","slug":"prod-4","label":"Wide Trousers","tag":"Bottom"},{"productId":"00000000-0000-4000-8000-000000000003","slug":"prod-3","label":"Leather Tote","tag":"Bag"}]'::jsonb,
  true
),
(
  '00000000-0000-4000-9000-000000000005', 'look-summer-soiree',
  'Look 05 · Festive & Wedding', 'Festive Red Look', 'Festive',
  'Red wrap dress, gold pendant and a small black bag.',
  'Diyas lit, relatives arriving, someone already asking for a group photo. You are ready.',
  array['Tie the waist at its narrowest point.','Metallic sandals or festive juttis suit it.','Bring out jhumkas or a statement cuff for the big night.'],
  'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=1000&q=85', array['https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=1000&q=85', 'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=800&q=80'],
  'Model wearing red wrap dress with cinched belt',
  array['dress', 'festive', 'date night', 'wrap', 'vibrant'],
  '[{"productId":"00000000-0000-4000-8000-000000000007","slug":"prod-7","label":"Wrap Dress","tag":"Dress"},{"productId":"00000000-0000-4000-8000-000000000009","slug":"prod-9","label":"Gold Pendant","tag":"Jewelry"},{"productId":"00000000-0000-4000-8000-000000000021","slug":"look-bag-1","label":"Leather Bag","tag":"Bag"}]'::jsonb,
  true
)
on conflict (id) do nothing;

-- ===== PART 2: UPDATE already-seeded rows =====
begin;

-- 1. Product copy
update public.products p set description = v.d
from (values
  ('01', 'Accordion pleats and a soft stretch waistband. Tuck in a shirt, add a blazer, or keep it simple with a fitted top.'),
  ('02', 'Pure linen, cut loose. Built for the walk to class when the sun is not negotiating.'),
  ('03', 'Full-grain cognac leather with a laptop sleeve inside. Your charger, your notes and your lunch all get a seat.'),
  ('04', 'High waist, front pleats, wide charcoal leg. Sharp enough for the review meeting, easy enough for dinner after.'),
  ('05', 'Terracotta ribbed knit for foggy mornings and an office AC with no mercy.'),
  ('06', 'Beige wool, tailored but relaxed. The one you reach for on interview morning.'),
  ('07', 'Floral georgette that moves when you do, tied at the waist. Made for festive evenings and second dates.'),
  ('08', 'Chunky knit, dropped shoulders, buttons down the front. Throw it over a tee when the fan suddenly feels too much.'),
  ('09', 'Hammered 18k gold-plated pendant on an adjustable chain. Small enough for Monday, bright enough for a wedding.'),
  ('10', 'Clean white leather on cushioned soles. From the metro stairs to the weekend plan.'),
  ('11', 'Printed silk in teal and more. Knot it at your neck or let it trail from your bag.'),
  ('12', 'Champagne silk, fine straps, liquid drape. For the night that ends with photos.'),
  ('13', 'Long-staple cotton with a mandarin collar. No tie, no fuss, still the best dressed at the dinner table.'),
  ('14', '240 GSM combed Supima with a collar that refuses to sag.'),
  ('15', 'Single pleat, wool-blend twill, gently tapered. Office at ten, reception at eight.'),
  ('16', 'Brushed cotton twill with utility attitude. Layer it for the window seat and the hill-station evening.'),
  ('17', 'Fine-gauge merino, open collar, ribbed cuffs. Looks like effort, feels like a T-shirt day.'),
  ('18', 'Brown suede penny loafers with leather insoles. They make tailored trousers look intentional.'),
  ('19', 'Black, strapless, softly boned. Holds its shape long after the cake is cut.'),
  ('20', 'High waist, sharp pleats, and a charcoal leg that swishes when you walk in.'),
  ('21', 'Small black leather, gold chain. Phone, keys, cards, and nothing you will regret carrying.'),
  ('22', 'Pure European linen, notched lapels, single-breasted. Throw it over a tee and look like you planned it.'),
  ('23', 'Chocolate silk satin with a halter neck. Shoulders out, candlelight on.'),
  ('24', 'Crisp ivory, wide from the hip. Every step looks a little slower and a lot grander.'),
  ('25', 'Handwoven brown leather with a metal lock. Fits under your arm, gets noticed across the table.')
) as v(n, d)
where p.id = ('00000000-0000-4000-8000-0000000000' || v.n)::uuid;

-- 2. Look copy: description = what you wear, editorial_notes = when you wear it
update public.curated_looks l
set description = v.d, editorial_notes = v.e, styling_tips = v.t
from (values
  ('look-after-dark',
   'Black strapless corset, charcoal wide-leg trousers and a compact shoulder bag.',
   'The birthday dinner that turns into a dance floor. You will not want to go home to change.',
   array['Drape an oversized blazer over your shoulders if it turns chilly.','Block heels for height, flat loafers for a long night.','Finish with a fine gold necklace or hoops.']),
  ('look-sunlit-atelier',
   'Beige linen blazer, pleated cream midi skirt and a cognac leather tote.',
   'Brunch ran till 4? Push up the sleeves, let the pleats swing, order the second cold coffee.',
   array['Push the blazer sleeves to the elbow.','Try leather slides, juttis or neutral sandals.','Add a small pendant and stop there.']),
  ('look-penthouse-minimal',
   'Chocolate satin halter, ivory palazzo trousers and a woven clutch.',
   'A rooftop table, a slow dinner, and nowhere else to be.',
   array['A low bun or soft waves lets the halter neckline show.','Keep jewellery to gold hoops and thin rings.','Strappy heels or wedges both work.']),
  ('look-city-tailored',
   'Tailored wool blazer, charcoal wide-leg trousers and a leather laptop tote.',
   'Presentation at eleven, team dinner at eight. One outfit, no wardrobe panic.',
   array['Fasten only the centre button for a clean line.','Pointed flats or block heels finish it.','Let the tote carry the laptop so your hands stay free.']),
  ('look-summer-soiree',
   'Red wrap dress, gold pendant and a small black bag.',
   'Diyas lit, relatives arriving, someone already asking for a group photo. You are ready.',
   array['Tie the waist at its narrowest point.','Metallic sandals or festive juttis suit it.','Bring out jhumkas or a statement cuff for the big night.'])
) as v(slug, d, e, t)
where l.slug = v.slug;

-- 3. Data mismatches
update public.curated_looks set occasion = 'Date night' where slug = 'look-penthouse-minimal';

update public.curated_looks
set model_alt = 'Model wearing tailored wool blazer and charcoal wide-leg trousers',
    images = array['/images/hero-model-v2.jpg']
where slug = 'look-city-tailored';

update public.products
set sizes = array['UK 6','UK 7','UK 8','UK 9','UK 10']
where id = '00000000-0000-4000-8000-000000000010';

-- 4. Duplicate / wrong images
update public.products p
set image_urls = v.imgs, thumbnail_url = v.imgs[1]
from (
  select n, array(select case when x like '/%' then x
           else 'https://images.unsplash.com/photo-' || x || '?w=800&q=80' end
         from unnest(ids) with ordinality as u(x, i) order by i) as imgs
  from (values
    ('02', array['1596755094514-f87e34085b2c']),
    ('04', array['1509551388413-e18d0ac5d495']),
    ('05', array['1576871337622-98d48d1cf531']),
    ('06', array['1534528741775-53994a69daeb']),
    ('08', array['1434389677669-e08b4cac3105']),
    ('12', array['1515886657613-9f3515b0c78f']),
    ('13', array['1602810318383-e386cc2a3ccf']),
    ('15', array['1473966968600-fa801b869a1a']),
    ('17', array['1617137984095-74e4e5e3613f']),
    ('20', array['/images/look-item-trousers.jpg']),
    ('21', array['/images/look-item-bag.jpg'])
  ) as s(n, ids)
) as v
where p.id = ('00000000-0000-4000-8000-0000000000' || v.n)::uuid;

commit;

-- Check: should return 0 rows
select img, count(*), array_agg(slug) as products
from public.products, unnest(image_urls) as img
group by img
having count(*) > 1;