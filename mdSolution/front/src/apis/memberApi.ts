import api from "./axiosInstance";

export type Role = "M" | "D" | "C";
export type AssignableRole = "C" | "D";
export const ROLE_LABELS: Record<Role, string> = { M: "마스터", D: "개발자", C: "일반 사용자" };

export type Member = {
  id: number;
  user_id: string;
  user_nm: string;
  email: string | null;
  phone: string | null;
  auth: string | null;
};

export type MemberContact = {
  email: string;
  phone: string;
};

type SignupData = MemberContact & {
  user_id: string;
  user_nm: string;
  password: string;
  password_confirmation: string;
};

export async function signup(data: SignupData) {
  await api.post("/auth/signup", data);
}

export async function checkUserId(user_id: string) {
  const { data } = await api.get<{ available: boolean }>("/auth/check-id", { params: { user_id } });
  return data.available;
}

export async function login(user_id: string, password: string) {
  const { data } = await api.post<{ access_token: string }>("/auth/login", { user_id, password });
  return data.access_token;
}

export async function getCurrentMember() {
  const { data } = await api.get<Member>("/auth/me");
  return data;
}

export async function verifyCurrentPassword(password: string) {
  await api.post("/auth/me/verify-password", { password });
}

export async function updatePhone(phone: string) {
  const { data } = await api.put<Member>("/auth/me", { phone });
  return data;
}

export async function changePassword(password: string, new_password: string, new_password_confirmation: string) {
  await api.post("/auth/me/password", { password, new_password, new_password_confirmation });
}

export async function sendEmailCode(email: string) {
  await api.post("/auth/me/email/send-code", { email });
}

export async function changeEmail(email: string, code: string) {
  const { data } = await api.post<Member>("/auth/me/email/change", { email, code });
  return data;
}

export async function logout() {
  await api.post("/auth/logout");
}

export async function getMembers(keyword: string, role: Role | "", page: number, size: number) {
  const { data } = await api.get<{ items: Member[]; counts: Record<Role, number>; total: number }>(
    "/admin/users",
    { params: { keyword, role: role || undefined, page, size } },
  );
  return data;
}

export async function changeRole(id: number, auth: AssignableRole) {
  await api.patch(`/admin/users/${id}/role`, { auth });
}

export type MetadataResource = "forbidden" | "word" | "term";
export type MetadataPermissions = {
  user_id: number;
  resources: MetadataResource[];
  available: boolean;
  message: string;
};

export async function getMetadataPermissions(id: number) {
  const { data } = await api.get<MetadataPermissions>(`/admin/users/${id}/metadata-permissions`);
  return data;
}

export async function setMetadataPermissions(id: number, resources: MetadataResource[]) {
  const { data } = await api.put<MetadataPermissions>(`/admin/users/${id}/metadata-permissions`, { resources });
  return data;
}
