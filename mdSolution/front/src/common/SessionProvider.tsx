
import axios from "axios";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { ACCESS_TOKEN_KEY } from "../apis/axiosInstance";
import {
  changeEmail,
  getCurrentMember,
  login,
  logout,
  updatePhone,
} from "../apis/memberApi";
import type { Member } from "../apis/memberApi";
import { SessionContext } from "../hooks/useSession";
import { getErrorMessage } from "../utils/getErrorMessage";
import { AiWidgetHost } from "./AiChatWidget";

export default function SessionProvider({ children }: { children: ReactNode }) {
  const [member, setMember] = useState<Member | null>(null);
  const [loading, setLoading] = useState(() => !!sessionStorage.getItem(ACCESS_TOKEN_KEY));
  const [error, setError] = useState("");
  const [checkingAccess, setCheckingAccess] = useState(false);

  useEffect(() => {
    let active = true;
    let checkingToken: string | null = null;

    async function refreshSession(checkAccess = false) {
      const token = sessionStorage.getItem(ACCESS_TOKEN_KEY);

      if (!token || token === checkingToken) return;

      checkingToken = token;

      if (checkAccess) setCheckingAccess(true);

      try {
        const account = await getCurrentMember();

        if (active && sessionStorage.getItem(ACCESS_TOKEN_KEY) === token) {
          setMember(account);
          setError("");
        }
      } catch (reason) {
        const currentToken = sessionStorage.getItem(ACCESS_TOKEN_KEY);

        if (!active || (currentToken && currentToken !== token)) return;

        const status = axios.isAxiosError(reason)
          ? reason.response?.status
          : undefined;

        if (status === 401 || status === 403) {
          sessionStorage.removeItem(ACCESS_TOKEN_KEY);
          setMember(null);
        }

        setError(getErrorMessage(reason));
      } finally {
        if (active && checkingToken === token) {
          checkingToken = null;
          setLoading(false);
          setCheckingAccess(false);
        }
      }
    }

    const checkOnFocus = () => {
      void refreshSession(true);
    };

    void refreshSession();

    window.addEventListener("focus", checkOnFocus);

    return () => {
      active = false;
      window.removeEventListener("focus", checkOnFocus);
    };
  }, []);

  const signIn = async (id: string, password: string) => {
    setMember(null);

    sessionStorage.setItem(
      ACCESS_TOKEN_KEY,
      await login(id, password)
    );

    try {
      setMember(await getCurrentMember());
      setError("");
    } catch (reason) {
      sessionStorage.removeItem(ACCESS_TOKEN_KEY);
      setMember(null);
      throw reason;
    }
  };

  const signOut = async () => {
    try {
      await logout();
    } catch (reason) {
      if (
        !axios.isAxiosError(reason) ||
        reason.response?.status !== 401
      ) throw reason;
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
    <SessionContext.Provider
      value={{
        member,
        loading,
        checkingAccess,
        error,
        signIn,
        signOut,
        savePhone,
        saveEmail,
      }}
    >
      <AiWidgetHost memberId={member?.id}>{children}</AiWidgetHost>
    </SessionContext.Provider>
  );
}
