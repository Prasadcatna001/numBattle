import React, { useState } from 'react';
import { useAuth } from '../AuthContext';

function Signup({ onBack }) {
    const { signup } = useAuth();
    const [displayName, setDisplayName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(null);
        if (!displayName || !email || !password || !confirmPassword) {
            setError("All fields are required.");
            return;
        }
        if (password.length < 8) {
            setError("Password must be at least 8 characters.");
            return;
        }
        if (password !== confirmPassword) {
            setError("Passwords do not match.");
            return;
        }
        setLoading(true);
        try {
            await signup(email, password, displayName);
            onBack(); // Go back to Home
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={{display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', height:'85vh'}}>
            <div className="card" style={{maxWidth:'360px', width:'90%', padding:'32px'}}>
                <h2 style={{margin:'0 0 24px', fontSize:'24px', color:'var(--ink)', textAlign:'center'}}>Create Account</h2>
                
                {error && <div style={{background:'rgba(239, 68, 68, 0.1)', color:'var(--red)', padding:'10px', borderRadius:'var(--r-sm)', marginBottom:'16px', fontSize:'13px'}}>{error}</div>}
                
                <form onSubmit={handleSubmit} style={{display:'flex', flexDirection:'column', gap:'16px'}}>
                    <div>
                        <label style={{display:'block', fontSize:'13px', color:'var(--ink3)', marginBottom:'6px'}}>Display Name</label>
                        <input className="inp" type="text" placeholder="Commander X" value={displayName} onChange={e => setDisplayName(e.target.value)} required />
                    </div>
                    <div>
                        <label style={{display:'block', fontSize:'13px', color:'var(--ink3)', marginBottom:'6px'}}>Email</label>
                        <input className="inp" type="email" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} required />
                    </div>
                    <div>
                        <label style={{display:'block', fontSize:'13px', color:'var(--ink3)', marginBottom:'6px'}}>Password</label>
                        <input className="inp" type="password" placeholder="••••••••" value={password} onChange={e => setPassword(e.target.value)} minLength={8} required />
                    </div>
                    <div>
                        <label style={{display:'block', fontSize:'13px', color:'var(--ink3)', marginBottom:'6px'}}>Confirm Password</label>
                        <input className="inp" type="password" placeholder="••••••••" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} minLength={8} required />
                    </div>
                    <button className="btn btn-p" type="submit" disabled={loading} style={{marginTop:'8px', padding:'12px'}}>
                        {loading ? 'Creating...' : 'Sign Up'}
                    </button>
                </form>
                <div style={{marginTop:'24px', textAlign:'center', fontSize:'13px', color:'var(--ink3)'}}>
                    Already have an account? <button className="btn" style={{padding:0, color:'var(--indigo)', background:'none', border:'none', cursor:'pointer'}} onClick={() => onBack('login')}>Log in</button>
                </div>
            </div>
            <button className="btn btn-g" style={{marginTop:'20px', fontSize:'13px'}} onClick={() => onBack()}>Back to Home</button>
        </div>
    );
}

export default Signup;
