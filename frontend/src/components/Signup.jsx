import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../AuthContext';

function resolveBaseUrl() {
    let u = import.meta.env.VITE_BACKEND_URL || 'http://127.0.0.1:8000';
    return u.endsWith('/') ? u.slice(0, -1) : u;
}

function Signup({ onBack }) {
    const { signup } = useAuth();
    const [displayName, setDisplayName] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(false);

    // Username availability check
    const [nameStatus, setNameStatus] = useState(null); // null | 'checking' | 'available' | 'taken'
    const [suggestions, setSuggestions] = useState([]);
    const debounceTimer = useRef(null);

    useEffect(() => {
        if (!displayName.trim() || displayName.trim().length < 2) {
            setNameStatus(null);
            setSuggestions([]);
            return;
        }
        setNameStatus('checking');
        clearTimeout(debounceTimer.current);
        debounceTimer.current = setTimeout(async () => {
            try {
                const res = await fetch(
                    `${resolveBaseUrl()}/api/auth/check-username?name=${encodeURIComponent(displayName.trim())}`
                );
                if (res.ok) {
                    const data = await res.json();
                    setNameStatus(data.taken ? 'taken' : 'available');
                    setSuggestions(data.suggestions || []);
                }
            } catch {
                setNameStatus(null);
            }
        }, 500);
        return () => clearTimeout(debounceTimer.current);
    }, [displayName]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(null);
        if (!displayName.trim() || !password || !confirmPassword) {
            setError("All fields are required.");
            return;
        }
        if (displayName.trim().length < 2) {
            setError("Display name must be at least 2 characters.");
            return;
        }
        if (nameStatus === 'taken') {
            setError("That commander name is already taken. Pick another or use a suggestion.");
            return;
        }
        if (password.length < 6) {
            setError("Password must be at least 6 characters.");
            return;
        }
        if (password !== confirmPassword) {
            setError("Passwords do not match.");
            return;
        }
        setLoading(true);
        try {
            await signup(displayName.trim(), password);
            onBack();
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const nameStatusColor = nameStatus === 'available' ? '#10b981' : nameStatus === 'taken' ? 'var(--red)' : 'var(--ink3)';
    const nameStatusText = nameStatus === 'checking' ? '⏳ Checking…' :
                           nameStatus === 'available' ? '✓ Available!' :
                           nameStatus === 'taken' ? '✗ Already taken' : '';

    return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '80vh', padding: '20px' }}>
            <div className="card" style={{ maxWidth: '380px', width: '100%', padding: '32px' }}>
                <div style={{ textAlign: 'center', marginBottom: '24px' }}>
                    <div style={{ fontSize: '36px', marginBottom: '8px' }}>🚀</div>
                    <h2 style={{ margin: 0, fontSize: '22px', color: 'var(--ink)' }}>Join the Battle</h2>
                    <p style={{ margin: '4px 0 0', fontSize: '13px', color: 'var(--ink3)' }}>Choose your commander name</p>
                </div>

                {error && <div style={{ background: 'rgba(239,68,68,0.1)', color: 'var(--red)', padding: '10px', borderRadius: 'var(--r-sm)', marginBottom: '16px', fontSize: '13px' }}>{error}</div>}

                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    {/* Display Name with live check */}
                    <div>
                        <label style={{ display: 'block', fontSize: '13px', color: 'var(--ink3)', marginBottom: '6px' }}>Commander Name</label>
                        <input
                            className="inp"
                            type="text"
                            placeholder="e.g. StarCracker"
                            value={displayName}
                            onChange={e => setDisplayName(e.target.value)}
                            autoFocus
                            style={{ borderColor: nameStatus === 'taken' ? 'var(--red)' : nameStatus === 'available' ? '#10b981' : undefined }}
                        />
                        {nameStatusText && (
                            <div style={{ marginTop: '6px', fontSize: '12px', color: nameStatusColor, fontWeight: 500 }}>
                                {nameStatusText}
                            </div>
                        )}

                        {/* Suggestions */}
                        {nameStatus === 'taken' && suggestions.length > 0 && (
                            <div style={{ marginTop: '8px' }}>
                                <p style={{ fontSize: '12px', color: 'var(--ink3)', marginBottom: '6px' }}>Try one of these:</p>
                                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                                    {suggestions.map(s => (
                                        <button
                                            key={s}
                                            type="button"
                                            onClick={() => setDisplayName(s)}
                                            style={{
                                                padding: '4px 10px', fontSize: '12px', cursor: 'pointer',
                                                background: 'var(--indigo-bg)', border: '1px solid var(--indigo-b)',
                                                borderRadius: 'var(--r-sm)', color: 'var(--indigo)', fontWeight: 600
                                            }}
                                        >
                                            {s}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    <div>
                        <label style={{ display: 'block', fontSize: '13px', color: 'var(--ink3)', marginBottom: '6px' }}>Password</label>
                        <input className="inp" type="password" placeholder="Min. 6 characters" value={password} onChange={e => setPassword(e.target.value)} />
                    </div>
                    <div>
                        <label style={{ display: 'block', fontSize: '13px', color: 'var(--ink3)', marginBottom: '6px' }}>Confirm Password</label>
                        <input className="inp" type="password" placeholder="••••••••" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} />
                    </div>

                    <button
                        className="btn btn-p"
                        type="submit"
                        disabled={loading || nameStatus === 'taken' || nameStatus === 'checking'}
                        style={{ marginTop: '8px', padding: '12px' }}
                    >
                        {loading ? 'Creating account…' : 'Create Account'}
                    </button>
                </form>

                <div style={{ marginTop: '24px', textAlign: 'center', fontSize: '13px', color: 'var(--ink3)' }}>
                    Already a commander?{' '}
                    <button className="btn" style={{ padding: 0, color: 'var(--indigo)', background: 'none', border: 'none', cursor: 'pointer' }} onClick={() => onBack('login')}>
                        Log in
                    </button>
                </div>
            </div>
            <button className="btn btn-g" style={{ marginTop: '20px', fontSize: '13px' }} onClick={() => onBack()}>Back to Home</button>
        </div>
    );
}

export default Signup;
