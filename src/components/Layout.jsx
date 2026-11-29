import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from '@/components/Sidebar';
import Topbar from '@/components/Topbar';

export default function Layout() {
    const [open, setOpen] = useState(false);

    return (
        <div className="relative min-h-screen bg-background">
            <Sidebar open={open} onClose={() => setOpen(false)} />
            <div className="lg:pl-[268px]">
                <Topbar onMenu={() => setOpen(true)} />
                <main className="mx-auto w-full max-w-[1400px] px-5 pb-20 pt-7 sm:px-8">
                    <Outlet />
                </main>
            </div>
        </div>
    );
}