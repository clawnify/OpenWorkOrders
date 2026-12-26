-- Made-up orders for the demo of a small metalworking shop. Dates count from
-- the day the demo is loaded, so it never looks out of date.
INSERT OR IGNORE INTO settings (id) VALUES (1);
-- The tablet link is fixed here so the demo's screenshots can open it. A real
-- install makes its own, at random, from the Tablet page.
INSERT OR REPLACE INTO settings (id, company, language, reading_notes, floor_token, floor_token_at) VALUES
 (1, 'Valdora Metalworks', 'en',
  'Our own order number is stamped or handwritten in the top right corner. Codes starting with NV are the customer''s, not ours.',
  'demo-shop-floor', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-30 days'));

INSERT INTO orders (id, customer, title, our_number, customer_number, due_date, notes, status, closing_note, created_at, updated_at, started_at, completed_at) VALUES
 ('ord-2041', 'Nordvik Marine', 'Vessel refit, hull 212', '2041', 'NM-0774', date('now', '-2 days'), 'Bag each piece and label it with the customer''s part number.', 'in_progress', '', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-9 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-3 hours'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-3 days'), NULL),
 ('ord-2044', 'Torrefiore Plants', 'Line 3 extension', '2044', '4500081277', date('now', '+1 day'), 'Paint RAL 7016, brackets only.', 'in_progress', '', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-7 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-50 minutes'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 days'), NULL),
 ('ord-2047', 'Rondine Pumps', '', '2047', '91', date('now'), '', 'in_progress', '', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-5 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-20 minutes'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-4 hours'), NULL),
 ('ord-2045', 'Halden Rail', 'Depot doors', '2045', 'PO 66120', date('now', '-1 day'), '', 'todo', '', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-6 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-6 days'), NULL, NULL),
 ('ord-2048', 'Belmare Yards', 'Pontoon B', '2048', '2026/118', date('now', '+2 days'), 'Certificate 3.1 with the delivery.', 'todo', '', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-4 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-4 days'), NULL, NULL),
 ('ord-2050', 'Aldwin Conveyors', 'Packing hall', '2050', 'AC-3391', date('now', '+5 days'), '', 'todo', '', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-2 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-2 days'), NULL, NULL),
 ('ord-2051', 'Nordvik Marine', 'Spare parts', '2051', 'NM-0781', date('now', '+9 days'), '', 'todo', '', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 days'), NULL, NULL),
 ('ord-2052', 'Quarrymill Machines', 'Prototype frame', '2052', '', NULL, 'Call Marta before cutting: the drawing may change.', 'todo', '', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-3 hours'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-3 hours'), NULL, NULL),
 ('ord-2039', 'Halden Rail', 'Platform 4', '2039', 'PO 66087', date('now', '+1 day'), '', 'done', 'Two brackets had a burr, cleaned up. Pallet is by door 2.', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-10 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-2 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
 ('ord-2042', 'Belmare Yards', 'Pontoon A', '2042', '2026/111', date('now'), '', 'done', '', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-9 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-2 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
 ('ord-2036', 'Aldwin Conveyors', 'Roller supports', '2036', 'AC-3350', date('now', '-4 days'), '', 'done', '4 supports short of tube, finished with new stock.', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-16 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-4 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-8 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-4 days')),
 ('ord-2033', 'Torrefiore Plants', 'Line 2 service', '2033', '4500080915', date('now', '-7 days'), '', 'done', '', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-20 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-8 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-12 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-8 days'));

INSERT INTO items (id, order_id, position, code, description, quantity, unit, done_quantity, due_date, status) VALUES
 ('it-2041-1', 'ord-2041', 1, 'BRK-440-SS', 'Mounting bracket, 316 stainless', 24, 'pcs', 24, NULL, 'done'),
 ('it-2041-2', 'ord-2041', 2, 'BRK-440-SS-L', 'Mounting bracket, left hand', 24, 'pcs', 15, NULL, 'in_progress'),
 ('it-2041-3', 'ord-2041', 3, 'SHF-12.7x310', 'Drive shaft 12.7 mm, h6', 1150, 'pcs', 0, date('now', '+6 days'), 'todo'),
 ('it-2041-4', 'ord-2041', 4, 'GSK-07', 'Gasket set', 8, 'set', 0, NULL, 'todo'),
 ('it-2044-1', 'ord-2044', 1, 'FLG-0125/A', 'Blank flange DN125 PN16, S235JR', 1200, 'pcs', 700, NULL, 'in_progress'),
 ('it-2044-2', 'ord-2044', 2, 'FLG-0150/A', 'Blank flange DN150 PN16, S235JR', 850, 'pcs', 0, NULL, 'todo'),
 ('it-2044-3', 'ord-2044', 3, 'ST.0042.07', 'L bracket 80 x 80 x 6, galvanised', 36, 'pcs', 36, NULL, 'done'),
 ('it-2044-4', 'ord-2044', 4, 'TB-60.3x2.9', 'Round tube cut to 2450 mm', 122.5, 'm', 0, date('now', '+12 days'), 'todo'),
 ('it-2044-5', 'ord-2044', 5, 'PR 008-B', 'Turned pin 20 x 145, C45', 400, 'pcs', 400, NULL, 'done'),
 ('it-2047-1', 'ord-2047', 1, 'AV-1077', 'Splined shaft Z18, 420 mm', 40, 'pcs', 32, NULL, 'in_progress'),
 ('it-2047-2', 'ord-2047', 2, 'AV-1078', 'Splined shaft Z18, 560 mm', 12, 'pcs', 12, NULL, 'done'),
 ('it-2047-3', 'ord-2047', 3, 'PL-220.5', 'Drilled plate 220 x 90 x 5', 130, 'pcs', 0, NULL, 'todo'),
 ('it-2045-1', 'ord-2045', 1, 'HNG-210', 'Heavy hinge, welded', 48, 'pcs', 0, NULL, 'todo'),
 ('it-2045-2', 'ord-2045', 2, 'LCK-15R', 'Lock plate, right hand', 24, 'pcs', 0, NULL, 'todo'),
 ('it-2048-1', 'ord-2048', 1, 'FRM-880', 'Welded frame 880 x 600', 6, 'pcs', 0, NULL, 'todo'),
 ('it-2048-2', 'ord-2048', 2, 'GRT-30x3', 'Grating panel, galvanised', 18, 'pcs', 0, NULL, 'todo'),
 ('it-2048-3', 'ord-2048', 3, 'BT-M16x60', 'Bolt M16 x 60, class 8.8', 144, 'pcs', 0, NULL, 'todo'),
 ('it-2050-1', 'ord-2050', 1, 'RS-50.200', 'Roller support, 50 mm', 64, 'pcs', 0, NULL, 'todo'),
 ('it-2050-2', 'ord-2050', 2, 'SP-14', 'Spacer ring', 128, 'pcs', 0, NULL, 'todo'),
 ('it-2051-1', 'ord-2051', 1, 'GSK-07', 'Gasket set', 20, 'set', 0, NULL, 'todo'),
 ('it-2052-1', 'ord-2052', 1, 'FRM-P1', 'Prototype frame, drawing rev. 2', 1, 'pcs', 0, NULL, 'todo'),
 ('it-2039-1', 'ord-2039', 1, 'BRK-220', 'Bracket 220, painted', 60, 'pcs', 60, NULL, 'done'),
 ('it-2042-1', 'ord-2042', 1, 'FRM-880', 'Welded frame 880 x 600', 6, 'pcs', 6, NULL, 'done'),
 ('it-2042-2', 'ord-2042', 2, 'BT-M16x60', 'Bolt M16 x 60, class 8.8', 144, 'pcs', 144, NULL, 'done'),
 ('it-2036-1', 'ord-2036', 1, 'RS-50.200', 'Roller support, 50 mm', 80, 'pcs', 80, NULL, 'done'),
 ('it-2033-1', 'ord-2033', 1, 'FLG-0125/A', 'Blank flange DN125 PN16, S235JR', 200, 'pcs', 200, NULL, 'done');

INSERT INTO events (order_id, at, actor, kind, detail) VALUES
 ('ord-2041', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-9 days'), 'Ines Marchetti', 'created', '{}'),
 ('ord-2041', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-3 days'), 'floor', 'item', '{"code":"BRK-440-SS","unit":"pcs","quantity":24,"done_quantity":10,"from":"todo","to":"in_progress"}'),
 ('ord-2041', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-3 days'), 'floor', 'status', '{"from":"todo","to":"in_progress"}'),
 ('ord-2041', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 days'), 'floor', 'item', '{"code":"BRK-440-SS","unit":"pcs","quantity":24,"done_quantity":24,"from":"in_progress","to":"done"}'),
 ('ord-2041', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-3 hours'), 'floor', 'item', '{"code":"BRK-440-SS-L","unit":"pcs","quantity":24,"done_quantity":15,"from":"todo","to":"in_progress"}'),
 ('ord-2044', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-7 days'), 'Ines Marchetti', 'created', '{}'),
 ('ord-2044', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 days'), 'floor', 'status', '{"from":"todo","to":"in_progress"}'),
 ('ord-2044', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-50 minutes'), 'floor', 'item', '{"code":"FLG-0125/A","unit":"pcs","quantity":1200,"done_quantity":700,"from":"todo","to":"in_progress"}'),
 ('ord-2047', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-5 days'), 'agent', 'created', '{}'),
 ('ord-2047', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-20 minutes'), 'floor', 'item', '{"code":"AV-1077","unit":"pcs","quantity":40,"done_quantity":32,"from":"todo","to":"in_progress"}'),
 ('ord-2045', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-6 days'), 'Ines Marchetti', 'created', '{}'),
 ('ord-2048', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-4 days'), 'Ines Marchetti', 'created', '{}'),
 ('ord-2050', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-2 days'), 'agent', 'created', '{}'),
 ('ord-2051', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 days'), 'agent', 'created', '{}'),
 ('ord-2052', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-3 hours'), 'Ines Marchetti', 'created', '{}'),
 ('ord-2039', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-10 days'), 'Ines Marchetti', 'created', '{}'),
 ('ord-2039', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 'floor', 'status', '{"from":"in_progress","to":"done"}'),
 ('ord-2039', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 'floor', 'note', '{"text":"Two brackets had a burr, cleaned up. Pallet is by door 2."}'),
 ('ord-2042', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-9 days'), 'Ines Marchetti', 'created', '{}'),
 ('ord-2042', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 'floor', 'status', '{"from":"in_progress","to":"done"}'),
 ('ord-2036', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-16 days'), 'Ines Marchetti', 'created', '{}'),
 ('ord-2033', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-20 days'), 'Ines Marchetti', 'created', '{}');
