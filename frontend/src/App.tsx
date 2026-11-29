import { Route, Routes } from 'react-router-dom'
import { RequireTeacher } from './auth/RequireTeacher'
import AssignmentPage from './pages/AssignmentPage'
import ComparePage from './pages/ComparePage'
import DashboardPage from './pages/DashboardPage'
import DefensePage from './pages/DefensePage'
import DonePage from './pages/DonePage'
import LandingPage from './pages/LandingPage'
import LoginPage from './pages/LoginPage'
import ReportPage from './pages/ReportPage'
import SessionList from './pages/SessionList'
import StudentStartPage from './pages/StudentStartPage'

const teacher = (el: React.ReactNode) => <RequireTeacher>{el}</RequireTeacher>

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />

      {/* Students: no account needed */}
      <Route path="/a/:code" element={<StudentStartPage />} />
      <Route path="/defense/:id" element={<DefensePage />} />
      <Route path="/done" element={<DonePage />} />

      {/* Teachers */}
      <Route path="/dashboard" element={teacher(<DashboardPage />)} />
      <Route path="/dashboard/assignments/:id" element={teacher(<AssignmentPage />)} />
      <Route path="/report/:id" element={teacher(<ReportPage />)} />
      <Route path="/compare" element={teacher(<ComparePage />)} />
      <Route path="/sessions" element={teacher(<SessionList />)} />
    </Routes>
  )
}
