export type UserRole = 'super_admin' | 'admin';

export type PermissionKey =
    | 'manage_permissions'
    | 'manage_users'
    | 'manage_master_data'
    | 'view_reports'
    | 'manage_products'
    | 'manage_stock'
    | 'manage_sales'
    | 'manage_cash_flows'
    | 'manage_reconciliation';

export type User = {
    id: number;
    name: string;
    email: string;
    role: UserRole;
    is_active: boolean;
    avatar?: string;
    email_verified_at: string | null;
    two_factor_enabled?: boolean;
    created_at: string;
    updated_at: string;
    [key: string]: unknown;
};

export type Auth = {
    user: User;
    permissions: PermissionKey[];
};

export type Passkey = {
    id: number;
    name: string;
    authenticator: string | null;
    created_at_diff: string;
    last_used_at_diff: string | null;
};

export type TwoFactorSetupData = {
    svg: string;
    url: string;
};

export type TwoFactorSecretKey = {
    secretKey: string;
};
