import React, { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { getSession } from './api';

/** Re-renders when the session changes (login, logout, expired token). */
export function useSession() {
    const [session, setSession] = useState(getSession());
    useEffect(() => {
        const update = () => setSession(getSession());
        window.addEventListener('session-changed', update);
        window.addEventListener('storage', update);
        return () => {
            window.removeEventListener('session-changed', update);
            window.removeEventListener('storage', update);
        };
    }, []);
    return session;
}

/** Route guard: sends visitors without the right role to the login page. */
export function RequireRole({ role, children }) {
    const session = useSession();
    const location = useLocation();
    if (!session || session.user.role !== role) {
        return <Navigate to="/login" replace state={{ from: location.pathname, wantAdmin: role === 'admin' }} />;
    }
    return children;
}
