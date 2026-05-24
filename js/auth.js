// ============================================
// AUTH - Login & Logout
// Crime Investigation Tracking System
// ============================================

// NOTE:
// This project uses a simple demo login.
// There is no signup.
// You and your groupmates will use the same account:
//
// Email: admin@cis.com
// Password: admin123

// ============================================
// DOM ELEMENTS
// ============================================
const loginForm       = document.getElementById('loginForm')
const emailInput      = document.getElementById('email')
const passwordInput   = document.getElementById('password')
const alertBox        = document.getElementById('alertBox')
const loginBtn        = document.getElementById('loginBtn')
const btnText         = document.getElementById('btnText')
const btnLoader       = document.getElementById('btnLoader')
const togglePassword  = document.getElementById('togglePassword')

// ============================================
// SINGLE LOGIN ACCOUNT
// ============================================
const SYSTEM_USER = {
    email:    'admin@cis.com',
    password: 'admin123',
    role:     'Admin',
    name:     'System Admin'
}

// ============================================
// TOGGLE PASSWORD VISIBILITY
// ============================================
if (togglePassword) {
    togglePassword.addEventListener('click', () => {
        const type = passwordInput.type === 'password' ? 'text' : 'password'
        passwordInput.type = type

        togglePassword.className = type === 'password'
            ? 'fas fa-eye toggle-password'
            : 'fas fa-eye-slash toggle-password'
    })
}

// ============================================
// SHOW ALERT
// ============================================
function showAlert(message, type) {
    if (!alertBox) return

    alertBox.textContent   = message
    alertBox.className     = `alert-box ${type}`
    alertBox.style.display = 'block'
}

// ============================================
// SET LOADING STATE
// ============================================
function setLoading(loading) {
    if (!loginBtn || !btnText || !btnLoader) return

    if (loading) {
        btnText.style.display   = 'none'
        btnLoader.style.display = 'inline'
        loginBtn.disabled       = true
    } else {
        btnText.style.display   = 'inline'
        btnLoader.style.display = 'none'
        loginBtn.disabled       = false
    }
}

// ============================================
// HANDLE LOGIN
// ============================================
if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault()

        const email    = emailInput.value.trim().toLowerCase()
        const password = passwordInput.value.trim()

        if (!email || !password) {
            showAlert('Please fill in all fields!', 'error')
            loginForm.classList.add('shake')
            setTimeout(() => loginForm.classList.remove('shake'), 400)
            return
        }

        setLoading(true)

        // Small loading effect
        await new Promise(resolve => setTimeout(resolve, 1000))

        const isValidLogin =
            email === SYSTEM_USER.email.toLowerCase() &&
            password === SYSTEM_USER.password

        if (isValidLogin) {
            const session = {
                email: SYSTEM_USER.email,
                role:  SYSTEM_USER.role,
                name:  SYSTEM_USER.name,
                loginTime: new Date().toISOString()
            }

            localStorage.setItem('cis_user', JSON.stringify(session))

            showAlert('Login successful! Redirecting...', 'success')

            setTimeout(() => {
                window.location.href = 'dashboard.html'
            }, 800)

        } else {
            showAlert('Invalid email or password!', 'error')
            setLoading(false)
            loginForm.classList.add('shake')
            setTimeout(() => loginForm.classList.remove('shake'), 400)
        }
    })
}

// ============================================
// LOGOUT
// ============================================
export function logout() {
    localStorage.removeItem('cis_user')
    window.location.href = 'index.html'
}

// ============================================
// CHECK AUTH
// Call on every protected page
// ============================================
export function checkAuth() {
    const user = localStorage.getItem('cis_user')

    if (!user) {
        window.location.href = 'index.html'
        return null
    }

    return JSON.parse(user)
}

// ============================================
// GET CURRENT USER
// ============================================
export function getCurrentUser() {
    const user = localStorage.getItem('cis_user')
    return user ? JSON.parse(user) : null
}