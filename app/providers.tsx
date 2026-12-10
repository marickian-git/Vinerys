'use client'
import { Toaster } from 'react-hot-toast'
import ThemeSync from '@/components/ThemeSync'
import LocaleSync from '@/components/LocaleSync'

// Toast-urile pe tokenii temei (ARCH-002): suprafața peste fundal (opacă, ca textul să rămână lizibil), text, bordură,
// rază și umbră din temă; iconițele pe accent (succes) și urgent (eroare)
const TOAST_OPTIONS = {
    style: {
        background: 'linear-gradient(var(--surface), var(--surface)), var(--bg)',
        color: 'var(--fg)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--r-sm)',
        boxShadow: 'var(--shadow-panel)',
        fontFamily: 'var(--body-font)',
        fontSize: '14px',
    },
    success: { iconTheme: { primary: 'var(--accent)', secondary: 'var(--bg)' } },
    error: { iconTheme: { primary: 'var(--urgent)', secondary: 'var(--bg)' } },
}

const Providers = ({ children }: { children: React.ReactNode }) => {
    return (
        <>
        <Toaster toastOptions={TOAST_OPTIONS} /><ThemeSync /><LocaleSync />{children}
        </>
    )
}

export default Providers
