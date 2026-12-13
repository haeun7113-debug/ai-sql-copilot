import { NavLink, Routes, Route } from 'react-router-dom';
import DashboardPage from './pages/DashboardPage';
import ConnectionPage from './pages/ConnectionPage';
import MetadataPage from './pages/MetadataPage';
import ChatPage from './pages/ChatPage';
import SqlPage from './pages/SqlPage';
import AnalysisPage from './pages/AnalysisPage';
import ReportPage from './pages/ReportPage';
import AdminPage from './pages/AdminPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
export default function App(){return <div className='layout'><aside><h2>SQL Copilot</h2><p className='muted'>개발용 Mock</p><NavLink end to="/">대시보드</NavLink><NavLink end to="/connections">DB 연결</NavLink><NavLink end to="/metadata">메타데이터</NavLink><NavLink end to="/chat">AI 채팅</NavLink><NavLink end to="/sql">SQL 생성</NavLink><NavLink end to="/analysis">데이터 분석</NavLink><NavLink end to="/reports">보고서</NavLink><NavLink end to="/admin">관리자</NavLink><NavLink end to="/login">로그인</NavLink><NavLink end to="/register">회원가입</NavLink></aside><main><Routes><Route path="/" element={<DashboardPage/>}/><Route path="/connections" element={<ConnectionPage/>}/><Route path="/metadata" element={<MetadataPage/>}/><Route path="/chat" element={<ChatPage/>}/><Route path="/sql" element={<SqlPage/>}/><Route path="/analysis" element={<AnalysisPage/>}/><Route path="/reports" element={<ReportPage/>}/><Route path="/admin" element={<AdminPage/>}/><Route path="/login" element={<LoginPage/>}/><Route path="/register" element={<RegisterPage/>}/><Route path='*' element={<p>페이지를 찾을 수 없습니다.</p>}/></Routes></main></div>;}
