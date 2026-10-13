import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components'
import { AuthPage, ComposePage, ExplorePage, FeedPage, FriendsPage, ProfilePage } from './pages'
import { AppProvider } from './state'
import { useApp } from './useApp'
import './social.css'

function RoutedApp() {
  const { theme } = useApp()
  return <div className="app-root" data-theme={theme}><Routes>
    <Route path="/login" element={<AuthPage mode="login" />} />
    <Route path="/signup" element={<AuthPage mode="signup" />} />
    <Route element={<AppShell />}>
      <Route index element={<FeedPage />} />
      <Route path="explore" element={<ExplorePage />} />
      <Route path="friends" element={<FriendsPage />} />
      <Route path="profile" element={<ProfilePage />} />
      <Route path="compose" element={<ComposePage />} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes></div>
}

export default function App() {
  return <AppProvider><BrowserRouter><RoutedApp /></BrowserRouter></AppProvider>
}
