-- ============================================================
-- MIGRATION 001: ADD DATA PERMISSIONS TABLE
-- Idempotent script for existing custom_role_db (PostgreSQL 16)
-- ============================================================

BEGIN;

-- 1. Bổ sung permission code vào bảng permissions
INSERT INTO permissions (permission_code, permission_name, description)
VALUES (
    'data_permission.manage',
    'Phân quyền dữ liệu',
    'Quản lý quy tắc phân quyền dữ liệu xem theo cột'
)
ON CONFLICT (permission_code) DO NOTHING;

-- Gán quyền cho admin_ami và super_admin
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.permission_code = 'data_permission.manage'
WHERE r.role_code IN ('admin_ami', 'super_admin')
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- 2. Tạo bảng data_permissions nếu chưa tồn tại
CREATE TABLE IF NOT EXISTS data_permissions (
    id BIGSERIAL PRIMARY KEY,

    rule_name VARCHAR(150) NOT NULL UNIQUE,

    description TEXT,

    column_name VARCHAR(100) NOT NULL,

    operator VARCHAR(20) NOT NULL DEFAULT 'IN'
        CHECK (operator IN ('IN', 'NOT IN')),

    allowed_values JSONB NOT NULL DEFAULT '[]'::jsonb,

    user_ids BIGINT[] NOT NULL DEFAULT '{}',

    dashboard_ids BIGINT[] NOT NULL DEFAULT '{}',

    apply_all_dashboards BOOLEAN NOT NULL DEFAULT FALSE,

    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    created_by BIGINT NOT NULL,

    updated_by BIGINT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_data_permissions_values_array
        CHECK (jsonb_typeof(allowed_values) = 'array')
);

-- 3. Tạo các GIN & B-Tree index phục vụ truy vấn rule theo user & dashboard
CREATE INDEX IF NOT EXISTS idx_data_permissions_user_ids
    ON data_permissions USING GIN (user_ids);

CREATE INDEX IF NOT EXISTS idx_data_permissions_dashboard_ids
    ON data_permissions USING GIN (dashboard_ids);

CREATE INDEX IF NOT EXISTS idx_data_permissions_active
    ON data_permissions (is_active);

COMMIT;
