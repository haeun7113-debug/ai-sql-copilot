import { Navigate, Route, Routes } from "react-router-dom";
import "./App.css";
import AppLayout from "./common/AppLayout";
import Home from "./common/Home";
import ForbiddenWordEdit from "./pages/ForbiddenWord/ForbiddenWordEdit";
import ForbiddenWordList from "./pages/ForbiddenWord/ForbiddenWordList";
import ForbiddenWordWrite from "./pages/ForbiddenWord/ForbiddenWordWrite";
import FreeBoardDetail from "./pages/FreeBoard/FreeBoardDetail";
import FreeBoardForm from "./pages/FreeBoard/FreeBoardForm";
import FreeBoardList from "./pages/FreeBoard/FreeBoardList";
import NoticeDetail from "./pages/Notice/NoticeDetail";
import NoticeForm from "./pages/Notice/NoticeForm";
import NoticeList from "./pages/Notice/NoticeList";
import SchemaCompare from "./pages/Schema/SchemaCompare";
import SchemaErd from "./pages/Schema/erd.tsx";
import TermList from "./pages/Term/TermList";
import TermWrite from "./pages/Term/TermWrite";
import WordDetail from "./pages/Word/WordDetail";
import WordEdit from "./pages/Word/WordEdit";
import WordList from "./pages/Word/WordList";
import WordWrite from "./pages/Word/WordWrite";

import AiChat from "./pages/AiChat/AiChat";
import SqlHistory from "./pages/Sql/SqlHistory";
import AnalysisResult from "./pages/Analysis/AnalysisResult";
import ReportList from "./pages/Report/ReportList";
import ReportDetail from "./pages/Report/ReportDetail";
import AiModelManager from "./pages/Admin/AiModelManager";
import MemberManager from "./pages/Admin/MemberManager";
import MemberForm from "./pages/Auth/MemberForm";
import ProfilePage from "./pages/Auth/ProfilePage";
import RequireRole from "./common/RequireRole";
import SessionProvider from "./common/SessionProvider";

function App() {
  return (
    <SessionProvider>
      <Routes>
        <Route path="/login" element={<MemberForm key="login" />} />
        <Route path="/signup" element={<MemberForm key="signup" registration />} />
        <Route element={<AppLayout />}>
          <Route path="/" element={<Home />} />
          <Route element={<RequireRole />}>
            <Route path="/me" element={<ProfilePage />} />
            <Route element={<RequireRole roles={["M"]} />}>
              <Route path="/admin/users" element={<MemberManager />} />
            </Route>
            <Route path="/ai">
              <Route path="chat" element={<AiChat />} />
              <Route path="sql" element={<SqlHistory />} />
              <Route path="analysis" element={<AnalysisResult />} />
              <Route path="reports" element={<ReportList />} />
              <Route path="reports/:id" element={<ReportDetail />} />
              <Route element={<RequireRole roles={["M", "D"]} />}>
                <Route path="models" element={<AiModelManager />} />
              </Route>
            </Route>
            <Route path="/dict">
              <Route path="notices">
                <Route index element={<NoticeList />} />
                <Route path=":id" element={<NoticeDetail />} />
                <Route element={<RequireRole roles={["M"]} />}>
                  <Route path="write" element={<NoticeForm />} />
                  <Route path=":id/edit" element={<NoticeForm />} />
                </Route>
              </Route>
              <Route path="free-boards">
                <Route index element={<FreeBoardList />} />
                <Route path="write" element={<FreeBoardForm />} />
                <Route path=":id" element={<FreeBoardDetail />} />
                <Route path=":id/edit" element={<FreeBoardForm />} />
              </Route>
              <Route element={<RequireRole roles={["M", "D"]} />}>
                <Route path="forbiddenWord">
                  <Route index element={<ForbiddenWordList />} />
                  <Route path="write" element={<ForbiddenWordWrite />} />
                  <Route path=":id/edit" element={<ForbiddenWordEdit />} />
                </Route>
                <Route path="words">
                  <Route index element={<WordList />} />
                  <Route path="write" element={<WordWrite />} />
                  <Route path=":id" element={<WordDetail />} />
                  <Route path=":id/edit" element={<WordEdit />} />
                </Route>
                <Route path="terms">
                  <Route index element={<TermList />} />
                  <Route path="write" element={<TermWrite />} />
                </Route>
                <Route path="schema" element={<SchemaCompare />} />
                <Route path="erd" element={<SchemaErd />} />
              </Route>
            </Route>
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </SessionProvider>
  );
}

export default App;
