'use client'
import { Toaster } from 'react-hot-toast'
import ThemeSync from '@/components/ThemeSync'
import LocaleSync from '@/components/LocaleSync'


const Providers = ({ children }) => {
    return (
        <>
        <Toaster /><ThemeSync /><LocaleSync />{children}
        </>
    )
}

export default Providers