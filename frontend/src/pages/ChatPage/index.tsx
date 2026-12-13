import { useState } from 'react';
import { query } from '../../api/chatApi';
import type { ChatResponse } from '../../types/chat';
export default function ChatPage(){
 const [question,setQuestion]=useState('최근 3개월 동안 서울 지점의 매출 TOP 10');
 const [result,setResult]=useState<ChatResponse|null>(null);
 const [error,setError]=useState(''); const [busy,setBusy]=useState(false);
 async function send(e: React.FormEvent){e.preventDefault(); setBusy(true);setError('');setResult(null);try{setResult(await query(question));}catch(e){setError(e instanceof Error?e.message:'요청 실패');}finally{setBusy(false);}}
 return <section className="panel"><h1>AI 데이터 분석</h1><p className="muted">Mock 모드: 질문과 관계없이 고정된 예시 결과를 반환합니다.</p><form onSubmit={send}><textarea value={question} onChange={e=>setQuestion(e.target.value)} maxLength={2000} required/><button disabled={busy||!question.trim()}>{busy?'요청 중':'분석 요청'}</button></form>{error&&<p role="alert">{error}</p>}{result&&<><h2>스키마 후보</h2><p>{result.candidates.join(', ')}</p><h2>SQL 예시 (미실행)</h2><pre>{result.sql}</pre><p>{result.validation.message}</p><h2>가상 데이터</h2><table><thead><tr><th>지점</th><th>매출 (만원)</th></tr></thead><tbody>{result.rows.map((r,i)=><tr key={i}><td>{r.branch}</td><td>{r.sales}</td></tr>)}</tbody></table><h2>보고서 예시</h2><p>{result.report}</p></>}</section>;
}
