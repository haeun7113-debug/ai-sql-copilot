import { useState } from "react";
import type { ComponentProps } from "react";
import { FiEye, FiEyeOff } from "react-icons/fi";

export default function PasswordInput(props: Omit<ComponentProps<"input">, "type">) {
  const [visible, setVisible] = useState(false);
  return (
    <span className="relative block pt-1">
      <input {...props} style={{ ...props.style, marginTop: 0, display: "block", paddingRight: "3rem" }} type={visible ? "text" : "password"} />
      <button type="button" className="absolute top-1 right-1 bottom-0 my-auto flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-indigo-600 focus-visible:outline-2 focus-visible:outline-indigo-500 disabled:opacity-50"
        disabled={props.disabled} aria-label={visible ? "비밀번호 숨기기" : "비밀번호 보기"} title={visible ? "비밀번호 숨기기" : "비밀번호 보기"} aria-pressed={visible}
        onClick={() => setVisible((value) => !value)}>
        {visible ? <FiEyeOff aria-hidden="true" size={18} /> : <FiEye aria-hidden="true" size={18} />}
      </button>
    </span>
  );
}
