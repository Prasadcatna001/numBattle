import React, { useState } from 'react';
import { useAuth } from '../AuthContext';

function Login({ onBack }) {
    const { login } = useAuth();
    const [displayName, setDisplayName] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(null);
        if (!displayName.trim() || !password) {
            setError("All fields are required.");
            return;
        }
        setLoading(true);
        try {
            await login(displayName.trim(), password);
            onBack();
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '80vh' }}>
            <div className="card" style={{ maxWidth: '360px', width: '90%', padding: '32px' }}>
                <div style={{ textAlign: 'center', marginBottom: '24px' }}>
                    <div style={{ fontSize: '36px', marginBottom: '8px' }}>🎮</div>
                    <h2 style={{ margin: 0, fontSize: '22px', color: 'var(--ink)' }}>Welcome Back</h2>
                    <p style={{ margin: '4px 0 0', fontSize: '13px', color: 'var(--ink3)' }}>Enter your commander name to continue</p>
                </div>

                {error && <div style={{ background: 'rgba(239, 68, 68, 0.1)', color: 'var(--red)', padding: '10px', borderRadius: 'var(--r-sm)', marginBottom: '16px', fontSize: '13px' }}>{error}</div>}

                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div>
                        <label style={{ display: 'block', fontSize: '13px', color: 'var(--ink3)', marginBottom: '6px' }}>Commander Name</label>
                        <input className="inp" type="text" placeholder="Your display name" value={displayName} onChange={e => setDisplayName(e.target.value)} autoFocus />
                    </div>
                    <div>
                        <label style={{ display: 'block', fontSize: '13px', color: 'var(--ink3)', marginBottom: '6px' }}>Password</label>
                        <input className="inp" type="password" placeholder="••••••••" value={password} onChange={e => setPassword(e.target.value)} />
                    </div>
                    <button className="btn btn-p" type="submit" disabled={loading} style={{ marginTop: '8px', padding: '12px' }}>
                        {loading ? 'Signing in…' : 'Sign In'}
                    </button>
                </form>

                <div style={{ marginTop: '24px', textAlign: 'center', fontSize: '13px', color: 'var(--ink3)' }}>
                    No account yet?{' '}
                    <button className="btn" style={{ padding: 0, color: 'var(--indigo)', background: 'none', border: 'none', cursor: 'pointer' }} onClick={() => onBack('signup')}>
                        Sign up
                    </button>
                </div>
            </div>
            <button className="btn btn-g" style={{ marginTop: '20px', fontSize: '13px' }} onClick={() => onBack()}>Back to Home</button>
        </div>
    );
}

export default Login;
