-- Idempotent local development menu for cashierOS.
-- Fixed UUIDs make this safe to run repeatedly without duplicates.
BEGIN IMMEDIATE;

INSERT OR IGNORE INTO categories
  (id,name,name_ar,display_order,active,created_at,updated_at,created_by,updated_by,device_id,branch_id)
SELECT '10000000-0000-4000-8000-000000000001','Burgers','برغر',10,1,datetime('now'),datetime('now'),u.id,u.id,d.id,d.branch_id FROM devices d LEFT JOIN users u ON u.id=(SELECT id FROM users ORDER BY created_at LIMIT 1) LIMIT 1;
INSERT OR IGNORE INTO categories
  (id,name,name_ar,display_order,active,created_at,updated_at,created_by,updated_by,device_id,branch_id)
SELECT '10000000-0000-4000-8000-000000000002','Pizza','بيتزا',20,1,datetime('now'),datetime('now'),u.id,u.id,d.id,d.branch_id FROM devices d LEFT JOIN users u ON u.id=(SELECT id FROM users ORDER BY created_at LIMIT 1) LIMIT 1;
INSERT OR IGNORE INTO categories
  (id,name,name_ar,display_order,active,created_at,updated_at,created_by,updated_by,device_id,branch_id)
SELECT '10000000-0000-4000-8000-000000000003','Cafe','مقهى',30,1,datetime('now'),datetime('now'),u.id,u.id,d.id,d.branch_id FROM devices d LEFT JOIN users u ON u.id=(SELECT id FROM users ORDER BY created_at LIMIT 1) LIMIT 1;
INSERT OR IGNORE INTO categories
  (id,name,name_ar,display_order,active,created_at,updated_at,created_by,updated_by,device_id,branch_id)
SELECT '10000000-0000-4000-8000-000000000004','Drinks','مشروبات',40,1,datetime('now'),datetime('now'),u.id,u.id,d.id,d.branch_id FROM devices d LEFT JOIN users u ON u.id=(SELECT id FROM users ORDER BY created_at LIMIT 1) LIMIT 1;
INSERT OR IGNORE INTO categories
  (id,name,name_ar,display_order,active,created_at,updated_at,created_by,updated_by,device_id,branch_id)
SELECT '10000000-0000-4000-8000-000000000005','Desserts','حلويات',50,1,datetime('now'),datetime('now'),u.id,u.id,d.id,d.branch_id FROM devices d LEFT JOIN users u ON u.id=(SELECT id FROM users ORDER BY created_at LIMIT 1) LIMIT 1;

INSERT OR IGNORE INTO products
  (id,category_id,name,name_ar,price,destination,display_order,active,available,created_at,updated_at,created_by,updated_by,device_id,branch_id)
SELECT p.id,p.category_id,p.name,p.name_ar,p.price,p.destination,p.display_order,1,1,datetime('now'),datetime('now'),u.id,u.id,d.id,d.branch_id
FROM devices d
LEFT JOIN users u ON u.id=(SELECT id FROM users ORDER BY created_at LIMIT 1)
CROSS JOIN (
  SELECT '20000000-0000-4000-8000-000000000001' id,'10000000-0000-4000-8000-000000000001' category_id,'Chicken Burger' name,'برغر دجاج' name_ar,8000 price,'KITCHEN' destination,10 display_order
  UNION ALL SELECT '20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','Cheese Burger','برغر جبن',9000,'KITCHEN',20
  UNION ALL SELECT '20000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000001','French Fries','بطاطا مقلية',3500,'KITCHEN',30
  UNION ALL SELECT '20000000-0000-4000-8000-000000000004','10000000-0000-4000-8000-000000000002','Margherita Pizza','بيتزا مارغريتا',10000,'KITCHEN',10
  UNION ALL SELECT '20000000-0000-4000-8000-000000000005','10000000-0000-4000-8000-000000000002','Chicken Pizza','بيتزا دجاج',14000,'KITCHEN',20
  UNION ALL SELECT '20000000-0000-4000-8000-000000000006','10000000-0000-4000-8000-000000000003','Tea','شاي',2000,'CAFE',10
  UNION ALL SELECT '20000000-0000-4000-8000-000000000007','10000000-0000-4000-8000-000000000003','Cappuccino','كابتشينو',4000,'CAFE',20
  UNION ALL SELECT '20000000-0000-4000-8000-000000000008','10000000-0000-4000-8000-000000000003','Latte','لاتيه',4500,'CAFE',30
  UNION ALL SELECT '20000000-0000-4000-8000-000000000009','10000000-0000-4000-8000-000000000004','Cola','كولا',1500,'CAFE',10
  UNION ALL SELECT '20000000-0000-4000-8000-000000000010','10000000-0000-4000-8000-000000000004','Water','ماء',500,'CAFE',20
  UNION ALL SELECT '20000000-0000-4000-8000-000000000011','10000000-0000-4000-8000-000000000005','Chocolate Brownie','براوني شوكولاتة',3500,'KITCHEN',10
) p;

COMMIT;
