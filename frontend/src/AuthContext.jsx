import React, { createContext, useContext, useState, useEffect } from 'react';
import { getLocalItem, setLocalItem, removeLocalItem, migrateFromLocalStorage } from './db';

const AuthContext = createContext();

export function useAuth() {
    return useContext(AuthContext);
}

function resolveBaseUrl() {
    let u = import.meta.env.VITE_BACKEND_URL || 'http://127.0.0.1:8000';
    return (u.endsWith('/') ? u.slice(0, -1) : u) + '/api/auth';
}

const API_BASE_URL = resolveBaseUrl();


export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [authToken, setAuthToken] = useState(null);
    const [isAuthLoading, setIsAuthLoading] = useState(true);

    const refreshProfile = async () => {
        if (!authToken) return;
        try {
            const res = await fetch(`${API_BASE_URL}/me`, {
                headers: { 'Authorization': `Bearer ${authToken}` }
            });
            if (res.ok) {
                const data = await res.json();
                setUser(data.user);
            }
        } catch (err) {
            console.error("Failed to refresh profile", err);
        }
    };

    useEffect(() => {
        async function init() {
            await migrateFromLocalStorage();
            const storedToken = await getLocalItem('numbattle_auth');
            
            if (storedToken) {
                setAuthToken(storedToken);
                try {
                    const res = await fetch(`${API_BASE_URL}/me`, {
                        headers: { 'Authorization': `Bearer ${storedToken}` }
                    });
                    if (!res.ok) throw new Error("Invalid token");
                    const data = await res.json();
                    setUser(data.user);
                } catch (err) {
                    console.error("Auth validation failed", err);
                    await removeLocalItem('numbattle_auth');
                    setAuthToken(null);
                    setUser(null);
                }
            }
            setIsAuthLoading(false);
        }
        init();
    }, []);

    const login = async (display_name, password) => {
        const res = await fetch(`${API_BASE_URL}/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ display_name, password })
        });
        if (!res.ok) {
            const data = await res.json();
            throw new Error(data.detail || 'Login failed');
        }
        const data = await res.json();
        await setLocalItem('numbattle_auth', data.token);
        setAuthToken(data.token);
        setUser(data.user);
    };

    const signup = async (display_name, password) => {
        const res = await fetch(`${API_BASE_URL}/signup`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ display_name, password })
        });
        if (!res.ok) {
            const data = await res.json();
            throw new Error(data.detail || 'Signup failed');
        }
        const data = await res.json();
        await setLocalItem('numbattle_auth', data.token);
        setAuthToken(data.token);
        setUser(data.user);
    };

    const logout = async () => {
        await removeLocalItem('numbattle_auth');
        setAuthToken(null);
        setUser(null);
    };

    return (
        <AuthContext.Provider value={{ user, authToken, isAuthLoading, login, signup, logout, refreshProfile }}>
            {children}
        </AuthContext.Provider>
    );
};
