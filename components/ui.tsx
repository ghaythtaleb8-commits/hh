import React, { useState, useEffect, useRef, ReactNode } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { useTranslation } from 'react-i18next';

// --- Card ---
export const Card: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
    <div className={`bg-white/40 dark:bg-[#243B67]/40 backdrop-blur-lg border border-white/50 dark:border-[#6E5DCF]/20 rounded-xl shadow-lg p-4 md:p-6 ${className}`}>
        {children}
    </div>
);

// --- Input ---
export const Input: React.FC<React.InputHTMLAttributes<HTMLInputElement> & { hasError?: boolean }> = ({ className = '', hasError, ...props }) => (
    <input
        className={`w-full p-2 bg-[#EAEBED]/50 dark:bg-[#243B67]/50 border-2 rounded-lg focus:outline-none focus:ring-2 transition-all ${hasError ? 'border-red-500/50 focus:ring-red-500/50' : 'border-transparent focus:ring-[#6E5DCF]'} ${className}`}
        {...props}
    />
);

// --- Textarea ---
export const Textarea: React.FC<React.TextareaHTMLAttributes<HTMLTextAreaElement> & { hasError?: boolean }> = ({ className = '', hasError, ...props }) => (
    <textarea
        className={`w-full p-2 bg-[#EAEBED]/50 dark:bg-[#243B67]/50 border-2 rounded-lg focus:outline-none focus:ring-2 transition-all min-h-[100px] ${hasError ? 'border-red-500/50 focus:ring-red-500/50' : 'border-transparent focus:ring-[#6E5DCF]'} ${className}`}
        {...props}
    />
);


// --- Button ---
export const Button: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary', size?: 'sm' | 'md' }> = ({ children, className = '', variant = 'primary', size = 'md', ...props }) => {
    const baseClasses = "font-semibold rounded-lg transition-all duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-offset-2 dark:focus:ring-offset-slate-800";
    
    const variantClasses = {
        primary: 'bg-[#6E5DCF] text-white hover:bg-[#5a4ab5] focus:ring-[#6E5DCF]',
        secondary: 'bg-[#EAEBED]/60 dark:bg-[#243B67]/60 text-[#243B67] dark:text-[#EAEBED] hover:bg-[#EAEBED] dark:hover:bg-[#243B67] focus:ring-[#6E5DCF]/50'
    };
    
    const sizeClasses = {
        sm: 'px-3 py-1 text-sm',
        md: 'px-4 py-2'
    };

    return (
        <button className={`${baseClasses} ${variantClasses[variant]} ${sizeClasses[size]} ${className}`} {...props}>
            {children}
        </button>
    );
};

// --- Select ---
export const Select: React.FC<React.SelectHTMLAttributes<HTMLSelectElement>> = ({ children, className = '', ...props }) => (
    <select
        className={`w-full p-2 bg-[#EAEBED]/50 dark:bg-[#243B67]/50 border-2 border-transparent rounded-lg focus:outline-none focus:ring-2 focus:ring-[#6E5DCF] transition-all appearance-none ${className}`}
        {...props}
    >
        {children}
    </select>
);


// --- Modal ---
export const Modal: React.FC<{ isOpen: boolean; onClose: () => void; title: string; children: React.ReactNode }> = ({ isOpen, onClose, title, children }) => {
    useEffect(() => {
        const handleEsc = (event: KeyboardEvent) => {
            if (event.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleEsc);
        return () => window.removeEventListener('keydown', handleEsc);
    }, [onClose]);

    return (
        <AnimatePresence>
            {isOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/50 backdrop-blur-sm"
                        onClick={onClose}
                    />
                    {/* Modal Content */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: 20 }}
                        transition={{ type: 'spring', damping: 20, stiffness: 300 }}
                        className="relative z-10 w-full max-w-2xl bg-white/80 dark:bg-[#243B67]/80 backdrop-blur-xl border border-white/50 dark:border-[#6E5DCF]/30 rounded-2xl shadow-2xl overflow-hidden"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="modal-title"
                    >
                        <div className="flex items-center justify-between p-4 border-b border-[#C27DFC]/30 dark:border-[#6E5DCF]/30">
                            <h2 id="modal-title" className="text-xl font-bold">{title}</h2>
                            <button onClick={onClose} className="p-1 rounded-full hover:bg-[#6E5DCF]/10 transition-colors" aria-label="Close modal">
                                <X size={24} />
                            </button>
                        </div>
                        <div className="p-6">
                            {children}
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
};


// --- PageWrapper ---
export const PageWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        transition={{ duration: 0.3 }}
    >
        {children}
    </motion.div>
);

// --- Skeleton ---
export const Skeleton: React.FC<{ className?: string }> = ({ className = '' }) => (
    <div className={`bg-[#243B67]/20 dark:bg-[#243B67]/20 animate-pulse rounded-md ${className}`} />
);

// --- Tooltip ---
export const Tooltip: React.FC<{ children: React.ReactNode; text: string }> = ({ children, text }) => {
    const [show, setShow] = useState(false);
    return (
        <div
            className="relative inline-block"
            onMouseEnter={() => setShow(true)}
            onMouseLeave={() => setShow(false)}
        >
            {children}
            <AnimatePresence>
                {show && (
                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 10 }}
                        className="absolute z-10 p-2 text-xs text-white bg-[#243B67] dark:bg-[#EAEBED] dark:text-[#243B67] rounded-md shadow-lg whitespace-nowrap -top-9 left-1/2 -translate-x-1/2"
                    >
                        {text}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

// --- AlertBanner ---
export const AlertBanner: React.FC<{
    variant?: 'critical' | 'warning' | 'info';
    title: string;
    messages: string[];
    onDismiss: () => void;
}> = ({ variant = 'info', title, messages, onDismiss }) => {
    const variantClasses = {
        critical: {
            bg: 'bg-red-100/50 dark:bg-red-900/20',
            border: 'border-red-500/50',
            iconColor: 'text-red-600 dark:text-red-400',
            textColor: 'text-red-800 dark:text-red-300',
            titleColor: 'text-red-900 dark:text-red-200',
        },
        warning: { // Placeholder for future use
            bg: 'bg-yellow-100/50 dark:bg-yellow-900/20',
            border: 'border-yellow-500/50',
            iconColor: 'text-yellow-600 dark:text-yellow-400',
            textColor: 'text-yellow-800 dark:text-yellow-300',
            titleColor: 'text-yellow-900 dark:text-yellow-200',
        },
        info: { // Placeholder for future use
            bg: 'bg-blue-100/50 dark:bg-blue-900/20',
            border: 'border-blue-500/50',
            iconColor: 'text-blue-600 dark:text-blue-400',
            textColor: 'text-blue-800 dark:text-blue-300',
            titleColor: 'text-blue-900 dark:text-blue-200',
        },
    };
    
    const IconComponent = AlertTriangle; // Currently only for critical

    return (
        <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20, transition: { duration: 0.2 } }}
            className={`p-4 mb-6 rounded-lg border ${variantClasses[variant].bg} ${variantClasses[variant].border}`}
            role="alert"
        >
            <div className="flex">
                <div className="flex-shrink-0">
                    <IconComponent className={`h-5 w-5 ${variantClasses[variant].iconColor}`} aria-hidden="true" />
                </div>
                <div className="ml-3">
                    <h3 className={`text-sm font-bold ${variantClasses[variant].titleColor}`}>{title}</h3>
                    <div className={`mt-2 text-sm ${variantClasses[variant].textColor}`}>
                        <ul role="list" className="list-disc pl-5 space-y-1">
                            {messages.map((msg, idx) => <li key={idx}>{msg}</li>)}
                        </ul>
                    </div>
                </div>
                <div className="ml-auto pl-3">
                    <div className="-mx-1.5 -my-1.5">
                        <button
                            type="button"
                            onClick={onDismiss}
                            className={`inline-flex rounded-md p-1.5 focus:outline-none focus:ring-2 focus:ring-offset-2 ${variantClasses[variant].textColor} hover:bg-red-200/50 dark:hover:bg-red-900/50 focus:ring-red-600 dark:focus:ring-offset-red-900/20`}
                        >
                            <span className="sr-only">Dismiss</span>
                            <X className="h-5 w-5" aria-hidden="true" />
                        </button>
                    </div>
                </div>
            </div>
        </motion.div>
    );
};

// --- Dropdown Menu ---
export const DropdownMenu: React.FC<{
    trigger: React.ReactNode;
    children: React.ReactNode;
    align?: 'left' | 'right';
}> = ({ trigger, children, align = 'right' }) => {
    const [isOpen, setIsOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleChildClick = (childOnClick?: () => void) => {
        if (childOnClick) {
            childOnClick();
        }
        setIsOpen(false);
    };

    return (
        <div className="relative inline-block text-left" ref={menuRef}>
            <div onClick={() => setIsOpen(!isOpen)} className="cursor-pointer">
                {trigger}
            </div>
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: -10 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: -10 }}
                        transition={{ duration: 0.1 }}
                        className={`absolute z-20 mt-2 w-48 origin-top-right rounded-md bg-white/80 dark:bg-[#243B67]/80 backdrop-blur-xl border border-white/50 dark:border-[#6E5DCF]/30 shadow-2xl overflow-hidden focus:outline-none ${align === 'right' ? 'right-0' : 'left-0'}`}
                    >
                        <div className="py-1" role="menu" aria-orientation="vertical">
                            {/* FIX: Use a generic type assertion with `isValidElement` to ensure the child element's props are treated as `any`,
                                allowing `cloneElement` to add an `onClick` prop without a type error. This is necessary because children
                                can be components that don't explicitly define `onClick` in their props. */}
                            {React.Children.map(children, (child) =>
// FIX: Add generic type `<any>` to `React.isValidElement` to fix type errors with `cloneElement` and `child.props.onClick`.
// This tells TypeScript to treat the child element's props as `any`, resolving issues where `onClick` is not a known property.
                                React.isValidElement<any>(child)
                                    ? React.cloneElement(child, {
                                          onClick: () => handleChildClick(child.props.onClick),
                                      })
                                    : child
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export const DropdownMenuItem: React.FC<{ children: React.ReactNode; onClick?: () => void; className?: string }> = ({ children, onClick, className = '' }) => (
    <button
        onClick={onClick}
        className={`flex items-center w-full px-4 py-2 text-sm text-left text-[#243B67] dark:text-[#EAEBED] hover:bg-[#6E5DCF]/10 dark:hover:bg-[#C27DFC]/10 transition-colors ${className}`}
        role="menuitem"
    >
        {children}
    </button>
);

export const DropdownMenuDivider: React.FC = () => (
    <div className="my-1 mx-2 h-px bg-[#6E5DCF]/20 dark:bg-[#C27DFC]/20" role="separator" />
);

// --- MarkdownRenderer for AI responses ---
export const MarkdownRenderer: React.FC<{ content: string }> = ({ content }) => {
    const { t } = useTranslation();
    const summaryTitle = t('prompt_summary_title');
    const risksTitle = t('prompt_risks_title');
    const recommendationsTitle = t('prompt_recommendations_title');

    const nodes: ReactNode[] = [];
    let currentList: string[] = [];
    const lines = content.trim().split('\n');

    const flushList = () => {
        if (currentList.length > 0) {
            nodes.push(
                <ul key={`ul-${nodes.length}`} className="list-disc space-y-1 ps-5">
                    {currentList.map((item, i) => <li key={i}>{item}</li>)}
                </ul>
            );
            currentList = [];
        }
    };

    for (const line of lines) {
        const trimmedLine = line.trim();

        if (trimmedLine === summaryTitle || trimmedLine === risksTitle || trimmedLine === recommendationsTitle) {
            flushList();
            nodes.push(<h4 key={`h-${nodes.length}`} className="font-semibold text-md mt-4 first:mt-0 mb-2">{trimmedLine}</h4>);
        } else if (trimmedLine.startsWith('* ') || trimmedLine.startsWith('- ')) {
            currentList.push(trimmedLine.substring(2));
        } else if (trimmedLine !== '') {
            flushList();
            nodes.push(<p key={`p-${nodes.length}`} className="text-sm">{trimmedLine}</p>);
        }
    }

    flushList(); // Flush any remaining list items

    return <div className="space-y-2">{nodes}</div>;
};


// --- Toast ---
export const Toast: React.FC<{
    message: string;
    type?: 'success' | 'error' | 'info';
    show: boolean;
    onDismiss: () => void;
    duration?: number;
}> = ({ message, type = 'info', show, onDismiss, duration = 4000 }) => {
    useEffect(() => {
        if (show) {
            const timer = setTimeout(() => {
                onDismiss();
            }, duration);
            return () => clearTimeout(timer);
        }
    }, [show, onDismiss, duration]);

    const typeConfig = {
        success: {
            bg: 'bg-green-100/80 dark:bg-green-900/50 border border-green-500/30',
            text: 'text-green-800 dark:text-green-300',
            icon: <CheckCircle2 size={20} className="text-green-600 dark:text-green-400" />,
        },
        error: {
            bg: 'bg-red-100/80 dark:bg-red-900/50 border border-red-500/30',
            text: 'text-red-800 dark:text-red-300',
            icon: <AlertTriangle size={20} className="text-red-600 dark:text-red-400" />,
        },
        info: {
            bg: 'bg-[#EAEBED]/80 dark:bg-[#243B67]/80 border border-slate-500/20',
            text: 'text-[#243B67] dark:text-[#EAEBED]',
            icon: <Info size={20} className="text-[#6E5DCF] dark:text-[#C27DFC]" />,
        },
    };
    
    const config = typeConfig[type];

    return (
        <AnimatePresence>
            {show && (
                <motion.div
                    initial={{ opacity: 0, y: 50, scale: 0.9 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 20, scale: 0.9 }}
                    className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[100]"
                >
                    <div className={`flex items-center gap-3 px-4 py-3 rounded-lg shadow-lg ${config.bg} ${config.text} backdrop-blur-sm`}>
                        {config.icon}
                        <span className="font-medium">{message}</span>
                        <button onClick={onDismiss} className="ms-2 opacity-80 hover:opacity-100 transition-opacity">
                           <X size={18} />
                        </button>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
};
