import React, { useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LayoutDashboard, Users, BarChart2, Settings, LogOut, Menu, X, Moon, Sun, ListChecks, LineChart, Table } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { AuthContext, SettingsContext } from '../contexts/AppContext';

// Sidebar Navigation Link Component
// مكون رابط التنقل في الشريط الجانبي
const NavItem: React.FC<{ to: string; icon: React.ReactNode; label: string; onLinkClick: () => void }> = ({ to, icon, label, onLinkClick }) => (
    <NavLink
        to={to}
        onClick={onLinkClick}
        className={({ isActive }) =>
            `flex items-center p-3 my-1 rounded-lg transition-all duration-200 ease-in-out ${
            isActive
                ? 'bg-[#6E5DCF]/20 shadow-inner text-[#6E5DCF] dark:text-[#C27DFC] font-semibold'
                : 'text-[#243B67] dark:text-[#EAEBED] hover:bg-[#6E5DCF]/10'
            }`
        }
    >
        {icon}
        <span className="ms-3">{label}</span>
    </NavLink>
);

// Main Layout Component
// مكون التخطيط الرئيسي
const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const { t } = useTranslation();
    const authContext = useContext(AuthContext);
    const settingsContext = useContext(SettingsContext);
    const location = useLocation();
    
    const [isSidebarOpen, setSidebarOpen] = useState(false);
    const [pageTitle, setPageTitle] = useState('');
    
    const navLinks = useMemo(() => [
        { to: '/dashboard', icon: <LayoutDashboard size={20} />, label: t('dashboard') },
        { to: '/patients', icon: <Users size={20} />, label: t('patients') },
        { to: '/patient-table', icon: <Table size={20} />, label: t('patient_table') },
        { to: '/tasks', icon: <ListChecks size={20} />, label: t('tasks') },
        { to: '/plotting', icon: <LineChart size={20} />, label: t('plotting') },
        { to: '/analytics', icon: <BarChart2 size={20} />, label: t('analytics') },
        { to: '/settings', icon: <Settings size={20} />, label: t('settings') },
    ], [t]);


    useEffect(() => {
        const patientOverviewPath = /^\/patient\/.+/;
        if (patientOverviewPath.test(location.pathname)) {
            setPageTitle(t('patient_overview'));
        } else {
            const currentLink = navLinks.find(link => link.to === location.pathname);
            setPageTitle(currentLink ? currentLink.label : t('dashboard'));
        }
    }, [location, t, navLinks]);

    const handleSidebarToggle = () => setSidebarOpen(!isSidebarOpen);
    const closeSidebar = () => setSidebarOpen(false);
    
    const handleThemeToggle = useCallback(() => {
        if (settingsContext) {
            const newTheme = settingsContext.settings.theme === 'light' ? 'dark' : 'light';
            settingsContext.updateSettings({ theme: newTheme });
        }
    }, [settingsContext]);


    return (
        <div className="flex h-screen overflow-hidden">
            {/* Sidebar */}
            <aside className={`absolute md:relative z-20 w-64 h-full bg-[#EAEBED]/40 dark:bg-[#243B67]/40 backdrop-blur-lg border-r border-white/50 dark:border-[#6E5DCF]/20 shadow-lg transform transition-transform duration-300 ease-in-out ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0`}>
                <div className="p-4 flex flex-col h-full">
                    <div className="flex items-center justify-between mb-6">
                         {settingsContext?.settings.hospitalLogo ? 
                            <img src={settingsContext.settings.hospitalLogo} alt="Logo" className="h-10 w-auto" />
                            :
                            <h1 className="text-xl font-bold text-[#243B67] dark:text-[#EAEBED]">{settingsContext?.settings.hospitalName || 'BioPlatform'}</h1>
                        }
                        <button onClick={handleSidebarToggle} className="md:hidden text-[#243B67] dark:text-[#EAEBED]">
                           <X size={24} />
                        </button>
                    </div>
                    <nav className="flex-grow">
                        {navLinks.map(link => <NavItem key={link.to} {...link} onLinkClick={closeSidebar} />)}
                    </nav>
                    <div className="mt-auto">
                        <button onClick={authContext?.logout} className="flex items-center p-3 w-full text-[#243B67] dark:text-[#EAEBED] hover:bg-[#6E5DCF]/10 rounded-lg transition-all duration-200">
                           <LogOut size={20} />
                           <span className="ms-3 font-medium">{t('logout')}</span>
                        </button>
                    </div>
                </div>
            </aside>

            <div className="flex-1 flex flex-col overflow-y-auto relative">
                {/* Header */}
                <header className="sticky top-0 z-10 flex items-center justify-between p-4 bg-[#EAEBED]/30 dark:bg-[#243B67]/30 backdrop-blur-md border-b border-white/40 dark:border-[#6E5DCF]/20">
                    <div className="flex items-center">
                        <button onClick={handleSidebarToggle} className="md:hidden text-[#243B67] dark:text-[#EAEBED] me-4">
                           <Menu size={24} />
                        </button>
                        <h2 className="text-2xl font-semibold text-[#243B67] dark:text-[#EAEBED]">{pageTitle}</h2>
                    </div>
                    <div className="flex items-center space-x-4">
                        <button
                            onClick={handleThemeToggle}
                            className="p-2 rounded-full text-[#6E5DCF] dark:text-[#C27DFC] hover:bg-[#6E5DCF]/10 dark:hover:bg-[#C27DFC]/10 transition-colors"
                            aria-label={t('toggle_theme')}
                        >
                            {settingsContext?.settings.theme === 'light' ? <Sun size={20} /> : <Moon size={20} />}
                        </button>
                        <p className="text-[#243B67]/90 dark:text-[#EAEBED]/80 hidden sm:block">{t('welcome_back')}, <span className="font-bold">{authContext?.user?.username}</span></p>
                    </div>
                </header>
                
                {/* Main Content */}
                <main className="flex-1 p-4 md:p-6 lg:p-8">
                    {children}
                </main>
            </div>
        </div>
    );
};

export default Layout;