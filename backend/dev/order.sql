-- Local development only: a paid order to play with (VS Code task "backend: add a test order").
WITH new_order AS (
  INSERT INTO orders (id, stripe_session_id, stripe_payment_intent_id, account_email, email, customer_name, phone, shipping_line1,
    shipping_postal_code, shipping_city, shipping_country, subtotal_cents, shipping_cents, total_cents, currency)
  SELECT id, 'cs_dev_' || id, 'pi_dev_' || id, 'camille@example.test', 'camille@example.test', 'Camille Durand', '+33612345678',
    '1 rue de l’Essai', '06000', 'Nice', 'FR', 7980, 490, 8470, 'eur'
  FROM (SELECT gen_random_uuid() AS id) made
  RETURNING id, number
), items AS (
  INSERT INTO order_items (order_id, product_slug, color_id, name, unit_cents, quantity)
  SELECT id, 'le-halo', 'rose', 'Le Halo — Rose poudré', 3990, 2 FROM new_order
), events AS (
  INSERT INTO order_events (order_id, status) SELECT id, 'paid' FROM new_order
)
SELECT number, id FROM new_order;
