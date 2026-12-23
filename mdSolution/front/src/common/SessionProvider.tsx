import axios from "axios";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { ACCESS_TOKEN_KEY } from "../apis/axiosInstance";
import { changeEmail, getCurrentMember, login, logout, updatePhone } from "../apis/memberApi";
import type { Member } from "../apis/memberApi";
import { SessionContext } from "../hooks/useSession";
import { getErrorMessage } from "../utils/getErrorMessage";

export default function SessionProvider({ children }: { children: ReactNode }) {
  const [member, setMember] = useState<Member | null>(null);
  const [loading, setLoading] = useState(() => !!sessionStorage.getItem(ACCESS_TOKEN_KEY));
  const [error, setError] = useState("");

  useEffect(() => {
    if (!sessionStorage.getItem(ACCESS_TOKEN_KEY)) return;
    let active = true;
    getCurrentMember()
      .then((account) => { if (active) setMember(account); })
      .catch((reason: unknown) => {
        if (!active) return;
        const status = axios.isAxiosError(reason) ? reason.response?.status : undefined;
        if (status === 401 || status === 403) sessionStorage.removeItem(ACCESS_TOKEN_KEY);
        setError(getErrorMessage(reason));
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const signIn = async (id: string, password: string) => {
    sessionStorage.setItem(ACCESS_TOKEN_KEY, await login(id, password));
    try {
      setMember(await getCurrentMember());
      setError("");
    } catch (reason) {
      sessionStorage.removeItem(ACCESS_TOKEN_KEY);
      throw reason;
    }
  };

  const signOut = async () => {
    try {
      await logout();
    } catch (reason) {
      if (!axios.isAxiosError(reason) || reason.response?.status !== 401) throw reason;
    }
    sessionStorage.removeItem(ACCESS_TOKEN_KEY);
    setMember(null);
    setError("");
  };

  const savePhone = async (phone: string) => {
    setMember(await updatePhone(phone));
  };

  const saveEmail = async (email: string, code: string) => {
    setMember(await changeEmail(email, code));
  };

  return (
    <SessionContext.Provider value={{ member, loading, error, signIn, signOut, savePhone, saveEmail }}>
      {children}
    </SessionContext.Provider>
  );
}
