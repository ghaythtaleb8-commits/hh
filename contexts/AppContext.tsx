import React, { createContext, useState, useReducer, useEffect, useCallback, useRef } from 'react';
// FIX: Import all necessary types from the refactored types.ts file.
import type { User, Patient, VitalSign, AppSettings, AuthContextType, SettingsContextType, DataAction, DataState, Task } from '../types';
// FIX: Import Role as a value to be used in the login function.
import { Role } from '../types';
import { MOCK_PATIENTS, MOCK_VITALS, DEFAULT_SETTINGS, MOCK_TASKS } from '../constants';
import { useTranslation } from 'react-i18next';

// --- CONTEXT CREATION ---
// إنشاء السياقات
export const AuthContext = createContext<AuthContextType | undefined>(undefined);
// FIX: Use the imported DataState type for the context.
export const DataStateContext = createContext<DataState | undefined>(undefined);
export const DataDispatchContext = createContext<React.Dispatch<DataAction> | undefined>(undefined);
export const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

// Toast Context Types
export type ToastContextType = {
  showToast: (message: string, type?: 'success' | 'error' | 'info', duration?: number) => void;
};
export type ToastState = {
    message: string;
    type: 'success' | 'error' | 'info';
    key: number;
} | null;

export const ToastContext = createContext<ToastContextType | undefined>(undefined);
export const ToastStateContext = createContext<{ toast: ToastState; dismiss: () => void; } | undefined>(undefined);


// --- DATA REDUCER ---
// مخفض البيانات
// FIX: Use the imported DataState and DataAction types for the reducer.
const dataReducer = (state: DataState, action: DataAction): DataState => {
  switch (action.type) {
    case 'ADD_PATIENT':
      return { ...state, patients: [...state.patients, action.payload] };
    case 'UPDATE_PATIENT':
      return {
        ...state,
        patients: state.patients.map((p) => (p.id === action.payload.id ? action.payload : p)),
      };
    case 'DELETE_PATIENT':
      return {
        ...state,
        patients: state.patients.filter((p) => p.id !== action.payload),
        vitals: state.vitals.filter((v) => v.patientId !== action.payload),
      };
    case 'ADD_VITALS':
      return { ...state, vitals: [...state.vitals, action.payload] };
    case 'ADD_TASK':
      return { ...state, tasks: [...state.tasks, action.payload] };
    case 'UPDATE_TASK':
      return {
        ...state,
        tasks: state.tasks.map((t) => (t.id === action.payload.id ? action.payload : t)),
      };
    case 'DELETE_TASK':
      return {
        ...state,
        tasks: state.tasks.filter((t) => t.id !== action.payload),
      };
    default:
      return state;
  }
};


// --- MAIN APP PROVIDER COMPONENT ---
// المكون الرئيسي لموفر التطبيق
export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { i18n } = useTranslation();

  // --- AUTH STATE ---
  const [user, setUser] = useState<User | null>(() => {
    const storedUser = localStorage.getItem('biomed_user');
    return storedUser ? JSON.parse(storedUser) : null;
  });

  const login = useCallback((username: string, pass: string) => {
    // Mock login logic, in a real app this would be an API call
    // منطق تسجيل دخول وهمي، في تطبيق حقيقي سيكون هذا استدعاء API
    if (username === 'admin' && pass === 'password') {
        // FIX: Assign a default role when logging in.
        const user: User = { id: 'u1', username: 'admin', role: Role.Admin };
        localStorage.setItem('biomed_user', JSON.stringify(user));
        setUser(user);
        return true;
    }
    return false;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('biomed_user');
    setUser(null);
  }, []);

  // --- DATA STATE ---
  // Lazy initializer for the data reducer to load from localStorage
  // مهيئ كسول لمخفض البيانات للتحميل من localStorage
  const initialDataState = (): DataState => {
    try {
      const storedData = localStorage.getItem('biomed_data');
      if (storedData) {
        const parsed = JSON.parse(storedData);
        // Ensure tasks array exists for backward compatibility
        return {
          ...parsed,
          tasks: parsed.tasks || MOCK_TASKS,
        };
      }
    } catch (error) {
      console.error("Failed to parse data from localStorage", error);
    }
    // Fallback to mock data if nothing in localStorage or if parsing fails
    // الرجوع إلى البيانات الوهمية في حالة عدم وجود شيء في localStorage أو فشل التحليل
    return {
      patients: MOCK_PATIENTS,
      vitals: MOCK_VITALS,
      tasks: MOCK_TASKS,
    };
  };
  
  const [dataState, dispatch] = useReducer(dataReducer, undefined, initialDataState);
  
  // Effect to persist data state to localStorage whenever it changes
  // تأثير لحفظ حالة البيانات في localStorage كلما تغيرت
  useEffect(() => {
    localStorage.setItem('biomed_data', JSON.stringify(dataState));
  }, [dataState]);


  // --- SETTINGS STATE ---
  // FIX: Use the renamed AppSettings type.
  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const storedSettings = localStorage.getItem('biomed_settings');
      if (storedSettings) {
        const parsedSettings = JSON.parse(storedSettings);
        // Deep merge with defaults to ensure all nested properties are present,
        // providing a consistent and safe settings object even if stored data is partial.
        // دمج عميق مع الإعدادات الافتراضية لضمان وجود جميع الخصائص المتداخلة،
        // مما يوفر كائن إعدادات متسق وآمن حتى لو كانت البيانات المخزنة جزئية.
        return {
          ...DEFAULT_SETTINGS,
          ...parsedSettings,
          font: {
            ...DEFAULT_SETTINGS.font,
            ...(parsedSettings.font || {}),
          },
          alertThresholds: {
            ...DEFAULT_SETTINGS.alertThresholds,
            ...(parsedSettings.alertThresholds || {}),
            heartRate: {
              ...DEFAULT_SETTINGS.alertThresholds.heartRate,
              ...(parsedSettings.alertThresholds?.heartRate || {}),
            },
            spo2: {
              ...DEFAULT_SETTINGS.alertThresholds.spo2,
              ...(parsedSettings.alertThresholds?.spo2 || {}),
            },
            bloodPressure: {
              ...DEFAULT_SETTINGS.alertThresholds.bloodPressure,
              ...(parsedSettings.alertThresholds?.bloodPressure || {}),
              systolic: {
                ...DEFAULT_SETTINGS.alertThresholds.bloodPressure.systolic,
                ...(parsedSettings.alertThresholds?.bloodPressure?.systolic || {}),
              },
              diastolic: {
                ...DEFAULT_SETTINGS.alertThresholds.bloodPressure.diastolic,
                ...(parsedSettings.alertThresholds?.bloodPressure?.diastolic || {}),
              },
            },
          },
        };
      }
    } catch (error) {
      console.error("Failed to parse settings from localStorage", error);
    }
    return DEFAULT_SETTINGS;
  });

  // FIX: Use the renamed AppSettings type for newSettings.
  const updateSettings = useCallback((newSettings: Partial<AppSettings>) => {
    setSettings((prev) => {
      const updated = { ...prev, ...newSettings };
      localStorage.setItem('biomed_settings', JSON.stringify(updated));
      return updated;
    });
  }, []);

  // --- TOAST STATE ---
  const [toast, setToast] = useState<ToastState>(null);
  // FIX: Replace NodeJS.Timeout with ReturnType<typeof setTimeout> to use the correct timer type for browser environments, resolving the 'Cannot find namespace NodeJS' error.
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info', duration = 4000) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToast({ message, type, key: Date.now() });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, duration);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToast(null);
  }, []);
  
  // --- GLOBAL EFFECTS ---
  // Effect to sync i18n language with settings
  // تأثير لمزامنة لغة i18n مع الإعدادات
  useEffect(() => {
    if (i18n.language !== settings.language) {
      i18n.changeLanguage(settings.language);
      document.documentElement.lang = settings.language;
      document.documentElement.dir = settings.language === 'ar' ? 'rtl' : 'ltr';
    }
  }, [settings.language, i18n]);

  // Effect to sync theme class on <html>
  // تأثير لمزامنة فئة السمة على <html>
  useEffect(() => {
    const root = window.document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  // Effect to sync font styles on <html>
  // تأثير لمزامنة أنماط الخط على <html>
  useEffect(() => {
    if (settings.font) {
      const root = window.document.documentElement;
      root.style.setProperty('--base-font-size', `${settings.font.size}px`);
      root.style.setProperty('--base-font-weight', `${settings.font.weight}`);
    }
  }, [settings.font]);


  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      <DataStateContext.Provider value={dataState}>
        <DataDispatchContext.Provider value={dispatch}>
          <SettingsContext.Provider value={{ settings, updateSettings }}>
            <ToastContext.Provider value={{ showToast }}>
              <ToastStateContext.Provider value={{ toast, dismiss: dismissToast }}>
                 {children}
              </ToastStateContext.Provider>
            </ToastContext.Provider>
          </SettingsContext.Provider>
        </DataDispatchContext.Provider>
      </DataStateContext.Provider>
    </AuthContext.Provider>
  );
};