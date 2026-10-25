import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components'
import { AuthPage, ConversationPage, ExplorePage, FeedPage, MessagesPage, NewsPage, NotificationsPage, PostPage, ProfilePage, UserPage } from './pages'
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
      <Route path="messages" element={<MessagesPage />} />
      <Route path="messages/:id" element={<ConversationPage />} />
      <Route path="notifications" element={<NotificationsPage />} />
      <Route path="news" element={<NewsPage />} />
      <Route path="profile" element={<ProfilePage />} />
      <Route path="u/:usuario" element={<UserPage />} />
      <Route path="post/:id" element={<PostPage />} />
      <Route path="explore" element={<ExplorePage />} />
      {/* Publicar é feito no próprio feed (ou na janela do menu), como no X. */}
      <Route path="compose" element={<Navigate to="/" replace />} />
      {/* As amizades ficam no próprio perfil, como no app mobile. */}
      <Route path="friends" element={<Navigate to="/profile" replace />} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes></div>
}

export default function App() {
  return <AppProvider><BrowserRouter><RoutedApp /></BrowserRouter></AppProvider>
}
