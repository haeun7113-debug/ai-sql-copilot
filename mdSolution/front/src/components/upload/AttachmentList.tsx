import { FiFileText, FiImage, FiX } from "react-icons/fi";
import type { Attachment, FileInfo } from "../../types/file";

function formatFileSize(size: number) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

type Props = {
  attachments: Attachment[];
  selected?: string;
  onSelect: (entry: Attachment) => void;
  onRemove: (entry: Attachment) => void;
};

export default function AttachmentList({ attachments, selected, onSelect, onRemove }: Props) {
  if (!attachments.length) return null;
  return (
    <ul className="space-y-2" aria-label="첨부 파일 목록">
      {attachments.map((entry) => (
        <li key={entry.key} className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700">
          <div className="flex min-w-0 items-center gap-2">
            {entry.info?.kind === "image" || /\.(png|jpe?g|webp)$/.test(entry.extension)
              ? <FiImage aria-hidden="true" className="shrink-0 text-indigo-500" />
              : <FiFileText aria-hidden="true" className="shrink-0 text-indigo-500" />}
            <div className="min-w-0 flex-1">
              <p title={entry.name} className="truncate font-medium">{entry.name}</p>
              <p className="text-slate-600">{entry.extension.toUpperCase() || "확장자 없음"} · {formatFileSize(entry.size)}</p>
            </div>
            {entry.status === "ready" && (
              <button type="button" aria-pressed={selected === entry.info?.id}
                className="shrink-0 rounded px-2 py-1 text-indigo-700 hover:bg-indigo-50 aria-pressed:bg-indigo-100"
                onClick={() => onSelect(entry)}>미리보기</button>
            )}
            {entry.status === "uploading" || entry.status === "deleting"
              ? <span role="status" className="shrink-0">{entry.status === "uploading" ? "업로드 중" : "삭제 중"}</span>
              : <button type="button" className="rounded p-1 hover:bg-red-50 hover:text-red-800"
                  aria-label={`${entry.name} ${entry.info ? "삭제" : "첨부 제거"}`} onClick={() => onRemove(entry)}>
                  <FiX aria-hidden="true" />
                </button>}
          </div>
          {entry.error && <p role="alert" className="mt-1 break-words text-red-700">{entry.error}</p>}
        </li>
      ))}
    </ul>
  );
}

export function QuestionFiles({ files }: { files: FileInfo[] }) {
  return (
    <ul className="space-y-1 text-xs" aria-label="질문에 연결된 파일">
      {files.map((file) => (
        <li key={file.id} className="flex items-center gap-1.5 break-all">
          <FiFileText aria-hidden="true" className="shrink-0" />
          <span>{file.name} · {formatFileSize(file.size)}</span>
        </li>
      ))}
    </ul>
  );
}
