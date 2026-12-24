import axios from "axios";
import { useEffect, useRef, useState } from "react";
import { deleteFile, listFiles, uploadFiles } from "../apis/fileApi";
import type { Attachment, FileInfo } from "../types/file";
import { getErrorMessage } from "../utils/getErrorMessage";

export const IMAGE_ACCEPT = ".png,.jpg,.jpeg,.webp";
export const FILE_ACCEPT = `.csv,.xlsx,.json,.txt,.pdf,${IMAGE_ACCEPT}`;
const MAX_FILES = 5;
const MAX_BYTES = 20 * 1024 * 1024;
const supported = new Set(FILE_ACCEPT.split(","));

function readyAttachment(info: FileInfo, key = info.id): Attachment {
  return { key, name: info.name, size: info.size, extension: info.extension, status: "ready", info };
}

export function useFileUpload(showLibrary = false) {
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [selection, setSelection] = useState<string>();
  const [progress, setProgress] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(showLibrary);
  const [error, setError] = useState("");
  const request = useRef<AbortController>(null);
  const nextKey = useRef(0);

  useEffect(() => () => request.current?.abort(), []);

  useEffect(() => {
    if (!showLibrary) return;
    const controller = new AbortController();
    void listFiles(controller.signal).then((files) => {
      if (!controller.signal.aborted) setAttachments(files.map((file) => readyAttachment(file)));
    }).catch((reason: unknown) => {
      if (!controller.signal.aborted) setError(getErrorMessage(reason));
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [showLibrary]);

  async function addFiles(picked: FileList | File[]) {
    if (!picked.length || request.current || loading) return;
    const files = Array.from(picked);
    if (files.length > MAX_FILES || (!showLibrary && attachments.length + files.length > MAX_FILES)) {
      setError("파일을 최대 5개까지 첨부할 수 있습니다.");
      return;
    }
    setError("");
    const entries = files.map((file): Attachment => {
      const dot = file.name.lastIndexOf(".");
      const extension = dot > 0 ? file.name.slice(dot).toLowerCase() : "";
      let reason: string | undefined;
      if (!supported.has(extension)) reason = "지원하지 않는 파일 확장자입니다.";
      else if (!file.size) reason = "빈 파일은 업로드할 수 없습니다.";
      else if (file.size > MAX_BYTES) reason = "파일당 최대 20MB까지 업로드할 수 있습니다.";
      return {
        key: `pending-${++nextKey.current}`, name: file.name, size: file.size, extension,
        status: reason ? "failed" : "uploading", error: reason,
      };
    });
    const pending = entries.filter((entry) => entry.status === "uploading");
    setAttachments((current) => [...current, ...entries]);
    if (!pending.length) return;
    const controller = new AbortController();
    request.current = controller;
    setProgress(0);
    setUploading(true);
    try {
      const uploaded = await uploadFiles(files.filter((_, index) => entries[index].status === "uploading"),
        controller.signal, (value) => {
          if (!controller.signal.aborted) setProgress(value);
        });
      if (controller.signal.aborted) return;
      const mapped = new Map(uploaded.map((info, index) => [pending[index].key, info]));
      setAttachments((current) => current.map((entry) => {
        const info = mapped.get(entry.key);
        return info ? readyAttachment(info, entry.key) : entry;
      }));
      setSelection(pending[0].key);
    } catch (reason) {
      if (controller.signal.aborted) return;
      const message = getErrorMessage(reason);
      const keys = new Set(pending.map((entry) => entry.key));
      setAttachments((current) => current.map((entry) =>
        keys.has(entry.key) ? { ...entry, status: "failed", error: message } : entry));
    } finally {
      if (request.current === controller) {
        request.current = null;
        if (!controller.signal.aborted) setUploading(false);
      }
    }
  }

  function forget(key: string) {
    setAttachments((current) => current.filter((entry) => entry.key !== key));
    setSelection((current) => current === key ? undefined : current);
  }

  async function remove(entry: Attachment) {
    if (entry.status === "uploading" || entry.status === "deleting") return;
    if (!entry.info) {
      forget(entry.key);
      return;
    }
    setAttachments((current) => current.map((item) =>
      item.key === entry.key ? { ...item, status: "deleting", error: undefined } : item));
    try {
      await deleteFile(entry.info.id);
      forget(entry.key);
    } catch (reason) {
      if (axios.isAxiosError(reason) && reason.response?.status === 404) {
        forget(entry.key);
        return;
      }
      setAttachments((current) => current.map((item) =>
        item.key === entry.key ? { ...item, status: "ready", error: getErrorMessage(reason) } : item));
    }
  }

  function takeAttachments() {
    const files = attachments.flatMap((item) => item.status === "ready" && item.info ? [item.info] : []);
    setAttachments([]);
    setSelection(undefined);
    setError("");
    return files;
  }

  return {
    attachments, selected: attachments.find((entry) => entry.key === selection)?.info,
    progress, uploading, loading, error, addFiles, remove, takeAttachments, select: setSelection,
    busy: uploading || attachments.some((item) => item.status === "deleting"),
    hasFailures: attachments.some((item) => item.status === "failed"),
  };
}
