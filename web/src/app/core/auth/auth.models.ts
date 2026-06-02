export interface AuthUser {
  id: number;
  name: string;
  email: string;
  is_active: boolean;
  last_login_at: string | null;
  roles: string[];
  permissions: string[];
  is_super_admin: boolean;
  created_at: string | null;
}

export interface LoginResponse {
  user: AuthUser;
  token: string;
  token_type: string;
  expires_in: number;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface ResetPasswordPayload {
  token: string;
  email: string;
  password: string;
  password_confirmation: string;
}

export interface ChangePasswordPayload {
  current_password: string;
  password: string;
  password_confirmation: string;
}

export type AuthStatus = 'idle' | 'authenticating' | 'authenticated' | 'anonymous';
