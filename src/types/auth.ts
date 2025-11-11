export interface AuthResponse {
  token: string;
  user: {
    id: string;
    name: string;
    email: string;
  };
}

export interface LoginCredentials {
  email: string;
  password?: string; // Password is optional for social logins
  userType: "user" | "admin";
  token?: string; // For social logins
}

export interface RegistrationData {
  name: string;
  email: string;
  password?: string; // Password is optional for social logins
  role: "user" | "admin";
  token?: string; // For social logins
}
