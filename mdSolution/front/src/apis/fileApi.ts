import api from "./axiosInstance";
import type { FileInfo, FilePreviewData, FileStatistics } from "../types/file";

export async function uploadFiles(
  files: File[],
  signal: AbortSignal,
  progress: (value: number | null) => void,
) {
  const form = new FormData();
  files.forEach((file) => form.append("files", file));
  const response = await api.post<FileInfo[]>("/files/upload", form, {
    signal,
    onUploadProgress: ({ loaded, total }) => progress(total ? Math.round(100 * loaded / total) : null),
  });
  return response.data;
}

export async function listFiles(signal: AbortSignal) {
  return (await api.get<FileInfo[]>("/files", { signal })).data;
}

export async function previewFile(id: string, sheet: string | undefined, signal: AbortSignal) {
  return (await api.get<FilePreviewData>(`/files/${id}/preview`, { params: { sheet }, signal })).data;
}

export async function getFileStatistics(id: string, sheet: string | undefined, signal: AbortSignal) {
  return (await api.get<FileStatistics>(`/files/${id}/statistics`, { params: { sheet }, signal })).data;
}

export async function getFileImage(id: string, signal: AbortSignal) {
  return (await api.get<Blob>(`/files/${id}/image`, { responseType: "blob", signal })).data;
}

export async function deleteFile(id: string) {
  await api.delete(`/files/${id}`);
}
