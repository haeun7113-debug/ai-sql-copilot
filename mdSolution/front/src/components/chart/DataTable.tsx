export default function DataTable({ rows }: { rows: { branch: string; sales: number }[] }) {
  return <table className="w-full text-left text-sm"><thead><tr><th>지점</th><th>매출(만원)</th></tr></thead>
    <tbody>{rows.map((r) => <tr key={r.branch} className="border-t border-slate-200"><td className="py-2">{r.branch}</td><td>{r.sales.toLocaleString()}</td></tr>)}</tbody>
  </table>;
}
