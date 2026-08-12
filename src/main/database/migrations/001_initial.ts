export const initialMigration = {
  version: 1,
  name: "initial_schema",
  sql: `
CREATE TABLE branches (id TEXT PRIMARY KEY, name TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1);
CREATE TABLE devices (id TEXT PRIMARY KEY, branch_id TEXT NOT NULL REFERENCES branches(id), name TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1);
CREATE TABLE roles (id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE permissions (id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, description TEXT NOT NULL);
CREATE TABLE role_permissions (role_id TEXT NOT NULL REFERENCES roles(id), permission_id TEXT NOT NULL REFERENCES permissions(id), PRIMARY KEY(role_id, permission_id));
CREATE TABLE users (
  id TEXT PRIMARY KEY, role_id TEXT NOT NULL REFERENCES roles(id), username TEXT NOT NULL COLLATE NOCASE UNIQUE,
  display_name TEXT NOT NULL, password_hash TEXT, pin_hash TEXT, active INTEGER NOT NULL DEFAULT 1,
  failed_login_count INTEGER NOT NULL DEFAULT 0, locked_until TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
  created_by TEXT, updated_by TEXT, device_id TEXT NOT NULL REFERENCES devices(id), branch_id TEXT NOT NULL REFERENCES branches(id),
  version INTEGER NOT NULL DEFAULT 1, deleted_at TEXT, sync_version INTEGER NOT NULL DEFAULT 0, sync_status TEXT NOT NULL DEFAULT 'LOCAL', last_synced_at TEXT
);
CREATE TABLE user_permissions (user_id TEXT NOT NULL REFERENCES users(id), permission_id TEXT NOT NULL REFERENCES permissions(id), allowed INTEGER NOT NULL, PRIMARY KEY(user_id, permission_id));
CREATE TABLE categories (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, name_ar TEXT, display_order INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, created_by TEXT REFERENCES users(id), updated_by TEXT REFERENCES users(id),
  device_id TEXT NOT NULL REFERENCES devices(id), branch_id TEXT NOT NULL REFERENCES branches(id), version INTEGER NOT NULL DEFAULT 1,
  deleted_at TEXT, sync_version INTEGER NOT NULL DEFAULT 0, sync_status TEXT NOT NULL DEFAULT 'LOCAL', last_synced_at TEXT
);
CREATE TABLE printers (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, printer_type TEXT NOT NULL CHECK(printer_type IN ('CASHIER','KITCHEN','CAFE')),
  connection_type TEXT NOT NULL DEFAULT 'WINDOWS', connection_json TEXT NOT NULL DEFAULT '{}', active INTEGER NOT NULL DEFAULT 1,
  last_successful_print_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, updated_by TEXT REFERENCES users(id),
  device_id TEXT NOT NULL REFERENCES devices(id), branch_id TEXT NOT NULL REFERENCES branches(id), version INTEGER NOT NULL DEFAULT 1
);
CREATE UNIQUE INDEX printers_one_active_type ON printers(printer_type) WHERE active = 1;
CREATE TABLE products (
  id TEXT PRIMARY KEY, category_id TEXT NOT NULL REFERENCES categories(id), sku TEXT, name TEXT NOT NULL, name_ar TEXT,
  price INTEGER NOT NULL CHECK(price >= 0), image_path TEXT, destination TEXT NOT NULL CHECK(destination IN ('KITCHEN','CAFE')),
  display_order INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1, available INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, created_by TEXT REFERENCES users(id), updated_by TEXT REFERENCES users(id),
  device_id TEXT NOT NULL REFERENCES devices(id), branch_id TEXT NOT NULL REFERENCES branches(id), version INTEGER NOT NULL DEFAULT 1,
  deleted_at TEXT, sync_version INTEGER NOT NULL DEFAULT 0, sync_status TEXT NOT NULL DEFAULT 'LOCAL', last_synced_at TEXT
);
CREATE INDEX products_menu ON products(category_id, active, display_order);
CREATE TABLE inventory_items (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, unit TEXT NOT NULL CHECK(unit IN ('kg','g','liter','ml','piece','box','bottle')),
  base_unit TEXT NOT NULL CHECK(base_unit IN ('mg','ml','piece')), current_quantity_base INTEGER NOT NULL DEFAULT 0,
  minimum_quantity_base INTEGER NOT NULL DEFAULT 0, purchase_cost INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, created_by TEXT REFERENCES users(id), updated_by TEXT REFERENCES users(id),
  device_id TEXT NOT NULL REFERENCES devices(id), branch_id TEXT NOT NULL REFERENCES branches(id), version INTEGER NOT NULL DEFAULT 1, deleted_at TEXT
);
CREATE TABLE product_recipes (id TEXT PRIMARY KEY, product_id TEXT NOT NULL UNIQUE REFERENCES products(id), created_at TEXT NOT NULL, updated_at TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1);
CREATE TABLE product_recipe_items (id TEXT PRIMARY KEY, recipe_id TEXT NOT NULL REFERENCES product_recipes(id), inventory_item_id TEXT NOT NULL REFERENCES inventory_items(id), quantity_base INTEGER NOT NULL CHECK(quantity_base > 0), UNIQUE(recipe_id, inventory_item_id));
CREATE TABLE cashier_shifts (
  id TEXT PRIMARY KEY, cashier_id TEXT NOT NULL REFERENCES users(id), status TEXT NOT NULL CHECK(status IN ('OPEN','CLOSED')),
  opened_at TEXT NOT NULL, opening_cash INTEGER NOT NULL CHECK(opening_cash >= 0), closed_at TEXT, expected_cash INTEGER, actual_cash INTEGER, difference INTEGER,
  device_id TEXT NOT NULL REFERENCES devices(id), branch_id TEXT NOT NULL REFERENCES branches(id), version INTEGER NOT NULL DEFAULT 1
);
CREATE UNIQUE INDEX one_open_shift_per_cashier ON cashier_shifts(cashier_id) WHERE status = 'OPEN';
CREATE TABLE orders (
  id TEXT PRIMARY KEY, operation_id TEXT NOT NULL, order_number INTEGER NOT NULL, cashier_id TEXT NOT NULL REFERENCES users(id), shift_id TEXT NOT NULL REFERENCES cashier_shifts(id),
  subtotal INTEGER NOT NULL CHECK(subtotal >= 0), service_percentage_basis_points INTEGER NOT NULL, service_amount INTEGER NOT NULL CHECK(service_amount >= 0),
  total INTEGER NOT NULL CHECK(total >= 0), cash_received INTEGER NOT NULL CHECK(cash_received >= 0), change_given INTEGER NOT NULL CHECK(change_given >= 0),
  payment_method TEXT NOT NULL DEFAULT 'CASH' CHECK(payment_method = 'CASH'), status TEXT NOT NULL CHECK(status IN ('DRAFT','PAID','VOIDED')),
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, created_by TEXT NOT NULL REFERENCES users(id), updated_by TEXT REFERENCES users(id),
  device_id TEXT NOT NULL REFERENCES devices(id), branch_id TEXT NOT NULL REFERENCES branches(id), version INTEGER NOT NULL DEFAULT 1,
  sync_version INTEGER NOT NULL DEFAULT 0, sync_status TEXT NOT NULL DEFAULT 'LOCAL', last_synced_at TEXT,
  UNIQUE(device_id, operation_id), UNIQUE(branch_id, order_number)
);
CREATE INDEX orders_created ON orders(created_at); CREATE INDEX orders_shift ON orders(shift_id, status);
CREATE TABLE order_items (
  id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES orders(id), product_id TEXT NOT NULL REFERENCES products(id),
  product_name TEXT NOT NULL, product_name_ar TEXT, unit_price INTEGER NOT NULL CHECK(unit_price >= 0), quantity INTEGER NOT NULL CHECK(quantity > 0),
  line_total INTEGER NOT NULL CHECK(line_total >= 0), destination TEXT NOT NULL CHECK(destination IN ('KITCHEN','CAFE')), created_at TEXT NOT NULL
);
CREATE TABLE cash_transactions (id TEXT PRIMARY KEY, order_id TEXT NOT NULL UNIQUE REFERENCES orders(id), shift_id TEXT NOT NULL REFERENCES cashier_shifts(id), amount_due INTEGER NOT NULL, cash_received INTEGER NOT NULL, change_given INTEGER NOT NULL, created_by TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL, device_id TEXT NOT NULL, branch_id TEXT NOT NULL);
CREATE TABLE financial_transactions (id TEXT PRIMARY KEY, transaction_type TEXT NOT NULL CHECK(transaction_type IN ('SALE','SERVICE','REFUND','PURCHASE','EXPENSE','CASH_IN','CASH_OUT')), amount INTEGER NOT NULL CHECK(amount >= 0), reference_type TEXT NOT NULL, reference_id TEXT NOT NULL, shift_id TEXT REFERENCES cashier_shifts(id), created_by TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL, description TEXT NOT NULL, device_id TEXT NOT NULL, branch_id TEXT NOT NULL);
CREATE INDEX financial_time_type ON financial_transactions(created_at, transaction_type); CREATE INDEX financial_shift ON financial_transactions(shift_id);
CREATE TABLE inventory_movements (id TEXT PRIMARY KEY, inventory_item_id TEXT NOT NULL REFERENCES inventory_items(id), movement_type TEXT NOT NULL CHECK(movement_type IN ('PURCHASE','SALE','WASTE','MANUAL_IN','MANUAL_OUT','RETURN','CORRECTION')), quantity_base INTEGER NOT NULL, before_quantity_base INTEGER NOT NULL, after_quantity_base INTEGER NOT NULL, reference_type TEXT NOT NULL, reference_id TEXT NOT NULL, created_by TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL, note TEXT, device_id TEXT NOT NULL, branch_id TEXT NOT NULL);
CREATE INDEX inventory_movement_item_time ON inventory_movements(inventory_item_id, created_at); CREATE INDEX inventory_movement_reference ON inventory_movements(reference_type, reference_id);
CREATE TABLE purchases (id TEXT PRIMARY KEY, supplier_name TEXT, total INTEGER NOT NULL CHECK(total >= 0), purchased_at TEXT NOT NULL, created_by TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL, device_id TEXT NOT NULL, branch_id TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1);
CREATE TABLE purchase_items (id TEXT PRIMARY KEY, purchase_id TEXT NOT NULL REFERENCES purchases(id), inventory_item_id TEXT NOT NULL REFERENCES inventory_items(id), quantity_base INTEGER NOT NULL CHECK(quantity_base > 0), unit_cost INTEGER NOT NULL CHECK(unit_cost >= 0), line_total INTEGER NOT NULL CHECK(line_total >= 0));
CREATE TABLE expenses (id TEXT PRIMARY KEY, description TEXT NOT NULL, amount INTEGER NOT NULL CHECK(amount >= 0), shift_id TEXT REFERENCES cashier_shifts(id), occurred_at TEXT NOT NULL, created_by TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL, device_id TEXT NOT NULL, branch_id TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1);
CREATE TABLE print_jobs (
  id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES orders(id), printer_id TEXT REFERENCES printers(id), printer_type TEXT NOT NULL CHECK(printer_type IN ('CASHIER','KITCHEN','CAFE')),
  job_type TEXT NOT NULL CHECK(job_type IN ('CUSTOMER_RECEIPT','KITCHEN_TICKET','CAFE_TICKET','REPRINT')), payload_json TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('PENDING','PRINTING','PRINTED','FAILED','CANCELLED')), attempt_count INTEGER NOT NULL DEFAULT 0,
  next_attempt_at TEXT NOT NULL, lease_expires_at TEXT, source_job_id TEXT REFERENCES print_jobs(id), created_at TEXT NOT NULL, last_attempt_at TEXT, printed_at TEXT, error_message TEXT,
  created_by TEXT NOT NULL REFERENCES users(id), device_id TEXT NOT NULL, branch_id TEXT NOT NULL
);
CREATE INDEX print_queue ON print_jobs(status, next_attempt_at, created_at);
CREATE TABLE settings (key TEXT PRIMARY KEY, value_json TEXT NOT NULL, updated_at TEXT NOT NULL, updated_by TEXT REFERENCES users(id), version INTEGER NOT NULL DEFAULT 1);
CREATE TABLE audit_logs (id TEXT PRIMARY KEY, user_id TEXT REFERENCES users(id), session_id TEXT, device_id TEXT NOT NULL, event TEXT NOT NULL, entity_type TEXT, entity_id TEXT, old_value_json TEXT, new_value_json TEXT, metadata_json TEXT, timestamp TEXT NOT NULL, branch_id TEXT NOT NULL);
CREATE INDEX audit_time ON audit_logs(timestamp); CREATE INDEX audit_user ON audit_logs(user_id); CREATE INDEX audit_event ON audit_logs(event); CREATE INDEX audit_entity ON audit_logs(entity_type, entity_id);
CREATE TABLE system_logs (id TEXT PRIMARY KEY, session_id TEXT, user_id TEXT REFERENCES users(id), device_id TEXT NOT NULL, event_type TEXT NOT NULL, module TEXT NOT NULL, action TEXT NOT NULL, entity_type TEXT, entity_id TEXT, screen TEXT, button_id TEXT, metadata_json TEXT, timestamp TEXT NOT NULL);
CREATE INDEX system_log_time ON system_logs(timestamp); CREATE INDEX system_log_user ON system_logs(user_id); CREATE INDEX system_log_event ON system_logs(event_type); CREATE INDEX system_log_module ON system_logs(module); CREATE INDEX system_log_entity ON system_logs(entity_id); CREATE INDEX system_log_device ON system_logs(device_id);
CREATE TABLE backups (id TEXT PRIMARY KEY, backup_type TEXT NOT NULL CHECK(backup_type IN ('MANUAL','DAILY','WEEKLY','MONTHLY','USB','EMERGENCY')), path TEXT NOT NULL, checksum TEXT, size_bytes INTEGER, status TEXT NOT NULL CHECK(status IN ('CREATING','VERIFIED','FAILED')), manifest_json TEXT, created_by TEXT REFERENCES users(id), created_at TEXT NOT NULL, verified_at TEXT, error_message TEXT, device_id TEXT NOT NULL, branch_id TEXT NOT NULL);
  `,
} as const;
