import { BrowserRouter, Route, Routes } from 'react-router'
import Theme from '@/components/template/Theme'
import Layout from '@/components/layouts'
import { AuthProvider } from '@/auth'
import Views from '@/views'
import PublicSchedulePage from '@/views/shares/PublicSchedulePage'

function App() {
    return (
        <Theme>
            <BrowserRouter>
                <Routes>
                    <Route
                        path="/share/:token"
                        element={<PublicSchedulePage />}
                    />
                    <Route path="/share/*" element={<PublicSchedulePage />} />
                    <Route
                        path="*"
                        element={
                            <AuthProvider>
                                <Layout>
                                    <Views />
                                </Layout>
                            </AuthProvider>
                        }
                    />
                </Routes>
            </BrowserRouter>
        </Theme>
    )
}

export default App
