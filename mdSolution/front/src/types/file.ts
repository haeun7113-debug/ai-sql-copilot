export type FileKind = "table" | "text" | "image";
export type Cell = string | number | boolean | null;

export type FileInfo = {
  id: string;
  name: string;
  size: number;
  extension: string;
  mime_type: string;
  kind: FileKind;
  uploaded_at: string;
  expires_at: string;
  sheets: string[];
};

export type FilePreviewData = {
  kind: FileKind;
  sheet: string | null;
  columns: { name: string; dtype: string }[];
  rows: Cell[][];
  text: string | null;
  truncated: boolean;
};

export type FileStatistics = {
  sheet: string | null;
  row_count: number;
  column_count: number;
  missing_count: number;
  missing_by_column: Record<string, number>;
  duplicate_count: number;
  numeric: Record<string, { sum: number | null; mean: number | null; min: number | null; max: number | null }>;
};

export type Attachment = {
  key: string;
  name: string;
  size: number;
  extension: string;
  status: "uploading" | "ready" | "failed" | "deleting";
  info?: FileInfo;
  error?: string;
};

export type FileQuestion = {
  question: string;
  attachment_ids: string[];
};

export type AttachedQuestion = FileQuestion & {
  id: number;
  files: FileInfo[];
};
