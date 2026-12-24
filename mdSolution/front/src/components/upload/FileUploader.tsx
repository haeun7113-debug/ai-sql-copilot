import { lazy, Suspense, useRef, useState } from "react";
import { FiImage, FiPaperclip, FiX } from "react-icons/fi";
import { FILE_ACCEPT, IMAGE_ACCEPT, useFileUpload } from "../../hooks/useFileUpload";
import AttachmentList from "./AttachmentList";

const FilePreview = lazy(() => import("./FilePreview"));

type Props = { upload: ReturnType<typeof useFileUpload> };

export default function FileUploader({ upload }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const disabled = upload.uploading || upload.loading;
  const toolClass = "inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-indigo-700 hover:bg-indigo-50 disabled:opacity-50";

  return (
    <div className="min-w-0 space-y-2">
      <div
        className={`rounded-lg border border-dashed p-2 text-xs ${dragging ? "border-indigo-500 bg-indigo-50" : "border-slate-300 bg-white"}`}
        onDragOver={(event) => {
          if (!event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = disabled ? "none" : "copy";
          setDragging(!disabled);
        }}
        onDragLeave={(event) => {
          if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) {
            setDragging(false);
          }
        }}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          if (!disabled) void upload.addFiles(event.dataTransfer.files);
        }}
      >
        <input ref={input} hidden type="file" multiple accept={FILE_ACCEPT} onChange={(event) => {
          if (event.target.files) void upload.addFiles(event.target.files);
          event.target.value = "";
        }} />
        <input ref={imageInput} hidden type="file" multiple accept={IMAGE_ACCEPT} onChange={(event) => {
          if (event.target.files) void upload.addFiles(event.target.files);
          event.target.value = "";
        }} />
        <div className="flex flex-wrap items-center gap-1">
          <button type="button" className={toolClass} disabled={disabled} onClick={() => input.current?.click()}>
            <FiPaperclip aria-hidden="true" /> 파일 첨부
          </button>
          <button type="button" className={toolClass} disabled={disabled} onClick={() => imageInput.current?.click()}>
            <FiImage aria-hidden="true" /> 이미지 첨부
          </button>
        </div>
        <p className="mt-1 px-2 text-slate-600">파일을 끌어 놓으세요. 한 번에 5개, 파일당 최대 20MB</p>
      </div>
      {upload.loading && <p role="status" className="text-xs text-slate-600">업로드한 파일을 불러오는 중…</p>}
      {upload.uploading && (
        <div className="flex items-center gap-2 text-xs" role="status">
          <progress className="w-24" max={100} value={upload.progress ?? undefined} aria-label="파일 업로드 진행률" />
          <span>{upload.progress === 100 ? "파일 형식 확인 및 데이터 처리 중…" : `업로드 중${upload.progress === null ? "…" : ` ${upload.progress}%`}`}</span>
        </div>
      )}
      {upload.error && <p role="alert" className="text-xs text-red-700">{upload.error}</p>}
      <AttachmentList attachments={upload.attachments} selected={upload.selected?.id}
        onSelect={(entry) => upload.select(entry.key)} onRemove={(entry) => void upload.remove(entry)} />
      {upload.selected && (
        <div className="relative space-y-1">
          <button type="button" onClick={() => upload.select(undefined)}
            className="flex items-center gap-1 rounded px-2 py-1 text-xs text-slate-700 hover:bg-slate-100">
            <FiX aria-hidden="true" /> 미리보기 닫기
          </button>
          <Suspense fallback={<p role="status" className="text-xs text-slate-600">미리보기 준비 중…</p>}>
            <FilePreview key={upload.selected.id} file={upload.selected} />
          </Suspense>
        </div>
      )}
    </div>
  );
}
