
import { createContext, useContext } from "react";
import type { Member } from "../apis/memberApi";

type Session = {
  member: Member | null;
  loading: boolean;
  checkingAccess: boolean;
  error: string;
  signIn: (id: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  savePhone: (phone: string) => Promise<void>;
  saveEmail: (email: string, code: string) => Promise<void>;
};

export const SessionContext = createContext<Session | null>(null);

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error("SessionProvider가 필요합니다.");
  return session;
}

export function getMenuAccess(member: Member | null, checking: boolean) {
  const auth = checking ? null : member?.auth;
  const isMaster = auth === "M";
  const isStaff = isMaster || auth === "D";
  return { isMaster, isStaff, isSignedIn: isStaff || auth === "C" };
}
