import axios from "axios";
import { useEffect, useId, useState } from "react";
import { getFileImage, getFileStatistics, previewFile } from "../../apis/fileApi";
import type { FileInfo, FilePreviewData, FileStatistics } from "../../types/file";
import { getErrorMessage } from "../../utils/getErrorMessage";

type Data = { preview: FilePreviewData; statistics?: FileStatistics } | { image: string };
const displayNumber = (value: number | null) => value === null
  ? "—"
  : value.toLocaleString("ko-KR", { maximumSignificantDigits: 12 });
const cellStyle = "border-b border-slate-200 px-2 py-1 text-left align-top";

function Statistics({ columns, statistics }: { columns: FilePreviewData["columns"]; statistics: FileStatistics }) {
  return (
    <div className="space-y-2">
      <p className="text-xs text-slate-700">
        전체 {statistics.row_count.toLocaleString()}행 · {statistics.column_count}열 · 결측값 {statistics.missing_count.toLocaleString()}개 · 중복 행 {statistics.duplicate_count.toLocaleString()}개
      </p>
      {statistics.column_count > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap text-xs">
            <caption className="sr-only">컬럼별 기초 통계</caption>
            <thead className="bg-slate-100">
              <tr>{["컬럼", "컬럼 타입", "결측값", "합계", "평균", "최소", "최대"].map((label) => <th scope="col" key={label} className={cellStyle}>{label}</th>)}</tr>
            </thead>
            <tbody>
              {columns.map(({ name, dtype }) => {
                const missing = statistics.missing_by_column[name];
                const numeric = Object.hasOwn(statistics.numeric, name) ? statistics.numeric[name] : undefined;
                return (
                  <tr key={name}>
                    <th scope="row" className={cellStyle}>{name}</th>
                    <td className={cellStyle}>{dtype}</td>
                    <td className={cellStyle}>{missing.toLocaleString()}</td>
                    <td className={cellStyle}>{displayNumber(numeric?.sum ?? null)}</td>
                    <td className={cellStyle}>{displayNumber(numeric?.mean ?? null)}</td>
                    <td className={cellStyle}>{displayNumber(numeric?.min ?? null)}</td>
                    <td className={cellStyle}>{displayNumber(numeric?.max ?? null)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function PreviewContent({ file, sheet }: { file: FileInfo; sheet?: string }) {
  const [data, setData] = useState<Data>();
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let imageUrl: string | undefined;
    async function load() {
      try {
        if (file.kind === "image") {
          const blob = await getFileImage(file.id, signal);
          if (!signal.aborted) {
            imageUrl = URL.createObjectURL(blob);
            setData({ image: imageUrl });
          }
          return;
        }
        const [preview, statistics] = await Promise.all([
          previewFile(file.id, sheet, signal),
          file.kind === "table" ? getFileStatistics(file.id, sheet, signal) : undefined,
        ]);
        if (!signal.aborted) setData({ preview, statistics });
      } catch (reason) {
        if (signal.aborted) return;
        if (axios.isAxiosError(reason) && reason.response?.status === 404) {
          setError("파일을 찾을 수 없거나 보관 기간이 만료되었습니다.");
        } else {
          setError(getErrorMessage(reason));
        }
      }
    }
    void load();
    return () => {
      controller.abort();
      if (imageUrl) URL.revokeObjectURL(imageUrl);
    };
  }, [file.id, file.kind, sheet]);

  if (error) return <p role="alert" className="text-xs text-red-700">{error}</p>;
  if (!data) return <p role="status" className="text-xs text-slate-600">미리보기 불러오는 중…</p>;
  if ("image" in data) return <img className="max-h-72 max-w-full rounded object-contain" src={data.image} alt={file.name} />;
  const { preview, statistics } = data;
  if (preview.kind === "text") {
    return (
      <div className="space-y-2">
        <pre className="max-h-52 overflow-auto whitespace-pre-wrap wrap-anywhere rounded bg-slate-50 p-2 text-xs">
          {preview.text || "추출된 텍스트가 없습니다."}
        </pre>
        {preview.truncated && <p className="text-xs text-slate-600">앞부분 20,000자까지 표시합니다.</p>}
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {preview.rows.length ? (
        <div className="max-h-64 overflow-auto">
          <table className="min-w-full text-xs">
            <caption className="sr-only">데이터 미리보기</caption>
            <thead className="sticky top-0 bg-slate-100">
              <tr>{preview.columns.map(({ name, dtype }) => (
                <th scope="col" key={name} className={cellStyle}>
                  <span className="whitespace-nowrap">{name}</span><small className="block font-normal text-slate-600">{dtype}</small>
                </th>
              ))}</tr>
            </thead>
            <tbody>{preview.rows.map((row, index) => (
              <tr key={index}>{row.map((value, column) => (
                <td key={preview.columns[column].name} className={`${cellStyle} max-w-52 wrap-anywhere`}>{value === null ? "—" : String(value)}</td>
              ))}</tr>
            ))}</tbody>
          </table>
        </div>
      ) : <p className="text-xs text-slate-600">표시할 데이터 행이 없습니다.</p>}
      {preview.truncated && <p className="text-xs text-slate-600">처음 20행을 표시합니다.</p>}
      {statistics && <Statistics columns={preview.columns} statistics={statistics} />}
    </div>
  );
}

export default function FilePreview({ file }: { file: FileInfo }) {
  const [sheet, setSheet] = useState(file.sheets[0]);
  const sheetId = useId();
  return (
    <section className="min-w-0 space-y-2 rounded-lg border border-slate-200 bg-white p-3" aria-label={`${file.name} 미리보기`}>
      <h3 className="text-sm font-semibold break-all">{file.name}</h3>
      {file.sheets.length > 0 && (
        <div className="flex items-center gap-2 text-xs">
          <label htmlFor={sheetId}>Excel 시트</label>
          <select id={sheetId} value={sheet} onChange={(event) => setSheet(event.target.value)}
            className="min-w-0 max-w-full rounded border border-slate-300 bg-white p-1">
            {file.sheets.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
        </div>
      )}
      <PreviewContent key={sheet ?? ""} file={file} sheet={sheet} />
    </section>
  );
}
