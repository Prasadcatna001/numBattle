import React, { createContext, useContext, useState, useEffect } from 'react';

const AuthContext = createContext();

export function useAuth() {
    return useContext(AuthContext);
}

const API_BASE_URL = 'http://localhost:8000/api/auth';

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [authToken, setAuthToken] = useState(localStorage.getItem('numbattle_auth') || null);
    const [isAuthLoading, setIsAuthLoading] = useState(true);

    useEffect(() => {
        if (authToken) {
            fetch(`${API_BASE_URL}/me`, {
                headers: { 'Authorization': `Bearer ${authToken}` }
            })
            .then(res => {
                if (res.ok) return res.json();
                throw new Error("Invalid token");
            })
            .then(data => {
                setUser(data.user);
            })
            .catch(err => {
                console.error("Auth validation failed", err);
                logout();
            })
            .finally(() => setIsAuthLoading(false));
        } else {
            setIsAuthLoading(false);
        }
    }, [authToken]);

    const login = async (email, password) => {
        const res = await fetch(`${API_BASE_URL}/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        if (!res.ok) {
            const data = await res.json();
            throw new Error(data.detail || 'Login failed');
        }
        const data = await res.json();
        localStorage.setItem('numbattle_auth', data.token);
        setAuthToken(data.token);
        setUser(data.user);
    };

    const signup = async (email, password, display_name) => {
        const res = await fetch(`${API_BASE_URL}/signup`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password, display_name })
        });
        if (!res.ok) {
            const data = await res.json();
            throw new Error(data.detail || 'Signup failed');
        }
        const data = await res.json();
        localStorage.setItem('numbattle_auth', data.token);
        setAuthToken(data.token);
        setUser(data.user);
    };

    const logout = () => {
        localStorage.removeItem('numbattle_auth');
        // Let's keep numbattle_session if we want them to stay in the room anonymously,
        // or clear it if we want a hard logout from the current game?
        // Let's just clear the auth token so they become anonymous again if they play.
        // If they are in a game, they stay in it because GameContext uses sessionToken.
        setAuthToken(null);
        setUser(null);
    };

    return (
        <AuthContext.Provider value={{ user, authToken, isAuthLoading, login, signup, logout }}>
            {children}
        </AuthContext.Provider>
    );
};
