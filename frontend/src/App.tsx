import { Route, Routes } from 'react-router-dom'
import ComparePage from './pages/ComparePage'
import DefensePage from './pages/DefensePage'
import ReportPage from './pages/ReportPage'
import SessionList from './pages/SessionList'
import SubmitPage from './pages/SubmitPage'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<SubmitPage />} />
      <Route path="/defense/:id" element={<DefensePage />} />
      <Route path="/report/:id" element={<ReportPage />} />
      <Route path="/sessions" element={<SessionList />} />
      <Route path="/compare" element={<ComparePage />} />
    </Routes>
  )
}
