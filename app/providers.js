'use client'
import { Toaster } from 'react-hot-toast'
import ThemeSync from '@/components/ThemeSync'


const Providers = ({ children }) => {
    return (
        <>
        <Toaster /><ThemeSync />{children}
        </>
    )
}

export default Providers