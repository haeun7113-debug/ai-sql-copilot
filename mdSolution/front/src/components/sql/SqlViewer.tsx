export default function SqlViewer({ sql }: { sql: string }) {
  return <pre className="whitespace-pre-wrap rounded-md bg-slate-900 p-4 text-sm text-white">{sql}</pre>;
}
